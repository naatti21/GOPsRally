# Rainy Hollow: heijastukset sekä tarkemmat autot ja puut (kokeilu)

Grafiikkakokeilu 0.9:n päälle. Ei julkaistu: odottaa Teemun pelitestiä ja mittausta lämpimällä Androidilla. Jos hyöty ei näy puhelimella, poista tämä kansio, muuta siivottavaa ei ole.

- **A** on 0.9:n oma maan varjostin sellaisenaan (testi vertaa kuvaa pikselilleen).
- **B** lisää märkään asfalttiin ja lätäköihin tienvarren metsän heijastuksen. Sora, muta ja muut radat piirtyvät kuten 0.9:ssä.
- **C** lisää B:hen tarkemmat autot, puut, talot ja parkkiautot (`fine.mjs`) sekä muut objektit: kivet, yleisön, eläimet, linnut, teltat, kyltit ja kaluston (`objects.mjs`) ja uuden helikopterin (`flight.mjs`). Toimii kaikilla radoilla.

## Miten se toimii

`forest.mjs` piirtää radan latauksessa kerran tienvarren puut, talot ja rinteet nauhaksi (4096 × 128, noin 2,7 Mt mipmapeineen): matka radalla vaakaan, korkeus pystyyn, oikea puoli keskiviivan yläpuolelle ja vasen alapuolelle. Märkä pikseli laskee heijastuneen säteen ja sen osuman metsän "seinään" ja lukee nauhasta yhden kohdan. Nauha on sidottu tiehen eikä kameraan tai autoon, eikä vaihdettavia heijastuspisteitä ole, joten kallistus ei voi hypäyttää kuvaa. Lätäkön pinta on aina vaakasuora.

Kaksi tietoista poikkeamaa todellisuudesta: heijastusta venytetään katsojaa kohti, koska pystynäytön korkea kamera näkisi muuten lähes pelkkää taivasta, ja vesi pitää osan taivaan valosta, jotta lätäkkö ei huku tummaan asfalttiin.

C:n muodot ja tekstuurit tehdään koodilla pelin omasta kohinasta. Lähimpien ruutujen puut saavat lehvästötupsut kevyen latvan päälle, kauempana sama pinta piirtyy 0.9:n malliin. Autoissa on saumat, kuviorenkaat, pultit, roiskeet ja sadepisarat, ja maali ja lasit heijastavat samaa metsänauhaa. Valikon matalassa kamerassa tien heijastus on vaimeampi. Mitään näistä simulaatio ei lue.

Helikopterin linja lasketaan radan avautuessa: tie pehmennetään niin loivaksi, että helikopteri pystyy lentämään sen, ja nopeus seuraa autoa viiveellä. Kallistukset tulevat linjan todellisesta kiihtyvyydestä. A ja B näyttävät 0.9:n helikopterin.

`build.mjs` kokoaa testisivun: `v09/` sellaisenaan ja päälle listatut muutokset (`EDITS`), joiden on osuttava 0.9:n koodiin tasan kerran. `v09/` ei muutu. Testisivun ajat tallentuvat omilla avaimilla.

## Rajat

- Hyöty näkyy asfalttimutkissa ja lätäköissä. Suorilla ja yöllä ero on pieni.
- Kaadetut kyltit ja liikkuvat eläimet eivät päivity heijastukseen.
- Kehitysympäristössä on vain ohjelmallinen näytönohjain, joten ruutuajat on mitattava puhelimella.

## Tarkistukset

`ROADS_PLAYWRIGHT_MODULE` kuten `v08/README.md`:ssä.

```sh
node labs/rain-forest/build.mjs /tmp/lab            # --js: .mjs-päätteet .js:ksi
LAB_BUILD=/tmp/lab node --test labs/rain-forest/tests/same.test.mjs
node labs/rain-forest/tests/steady.mjs /tmp/lab     # värinä kallistuksissa ja pintojen erottuvuus
node labs/rain-forest/tests/page.mjs /tmp/lab /tmp/pictures
node labs/rain-forest/tests/cost.mjs /tmp/lab       # C:n kärkipisteet kaikilla radoilla, 0.9:n rajat
node labs/rain-forest/tests/looks.mjs /tmp/lab /tmp/pictures 960,2440   # A/B/C
node labs/rain-forest/tests/shots.mjs /tmp/lab /tmp/pictures 2440,2524
```

`measured.json` on `steady.mjs`:n viimeisin tulos. Värinä on kirkkauden toinen erotus tien kiintopisteissä 60 kuvan sekuntivauhdilla (0–255), erottuvuus on väriero (Lab).
