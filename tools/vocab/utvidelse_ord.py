# Nye randord til ordforrådet (vocab v4). Brukes av tools/vocab/utvid.py.
#
# NYE_SIDER: kategori -> liste av (side-id, sidenavn, standard ordklasse, «ord, ord, ...»).
#   En side har plass til 29 ord når kategorien har setningsstarter, ellers 30.
#   «ord|verb» overstyrer ordklassen for ett ord.
# FYLL: eksisterende side -> ord som legges til på ledige plasser bakerst.
# GJOR_OM: kategorier med én side som blir til kategorier med undersider. Den gamle siden blir første underside.

GJOR_OM = {
    'folelser': ('folelser-1', 'Følelser'),
    'klaer': ('klaer-1', 'Klær'),
    'drikke': ('drikke-1', 'Drikke'),
    'transport': ('transport-1', 'Kjøretøy'),
    'fest': ('fest-1', 'Fest og høytid'),
}

FYLL = {
    'folk-personer': 'menneske, folk, dame, herre, besøk, venninne, kompis, klassekamerat, beboer, nabogutt|noun, nabojente|noun, fremmed, publikum, lag, gjeng, gruppe, meg selv|pron, hverandre|pron, kollega|noun, sjefen min|noun, verge|noun',
    'kropp-deler': 'hår, nakke, rumpe',
    'mat-gront': 'hvitløk, purre, rødbete, aubergine, asparges, kålrot, gresskar, ruccola, vårløk, sukkererter',
    'mat-snacks': 'pudding, gelé, karameller, marsipan, sjokolademelk|noun, nøttemiks, ostepop, saltstenger, kanelbolle, skolebolle, wienerbrød, smultring, vaffelkjeks',
    'drikke-1': 'kakao, varm sjokolade, iste, mineralvann, energidrikk, sportsdrikk, appelsinjuice, eplemost, sjokolademelk, kulturmelk, havremelk, termos',
    'hjem-mobler': 'kommode, skrivebord, lenestol, krakk, garderobe, nattbord, madrass, puff',
    'hjem-kjokken': 'kjøkkenbenk, skuff, skap på kjøkkenet, bakebolle, øse, slikkepott, rivjern, sil, kjøkkenrull, folie, matboks, kaffekopp, termokanne',
    'hjem-bad': 'vaskeklut, tørkestativ, klesklype, bøtte, gulvklut, børste, oppvaskmiddel, søppelpose, kurv',
    'steder-hjemme': 'soverom, vaskerom, loft, inngang, terrasse, uteplass, rommet ditt|noun, hjemme hos meg|noun, hjemme hos deg|noun, leiligheten|noun, huset|noun, nabolaget|noun, trappeoppgang, bod',
    'steder-byen': 'sykehjem, tannlegekontor, frisørsalong, legesenter, rådhus, politistasjon, brannstasjon, apoteket|noun, matbutikk, klesbutikk, lekebutikk, bakeri, blomsterbutikk, bokhandel, kiosk, gatekjøkken, fotballbane, idrettshall, treningssenter, zoo, fornøyelsespark, akvarium, marked, parkeringshus',
    'steder-ferie': 'båthavn, brygge, øy, foss, dal, ferie, ferietur, sommerferie, vinterferie, utlandet, Sverige, Danmark, Spania, Syden',
    'transport-1': 'elsparkesykkel, sparkesykkel, rullebrett, barnevogn, sykebil, brannbil, politibil, søppelbil, gravemaskin, minibuss, campingbil',
    'skole-skole': 'linjal, fargeblyant, tusj, kritt, spisser, pennal, mappe, ark, skolesekk, timeplan',
    'skole-arbeid': 'arbeidsoppgave, oppgave, ferdig med jobben, vakt, turnus, uniform, skrive under, arbeidsdag, fridag, sykemeldt, ferie fra jobben, jobbe|verb, kantine',
    'akt-lek': 'dukke, dukkehus, lekebil, togbane, sandkasse, husker, huske|verb, kladd, sisten, boksen går, hoppetau, strikk, hula hoop, kritt på asfalten, vannpistol',
    'akt-musikk': 'fløyte, trompet, saksofon, xylofon, keyboard, mikrofon, korps, kor, sang, plate, høyttaler, rytme, klappe|verb, spille instrument|verb, synge sammen|verb, karaoke',
    'akt-sport': 'håndball, volleyball, ishockey, bandy, golf, bordtennis, badminton, langrenn, slalåm, snowboard, sykkeltur, padle, kajakk, kano, seile, rulleskøyter, kampsport, boksing, turn',
    'akt-skjerm': 'app, spill på nettbrettet, YouTube, Netflix, serie, tegnefilm, podkast, lydbok, video, lade nettbrettet|verb, passord, skjerm, tastatur, mus til pc, lyd',
    'dyr-kjaele': 'hane, kylling (dyr), kalv, føll, lam, kje, valp, kattunge, akvariefisk, gullfisk, papegøye, undulat, skilpadde, rotte, okse',
    'dyr-ville': 'grevling, gaupe, jerv, rein, villsvin, flaggermus, frosk, padde, slange, øgle, kenguru, koala, panda, nesehorn, flodhest, kamel, struts, gorilla, gepard, hvalross, oter, bever, piggsvin, muldvarp, vaskebjørn, panter',
    'dyr-smakryp': 'humle, gresshoppe, øyenstikker, flått, skolopender, sølvkre, tusenbein, larve, bille, kakerlakk, møll, vepsebol, maurtue, edderkoppnett, meitemark, blekksprut, krabbe, hummer',
    'natur-vaer': 'hagl, sludd, skyet, overskyet, sol og varme, frost, is, istapp, solnedgang, soloppgang, værmelding',
    'natur-natur': 'tre, gran, furu, bjørk, eik, rogn, lyng, mose, tulipan, løvetann, solsikke, kaktus, blåveis, hvitveis, sopp i skogen, gren, rot, kvist',
    'tid-klokke': 'klokka, halv time, kvarter, i kveld, i natt, i morges, om litt, med en gang, senere, før, først, sist, til slutt, lenge, kort tid, hele dagen, hver dag, timeplan for dagen, klokkeslett, tidspunkt, alarm',
    'tid-maaned': 'vår, årstid, i år, neste år, i fjor, ferietid, skoleår, halvår',
    'tall-tall': 'tretten, fjorten, femten, seksten, sytten, atten, nitten, tretti, førti, seksti, sytti',
    'tall-farger': 'turkis, beige, mørk, lys, fargerik, mønstret',
    'tall-former': 'stjerne (form), hjerte (form), kule, terning (form), linje, prikk, rute, stripe, firkantet, rund, spiss, flat',
    'besk-storrelse': 'kjempestor, bitteliten, liten bit, halvfull, nok av, ekstra, mindre, større, mest, minst, flest, få, alt, ingenting',
    'besk-retning': 'innenfor, utenfor, bortenfor, gjennom, langs, mot, forbi, hit, dit, overalt, et annet sted|adv',
    'kropp-stell': 'neglesaks, hårbørste, kam, hårstrikk, leppepomade, solkrem, plaster på|noun, bind og tampong|noun',
}

NYE_SIDER = {
    'folk': [
        ('folk-familie2', 'Mer familie', 'noun',
         'fetter, kusine, nevø, niese, svoger, svigerinne, svigermor, svigerfar, stemor, stefar, stebror, stesøster, halvbror, halvsøster, '
         'oldemor, oldefar, tvilling, ektemann, kone, samboer, besteforeldre, søsken, barnebarn, mormor, morfar, farmor, farfar, fosterforeldre, støttekontakt'),
        ('folk-yrker2', 'Flere yrker', 'noun',
         'dommer, advokat, prest, rørlegger, elektriker, maler, gartner, fisker, soldat, journalist, fotograf, skuespiller, sanger, forfatter, '
         'bibliotekar, rektor, miljøterapeut, vernepleier, helsefagarbeider, logoped, psykolog, jordmor, veterinær, bussjåfør, servitør, baker, ingeniør, forsker, astronaut'),
        ('folk-kjente', 'Konger og eventyr', 'noun',
         'konge, dronning, prins, prinsesse, ridder, trollmann, heks, troll, nisse, spøkelse, monster, superhelt, pirat, cowboy, indianer, robot, romvesen, engel, drage, enhjørning, havfrue, dverg, kjempe, alv, vampyr, zombie, fe, eventyr, tryllestav'),
    ],
    'folelser': [
        ('folelser-2', 'Flere følelser', 'adj',
         'lykkelig, skuffet, frustrert, irritert, bekymret, engstelig, stresset, urolig, opprørt, sjenert, modig, takknemlig, rørt, utålmodig, '
         'lettet, sur, gretten, rastløs, trøtt, utslitt, opplagt, avslappet, elsket, alene, misunnelig, fortvilet, hjelpeløs, glad i deg|social, rar i kroppen'),
        ('folelser-3', 'Vise og si følelser', 'verb',
         'glede|noun, sorg|noun, sinne|noun, frykt|noun, kjærlighet|noun, elske, hate, savne, trøste, klemme, kose, kysse, grue seg, glede seg, '
         'krangle, tilgi, være venner, bli sint, bli lei seg, roe seg ned, puste rolig, telle til ti, trenger en pause|noun, vil være alene|noun, '
         'vil ha noen hos meg|noun, ta en pause, få en klem, si fra, bli redd'),
    ],
    'kropp': [
        ('kropp-deler2', 'Flere kroppsdeler', 'noun',
         'panne, kinn, hake, lepper, øyenbryn, øyevipper, navle, lår, legg, ankel, hæl, håndledd, tommel, negl, ribbein, skjelett, blod, '
         'muskel, tarm, nyre, blære, lunge, stemme, pust, penis, vagina, rompehull, tiss, bæsj'),
        ('kropp-helse2', 'Mer om helse', 'noun',
         'vondt i øret, vondt i foten, vondt i armen, vondt i brystet, vondt i kneet, menstruasjon, svett, fryser|adj, kramper, anfall, epilepsi, '
         'astma, får ikke puste, migrene, brukket, forstuet, skadet, falt, brannsår, bitt, myggstikk, hikke, nyse|verb, tett nese, infeksjon, '
         'diabetes, blodsukker, vaksine, sovner ikke'),
        ('kropp-behandling', 'Hos legen', 'noun',
         'undersøkelse, legetime, operasjon, bandasje, gips, salve, øyedråper, nesespray, inhalator, sonde, oksygen, stetoskop, venterom, '
         'tannregulering, bedøvelse, smertestillende, antibiotika, vitaminer, legevakt, fysioterapi, bruke rullator|verb, rullator, '
         'hjertestarter, førstehjelp, puste inn|verb, puste ut|verb, gape|verb, ligge stille|verb, vekt'),
    ],
    'samtale': [
        ('samtale-svar', 'Korte svar', 'social',
         'ja, gjerne, nei, ikke nå, kanskje senere, det er greit, det går bra, ikke noe problem, selvfølgelig, absolutt, nettopp, akkurat, '
         'det vet jeg, det husker jeg ikke, jeg tror det, jeg tror ikke det, samme for meg, vent, fortsett, en gang til, tusen takk, bare hyggelig, '
         'beklager, oi, wow, æsj, au, hurra, hysj'),
        ('samtale-prat', 'Småprat', 'social',
         'hvordan har du det, hva gjør du, hva har du gjort i dag, hva skal du gjøre, hvordan var det, hva heter du, jeg heter, hvor bor du, '
         'jeg bor, hvor gammel er du, hva liker du, fortell mer, det var gøy, det var kjedelig, ha en fin dag, god helg, '
         'sov godt, vi snakkes, ses i morgen, lenge siden, kos deg, lykke til, god bedring, velbekomme, takk for maten, skål, du er snill, jeg er glad i deg'),
        ('samtale-meninger2', 'Mene og velge', 'social',
         'jeg vil heller, jeg velger, den ene, den andre, begge, ingen av dem, best, verst, favoritt, liker best, liker ikke så godt, '
         'det er urettferdig, det er rettferdig, det er min tur, din tur, sammen, alene, mitt, ditt, sant, usant, lyver, tuller, '
         'mener det, bestemme selv, la meg prøve, jeg klarer det selv, kan vi bytte'),
    ],
    'flere': [
        ('flere-verb4', 'Verb: hjemme og ute', 'verb',
         'bo, flytte, besøke, reise, kjøpe, betale, selge, låne, leie, bestille, vinne, tape, møte, følge, gå ut, gå inn, komme hjem, dra hjem, '
         'dra på tur, ta bussen, sove over, stå i kø, vente på tur, lete, rote, ødelegge, fikse, reparere, male'),
        ('flere-verb5', 'Verb: kropp og bevegelse', 'verb',
         'gå, krype, rulle, snu, sette seg, legge seg, reise seg, strekke, bøye, hoppe over, falle, snuble, sparke, slå, dytte, trekke, riste, '
         'vinke, peke, ta, gripe, klø, kile, stryke, puste, gjespe, hoste|verb, svette, fryse'),
        ('flere-verb6', 'Verb: hverdag 2', 'verb',
         'begynne, slutte, fortsette, bli, skje, trenge, ville, måtte, skulle, kunne, burde, få lov, tørre, orke, rekke, klare, mislykkes, '
         'jobbe, studere, øve, planlegge, ordne, passe på, ta vare på, dele, låne bort, gi tilbake, vaske opp, ta oppvasken'),
        ('flere-verb7', 'Verb: si og tenke 2', 'verb',
         'fortelle, forklare, spørre om, mene, tro, lure på, drømme, la være, bry seg, gidde, angre, love, lyve, skryte, klage, takke, '
         'hilse, invitere, ringe til, sende, chatte, tulle, erte, skjelle, be om, nekte, godta, si nei, si ja'),
        ('flere-smaord2', 'Flere småord', 'adv',
         'ikke enda, allerede, ennå, nesten, kanskje, heller, egentlig, sikkert|adv, sammen|adv, selv, så, da, når|adv, mens, etter at, før|prep, siden, derfor, '
         'likevel, ganske, altfor, ikke så, hvordan|q, hvor lenge|q, hvor langt|q, hva slags|q, hvem sin|q, hvilken|q, som'),
        ('flere-pron2', 'Flere pronomen', 'pron',
         'man, en annen, andre, noe, noen andre, alle sammen, hver, hvert, sin, sitt, sine, mine, dine, våre, mitt, ditt, vårt, '
         'hverandre, seg, selv, begge, ingenting, alt, noen få, den der, det der, de der, denne her, dette her'),
    ],
    'mat': [
        ('mat-palegg', 'Pålegg og frokost 2', 'noun',
         'brunost, smøreost, makrell i tomat, tunfisk, kokt egg, speilegg, eggerøre, agurkskive, tomatskive, paprikaskive, majones, '
         'remulade, ketchup, sennep, banan på brødet|noun, hamburgerrygg, kalkun, spekepølse, laks på brødet|noun, rekesalat, hummus, '
         'cornflakes, havregryn, knekkebrød med ost|noun, grovbrød, loff, baguette, croissant, pita'),
        ('mat-middag2', 'Middag 2', 'noun',
         'fiskekaker, fiskeboller, fiskegrateng, torsk, sei, makrell, pinnekjøtt, ribbe, kotelett, biff, karbonader, kjøttboller, '
         'kyllingfilet, grillpølse, wienerpølse, burrito, wraps, kebab, sushi, gryterett, chili con carne, tomatsuppe, grønnsakssuppe, '
         'pai, quiche, ovnsbakte grønnsaker, stekte poteter, kokte poteter, risgrøt'),
        ('mat-bakst', 'Bakst og dessert', 'noun',
         'brownies, cupcake, bløtkake, kringle, sjokoladekjeks, havrekjeks, pepperkake, lefse, lompe, sveler, pannekake med syltetøy, '
         'vaniljesaus, kremfløte, iskake, fruktsalat, sjokoladepudding, karamellpudding, riskrem, trollkrem, eplekake, gulrotkake, '
         'sukker, mel, gjær, kakao (pulver), kanel, vanilje, strøssel, glasur'),
        ('mat-smak', 'Smak og matlaging', 'adj',
         'godt, vondt (smak)|adj, salt|noun, pepper|noun, krydder|noun, olje|noun, eddik|noun, sterkt, mildt, bittert, kaldt (mat)|adj, varmt (mat)|adj, '
         'lunkent, sprøtt, seigt, mykt, brent, rå, kokt, stekt, grillet, frossen, fersk, sulten igjen, smake på|verb, koke|verb, steke|verb, '
         'varme opp|verb, røre|verb, skrelle|verb'),
        ('mat-steder', 'Måltider og spisested', 'noun',
         'frokostbord, lunsjpause, kantine (mat), takeaway, matlevering, buffet, meny, bestille mat|verb, regning, grill, piknik, nistepakke, '
         'grillmat, festmat, kos på fredag, fredagstaco, lørdagsgodt, søndagsmiddag, sitte til bords|verb, rekke meg|verb, sende|verb, '
         'mer mat, ferdig å spise, allergi mot|noun, glutenfri|adj, laktosefri|adj, vegetar|noun, halal|adj, ikke svin|adj'),
    ],
    'drikke': [
        ('drikke-2', 'Drikke 2', 'noun',
         'varm drikke, kald drikke, lunken, med is|adj, uten is|adj, med sukker|adj, uten sukker|adj, sukkerfri|adj, '
         'cola, solo, sprite, farris, pepsi max, kakaomelk, lettmelk, helmelk, skummet melk, fløte, kaffe med melk, latte, '
         'cappuccino, urtete, nyponte, eplesaft, solbærtoddy, alkohol, øl, vin, alkoholfri|adj'),
    ],
    'klaer': [
        ('klaer-2', 'Tilbehør og pynt', 'noun',
         'shorts, olabukse, joggebukse, tights, hettegenser, fleece, ullundertøy, vest, cardigan, bluse, topp, regnbukse, dresskjole, '
         'parkdress, ulllue, pannebånd, solbriller, paraply, lommebok, ryggsekk, armbånd, halskjede, øredobber, ring, slips, sløyfe, '
         'joggesko, sandaler, gummistøvler'),
        ('klaer-3', 'Kle seg', 'verb',
         'kle seg, skifte, ta på seg, ta av seg, kneppe, knappe opp, dra opp glidelåsen, knyte, knyte skoene, ta på skoene, ta av skoene, '
         'henge opp, brette, for stor|adj, for liten|adj, for varm|adj, for kald|adj, passer, klør|adj, våt (klær)|adj, '
         'glidelås|noun, knapp|noun, lomme|noun, hette|noun, lisse|noun, borrelås|noun, ermer|noun, krage|noun, størrelse|noun'),
    ],
    'hjemme': [
        ('hjem-ting', 'Ting og utstyr', 'noun',
         'lader, batteri, ledning, stikkontakt, lommelykt, stearinlys, fyrstikker, saks (hjemme), tape, hyssing, plastpose, papirpose, '
         'eske, pakke, brev, avis, blad, ukeblad, mynter, kort, bankkort, nøkkelring, klokke på veggen, vekkerklokke, '
         'kalender på veggen, røykvarsler, brannslukker, verktøykasse'),
        ('hjem-gjore', 'Gjøremål hjemme', 'verb',
         're opp sengen, skifte på sengen, vanne blomstene, lufte, ta ut søppelet, sortere søppel, tørke støv, vaske gulvet, '
         'rydde rommet, henge opp klær, legge sammen klær, sette på vaskemaskinen, tømme oppvaskmaskinen, dekke av bordet, '
         'lage kaffe, lage te, smøre mat, ringe på|verb, låse døra, låse opp, slå på lyset, slå av lyset, skru på tv-en, '
         'ta imot besøk, hente posten, gå med hunden, mate katten, handle mat, betale regninger'),
        ('hjem-rom', 'Rom og hus', 'noun',
         'vegg, gulv, tak, hjørne, gang (hjemme), dørklokke, postkasse, gjerde, port, plen, hekk, blomsterbed, drivhus, grill (hage), '
         'hagemøbler, hengekøye, sandkasse (hage), snøskuffe, rake, gressklipper, hageslange, trillebår, sykkelstativ, utelys, '
         'markise, peis, ved, radiator, varmepumpe'),
    ],
    'steder': [
        ('steder-tjenester', 'Steder for hjelp', 'noun',
         'NAV, kommunen, helsestasjon, fastlege, sykehuset (avdeling)|noun, avdeling, akuttmottak, rehabilitering, institusjon, '
         'botilbud, dagtilbud, aktivitetshus, fritidsklubb, ungdomsklubb, menighetshus, moské, synagoge, tempel, kirkegård, '
         'gravplass, skolegården, idrettsplass, badestrand, svømmebasseng, skøytebane, skibakke, lysløype, sykkelsti, gangvei'),
        ('steder-ord', 'Om steder', 'noun',
         'by, bygd, land, verden, Norge, Oslo, Bergen, Trondheim, Stavanger, Tromsø, sentrum, adresse, gata mi, nærme|adj, langt unna|adj, '
         'kart over|noun, vei hjem, rundtur, utflukt, retning, nord, sør, øst, vest, landet, fylke, hjemsted, nabo-by|noun, bygning'),
    ],
    'transport': [
        ('transport-2', 'På tur', 'noun',
         'busskort, togbillett, reisekort, rutetabell, sete, vindusplass, gangplass, setebelte, bilbelte, rullestolheis, rampe, '
         'perrong, terminal, gate (flyplass), bagasje, håndbagasje, sikkerhetskontroll, forsinket|adj, i rute|adj, innstilt|adj, '
         'gå av|verb, gå på|verb, stoppe|verb, bytte buss|verb, kjøre fort|verb, kjøre sakte|verb, trafikk, kø, rundkjøring'),
        ('transport-3', 'Trafikk', 'noun',
         'lyskryss, fotgjengerovergang, fortau, rødt lys, grønt lys, gult lys, skilt, sykkelfelt, motorvei, tunnel, bensin, lading, '
         'elbil, verksted (bil), dekk, ratt, bremse, blinklys, førerkort, refleks, sykkelhjelm, ulykke, tute|verb, rygge|verb, '
         'parkere|verb, kjøre seg vill|verb, trafikklys, fartsdump, vikeplikt'),
    ],
    'skole': [
        ('skole-fag', 'Fag og læring', 'noun',
         'norsk, engelsk, naturfag, samfunnsfag, kunst og håndverk, mat og helse, KRLE, historie, geografi, lesing, regning, skriving, '
         'prøve, test, karakter, læreplan, prosjekt, gruppearbeid, presentasjon, eksamen, leksehjelp, skolebuss, skoletur, '
         'foreldremøte, utviklingssamtale, elev, medelev, spesialpedagog, assistent på skolen|noun'),
        ('skole-gjore', 'Gjøre på skolen', 'verb',
         'rekke opp hånda, svare på spørsmål, jobbe alene, jobbe sammen, gå ut i friminuttet, spise matpakken, pakke sekken, ta frem boka, '
         'åpne boka, lukke boka, slå opp, regne, stave, skrive navnet mitt, lese høyt, lytte til læreren, være stille, få hjelp, '
         'trenger pause, ferdig med oppgaven, ikke forstå oppgaven, levere, kopiere, skrive ut, logge på, logge av, øve på|verb, pugge, tegne en tegning'),
    ],
    'aktiviteter': [
        ('akt-hobby', 'Hobby og fritid', 'noun',
         'hobby, fritid, kurs, trening (fritid), klubb, speider, korps (fritid), menighet, ungdomsklubben|noun, kino-tur, konsert-tur, '
         'museumsbesøk, svømming, ridning, fisketur, bærtur, soppetur, telttur, hyttetur, skitur, aketur, båttur, togtur, flytur, '
         'grilling, piknik ute, bading, soling, hagebruk'),
        ('akt-handverk', 'Lage ting', 'verb',
         'sy, hekle, brodere, veve, snekre, spikke, lage smykker, lage perler, bake kake, lage pizza, lage vafler, lime sammen, klippe ut, '
         'brette papir, male bilde, fargelegge, bygge lego, bygge hytte, lage snømann, lage sandslott, plante, så frø, høste, '
         'plukke bær, plukke blomster, samle på, ta bilder, filme, redigere video'),
        ('akt-spill', 'Spill og konkurranse', 'noun',
         'spillbrett, brikke, kortstokk, ludo, yatzy, sjakk, dam, bingo, memory, uno, quiz, gjettelek, rebus, kryssord, sudoku, '
         'Minecraft, Roblox, Mario, Fortnite, FIFA, konsoll, kontroller, nivå, poeng, vinner, taper, uavgjort, runde, lag (spill)'),
    ],
    'dyr': [
        ('dyr-fugler', 'Fugler og sjødyr', 'noun',
         'kråke, skjære, måke, spurv, kjøttmeis, blåmeis, due, svane, gås, stork, hakkespett, rødstrupe, ravn, papegøye (vill)|noun, flamingo, påfugl, '
         'fisk (dyr), torsk (dyr), laks (dyr), ørret, maneter, sjøstjerne, kråkebolle, blåskjell, reke (dyr), korall, rokke, oter (sjø)|noun, sjøløve'),
        ('dyr-ord', 'Om dyr', 'noun',
         'pels, fjær, vinger, nebb, hale, pote, klo, hov, horn, gevir, snute, finne, skjell, egg (fugl), reir, hule, bur, stall, fjøs, '
         'hundehus, kattesand, dyrefôr, bånd, halsbånd, mate|verb, klappe dyret|verb, gå tur med hunden|verb, ri på hesten|verb, bjeffe|verb'),
    ],
    'natur': [
        ('natur-sted', 'Landskap og årstid', 'noun',
         'landskap, mark, eng, åker, myr, bekk, vann (innsjø), fjord, kyst, bølge, tidevann, isbre, vulkan, ørken, jungel, regnskog, '
         'hule, klippe, topp, bakke, ås, dal (natur), høstblader, snøfnugg, vårblomster, sommervarme, mørketid, midnattssol, nordlys'),
        ('natur-gjore', 'Ute i naturen', 'verb',
         'gå i skogen, plukke, klatre i trær, kaste stein, bade i sjøen, fiske, ro, ake, gå på ski, gå på skøyter, lage bål, grille, '
         'telte, se på stjernene, høre fuglene, mate fuglene, samle kongler, hoppe i sølepytter, kaste snøball, lage snøengel, '
         'sitte i solen, finne skygge, gå seg bort, sølepytt|noun, snøball|noun, ryggsekk på tur|noun, matpakke på tur|noun, kompass|noun, tursti|noun'),
    ],
    'tid': [
        ('tid-ord', 'Tidsord', 'adv',
         'om morgenen, om kvelden, om natten, på dagen, i helgen, på mandag, på fredag, til helgen, neste gang, forrige gang, '
         'for lenge siden, for en stund siden, om en time, om fem minutter, om en uke, fra nå av, hele tiden, av og til, sjelden, '
         'vanligvis, plutselig, endelig, akkurat nå, tidligere, seinere|adv, i tide, for sent, for tidlig, i påsken'),
        ('tid-hendelser', 'Dagsrytme', 'noun',
         'leggetid, sengetid, kveldsstell, morgenstell, frokosttid, lunsjtid, middagstid, kveldsmatstid, hviletid, utetid, skjermtid, '
         'fritid, ferie, helligdag, fridag, vaktbytte, morgenmøte, timen min, avtale, plan, dagsplan, ukeplan, endring i planen, '
         'avlyst, utsatt, flyttet, ny plan, vente på, nedtelling'),
    ],
    'tall': [
        ('tall-penger', 'Penger og mengde', 'noun',
         'penger, krone, kroner, lommepenger, pris, billig|adj, dyr (pris)|adj, gratis|adj, spare|verb, bruke penger|verb, betale med kort|verb, '
         'Vipps, kvittering, rabatt, tusen, million, første, andre, tredje, fjerde, femte, siste, dobbel, halvparten, kvart, '
         'pluss, minus, ganger, delt på, er lik'),
    ],
    'fest': [
        ('fest-2', 'Fest 2', 'noun',
         'bursdagsfest, bursdagskake, lys på kaken, pynt, girlander, hatt, maske, kostyme, utkledning, halloween, knask eller knep, '
         'adventskalender, advent, julaften, juleferie, julegave, julemat, ribbe (jul)|noun, lucia, sankthans, konfirmasjon, dåp, '
         'begravelse, minnestund, jubileum, overraskelse, sang for meg|noun, synge bursdagssang|verb, pakke opp|verb'),
    ],
    'beskriv': [
        ('besk-egenskap2', 'Flere egenskaper', 'adj',
         'snill, slem, morsom, kjip, hyggelig, sint (person), grei, ekkel, deilig, nydelig, søt (pen), kul, tøff, rolig (person), '
         'vill, stille (person), flink, smart, dum, lat, sterk (kraft), svak, frisk, syk (person), sliten (person), glatt (overflate), '
         'klissete, varm (ting), kald (ting)'),
        ('besk-sans', 'Sanser og tilstand', 'adj',
         'bråkete, høylytt, lavt, lys (ting)|adj, mørkt, blankt, skinnende, luktet godt, luktet vondt, stinker, frisk luft, kvalmende, '
         'trangt, romslig, behagelig, ubehagelig, sikker, usikker, åpen, lukket, ødelagt, hel, i stykker, løs, fast, våt og kald, '
         'tørt, vått, tett'),
        ('besk-sammenlign', 'Sammenligne', 'adj',
         'lik, ulik, samme, annerledes, likt, forskjellig, bedre, verre, best|adj, verst|adj, større enn, mindre enn, like stor som, '
         'mer enn, mindre enn (mengde), først (rekke), sist (rekke), i midten, nummer en, ny igjen, gammel og slitt, ekte, falsk, '
         'riktig svar, feil svar, normal, spesiell, vanlig, uvanlig'),
    ],
}

# Sider for ord som ikke fikk plass på de eksisterende sidene
NYE_SIDER['steder'] += [
    ('steder-butikker', 'Butikker og reisemål', 'noun',
     'matbutikk, klesbutikk, lekebutikk, bakeri, blomsterbutikk, bokhandel, kiosk, gatekjøkken, fotballbane, idrettshall, '
     'treningssenter, dyrepark, fornøyelsespark, akvarium, marked, parkeringshus, vinterferie, utlandet, Sverige, Danmark, Spania, Syden'),
]
NYE_SIDER['transport'] += [
    ('transport-4', 'Store kjøretøy', 'noun', 'brannbil, politibil, søppelbil, gravemaskin, minibuss, campingbil, varebil, tankbil, kranbil, hurtigbåt, seilbåt, robåt, ubåt, romskip, rakett, gondol, taubane, skiheis'),
]
NYE_SIDER['aktiviteter'] += [
    ('akt-lek2', 'Mer lek og sport', 'noun', 'strikk, hula hoop, kritt på asfalten, vannpistol, seile|verb, rulleskøyter, kampsport, boksing, turn, dans, ballett, friidrett, sjonglere|verb, drage (leke), frisbee, stylter, ballbinge, karusell, berg-og-dal-bane, hoppeslott'),
]
NYE_SIDER['dyr'] += [
    ('dyr-verden', 'Dyr i verden', 'noun', 'frosk, padde, slange, øgle, kenguru, koala, panda, nesehorn, flodhest, kamel, struts, gorilla, gepard, hvalross, oter, bever, piggsvin, muldvarp, vaskebjørn, panter, leopard, sjimpanse, lama, dinosaur, mammut'),
]
NYE_SIDER['kropp'] += [
    ('kropp-stell2', 'Mer stell', 'noun', 'leppepomade, solkrem, bind, tampong, sminke, parfyme, barberhøvel, hårføner, hårgelé, bomullspinne, våtservietter, neglelakk, fotkrem, håndkrem, munnskyll, tanntråd, dusjsåpe, badekåpe, kosedyr|noun, stellebord'),
]
