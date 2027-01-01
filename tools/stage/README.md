# Ouninpohjantie · aineistovaihe (#55)

Jämsän Ouninpohjantie, tie 14249. Tiegeometriaan perustuva oma reittivalinta. Virallisen kilpailun lähdön, maalin tai yksittäisten hyppyjen sijainteja ei ole vahvistettu.

## Lähteet

- Sisältää Väyläviraston [Digiroad 2/2026](https://aineistot.vayla.fi/spa/?path=/ava/Tie/Digiroad/Aineistojulkaisut/latest/Maakuntajako_digiroad_K) -aineistoa, ladattu 27.12.2026. Maakuntapaketti KESKI-SUOMI.zip, kansio KESKI-SUOMI_2. DR_LINKKI_K (shp ja rinnakkaistiedostot), DR_LEVEYS_K ja DR_PAALLYSTETTY_TIE_K (dbf). [Ehdot](https://vayla.fi/vaylista/aineistot/avoindata/kayttoehdot). [Tietolajien kuvaus 2/2026](https://aineistot.vayla.fi/api/download/ava/Tie/Digiroad/Aineistojulkaisut/latest/Julkaisudokumentit/FI_Tietolajien_kuvaus_2_2026.pdf?disposition=attachment), kohta 4.4.4, koodi 3 tarkoittaa sitomatonta kulutuskerrosta. Sora on pelitulkinta. Leveys 500 cm. Tarkistettu 12 linkkiä ja lisäalueen 13. linkki.
- Sisältää Maanmittauslaitoksen [Korkeusmalli 2 m](https://www.maanmittauslaitos.fi/kartat-ja-paikkatieto/aineistot-ja-rajapinnat/tuotekuvaukset/korkeusmalli-2-m) -aineistoa, N2000. [CSC/Paituli, M4244C.tif ja M4244E.tif](https://www.nic.funet.fi/index/geodata/mml/dem2m/2008_latest/M4/M42/), tiedostot 13.3.2020, ladattu 27.12.2026. [MML:n käyttöehdot](https://www.maanmittauslaitos.fi/avoindata-lisenssi-cc40).
- Molemmat [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rajattu, tasoitettu, uudelleennäytteistetty ja pakattu peliä varten. Pelissä näytettävä lähteet ennen julkaisemista. Aineistojen tuottajat eivät ole hyväksyneet pelin tulkintoja.

## Toisto PC:llä

Aja repon juuresta Python 3.12:lla. Lataa yllä mainitut tiedostot erillisiin kansioihin repon ulkopuolelle. Lähteen latest muuttuu ajan mittaan, tarkista alkuperäiset tiivisteet. Vaihda esimerkkipolut omiin kansioihisi.

```sh
python -m pip install -r tools/stage/requirements.txt
python tools/stage/build.py tools/stage/ouninpohja.json /data/KESKI-SUOMI_2 /data/dem tools/stage/ouninpohja.stage --plot docs/evidence/ouninpohja/route.png
python tools/stage/test_stage.py
```

Uutta tietä varten vaihda asetuksista nimi, tienumero, lähtö- ja maalipiste, korkeuslehdet, leveys ja pintakoodi. Yksi yhtäjaksoinen saman pintaluokan ja leveyden tie, molempien päiden oltava alle 2 m linjasta. Jatkeita ei keksitä. Ohjelma hylkää katkon, haarautuvan epäselvän reitin tai puuttuvan korkeuden.

## Paketti ja vertailu

- ETRS-TM35FIN (EPSG:3067), x itään, z pohjoiseen. Valitut pisteet A (391247, 6849912) ja B (393325, 6849570) projisoidaan linjalle. Ei paluutietä. 60 m oikeaa tietä molemmissa päissä lähdön ja maalin ulkopuolella.
- Digiroad 2500,08 m. Vaakamitat 1:1, noin 1 m välein interpoloitu linja. Gauss-tasoitus XY 9 m ja MML-korkeus 16 m keskihajonnalla. Noin 2 m välein pakatun murtoviivan pituus 2492,70 m. Korkeus 121,87–178,24 m, jyrkin nousu tai lasku 14,1 %. Pelileveydeksi ehdotettu 15 m, todellinen 5 m.
- [Kartta ja korkeusprofiili](../../docs/evidence/ouninpohja/route.png). Suurin mitattu sivupoikkeama 0,996 m (molempiin suuntiin lähimpään viivaan), korkeuspoikkeama 0,759 m (MML samalla lähdepaalulla). Näyteväli enintään 25 cm. Ei sisällä tulevaa pelin mahdollisesti lisäämää interpolointia.
- Gzip-pakattu UTF-8 JSON. origin metreinä, road-rivit [x,z,korkeus] senttimetreinä, vain x ja z suhteessa origoon. start ja finish ovat taulukkoindeksejä. Maastoruudukko 8 m välein 192 m säteellä linjasta. rows sisältää [z-indeksi, ensimmäinen x-indeksi, korkeus desimetreinä, seuraava korkeus, ...]. Käännä ajosuunta vaihtamalla indeksien kulkusuunta, säilytä maasto paikallaan.
- Koko 114433 tavua, pakattuna 34527 tavua. Paikallinen HTTP, Chromium 156 työpöydällä, ensimmäinen lataus ja purku JSON-olioksi 18,6 ms, seuraavat 20 ilman välimuistia mediaani 9,8 ms ja p95 35,4 ms. Ei kata pelin alustusta, Androidia tai verkkoviivettä. Mittaa itse tarjoilemalla hakemisto paikallisella palvelimella ja ajamalla hakemistossa selaimen konsolissa `await (await import('./measure.mjs')).measure()`.
- Testi tarkistaa 42 m kaistan taittumisen, leikkaukset ja korkeustuen kumpaankin suuntaan. Ensimmäinen 5 m XY-tasoitus taittoi kaistan tiukoissa mutkissa. Pelin mesh-saumat, ajot ja uusinnat tarkistetaan vasta pelivaiheessa.

SHA256-tiivisteet (2/2026):
~~~
3ad3031f5503a4404af825262ee8232cc04d4ea6683d42c5dd0a2f2a27ac9824  DR_LINKKI_K.cpg
5cd7c9f2f03deed2d13a243d31ea66a714a245d24dcf72349247caf95ce8862b  DR_LINKKI_K.dbf
8e9c5bedaa1822e9a10f0219eaf24bac503f688477e3fde6005872d520cf54e4  DR_LINKKI_K.prj
c5ce15e84443308d941790850b8a7b41e50651d603194c004c938f4ad2dc23e9  DR_LINKKI_K.shp
ed7634555e5b08bfaba9a705fd5ed6ae12ae1ca0e0b49e51399c60575cecaae6  DR_LINKKI_K.shx
3cf82af71be5f2ce7238ec5ec53979e7e8297cb781a49ae0126b4e2ef61f759b  DR_LEVEYS_K.dbf
9aab90a9c6053f4b2f8c1f411be02030c240bd73b69e6f0c706a68d51f74e95f  DR_PAALLYSTETTY_TIE_K.dbf
9d553f106adedec40588df9b6423544dd65d2a7851a5b0bb8eda5867b77fd480  M4244C.tif
b6bc188e7d053687b6dac82a395d6dde84c99e5d31d88f1c1df00128390fec16  M4244E.tif
~~~
