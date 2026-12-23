# GOPs Rally · rengaskoe (v08-tyres)

Erillinen ajofysiikkakokeilu 0.7:n päälle (Teemu 23.12.2026). **Ei julkaistu versio.** `v07/`, sen ennätykset ja yhteinen Top-lista eivät muutu: kokeilu ei ota yhteyttä palvelimeen, tallentaa omilla avaimillaan (`gops.tyrelab08`), ja sen uusintakoodeilla on oma versionumero, jonka 0.7 hylkää.

Valikossa on kaksi ajotilaa: **TYRES · NEW** (uusi, TURN++:n paikalla) ja **CONTACT · 0.7** (vanha, bitilleen sama). Rata, auto, grafiikka, kamerat ja kolmen painikkeen ohjaus ovat 0.7:n.

## Malli (`tyres.mjs`)

- **Kuorma:** jousituksen jo laskema pyöräkuorma (`contact.mjs`) antaa jokaiselle renkaalle oman pidon. Pito kasvaa kuormaa hitaammin, joten epätasainen kuorma heikentää kokonaispitoa. Hypyssä pito loppuu, mutta lyhyessä pompussa se häipyy 70 ms:n aikavakiolla eikä katkea.
- **Painonsiirto:** renkaiden voimat kallistavat koria, ja kuorma siirtyy jarrutuksessa eteen ja mutkassa ulkoreunalle.
- **Pitkittäin ja sivuttain:** jarrutus, kaasu ja kääntäminen jakavat saman kitkaellipsin rengas kerrallaan. Rajalla ohjaus on etusijalla ja jarru saa loput. Jarrupoljin liikkuu noin 0,1 sekunnissa, jotta napautus ei nykäise.
- **Luistokäyrä:** pito kasvaa huippuun ja laskee luistossa loivasti. Takarenkaan huippu on leveämpi, mikä antaa hallitun luiston.
- **Alusta:** sora, piennar ja nurmi luetaan jokaisen renkaan kohdalta.
- **Avut kolmelle napille:** nappi pyytää eturenkaalta parasta luistokulmaa eikä ratin kulmaa. Ilmavirta suoristaa lentävää autoa, ja nappi kääntää nokkaa ilmassa enintään noin 17°.

## Ensimmäinen puhelintesti (23.12.2026)

Teemu: "Tyres klippaa ja lakkaa välillä kokonaan kääntymästä." Mittaus löysi kolme syytä: pito katkesi heti, kun pyörä keveni hetkeksi, jarrun napautus vei sivupidosta neljänneksen yhdessä askeleessa, ja nappi ei tehnyt hypyssä mitään. Yli 5 m/s²:n nykäykset nappi pohjassa vähenivät 631:stä 67:ään ja pisin suora kohta 132 ms:sta 58 ms:iin (neljä hitaan peukalon ajoa).

## Lähteet

Photonin Vehicle Physics on Unityn Quantum-lisäosa. Sen [julkinen sivu](https://doc.photonengine.com/quantum/current/addons/vehicle-physics/overview) kuvaa vain tarkoituksen, eikä kerro rengasmallia tai lisenssiehtoja. Lisäosaa ei ladattu eikä sen koodia luettu. Periaatteet (normalisoitu rengaskuorma, sivujäykkyyden kyllästyminen, kitka luiston funktiona, yhdistetyn voiman raja) ovat [PhysX:n julkisesta ajoneuvo-oppaasta](https://nvidia-omniverse.github.io/PhysX/physx/5.3.0/docs/Vehicles.html), ja toteutus on kirjoitettu itse.

## Mittaukset

`node v08-tyres/tests/compare.mjs` ajaa samat kokeet 0.7:n oikeilla tiedostoilla ja uudella mallilla. Tulokset: `docs/evidence/v08-tyres/compare.json`.

| Koe | 0.7 TURN++ | 0.7 CONTACT | TYRES |
| --- | --- | --- | --- |
| Jarru 0,8 s pohjassa kesken mutkan: suurin luistokulma | 144° | 143° | 9° |
| Kaksi pyörää nurmella 0,6 s: auto vetää nurmelle | 0° | 0° | 2,6° |
| Hyppy pienessä kulmassa: luisto alastulossa | 0° | 46° | 0° |
| Napit kääntävät autoa ilmassa | kyllä | ei | vain nokkaa |
| Auton vastaus nappiin (63 %) | 33 ms | 33 ms | 50 ms |
| Hidas peukalo, vauhti 20: kierrosten hajonta | 0,83 s | 2,05 s | 0,62 s |
| Sama: pyörimistä yhteensä, 6 ajoa | 0 s | 51 s | 0 s |
| Tarkan testikuljettajan paras kierros | 42,64 | 48,09 | 46,86 |

Hidas peukalo on testikuljettaja, joka päättää 12 kertaa sekunnissa, reagoi 150 ms myöhässä ja tähtää vähän ohi. Säädössä käytettiin osin samoja siemeniä puhelintestin korjauksen jälkeen. Kovalla vauhdilla (24) kaikki kuusi ajoa pysyivät maastossa, CONTACT eksyi kolmessa. Jarrutus suoralla alkaa hieman hitaammin kuin 0.7:ssä (33,7 vs. 38,3 m/s² ensimmäisten 0,4 s aikana).

Mittaus ei todista ajotuntumaa. Sen ratkaisee Teemu puhelimella. **Jos tuntuma ei parane, tämä kansio poistetaan.**

## Tarkistukset

Repon juuresta, `python3 -m http.server 4173` käynnissä, selaintestit yksi kerrallaan (ympäristömuuttujat: `v07/README.md`):

```sh
node --test v08-tyres/tests/*.test.mjs
node v08-tyres/tests/phone.mjs
node v08-tyres/tests/circuit-browser.mjs
node v08-tyres/tests/budget.mjs
```

Pikkukartan alla näkyy ruutunopeus, ja ajon lopussa keskiarvo sekä yli 20 ms:n ruutujen osuus. 60 FPS oikealla Androidilla on mittaamatta.
