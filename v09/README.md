# GOPs Rally 0.9: Ouninpohja, oikea tie

Yksi erikoiskoe pisteestä A pisteeseen B, 2,5 km Ouninpohjantietä Jämsässä, kumpaankin suuntaan. Tie, maasto, järvet, pellot, sivutiet ja rakennusten paikat tulevat avoimesta kartta-aineistosta ([SOURCES.md](SOURCES.md), työkalu [tools/stage](../tools/stage/README.md)). Oma kokeiluversio: `v08/`, sen radat, ajat ja yhteinen lista ovat ennallaan. Ei julkista linkkiä ennen Teemun pelitestiä.

## Mikä on oikeaa ja mikä pelin

| Asia | Todellinen | Pelissä |
|---|---|---|
| Linja | Digiroad | sama, tasoitus enintään 1,0 m |
| Leveys | 5 m | 15 m |
| Korkeus | 121,7–178,6 m | mäet samat; tien nypyt 2,2-kertaiset, muuten auto vain kevenisi niillä |
| Kallistus | ei aineistossa | enintään 6 % mutkaan |
| Rakennukset | paikka ja suunta kartasta | oma piirros; tielle osuvat on siirretty sivummalle |
| Metsä, yleisö, leirit, mainokset | ei aineistossa | pelin omaa |

Reitti on oma valinta tiestä. Se ei väitä olevansa virallisen kilpailun lähtö, maali tai hyppy.

## Tiedostot

- `ouninpohja.mjs`: työkalun tekemä ratatiedosto, ei muokata käsin. `stage.mjs` purkaa sen, `tracks.mjs` tekee molemmat suunnat.
- `surface.mjs`: avoin tie (`track.open`), päät eivät sulkeudu. `race.mjs`: yksi ajo lähtöviivalta maaliviivalle, vähintään 80 % matkasta ajettava.
- `land.mjs`, `scenery.mjs`, `themes.mjs`: maasto kartasta ja esineet. Kiinteät esineet kuuluvat ajoon, joten niiden siirto muuttaa vanhoja uusintoja.
- `renderer.mjs`, `shaders.mjs`, `textures.mjs`: suorakaiteen muotoinen maailma (`land.area`). Piirto ajattelee tien 9,5 m puolileveyksisenä, ja `land.inset` korjaa eron.
- `meter.mjs`: viimeisen ajon FPS, p95 ja ajetut minuutit valikon alla, COPY kopioi rivin. Mitään ei lähetetä.
- Ajofysiikka (`contact`, `handling`, `ground`, `cars`, `suspension`, `solids`) on sama kuin `v08/`:ssa.
- Uusintakoodin versiot 5 ja 6, tallennusavaimet `gops.rally09.*`. Ei yhteistä listaa eikä palvelinyhteyttä.

## Tarkistukset

Repon juuresta, selaintestit yksi kerrallaan ja `python3 -m http.server 4173` käynnissä:

```sh
node --test v09/tests/stage.test.mjs
SIZES=390x844 node v09/tests/phone.mjs
node v09/tests/budget.mjs
```

Säiliössä lisäksi `ROADS_PLAYWRIGHT_MODULE=/opt/node-tools/node_modules/playwright/index.mjs CHROMIUM_PATH=/opt/pw-browsers/chromium`.

Mitattu 27.12.2026 (Chromium, paikallinen palvelin, vain ohjelmallinen näytönohjain): peli 170 kt pakattuna, josta rata 46 kt. Tiedostot haettu noin 0,15 s:ssa, radan purku 35 ms, peli valmis noin 1,3 s:ssa. Testikuskin aika 64 s kumpaankin suuntaan. Tien ja maaston raja 42 m:n päässä tiestä: suurin ero alle 0,2 m, tiellä ja pientareella ei eroa.

Testaamatta: oikean puhelimen kuvataajuus ja lämpö, ajotuntuma, Safari.
