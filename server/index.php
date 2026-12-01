<?php
// EgenStemme – kryptert sikkerhetskopi og deling (PHP 8.3 + SQLite).
// Serveren lagrer BARE: tilfeldig rom-id, versjonsnummer, nøkkelepoke, chiffertekst,
// innpakkede nøkler (også chiffertekst) og hasher av engangskoder og tokens.
// Ingen navn, ingen klartekst, ingen kontoer. Innholdet krypteres på enheten før det sendes.
declare(strict_types=1);

$cfgFile = __DIR__ . '/config.php';
$cfg = is_file($cfgFile) ? (require $cfgFile) : [];
$DB_PATH = getenv('PB_SHARE_DB') ?: ($cfg['db'] ?? (__DIR__ . '/data/egenstemme-share.sqlite'));
$ORIGINS = array_filter(array_map('trim', explode(',', getenv('PB_ALLOWED_ORIGINS') ?: ($cfg['origins'] ?? 'https://remimarents.github.io'))));
const MAX_CT = 30 * 1024 * 1024;   // maks størrelse på kryptert kopi (base64)
const INVITE_AGE = 6000;           // engangskode: 100 minutter
const ROLES = ['view', 'edit'];

function out(int $code, array $body): never {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($body, JSON_UNESCAPED_SLASHES);
    exit;
}
function fail(int $code, string $msg): never { out($code, ['error' => $msg]); }
function rid(int $n = 16): string { return rtrim(strtr(base64_encode(random_bytes($n)), '+/', '-_'), '='); }
function h(string $s): string { return hash('sha256', $s); }
function q(PDO $db, string $sql, array $p = []): PDOStatement { $s = $db->prepare($sql); $s->execute($p); return $s; }
function str(array $d, string $k, int $max = 200, string $re = '/^[A-Za-z0-9_\-]+$/'): string {
    $v = $d[$k] ?? null;
    if (!is_string($v) || $v === '' || strlen($v) > $max || !preg_match($re, $v)) fail(400, "Ugyldig felt: $k");
    return $v;
}
function b64field(array $d, string $k, int $max): string {
    return str($d, $k, $max, '/^[A-Za-z0-9+\/=_\-.:]+$/');
}

// ---------- CORS (bare tillatte opprinnelser; ingen informasjonskapsler brukes) ----------
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$host = $_SERVER['HTTP_HOST'] ?? '';
if ($origin !== '') {
    $same = parse_url($origin, PHP_URL_HOST) . (parse_url($origin, PHP_URL_PORT) ? ':' . parse_url($origin, PHP_URL_PORT) : '') === $host;
    if ($same || in_array($origin, $ORIGINS, true)) {
        header("Access-Control-Allow-Origin: $origin");
        header('Vary: Origin');
        header('Access-Control-Allow-Headers: Content-Type, X-PB-Token');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
        header('Access-Control-Max-Age: 600');
    }
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') { http_response_code(204); exit; }
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

// ---------- Database ----------
if (!is_dir(dirname($DB_PATH))) @mkdir(dirname($DB_PATH), 0700, true);
$db = new PDO('sqlite:' . $DB_PATH, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
$db->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;');
$db->exec('CREATE TABLE IF NOT EXISTS spaces(id TEXT PRIMARY KEY, owner_hash TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 0, epoch INTEGER NOT NULL DEFAULT 1, ct TEXT, created INTEGER NOT NULL, updated INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE, token_hash TEXT UNIQUE NOT NULL, role TEXT NOT NULL, label_ct TEXT, created INTEGER NOT NULL, last_seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invites(code_hash TEXT PRIMARY KEY, space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE, device_id TEXT NOT NULL, role TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS wraps(space_id TEXT NOT NULL REFERENCES spaces(id) ON DELETE CASCADE, device_id TEXT NOT NULL, epoch INTEGER NOT NULL, wrap TEXT NOT NULL, PRIMARY KEY(space_id, device_id));
CREATE TABLE IF NOT EXISTS hits(k TEXT NOT NULL, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS hits_k ON hits(k, at);
CREATE TABLE IF NOT EXISTS config(key TEXT PRIMARY KEY, value TEXT NOT NULL);');
q($db, 'INSERT OR IGNORE INTO config VALUES (?,?)', ['salt', rid(32)]);
$now = time();

// ---------- Enkel ratebegrensning (IP lagres bare som hash, slettes etter 1 time) ----------
function limit(PDO $db, string $scope, int $max, int $window): void {
    global $now;
    $salt = q($db, "SELECT value FROM config WHERE key='salt'")->fetchColumn();
    $k = $scope . ':' . h(($_SERVER['REMOTE_ADDR'] ?? '') . $salt);
    if ((int)q($db, 'SELECT COUNT(*) FROM hits WHERE k=? AND at>?', [$k, $now - $window])->fetchColumn() >= $max) fail(429, 'For mange forespørsler. Prøv igjen litt senere.');
    q($db, 'INSERT INTO hits VALUES (?,?)', [$k, $now]);
}
if (random_int(1, 50) === 1) {
    q($db, 'DELETE FROM hits WHERE at<?', [$now - 3600]);
    q($db, 'DELETE FROM invites WHERE expires<?', [$now]);
    // innpakkede nøkler for enheter som aldri koblet til (utløpt engangskode)
    q($db, 'DELETE FROM wraps WHERE device_id NOT IN (SELECT id FROM devices) AND device_id NOT IN (SELECT device_id FROM invites)');
}
limit($db, 'all', 600, 600);

// ---------- Hvem spør? ----------
function who(PDO $db): array {
    global $now;
    $t = $_SERVER['HTTP_X_PB_TOKEN'] ?? '';
    if (str_starts_with($t, 'o.')) {
        $s = q($db, 'SELECT * FROM spaces WHERE owner_hash=?', [h(substr($t, 2))])->fetch();
        if ($s) return ['kind' => 'owner', 'space' => $s, 'role' => 'edit'];
    } elseif (str_starts_with($t, 'd.')) {
        $d = q($db, 'SELECT * FROM devices WHERE token_hash=?', [h(substr($t, 2))])->fetch();
        if ($d) {
            q($db, 'UPDATE devices SET last_seen=? WHERE id=?', [$now, $d['id']]);
            $s = q($db, 'SELECT * FROM spaces WHERE id=?', [$d['space_id']])->fetch();
            if ($s) return ['kind' => 'device', 'space' => $s, 'device' => $d, 'role' => $d['role']];
        }
    }
    fail(401, 'Ingen tilgang.');
}
function owner(PDO $db): array { $w = who($db); if ($w['kind'] !== 'owner') fail(403, 'Bare brukerens iPad kan gjøre dette.'); return $w; }

$a = $_GET['a'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$data = [];
if ($method === 'POST') {
    $raw = file_get_contents('php://input', false, null, 0, MAX_CT + 100000);
    $data = json_decode($raw ?: '{}', true);
    if (!is_array($data)) fail(400, 'Ugyldig JSON.');
}

// ---------- Planleggerkoblinger (lagres per planleggerkonto) ----------
// Koblingene til brukerne (romnøkler) ligger på serveren under planleggerens konto, så de finnes i alle nettlesere.
// Serveren KAN lese dem: de er kryptert med en serverhemmelighet, ikke med planleggerens passord.
const LINKS_KEY_FILE = '/var/lib/egenstemme/planner-links.key';
function links_key(): string {
    $k = getenv('PB_LINKS_KEY') ?: (is_file(LINKS_KEY_FILE) ? trim((string)file_get_contents(LINKS_KEY_FILE)) : '');
    $raw = base64_decode($k, true);
    if ($raw === false || strlen($raw) !== 32) fail(503, 'Koblingslagring er ikke satt opp på serveren.');
    return $raw;
}
function links_enc(string $plain): string {
    $iv = random_bytes(12); $tag = '';
    $ct = openssl_encrypt($plain, 'aes-256-gcm', links_key(), OPENSSL_RAW_DATA, $iv, $tag, '', 16);
    if ($ct === false) fail(500, 'Kryptering feilet.');
    return base64_encode($iv . $tag . $ct);
}
function links_dec(string $b64): ?string {
    $bin = base64_decode($b64, true);
    if ($bin === false || strlen($bin) < 29) return null;
    $p = openssl_decrypt(substr($bin, 28), 'aes-256-gcm', links_key(), OPENSSL_RAW_DATA, substr($bin, 0, 12), substr($bin, 12, 16));
    return $p === false ? null : $p;
}
// Finner planleggerkontoen ved å spørre kontoserveren med samme innloggingscookie. Ingen egen innlogging her.
function planner_account(): string {
    $cookie = $_SERVER['HTTP_COOKIE'] ?? '';
    if ($cookie === '') fail(401, 'Logg inn som planlegger først.');
    $ch = curl_init('https://egenstemme.no/api/me');
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HTTPHEADER => ['Cookie: ' . $cookie, 'X-Dagsplan: 1', 'Accept: application/json'], CURLOPT_TIMEOUT => 10]);
    $res = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE); curl_close($ch);
    $me = is_string($res) ? json_decode($res, true) : null;
    if ($code !== 200 || !is_array($me) || !is_string($me['username'] ?? null) || $me['username'] === '') fail(401, 'Logg inn som planlegger først.');
    return h('planner:' . strtolower($me['username']));
}
if ($a === 'links' && in_array($method, ['GET', 'POST'], true)) {
    $db->exec('CREATE TABLE IF NOT EXISTS planner_links(account TEXT PRIMARY KEY, ct TEXT NOT NULL, updated INTEGER NOT NULL)');
    $acc = planner_account();
    if ($method === 'GET') {
        $row = q($db, 'SELECT ct FROM planner_links WHERE account=?', [$acc])->fetch();
        if (!$row) out(200, ['links' => null]);
        $plain = links_dec((string)$row['ct']);
        if ($plain === null) fail(500, 'Kunne ikke lese koblingene.');
        out(200, ['links' => json_decode($plain, true) ?: []]);
    }
    $list = $data['links'] ?? null;
    if (!is_array($list) || count($list) > 200) fail(400, 'Ugyldig liste.');
    foreach ($list as $l) { if (!is_array($l) || !is_string($l['spaceId'] ?? null) || strlen($l['spaceId']) > 100) fail(400, 'Ugyldig kobling.'); }
    $ct = links_enc(json_encode($list, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
    q($db, 'INSERT INTO planner_links(account, ct, updated) VALUES (?,?,?) ON CONFLICT(account) DO UPDATE SET ct=excluded.ct, updated=excluded.updated', [$acc, $ct, time()]);
    out(200, ['ok' => true]);
}

// Helse: brukes av appen for å se om serveren finnes
if ($a === 'health') out(200, ['ok' => true, 'service' => 'egenstemme-share', 'version' => 1]);

// Brukerens iPad oppretter et tomt rom (tilfeldig id, ingen konto, ingen navn)
if ($a === 'space' && $method === 'POST') {
    limit($db, 'space', 20, 3600);
    $id = rid(); $owner = rid(32);
    q($db, 'INSERT INTO spaces(id,owner_hash,version,epoch,ct,created,updated) VALUES (?,?,0,1,NULL,?,?)', [$id, h($owner), $now, $now]);
    out(200, ['spaceId' => $id, 'ownerToken' => 'o.' . $owner]);
}

// Hent kryptert kopi
if ($a === 'blob' && $method === 'GET') {
    $w = who($db); $s = $w['space'];
    $res = ['version' => (int)$s['version'], 'epoch' => (int)$s['epoch'], 'ct' => $s['ct'], 'role' => $w['role']];
    if ($w['kind'] === 'device') {
        $wr = q($db, 'SELECT epoch, wrap FROM wraps WHERE space_id=? AND device_id=?', [$s['id'], $w['device']['id']])->fetch();
        $res['wrap'] = $wr ?: null;
        $res['deviceId'] = $w['device']['id'];
    } else {
        $res['devices'] = q($db, 'SELECT id, role, label_ct AS labelCt, created, last_seen AS lastSeen FROM devices WHERE space_id=? ORDER BY created', [$s['id']])->fetchAll();
    }
    out(200, $res);
}

// Lagre kryptert kopi (eier eller hjelper med «Kan redigere»). Optimistisk låsing med versjon.
if ($a === 'blob' && $method === 'POST') {
    $w = who($db); $s = $w['space'];
    if ($w['role'] !== 'edit') fail(403, 'Denne enheten kan bare se.');
    $ct = b64field($data, 'ct', MAX_CT);
    $if = (int)($data['ifVersion'] ?? -1); $epoch = (int)($data['epoch'] ?? 0);
    $db->exec('BEGIN IMMEDIATE');
    $cur = q($db, 'SELECT version, epoch FROM spaces WHERE id=?', [$s['id']])->fetch();
    if ((int)$cur['version'] !== $if || (int)$cur['epoch'] !== $epoch) { $db->exec('ROLLBACK'); out(409, ['error' => 'Kopien er endret av en annen enhet.', 'version' => (int)$cur['version'], 'epoch' => (int)$cur['epoch']]); }
    q($db, 'UPDATE spaces SET ct=?, version=version+1, updated=? WHERE id=?', [$ct, $now, $s['id']]);
    $db->exec('COMMIT');
    out(200, ['version' => $if + 1]);
}

// Lag engangskode. Serveren får bare hash av koden og en nøkkel som er pakket inn med koden.
if ($a === 'invite' && $method === 'POST') {
    $w = owner($db); $s = $w['space'];
    limit($db, 'invite', 30, 3600);
    $role = $data['role'] ?? 'edit'; if (!in_array($role, ROLES, true)) fail(400, 'Ugyldig rolle.');
    $codeHash = str($data, 'codeHash', 64, '/^[a-f0-9]{64}$/');
    $dev = str($data, 'deviceId', 40);
    $wrap = b64field($data, 'wrap', 400);
    $db->exec('BEGIN IMMEDIATE');
    q($db, 'INSERT INTO invites(code_hash,space_id,device_id,role,expires) VALUES (?,?,?,?,?)', [$codeHash, $s['id'], $dev, $role, $now + INVITE_AGE]);
    q($db, 'INSERT OR REPLACE INTO wraps(space_id,device_id,epoch,wrap) VALUES (?,?,?,?)', [$s['id'], $dev, (int)$s['epoch'], $wrap]);
    $db->exec('COMMIT');
    out(200, ['expiresIn' => INVITE_AGE]);
}

// Planleggeren venter på at brukerens iPad har godtatt koden. Gir ingen tilgang og endrer ingenting.
if ($a === 'ready' && $method === 'GET') {
    limit($db, 'ready', 400, 600);
    $codeHash = str(['h' => $_GET['h'] ?? ''], 'h', 64, '/^[a-f0-9]{64}$/');
    $inv = q($db, 'SELECT 1 FROM invites WHERE code_hash=? AND expires>?', [$codeHash, $now])->fetch();
    out(200, ['ready' => (bool)$inv]);
}

// Planleggeren bruker engangskoden (én gang, innen 100 minutter, etter at iPaden har godtatt den)
if ($a === 'join' && $method === 'POST') {
    limit($db, 'join', 20, 600);
    $codeHash = str($data, 'codeHash', 64, '/^[a-f0-9]{64}$/');
    $label = isset($data['labelCt']) ? b64field($data, 'labelCt', 600) : null;
    $db->exec('BEGIN IMMEDIATE');
    $inv = q($db, 'SELECT * FROM invites WHERE code_hash=? AND expires>?', [$codeHash, $now])->fetch();
    if (!$inv) { $db->exec('ROLLBACK'); fail(404, 'Koden er brukt, utløpt eller feil.'); }
    q($db, 'DELETE FROM invites WHERE code_hash=?', [$codeHash]);
    $token = rid(32);
    q($db, 'INSERT INTO devices(id,space_id,token_hash,role,label_ct,created,last_seen) VALUES (?,?,?,?,?,?,?)', [$inv['device_id'], $inv['space_id'], h($token), $inv['role'], $label, $now, $now]);
    $db->exec('COMMIT');
    out(200, ['spaceId' => $inv['space_id'], 'deviceId' => $inv['device_id'], 'role' => $inv['role'], 'token' => 'd.' . $token]);
}

// Endre rettighet for en hjelper-enhet
if ($a === 'role' && $method === 'POST') {
    $w = owner($db);
    $role = $data['role'] ?? ''; if (!in_array($role, ROLES, true)) fail(400, 'Ugyldig rolle.');
    q($db, 'UPDATE devices SET role=? WHERE id=? AND space_id=?', [$role, str($data, 'deviceId', 40), $w['space']['id']]);
    out(200, ['ok' => true]);
}

// Fjern tilgang + bytt nøkkel: ny chiffertekst og nye innpakkede nøkler for de som fortsatt har tilgang
if ($a === 'rotate' && $method === 'POST') {
    $w = owner($db); $s = $w['space'];
    $ct = b64field($data, 'ct', MAX_CT);
    $if = (int)($data['ifVersion'] ?? -1); $epoch = (int)($data['epoch'] ?? 0);
    $wraps = $data['wraps'] ?? []; if (!is_array($wraps)) fail(400, 'Ugyldige nøkler.');
    $db->exec('BEGIN IMMEDIATE');
    $cur = q($db, 'SELECT version, epoch FROM spaces WHERE id=?', [$s['id']])->fetch();
    if ((int)$cur['version'] !== $if || $epoch !== (int)$cur['epoch'] + 1) { $db->exec('ROLLBACK'); out(409, ['error' => 'Kopien er endret.', 'version' => (int)$cur['version'], 'epoch' => (int)$cur['epoch']]); }
    if (isset($data['revoke'])) {
        $rev = str($data, 'revoke', 40);
        q($db, 'DELETE FROM devices WHERE id=? AND space_id=?', [$rev, $s['id']]);
    }
    // ventende engangskoder har gammel nøkkel – de blir ugyldige
    q($db, 'DELETE FROM invites WHERE space_id=?', [$s['id']]);
    q($db, 'DELETE FROM wraps WHERE space_id=?', [$s['id']]);
    $keep = array_column(q($db, 'SELECT id FROM devices WHERE space_id=?', [$s['id']])->fetchAll(), 'id');
    foreach ($wraps as $dev => $wrap) {
        if (!is_string($dev) || !in_array($dev, $keep, true) || !is_string($wrap) || strlen($wrap) > 400) continue;
        q($db, 'INSERT INTO wraps(space_id,device_id,epoch,wrap) VALUES (?,?,?,?)', [$s['id'], $dev, $epoch, $wrap]);
    }
    q($db, 'UPDATE spaces SET ct=?, version=version+1, epoch=?, updated=? WHERE id=?', [$ct, $epoch, $now, $s['id']]);
    $db->exec('COMMIT');
    out(200, ['version' => $if + 1, 'epoch' => $epoch]);
}

// Slå av sikkerhetskopi: sletter rommet og alt som hører til på serveren
if ($a === 'delete' && $method === 'POST') {
    $w = owner($db);
    q($db, 'DELETE FROM spaces WHERE id=?', [$w['space']['id']]);
    out(200, ['ok' => true]);
}

fail(404, 'Ukjent forespørsel.');
