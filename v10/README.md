# GOPs Rally 0.10: uusi ulkoasu, moottoriäänet ja rata joka autolle

0.9 (kuvaus: [v09/README.md](../v09/README.md)) ja sen päälle tarkempi piirto, omat moottoriäänet kaikille autoille, kaksi uutta rataa ja vanhojen ratojen uudet kallistukset. Ajomalli ja autojen luvut ovat tavulleen 0.9:n (`tests/same.test.mjs`). Radat muuttuivat, joten tallennusavaimet (`gops.rally10.*`) ja uusintaversiot (11 ja 12) ovat omat.

## Radat ja autot

Kovaa ajavan testikuljettajan (`tests/hard-driver.mjs`, ajolinja reunasta reunaan) paras lentävä kierros eteenpäin, ero radan nopeimpaan:

| Rata | KETTU | SUSI | ILVES | KARHU |
|---|---|---|---|---|
| Gravel Ridge | **nopein** | +0,5 % | +1,5 % | +5,1 % |
| Rainy Hollow | **nopein** | +0,6 % | +2,3 % | +7,5 % |
| Frost Lake | +0,9 % | ei maaliin | **nopein** | +0,4 % |
| Salmonsnake Tail | +2,3 % | **nopein** | +5,1 % | +11,1 % |
| Lynx Lanes (uusi) | +1,8 % | +1,8 % | **nopein** | +10,8 % |
| Bear Mire (uusi) | +5,1 % | +7,8 % | +12,3 % | **nopein** |

- **Lynx Lanes** (3,4 km, `lynx.mjs`): maatilojen välisiä teitä suorakulmaisin mutkin, sola ylös mukulakiviseen kylään ja metsätie alas. Ei hyppyjä.
- **Bear Mire** (3,5 km, `bear.mjs`): metsäautotie sahalta tukkisillalle suon yli, mutainen harju ja hakkuuaukea. Joki ylittää tien kolmessa kahlaamossa koko leveydeltä: tie laskee veteen, vesi hidastaa joka autoa, ja nuoteissa lukee FORD. Yksi hyppy lähtösuoralla.
- Mutkat rakentaa `corners.mjs` suorista ja säteistä, joten jokaisella on oma muotonsa. Maiseman omat esineet (pensasaita, siilot, kirkko, saha) ovat `country.mjs`:ssä.
- **Kallistus** annetaan joka mutkalle erikseen (`camber` tiedostossa `tracks.mjs`): useimmat 0–4 %, radalla enintään kolme selvästi kallistettua, muutama kallistuu hieman ulos. Aiemmin lähes joka mutka oli 10–12 %, ja auto lensi viidessä kohdassa ilman hyppyriä. `tests/surfaces.test.mjs` ajaa ajolinjaa kaikki radat molempiin suuntiin ja hyväksyy lennon vain merkityillä hyppyreillä. Keskilinjaa ajava kuljettaja ei löydä näitä paikkoja.
- **Nuotit** (`notes.mjs`): 1 on vain neulansilmälle (säde enintään 30 m ja käännös vähintään 129°), muut mutkat ovat 2–5.
- **Piirretty tie on ajettu tie.** Järven vedenpinta nostaa piirrettyä maata 14 metrin päähän rannasta, joten liian lähellä oleva järvi nosti Bear Miren tien kahdessa kohdassa auton yläpuolelle. `tests/surfaces.test.mjs` vertaa nyt korkeuksia kaikilla radoilla.
- Hyppyrit ovat hieman matalammat kuin 0.9:ssä, paitsi Frost Lakella.

`circuit-driver.mjs` ajaa mutkat niin varovasti, että pito tuskin vaikuttaa. Autojen vertailuun sitä ei voi käyttää.

## Piirto

- `forest.mjs` piirtää radan latauksessa kerran tienvarren metsän ja rinteet nauhaksi (4096 × 128), josta märkä asfaltti ja lätäköt lukevat heijastuksen. Nauha on sidottu tiehen eikä kameraan, joten kallistus ei hypäytä kuvaa. Heijastusta venytetään katsojaa kohti, koska pystynäytön korkea kamera näkisi muuten lähes pelkkää taivasta.
- `fine.mjs` tekee autojen, puiden ja talojen lähimallit ja pintojen tekstuurit, `objects.mjs` ihmiset, eläimet, kaluston ja helikopterin. Tarkat mallit piirretään vain lähellä. Törmäysmuodot ja paikat eivät muutu.
- `flight.mjs`: helikopteri lentää tasoitettua linjaa ja kallistuu kiihtyvyytensä mukaan.

## Äänet

`engine.mjs` tekee joka autolle oman moottorin samalla tavalla: sylinterien paineiskut soivat pakoputken läpi. Ei näytteitä eikä oskillaattoreita. KETTU on malli ja ennallaan. SUSI on rivikuutonen (Teemun valinta kolmesta): imuäänet, särö kaasulla, takapyörien sutiminen nostaa kierroksia ja rajoitin räpsyy luisussa. ILVES korkealla kiertävä kuiva nelonen ja KARHU avoputkinen V8. Vanha saha-aaltoääni on poistettu; sen voi yhä kuulla `v09/`:ssä. `tests/listen.html` soittaa autot peräkkäin ja sokkona.

## Rajat

- Yhteistä listaa ei ole, kuten ei 0.9:ssäkään: `OPEN` (`community.mjs`).
- Mitalirajat uusille radoille on arvioitu testikuljettajasta, ei ihmisistä.
- Kaadetut kyltit ja liikkuvat eläimet eivät näy heijastuksissa.
- Safari on testaamatta. Oikean puhelimen ruutunopeus uusilla radoilla on mittaamatta.

## Tarkistukset

Palvelin ja muuttujat kuten `v08/README.md`:ssä, osoite http://127.0.0.1:4173/v10/.

```sh
node --test v10/tests/*.test.mjs
node v10/tests/phone.mjs
node v10/tests/circuit-browser.mjs
node v10/tests/budget.mjs
```
