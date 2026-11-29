# Ferdige fraser knyttet til situasjoner (vocab v4). Brukes av tools/vocab/utvid.py.
# Hver situasjon blir en mappe på Hurtigfraser-siden. (id, navn, ordklasse for fargen, mulberry-symbol for mappen, [fraser])

SITUASJONER = [
    ('sit-morgen', 'Morgen', 'verb', 'morning', [
        'God morgen!', 'Jeg vil sove litt til', 'Jeg er trøtt', 'Jeg har sovet godt', 'Jeg har sovet dårlig',
        'Jeg drømte noe rart', 'Jeg vil stå opp nå', 'Jeg vil dusje', 'Jeg vil ha på meg noe annet', 'Hva skal vi gjøre i dag?',
        'Hvem er på jobb i dag?', 'Jeg vil ha frokost', 'Hvilken dag er det i dag?', 'Kan du åpne gardinene?', 'Jeg er klar',
    ]),
    ('sit-maltid', 'Måltid', 'noun', 'dinner', [
        'Jeg er sulten', 'Jeg er mett', 'Hva er det til middag?', 'Det smaker godt', 'Det smaker ikke godt',
        'Jeg vil ha mer, takk', 'Jeg vil ikke ha mer', 'Kan du sende meg saltet?', 'Kan du skjære maten for meg?', 'Maten er for varm',
        'Maten er kald', 'Jeg vil ha noe å drikke', 'Kan jeg få et glass vann?', 'Jeg liker ikke dette', 'Jeg er ferdig å spise',
        'Takk for maten', 'Velbekomme', 'Kan jeg gå fra bordet?',
    ]),
    ('sit-do', 'Do og stell', 'misc', 'toilet', [
        'Jeg må på do', 'Jeg må tisse', 'Jeg må bæsje', 'Jeg trenger hjelp på do', 'Jeg er ferdig på do',
        'Jeg vil være alene på do', 'Jeg trenger ny bleie', 'Jeg har tisset på meg', 'Jeg vil vaske hendene', 'Jeg vil pusse tennene',
        'Vannet er for varmt', 'Vannet er for kaldt', 'Jeg vil bade', 'Kan du lukke døra?', 'Jeg har mensen',
    ]),
    ('sit-kropp', 'Kropp og helse', 'neg', 'doctor_1a', [
        'Jeg har vondt', 'Det gjør vondt her', 'Jeg har vondt i hodet', 'Jeg har vondt i magen', 'Jeg føler meg syk',
        'Jeg er kvalm', 'Jeg er svimmel', 'Jeg fryser', 'Jeg er for varm', 'Jeg får ikke puste',
        'Jeg trenger medisinen min', 'Jeg vil til legen', 'Jeg har slått meg', 'Jeg vil legge meg', 'Jeg føler meg bedre nå',
        'Det klør', 'Jeg har ikke vondt lenger',
    ]),
    ('sit-folelser', 'Følelser', 'adj', 'happy_man', [
        'Jeg er glad', 'Jeg er lei meg', 'Jeg er sint', 'Jeg er redd', 'Jeg er bekymret',
        'Jeg kjeder meg', 'Jeg trenger en pause', 'Jeg vil være alene', 'Jeg vil ha en klem', 'Kan du sitte hos meg?',
        'Det er for mye lyd', 'Det er for mange folk her', 'Jeg vil gå herfra', 'Jeg vil ikke snakke om det', 'Jeg vil snakke om noe',
        'Jeg savner deg', 'Jeg er glad i deg', 'Jeg er stolt av meg selv',
    ]),
    ('sit-hjelp', 'Hjelp og beskjeder', 'neg', 'help_,_to', [
        'Kan du hjelpe meg?', 'Jeg klarer det selv', 'Vent på meg', 'Jeg er ikke ferdig', 'Stopp, det liker jeg ikke',
        'Det var ikke meg', 'Jeg har mistet noe', 'Jeg finner ikke', 'Noe er ødelagt', 'Jeg trenger nettbrettet mitt',
        'Gi meg tid til å svare', 'Jeg har noe å si', 'Hør på meg', 'Spør meg i stedet', 'Jeg vil ringe noen',
        'Jeg vil ha en voksen', 'Ikke rør meg',
    ]),
    ('sit-samtale', 'Prate sammen', 'social', 'talk_1_,_to', [
        'Hvordan har du det?', 'Jeg har det bra', 'Jeg har det ikke så bra', 'Hva har du gjort i dag?', 'Hva skal du gjøre i helgen?',
        'Fortell mer', 'Det visste jeg ikke', 'Så morsomt', 'Så kjedelig', 'Jeg er enig',
        'Jeg er ikke enig', 'Kan du si det på en annen måte?', 'Jeg mente noe annet', 'Vi snakkes senere', 'Det var hyggelig å se deg',
        'Hva heter du?', 'Jeg heter',
    ]),
    ('sit-lek', 'Lek og fritid', 'verb', 'play_,_to', [
        'Vil du leke med meg?', 'Hva skal vi leke?', 'Det er min tur', 'Det er din tur', 'Kan jeg være med?',
        'Jeg vil spille', 'Jeg vil se på TV', 'Jeg vil høre på musikk', 'Skru opp lyden', 'Skru ned lyden',
        'Jeg vil gå ut', 'Jeg vil gå en tur', 'Jeg vil ha nettbrettet', 'En gang til!', 'Jeg vant!',
        'Jeg vil ikke leke mer', 'Det var gøy',
    ]),
    ('sit-skole', 'Skole og jobb', 'noun', 'school', [
        'Jeg forstår ikke oppgaven', 'Kan du vise meg?', 'Jeg er ferdig med oppgaven', 'Jeg trenger mer tid', 'Dette er for vanskelig',
        'Dette er for lett', 'Kan jeg få en pause?', 'Når er det friminutt?', 'Jeg vil jobbe alene', 'Jeg vil jobbe sammen med noen',
        'Jeg har glemt boka', 'Hva skal vi gjøre nå?', 'Hva skal vi gjøre etterpå?', 'Jeg vil vise deg noe', 'Når er det fri?',
    ]),
    ('sit-ute', 'Ute og på tur', 'noun', 'walk_,_to', [
        'Hvor skal vi?', 'Når kommer vi fram?', 'Er vi snart framme?', 'Jeg vil hjem', 'Jeg er sliten i beina',
        'Kan vi ta en pause?', 'Jeg vil sitte', 'Det regner', 'Jeg fryser', 'Jeg vil ha på jakka',
        'Se der!', 'Hva er det?', 'Kan vi gå den veien?', 'Jeg vil kjøre bil', 'Jeg vil ta bussen',
        'Vent på meg',
    ]),
    ('sit-butikk', 'Butikk og kafé', 'noun', 'shop', [
        'Jeg vil kjøpe dette', 'Hva koster det?', 'Jeg vil betale', 'Kan jeg få en pose?', 'Jeg vil se på klær',
        'Jeg vil ha en kaffe', 'Jeg vil ha en is', 'Har dere toalett?', 'Kan jeg få menyen?', 'Jeg vil bestille',
        'Jeg vil ha det samme', 'Kan vi sitte her?', 'Jeg har allergi', 'Takk, det var alt', 'Jeg har ikke penger',
    ]),
    ('sit-kveld', 'Kveld og natt', 'verb', 'night', [
        'Jeg er trøtt', 'Jeg vil legge meg', 'Jeg vil ikke legge meg enda', 'Kan du lese for meg?', 'Kan du la lyset være på?',
        'Slå av lyset', 'Jeg får ikke sove', 'Jeg hadde mareritt', 'Jeg er redd i mørket', 'Kan du komme?',
        'Jeg vil ha dyna mi', 'Jeg vil ha bamsen min', 'Det er for varmt', 'God natt', 'Sov godt',
    ]),
    ('sit-folk', 'Folk jeg kjenner', 'person', 'family', [
        'Jeg vil ringe mamma', 'Jeg vil ringe pappa', 'Når kommer mamma?', 'Når kommer pappa?', 'Jeg vil besøke familien',
        'Jeg savner familien min', 'Hvem kommer i dag?', 'Hvem er det?', 'Jeg vil snakke med vennen min', 'Kan vennen min komme hit?',
        'Hils fra meg', 'Jeg liker deg', 'Jeg vil ikke være sammen med henne', 'Jeg vil ikke være sammen med ham', 'Jeg vil være med deg',
    ]),
    ('sit-planer', 'Planer og tid', 'adv', 'calendar', [
        'Hva skjer i dag?', 'Hva skjer i morgen?', 'Hva skal vi gjøre nå?', 'Når skal vi gå?', 'Hvor lenge er det igjen?',
        'Jeg vil ikke vente', 'Jeg gleder meg', 'Jeg gruer meg', 'Hvorfor ble planen endret?', 'Jeg vil vite hva som skjer',
        'Kan vi gjøre det senere?', 'Kan vi gjøre det nå?', 'Hvilken dag er det i morgen?', 'Hva er klokka?', 'Jeg vil se dagsplanen',
    ]),
]
