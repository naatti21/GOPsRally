# GOPs Rally 0.9: hengittävät tiet

0.8:n neljä rataa, joiden leveys ja kallistus vaihtelevat. Linjat, korkeudet, pinnat ja autot ovat pohjana samat kuin 0.8:ssa, ja niiden kuvaus on tiedostossa [v08/README.md](../v08/README.md). Tässä ovat vain erot.

0.9 on oma versionsa: omat tallennusavaimet (`gops.rally9.*`), oma uusintaversio (9 ja 10) eikä yhteistä listaa. `v08/`, sen listat ja palvelin ovat ennallaan.

| Rata | Leveys | Suurin kallistus | Ulospäin kallistuva mutka |
|---|---|---|---|
| Gravel Ridge | 15–25 m | 17 % | 825 m |
| Rainy Hollow | 14–25 m | 16 % | 2330 m |
| Frost Lake | 14–27 m | 13 % | 1705 m |
| Salmonsnake Tail | 14–26 m | 15 % | 2532 m |

0.8:ssa tie on kaikkialla 19 m.

## Miten se toimii

- `widths.mjs` antaa jokaiselle metrille leveyden erikseen vasemmalle ja oikealle, kallistuksen ja suoran keskiharjan. Perusleveydet ovat `tracks.mjs`:ssä (`base`), ja siltojen ja kalliogallerian kohdalla leveys on kiinteä (`hold`).
- Mutkassa, sen tulossa ja lähdössä tie on vähintään noin 17 m, jotta kuljettaja valitsee linjansa itse. Sisäkaarre levenee eniten. Kapeat kohdat ovat suorilla. `tests/width.test.mjs` valvoo tätä.
- Hypyt ovat matalampia kuin 0.8:ssa: ilmassa ollaan enintään noin 0,8 s (0.8:ssa 1,8 s), ja auto laskeutuu tielle myös reunalinjoilta. Tie kiertyy kallistuksesta toiseen loivasti (`TWIST`), koska jyrkkä kierto teki reunasta hyppyrin. Testi valvoo molempia.
- Muu koodi laskee poikittaissijainnin yhä niin kuin tie olisi aina 19 m. `place()` muuttaa sen metreiksi, joten pinnat, kaiteet, penkat ja kyltit seuraavat reunaa.
- Kallistus vaikuttaa pitoon (`CAMBER`, `drive.mjs`): sisäänpäin kallistuva mutka auttaa, ulospäin kallistuva vie pitoa. Ajomalli, alusta, pinnat ja autojen luvut ovat 0.8:n.
- Valikon alareunan mittari näyttää ruutuajat, ja COPY kopioi rivin.

## Yhteinen lista puuttuu vielä

Ajat jäävät toistaiseksi omalle laitteelle. Yhteinen lista vaatii, että palvelin ajaa 0.9:n ajot `v09/`:n koodilla. Sen jälkeen `OPEN` (`community.mjs`) päälle. Mitalirajat ovat 0.8:n.

## Tarkistukset

Palvelin ja muuttujat kuten `v08/README.md`:ssä, osoite http://127.0.0.1:4173/v09/.

```sh
node --test v09/tests/*.test.mjs
node v09/tests/phone.mjs
node v09/tests/circuit-browser.mjs
node v09/tests/budget.mjs
```
