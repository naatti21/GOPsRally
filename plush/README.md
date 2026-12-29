# Beat the Stuffing

Pehmolelujen 3v3-areenapeli puhelimelle ja selaimelle. Valitse kolme lelua, ohjaa yhtä ja vaihda lennosta; tekoäly pelaa kaverit. Kyvyt ovat fyysisiä, eivät taikoja. Areena on koura-automaatin sisus. Erä voitetaan repimällä vastustajista täyte tai heittämällä ne palkintokuiluun, ottelu kahdella erävoitolla.

| Lelu | Kyvyt |
|---|---|
| Bruno, karhu | Bear Hug, Belly Flop |
| Hops, pupu | Drop Kick, Head Hop |
| Nelly, norsu | Trunk Yank, Stampede |
| Pebble, kilpikonna | Shell Up, Shell Spin |
| Rexy, dino | Chomp, Tail Whip |
| Olga, mustekala | Slap Storm, Inside Out |
| Waddle, pingviini | Fish Slap, Belly Slide |
| Coco, apina | Fastball, Restuff |

## Mitä areenalla tehdään

- **Kolikko**: automaattiin putoaa välillä kultakolikko. Kävele sen päälle, kanna takaseinän aukkoon tai syötä kaverille. Kantaja on hidas, ei voi käyttää kykyjä ja pudottaa kolikon kovasta osumasta.
- **Koura**: kolikon maksanut joukkue ohjaa kouraa 7 sekuntia ja pudottaa sen. Koura nappaa vain vastustajia ja vie ne palkintokuiluun; nappien hakkaus voi vielä irrottaa.
- **Pökerrys, nosto ja heitto**: osumat täyttävät keltaista kaarta lelun ympärillä. Täytenä lelu näkee tähtiä, ja kuka tahansa voi nostaa sen ja heittää kuiluun, lasiin tai törmäimeen. Oikeaan aikaan tehty kierähdys horjuttaa lyöjää.
- Törmäimet pompauttavat lentävät lelut, lasi satuttaa, kone kallistuu, irtokapselit ovat ammuksia ja lattialla oleva täyte paikkaa. 90 sekunnin jälkeen saumat ratkeavat ja koura jahtaa kaikkia.

## Ohjaus

Päänappi vaihtuu tilanteen mukaan: Hit, Lift, Throw, Pass tai Drop. Kykynapin napautus tähtää itse; pidä ja vedä, niin alue näkyy lattiassa ja kyky lähtee, kun päästät irti. Takaisin keskelle vetäminen peruu. Vihollisen isot liikkeet näkyvät punaisina alueina ja nimellä ennen osumaa. Lattianuoli näyttää kolikolle ja aukolle.

Puhelin: vedä renkaasta tai mistä tahansa nappien ulkopuolelta, napit oikealla, muotokuva vaihtaa lelua. Näppäimistö: WASD tai nuolet, J päänappi, K ja L kyvyt, välilyönti kierähdys, 1–3 tai Tab vaihtaa, Esc tauko. Peliohjain toimii myös (testaamatta oikealla ohjaimella). Ensimmäinen ottelu alkaa ohitettavalla harjoituksella; se löytyy myös alkuvalikosta.

## Tiedostot

- `js/sim.js` taistelu 60 askelta sekunnissa, ei piirtoa eikä kelloa; sama siemen antaa saman taistelun. `skills.js` liikkeet, `ai.js` tekoäly, `toys.js` luvut ja cupin joukkueet.
- `js/shapes.js` lelujen kaavat, `plush.js` tekee niistä verkon, luut ja kerrosturkin, `anim.js` nivelet jousina.
- `js/arena.js` automaatti, yleisö ja valot, `floor.js` vaara-alueet, tähtäys, nuoli ja heiton rata, `icons.js` nappien kuvat, `fx.js` efektit, `audio.js` äänet ja musiikki, `main.js` ruudut, ohjaus, kamera ja laadun säätö (turkin kerrokset ja tarkkuus tippuvat, jos 60 fps ei pysy).
- `vendor/` three.js r180 (MIT), `fonts/` Chango ja Baloo 2 (OFL). Kaikki muu on tehty koodissa, ei kuvia eikä äänitiedostoja.

## Tarkistukset

```
node --test plush/tests/sim.test.js
node plush/tests/balance.mjs 700     # lelujen voittoprosentit, tekoäly vastaan tekoäly
node plush/tests/cup.mjs 70          # cupin vaikeus
python3 -m http.server 4173          # repon juuressa, sitten:
node plush/tests/browser.mjs         # 360, 390, 844x390 ja 1280 px, tai yksi: browser.mjs 390
```

`tests/look.html` näyttää lelut rivissä ja `tests/poses.html?kind=bear` lelun asennot. `index.html?debug` pysäyttää kellon ja antaa `game.run(sekunnit)`.
