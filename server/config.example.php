<?php
// Kopier til config.php og tilpass (valgfritt). Miljøvariabler PB_SHARE_DB / PB_ALLOWED_ORIGINS går foran.
return [
    // Databasen bør ligge UTENFOR webroten:
    'db' => '/var/lib/egenstemme/egenstemme-share.sqlite',
    // Nettsteder som får bruke API-et (kommaseparert). Samme domene er alltid tillatt.
    'origins' => 'https://remimarents.github.io',
];
