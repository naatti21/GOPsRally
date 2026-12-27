# GOPs Rally 0.8: radat ja pinnat

Neljä rataa, kumpikin suunta, 0.7:n ajotuntuma. Jokaisella radalla ja suunnalla on oma yhteinen Top-lista. 0.7 ja sen listat ovat ennallaan.

| Rata | Pinnat | Pituus |
|---|---|---|
| Gravel Ridge | sora (0.7:n rata, sama numerolleen) | 2,2 km |
| Rainy Hollow | asfaltti, sora, muta ja lätäköt; serpentiini ylös, maasilta alemman tien yli, harju ja syöksy mutamonttuun, nousua 59 m | 3,5 km |
| Frost Lake | lumi, jäälaikut, lumipenkat ja jäärata järven yli; metsänousu, tunturi, silmukka joka ylittää itsensä, ratasilta tien yllä, nousua 49 m | 3,2 km |
| Salmonsnake Tail | asfaltti ja sora, hiekkaa rantatiellä; maali merenrantasuoralla, nousu vuorelle, neulansilmien käärme alas, kylä ja kalliogalleria, nousua 51 m | 3,0 km |

## Pinnat

- `ground.mjs`: jokaisen pinnan luvut ovat kertoimia 0.7:n soraan. Soran kertoimet ovat 1, joten Gravel Ridge ajaa bitilleen kuten 0.7 (testi valvoo). Neljän pyörän pinnat keskiarvotetaan, ja muutos tulee noin kymmenesosasekunnissa. Ilmassa mikään ei muutu.
- Asfaltti pitää eniten, muta hidastaa, lumi antaa pitkän luiston ja jää pitää vähiten. Lätäkkö hidastaa ja vie pitoa. Nokka kääntyy napista kaikilla pinnoilla.
- Jokaisen lätäkön ja jäälaikun ohi pääsee kuivaa tai lumista linjaa. Vain Frost Laken järven ylitys on kokonaan jäätä.
- Lumipenkka työntää auton pehmeästi takaisin ja hidastaa. Kovasta osumasta mennään läpi.

## Radat

- `circuit.mjs`, `rain.mjs`, `frost.mjs`, `salmon.mjs`: muoto, korkeudet ja pinnat. `tracks.mjs`: ratalista ja vastasuunta, joka peilaa saman radan. Uusintakoodissa on radan numero ja suunta (versio 3), joten numeroita ei saa vaihtaa.
- `course.mjs` kokoaa radan, maaston ja esineet. Peli, uusinnat ja testit käyttävät samaa kokoonpanoa.
- `terrain.mjs`: maaston korkeus teiden ympärillä sekä radan omat tunturit ja notkot (`landforms` ratatiedostossa: x, z, säde, metriä). Auto ajaa niillä oikeasti, ja jyrkkä rinne hidastaa. `surface.mjs`: sillat ovat toinen kerros, joka vastaa vain, kun kysyjän korkeus annetaan.
- `solids.mjs`: puut, kivet, rakennukset, autot, kaiteet ja siltapilarit pysäyttävät auton. Merkit, nauhat, liput ja pensaat eivät. Yleisö väistää.
- Vesi: rantavesi jarruttaa, ja noin 60 cm syvyydessä auto jää kellumaan eikä ohjaudu. 2,5 sekunnin päästä se palautuu tielle samalla kolmen sekunnin lisällä kuin RECOVER. Palautus seuraa ajosta, joten uusinta toistaa sen ilman merkintää. Frost Laken jää kantaa auton.
- `themes.mjs`: valo, sää, maasto ja esineet. Kiinteän esineen siirto muuttaa ajoa, joten vanha uusinta ei enää toistu samana.
- `coast.mjs`: Salmonsnake Tailin puut, kivitalot, majakka, veneet ja merikäärme. Rata on oma piirros: vuoristorannan tunnelma ja rytmi (nousu, lasku, tasainen ranta, maali viimeisen neulansilmän jälkeen) ovat innoituksena, mutta minkään muun pelin linjaa, nimiä, kuvia tai mittoja ei ole käytetty.
- `bridges.mjs`, `camp.mjs`: sillat ja kaiteet, asuntoautot, teltat ja muu leiri.
- Hypyt ovat vain pitkillä suorilla: testi vaatii vähintään 65 m alastulosta seuraavaan mutkaan kumpaankin suuntaan.
- Ajotapoja on yksi, 0.7:n CONTACT (`handling.mjs`). Ero 0.7:ään: pakittaessa auto peruuttaa painetun napin suuntaan.
- `renderer.mjs` rakentaa valitun radan samaan piirtopintaan (`load`) ja vapauttaa edellisen.
- Vain CHASE-kamera.

## Elämä radan varrella

Kaikki tämä on pelkkää piirtämistä. Ajo ei lue siitä mitään, joten ajat, uusinnat ja listat pysyvät ennallaan. `tests/life.test.mjs` valvoo tiivisteellä, että julkaistun 0.8:n kiinteät esineet eivät muutu.

- `wreck.mjs`: kyltit, aidat, nauhat, bannerit, liput, merkkitolpat ja rengaspinot hajoavat paloiksi, jotka lentävät, putoavat ja jäävät maahan. Mallit leikataan palasiksi koodissa. Pensaat ja vilja painuvat kasaan. Uusi ajo korjaa kaiken.
- `alive.mjs`: linnut, peurat, porot, vuohet, jänis, kuvaushelikopteri, savupiiput ja soihdut. Eläimiin ei voi osua.
- `ghost.mjs`: haamuauto on aiemmin ajettu kierros. Se ajetaan uusinnasta valmiiksi valikon aikana. Valinnat: oma paras, listan kärki tai pois.
- `notes.mjs`: nuotit luetaan radan keskilinjasta. 1 on neulansilmä ja 6 täysillä. Puhe käyttää laitteen omaa ääntä ja vaatii, että pelin äänet ovat päällä.
- `medals.mjs`: pronssi, hopea ja kulta radan parhaasta ajasta, millä autolla tahansa. Rajat on asetettu testiajurin kierroksista, ei ihmisten ajoista.
- Yö on sama rata kuunvalossa ajovaloilla. Aika menee samalle listalle.
- `renderer.mjs` piirtää kuvan ensin sivuun ja lisää hehkun ja vauhdin viuhahduksen. Laatuportaat säätävät tarkkuutta, peitettä ja näkymän pituutta tavoitteena 60 FPS.

## Autot

`cars.mjs` sisältää neljä autoa ja `car.mjs` niiden korit. KETTU on julkaistun 0.8:n auto täsmälleen ennallaan. Muut ovat kertoimia siihen. SUSI on tehokas takaveto, jonka perä irtoaa kaasulla ja kokoontuu jarrulla. ILVES on ketterä etuveto, joka kääntyy jyrkemmin jarruttaen. KARHU on raskas neliveto, joka on vahvin lumella ja jäällä ja laiska asfaltilla. Testiajurilla ILVES on nopein Gravel Ridgellä, SUSI Salmonsnake Taililla ja KARHU Frost Lakella. Rainy Hollow'lla erot ovat pienet. Alusta ja törmäysmitat ovat kaikilla samat.

`suspension.mjs` on piirretty jousitus. Simuloitu alusta on jäykkä, ja sen päällä kulkee pehmeämpi kori omalla painollaan: alastulossa se painuu pohjaan, nousee yli lepokorkeuden ja asettuu, ja mutkassa ja jarrutuksessa se kallistuu ja niiaa. Pyörät paikannetaan korin sisällä joustovaran (`BUMP`, `DROOP`) rajoihin, joten ne eivät voi tulla lokasuojien läpi. Ajo ei lue siitä mitään: ajat, uusinnat ja listat pysyvät ennallaan. `tests/suspension.test.mjs` valvoo tätä.

Kaikki autot ajavat samalle listalle, ja auton nimi näkyy rivillä. Uusintakoodi kertoo auton (versio 4). KETTU kirjoitetaan yhä versiona 3. Julkaisun jälkeen autojen lukuja ei saa muuttaa, koska listatut ajot ajetaan niillä uudelleen. `tests/cars.test.mjs` valvoo tätä.

## Moottoriäänen kokeilu

KETULLA ja KARHULLA on kokeiltavana uusi moottoriääni. Vanha on oletus ja ennallaan; valikon Engine-nappi ja uusintapalkin OLD/NEW vaihtavat niiden välillä. SUSI ja ILVES käyttävät vanhaa. Soraääni on molemmissa sama.

- `engine.mjs`: sylinterien pulssit piirretään kerran silmukaksi, jonka nopeus on kierrosluku. Lyhyt konvoluutio on pakoputki, joten sointi pysyy paikallaan, kun kierrokset muuttuvat. KETTU on viisisylinterinen turbo ja kuusi vaihdetta, KARHU epätasaisesti käyvä V8 ja neljä vaihdetta. Ajatus pulssien ja putken erottamisesta on STRADAsta (Leonxlnx/Strada, MIT), mutta koodi ja luvut ovat omia.
- Vain valmiita Web Audio -solmuja. AudioWorkletia ei ole, koska sille ei löytynyt tarvetta.
- Ääni vain lukee auton tilaa. Uusinta ei kerro äänelle jarrua, joten se päätellään hidastumisesta.
- `level` tasaa autojen voimakkuuden. Jos pulsseja tai putkea muuttaa, tasaus pitää mitata uudelleen.
- `tests/listen.html`: sama ajopätkä vanhalla ja uudella, sokkokoe ja ruutuajan mittaus puhelimella.

## Top-listat

- `community.mjs` ja `banner.mjs` toimivat kuten 0.7:ssä: tallennettu aika lähtee palvelimelle, joka ajaa ajon läpi ennen listausta ([server/leaderboard](../server/leaderboard/README.md)). Ilman yhteyttä näkyy laitteen oma lista, ja ajo lähtee seuraavalla kerralla.
- Lista on nimeltään `rata.suunta`, esimerkiksi `salmon.reverse`. Linkki `#r=ID` avaa oikean radan ja suunnan.
- Radan muodon, kiinteiden esineiden tai fysiikan muutos julkaisun jälkeen rikkoo listan vanhat uusinnat.
- Paikallinen peli ei koskaan kirjoita oikealle listalle. Kokeile osoitteella `?board=http://127.0.0.1:8790`.

## Tarkistukset

Palvelin repon juuresta: `python3 -m http.server 4173 --bind 127.0.0.1`, peli osoitteessa http://127.0.0.1:4173/v08/. Selaintestit yksi kerrallaan, muuttujat kuten `v07/README.md`:ssä. `SIZES=390x844` ajaa puhelintestin yhdellä koolla. `?track=rain&way=reverse` avaa radan suoraan.

```sh
node --test v08/tests/*.test.mjs
node v08/tests/phone.mjs
node v08/tests/circuit-browser.mjs
node v08/tests/budget.mjs
```

Testikuljettajan luvut eivät kerro ajotuntumaa. Se pitää kokeilla puhelimella.

