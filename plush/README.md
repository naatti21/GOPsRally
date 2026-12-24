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

Areenalla: koura valitsee uhrin, lukitsee paikan ja nappaa (nappien hakkaus irrottaa), kone kallistuu, irtokapselit ovat ammuksia, lasi satuttaa kovassa osumassa, ja lattialle lentänyt täyte paikkaa. 75 sekunnin jälkeen koura kiihtyy ja 90 sekunnin jälkeen saumat ratkeavat itsestään.

## Ohjaus

Puhelin: vedä vasemmalta puolelta, napit oikealla, muotokuva vaihtaa lelua. Näppäimistö: WASD tai nuolet, J lyö, K ja L kyvyt, välilyönti kierähdys, 1–3 tai Tab vaihtaa, Esc tauko. Peliohjain toimii myös (testaamatta oikealla ohjaimella).

## Tiedostot

- `js/sim.js` taistelu 60 askelta sekunnissa, ei piirtoa eikä kelloa; sama siemen antaa saman taistelun. `skills.js` liikkeet, `ai.js` tekoäly, `toys.js` luvut ja cupin joukkueet.
- `js/shapes.js` lelujen kaavat, `plush.js` tekee niistä verkon, luut ja kerrosturkin, `anim.js` nivelet jousina.
- `js/arena.js` automaatti, yleisö ja valot, `fx.js` efektit, `audio.js` äänet ja musiikki, `main.js` ruudut, ohjaus, kamera ja laadun säätö (turkin kerrokset ja tarkkuus tippuvat, jos 60 fps ei pysy).
- `vendor/` three.js r180 (MIT), `fonts/` Chango ja Baloo 2 (OFL). Kaikki muu on tehty koodissa, ei kuvia eikä äänitiedostoja.

## Tarkistukset

```
node --test plush/tests/sim.test.js
node plush/tests/balance.mjs 700     # lelujen voittoprosentit, tekoäly vastaan tekoäly
node plush/tests/cup.mjs 70          # cupin vaikeus
python3 -m http.server 4173          # repon juuressa, sitten:
node plush/tests/browser.mjs         # 360, 390, 844x390 ja 1280 px
```

`tests/look.html` näyttää lelut rivissä ja `tests/poses.html?kind=bear` lelun asennot. `index.html?debug` pysäyttää kellon ja antaa `game.run(sekunnit)`.
