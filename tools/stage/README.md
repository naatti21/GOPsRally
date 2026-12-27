# Oikea tie pelin radaksi: Ouninpohjantie (#55)

Jämsän Ouninpohjantie, tie 14249. Tiegeometriaan perustuva oma reittivalinta. Virallisen kilpailun lähdön, maalin tai yksittäisten hyppyjen sijainteja ei ole vahvistettu.

## Lähteet

- Sisältää Väyläviraston [Digiroad 2/2026](https://aineistot.vayla.fi/spa/?path=/ava/Tie/Digiroad/Aineistojulkaisut/latest/Maakuntajako_digiroad_K) -aineistoa, ladattu 27.12.2026. Maakuntapaketti KESKI-SUOMI.zip, kansio KESKI-SUOMI_2. DR_LINKKI_K (shp ja rinnakkaistiedostot), DR_LEVEYS_K ja DR_PAALLYSTETTY_TIE_K (dbf). [Ehdot](https://vayla.fi/vaylista/aineistot/avoindata/kayttoehdot). [Tietolajien kuvaus 2/2026](https://aineistot.vayla.fi/api/download/ava/Tie/Digiroad/Aineistojulkaisut/latest/Julkaisudokumentit/FI_Tietolajien_kuvaus_2_2026.pdf?disposition=attachment), kohta 4.4.4, koodi 3 tarkoittaa sitomatonta kulutuskerrosta. Sora on pelitulkinta. Leveys 500 cm. Tarkistettu 12 linkkiä ja lisäalueen 13. linkki.
- Sisältää Maanmittauslaitoksen [Korkeusmalli 2 m](https://www.maanmittauslaitos.fi/kartat-ja-paikkatieto/aineistot-ja-rajapinnat/tuotekuvaukset/korkeusmalli-2-m) -aineistoa, N2000. [CSC/Paituli, M4244C.tif ja M4244E.tif](https://www.nic.funet.fi/index/geodata/mml/dem2m/2008_latest/M4/M42/), tiedostot 13.3.2020, ladattu 27.12.2026. [MML:n käyttöehdot](https://www.maanmittauslaitos.fi/avoindata-lisenssi-cc40).
- Sisältää Maanmittauslaitoksen Maastotietokanta 2025 -aineistoa: vesi, pellot, niityt, suot, kalliot, sivutiet ja rakennukset. Lehdet [M4244L ja M4244R (shp)](https://www.nic.funet.fi/index/geodata/mml/maastotietokanta/2025/shp/M4/M42/), 24.2.2025 ja 19.2.2025, ladattu 27.12.2026.
- Kaikki [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Rajattu, tasoitettu, uudelleennäytteistetty ja pakattu peliä varten. Lähteet näkyvät pelin valikossa. Aineistojen tuottajat eivät ole hyväksyneet pelin tulkintoja.

## Toisto PC:llä

Aja repon juuresta Python 3.12:lla. Lataa aineistot erillisiin kansioihin repon ulkopuolelle ja vaihda esimerkkipolut omiisi. Pura maastotietokannan zipit samaan kansioon.

```sh
python -m pip install -r tools/stage/requirements.txt
curl -G https://avoinapi.vaylapilvi.fi/vaylatiedot/wfs -d service=WFS -d version=2.0.0 -d request=GetFeature \
  -d typeNames=digiroad:dr_tielinkki_toim_lk -d srsName=EPSG:3067 -d outputFormat=application/json \
  --data-urlencode "cql_filter=tienimi_su='Ouninpohjantie'" -o /data/tie.json
python tools/stage/build.py tools/stage/ouninpohja.json /data/tie.json /data/dem /data/mtk v09/ouninpohja.mjs --plot docs/evidence/ouninpohja/route.png
python tools/stage/test_stage.py
```

Tien voi antaa myös Digiroadin maakuntapaketin kansiona. Silloin työkalu tarkistaa lisäksi leveyden ja päällysteen. Molemmista tulee sama rata.

Uutta tietä varten vaihda asetuksista nimi, tienumero, lähtö- ja maalipiste, karttalehdet, leveys ja pintakoodi. Yksi yhtäjaksoinen tie, molempien päiden oltava alle 2 m linjasta. Jatkeita ei keksitä. Ohjelma hylkää katkon, haarautuvan epäselvän reitin tai puuttuvan korkeuden.

## Paketti ja vertailu

- ETRS-TM35FIN (EPSG:3067), x itään, z pohjoiseen. Pisteet A (391247, 6849912) ja B (393325, 6849570) projisoidaan linjalle. 160 m oikeaa tietä molemmissa päissä lähdön ja maalin ulkopuolella, maastoa vähintään 180 m tien ympärillä.
- Digiroad 2500,08 m, pakattu 2492,70 m. Gauss-tasoitus XY 9 m ja korkeus 10 m keskihajonnalla (16 m hävitti nypyt). Suurin sivupoikkeama 0,996 m, korkeuspoikkeama 0,399 m, jyrkin kohta 15,6 %. Peli korottaa nyppyjä vielä itse, katso [v09](../../v09/README.md).
- [Kartta ja korkeusprofiili](../../docs/evidence/ouninpohja/route.png).
- Muoto (versio 2): JavaScript-moduuli, kaikki taulukot erotuksina. `road` senttimetreinä, ensin kaikki x, sitten z ja korkeus. `heights` desimetreinä, `cover` maankäyttö (0 metsä, 1 pelto, 2 niitty, 3 suo, 4 kallio) ja `shore` puolina metreinä rannasta (plus on vettä) 8 m:n ruudukossa riveittäin. `houses` [laji, x, z, asteet, pituus, leveys], `lanes` murtoviivoina.
- Koko 295 279 tavua, pakattuna 45 545.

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
