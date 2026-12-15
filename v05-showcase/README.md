# GOPs Rally · Gravel Ridge 0.5

Teemun tilaama erillinen testiversio. Pohjana on PR #33:n 0d813d6bf51b5e3e2d704c58bda0eeafd02c899d ja sen RoadLab-riippuvuudet. Hakemisto sisältää kaikki pelin ajonaikaiset moduulit. Mainin etusivua, vanhoja versioita ja julkaisua ei muuteta.

## Ajo

Käynnistä repon juuresta `python3 -m http.server 4173 --bind 127.0.0.1` ja avaa http://127.0.0.1:4173/v05-showcase/ WebGL2-selaimessa. Androidin USB-testissä aja ensin `adb reverse tcp:4173 tcp:4173`. Peli ei vaadi palvelintietokantaa.

Ajossa on enintään viisi kierrosta, ja paras kierros lasketaan. Ensimmäinen kierros lähtee paikaltaan, ja muut ovat lentäviä. Ajon voi lopettaa taukovalikosta aiemminkin. Rata on 2,2 km, ja siinä on kaksi hyppyä, shikaani ja hiusneula. Kierroksella ei ole tarkistuspisteitä: kierros hyväksytään, kun auto ylittää maalilinjan ja on ajanut radalla vähintään 80 % matkasta. Top 10 on ajotilakohtainen, ja nimimerkki voi olla enintään 12 merkkiä.

Replay-koodi (`replay.mjs`) sisältää parhaan kierroksen loppuun asti tallennetut nappien painallukset tiivistettynä (deflate ja base64url), noin 3 000 merkkiä. Kaverin selain ajaa koodin uudelleen ilman piirtämistä noin 0,2 sekunnissa ja lisää ajan listaan vain, jos uusinta tuottaa täsmälleen saman kierrosajan. Uusinnan voi myös katsoa nopeuksilla 1×, 2× ja 4×. Avoin riski: tarkistus edellyttää, että eri selainmoottorit laskevat liukuluvut samoin. Chromium on testattu, mutta Safari/iPhone on vielä testaamatta.

Järjestys on vasen, jarru, oikea. Ohjaava peukalo vaihtaa suuntaa liukumalla jarrun yli, ja jarrun kohdalla ohjaus vapautuu. Jarrulla hidastetaan ja pysähdyksissä peruutetaan. Näppäimistöllä toimivat A/D, nuolet, välilyönti ja Esc. Recover lisää kolme sekuntia.

Vertaa samaa harjannetta ja kallistettua kaarretta molemmilla ajotiloilla. TURN++ pitää tasoliikkeen ohjausvoiman myös hypyssä. Contact poistaa rengaspidon ilmassa ja palauttaa sen asteittain, ja sen perä liukuu hieman enemmän (CONTACT_LOOSENESS). Kummassakin jousitus ja lentorata perustuvat pyöräkosketuksiin. TURN++ on V11.1:n sovitus tälle radalle. Vanhan radan ajotuntuman vastaavuus vaatii pelaajan arvion. Tilojen parhaat ajat säilyvät erikseen selaimessa.

## Tarkistukset

Aja repon juuresta palvelimen ollessa käynnissä. Selaintestit tarvitsevat Playwrightin ja Chromiumin. Ympäristömuuttujat ROADS_PLAYWRIGHT_MODULE ja CHROMIUM_PATH voivat osoittaa paikallisiin asennuksiin. Aseta CIRCUIT_EVIDENCE väliaikaishakemistoon, jos haluat pitää mittaukset erillään.

```sh
node tests/smoke-test.cjs
node tests/3d-smoke-test.cjs
node --test v05-showcase/tests/circuit.test.mjs
node v05-showcase/tests/phone.mjs
node v05-showcase/tests/circuit-browser.mjs
```

Puhelintestissä tarkista erityisesti peukalon vaihto jarrun aikana, auton erottuminen varjosta, kaarteen kallistus ja pitkän ajon ruudunpäivitys. Puut ovat maisemaa ja niillä ei ole törmäysmallia. Kiinteä kompassisuunta säilyy koko kierroksen ajan.
