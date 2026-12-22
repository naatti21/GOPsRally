# GOPs Rally · Gravel Ridge 0.7

Visuaalinen uudistus 0.6:n päälle. Fysiikka, rata, ajanotto, uusintakoodit ja kosketusohjaus ovat samat: `circuit`, `contact`, `drive`, `turnpp`, `surface` ja `replay` ovat tavulleen 0.6:n tiedostot, ja testi valvoo sitä. Tulokset tallennetaan omilla avaimillaan (`gops.ridge07`). 0.6:n uusintakoodit kelpaavat myös täällä.

## Grafiikka

- `renderer.mjs`: WebGL2-piirto ilman kirjastoja. Kohteet instansoituina, 40 m ruutujen näkyvyysrajaus, puille kaksi LOD-tasoa ja kiipeävä tai laskeva laatutaso ruutuajan mukaan.
- `shaders.mjs`: ilta-auringon valo, sorapinta, vesi, pöly ja usva. Puiden ja rakennusten varjot ja kontaktivarjot lasketaan kerran käynnistyksessä 2048 px:n valokarttaan (työpöydällä 3072 px). Auton varjolla on oma 512 px:n varjokartta.
- `land.mjs`: maiseman muodot, pellot, järvet ja radan seitsemän osuutta. Tie ja piennar ovat piirrossa täsmälleen fysiikan korkeudella. Kauempana kummut ja ojat ovat vain piirtoa, ja renderöijä nostaa autoa saman verran.
- `scenery.mjs` ja `props.mjs`: esineiden sijoittelu ja mallit. `car.mjs`: Kettu-ralliauto. `textures.mjs`: tekstuurit. Kaikki luodaan koodissa, ulkoisia resursseja ei ole.
- `views.mjs`: CLASSIC on 0.5:n ja 0.6:n kamera samoilla luvuilla. CHASE on matalampi ja kääntyy pehmeästi auton mukana. Vaihto valikosta, CAMERA-napista tai C-näppäimellä.
- `?quality=0`…`6` lukitsee laatutason vertailua varten. Ilman sitä taso mukautuu itse.

## Ajo

Käynnistä repon juuresta `python3 -m http.server 4173 --bind 127.0.0.1` ja avaa http://127.0.0.1:4173/v07/ WebGL2-selaimessa. Androidin USB-testissä aja ensin `adb reverse tcp:4173 tcp:4173`. Peli ei vaadi palvelintietokantaa.

Ajossa on enintään viisi kierrosta, ja paras kierros lasketaan. Ensimmäinen kierros lähtee paikaltaan, ja muut ovat lentäviä. Ajon voi lopettaa taukovalikosta aiemminkin. Rata on 2,2 km, ja siinä on kaksi hyppyä, shikaani ja hiusneula. Kierroksella ei ole tarkistuspisteitä: kierros hyväksytään, kun auto ylittää maalilinjan ja on ajanut radalla vähintään 80 % matkasta. Top 10 on ajotilakohtainen, ja nimimerkki voi olla enintään 12 merkkiä.

Replay-koodi (`replay.mjs`) sisältää parhaan kierroksen loppuun asti tallennetut nappien painallukset tiivistettynä (deflate ja base64url), noin 3 000 merkkiä. Kaverin selain ajaa koodin uudelleen ilman piirtämistä noin 0,2 sekunnissa ja lisää ajan listaan vain, jos uusinta tuottaa täsmälleen saman kierrosajan. Uusinnan voi myös katsoa nopeuksilla 1×, 2× ja 4×. Avoin riski: tarkistus edellyttää, että eri selainmoottorit laskevat liukuluvut samoin. Chromium on testattu, mutta Safari/iPhone on vielä testaamatta.

Järjestys on vasen, jarru, oikea. Ohjaava peukalo vaihtaa suuntaa liukumalla jarrun yli, ja jarrun kohdalla ohjaus vapautuu. Jarrulla hidastetaan ja pysähdyksissä peruutetaan. Näppäimistöllä toimivat A/D, nuolet, välilyönti ja Esc. Recover lisää kolme sekuntia.

Vertaa samaa harjannetta ja kallistettua kaarretta molemmilla ajotiloilla. TURN++ pitää tasoliikkeen ohjausvoiman myös hypyssä. Contact poistaa rengaspidon ilmassa ja palauttaa sen asteittain, ja sen perä liukuu hieman enemmän (CONTACT_LOOSENESS). Kummassakin jousitus ja lentorata perustuvat pyöräkosketuksiin. TURN++ on V11.1:n sovitus tälle radalle. Vanhan radan ajotuntuman vastaavuus vaatii pelaajan arvion. Tilojen parhaat ajat säilyvät erikseen selaimessa.

## Tarkistukset

Aja repon juuresta palvelimen ollessa käynnissä, selaintestit yksi kerrallaan. Selaintestit tarvitsevat Playwrightin ja Chromiumin. Ympäristömuuttujat ROADS_PLAYWRIGHT_MODULE ja CHROMIUM_PATH voivat osoittaa paikallisiin asennuksiin. Aseta CIRCUIT_EVIDENCE väliaikaishakemistoon, jos haluat pitää mittaukset erillään.

```sh
node tests/smoke-test.cjs
node tests/3d-smoke-test.cjs
node --test v07/tests/circuit.test.mjs v07/tests/landscape.test.mjs
node v07/tests/phone.mjs
node v07/tests/circuit-browser.mjs
node v07/tests/budget.mjs
```

`budget.mjs` ajaa kokonaisen kierroksen molemmilla kameroilla ja valvoo kärkipisteiden, piirtokutsujen ja pääsäikeen ajan rajoja.

Puhelimella tarkista erityisesti ruutunopeus molemmilla kameroilla, käynnistyksen kesto, laitteen lämpeneminen ja tien luettavuus auringossa. Puut ovat maisemaa, eikä niillä ole törmäysmallia.
