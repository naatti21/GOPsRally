# Beat the Stuffing

Pehmolelujen taistelupeli puhelimelle ja selaimelle. Valitse kolme lelua: yksi on matolla kerrallaan ja kulmasta vaihdetaan lennossa. Liikkua voi vapaasti joka suuntaan, lelu katsoo aina vastustajaan. Areena on koura-automaatin sisus. Kyvyt ovat fyysisiä, eivät taikoja. Ottelu loppuu, kun toisen joukkueen kaikki kolme on revitty; viimeinen jää pökerryksiin ja sen saa lopettaa omalla lopetusliikkeellä.

| Lelu | Erikoiset (1 palkki, 2 palkkia) | Lopetusliike |
|---|---|---|
| Bruno, karhu | Bear Hug, Belly Flop | The Big Squeeze |
| Hops, pupu | Drop Kick, Head Hop | Moon Launch |
| Nelly, norsu | Trunk Yank, Stampede | Flat Pack |
| Pebble, kilpikonna | Shell Up, Shell Spin | Wash Cycle |
| Rexy, dino | Chomp, Tail Whip | Chew Toy |
| Olga, mustekala | Slap Storm, Inside Out | Slap Happy |
| Waddle, pingviini | Fish Slap, Belly Slide | Catch of the Day |
| Coco, apina | Fastball, Restuff | Prize Every Time |

## Taistelu

- **Sarjat**: Punch ja Kick jatkuvat toisistaan (P P P, P P K, P K P, K K, K P). Vaihtamalla nappia kesken sarjan loppuliike vaihtuu. Pohjassa pidetty nappi jatkaa sarjaa.
- **Sauva muuttaa liikkeen**: taakse vedettynä Punch on alakoukku, joka nostaa ilmaan, ja Kick on pyyhkäisy torjunnan ali. Kauempaa ne ovat Superman Punch ja Flying Kick. Napin teksti näyttää aina, mitä siitä juuri nyt lähtee.
- **Torjunta, heitto, lyönti**: torjunta pysäyttää lyönnit ja syö kestävyyttä, heitto menee torjunnan läpi, lyönti ehtii ennen heittoa. Viime hetken torjunta horjuttaa lyöjää. Kierähdys menee iskujen läpi.
- **Matto-ottelu**: kaatuneen päälle pääsee istumaan (Grab), sitten lyödään, kunnes alla oleva rimpuilee irti.
- **Toisto kuluu**: sama liike uudestaan sattuu joka kerta vähemmän, ja vastustaja oppii odottamaan sitä.
- **Erikoiset** maksavat oransseja palkkeja, jotka täyttyvät taistelemalla: napautus on ensimmäinen, taakse vedettynä toinen.
- **Vaihto**: kulmassa lepäävä saa osan täytteestä takaisin (ruskea osa palkissa).
- Lasi, törmäimet, palkintokuilu, putoava koura ja kallistuva kone ovat mukana taistelussa.

## Ohjaus

Puhelin: vedä renkaasta tai mistä tahansa nappien ulkopuolelta, nopea pyyhkäisy on kierähdys, napit oikealla, kulman muotokuva vaihtaa lelua. Näppäimistö: WASD tai nuolet, J lyönti, K potku, L heitto, I torjunta, U erikoinen, välilyönti kierähdys, 1–2 tai Tab vaihtaa, Esc tauko. Peliohjain toimii myös (testaamatta oikealla ohjaimella). Ensimmäinen ottelu alkaa ohitettavalla harjoituksella; se löytyy myös alkuvalikosta.

## Tiedostot

- `js/sim.js` taistelu 60 askelta sekunnissa, ei piirtoa eikä kelloa; sama siemen antaa saman taistelun. `moves.js` liikkeet ja lopetusliikkeet, `ai.js` tekoäly, `toys.js` luvut ja cupin joukkueet.
- `js/shapes.js` lelujen kaavat, `plush.js` tekee niistä verkon, luut ja kerrosturkin, `anim.js` nivelet jousina.
- `js/arena.js` automaatti, yleisö ja valot, `floor.js` iskujen jäljet ja harjoituksen nuoli, `icons.js` nappien kuvat, `fx.js` efektit, `audio.js` äänet ja musiikki, `main.js` ruudut, ohjaus, kamera ja laadun säätö (turkin kerrokset ja tarkkuus tippuvat, jos 60 fps ei pysy).
- `vendor/` three.js r180 (MIT), `fonts/` Chango ja Baloo 2 (OFL). Kaikki muu on tehty koodissa, ei kuvia eikä äänitiedostoja.

## Tarkistukset

```
node --test plush/tests/sim.test.js
node plush/tests/balance.mjs 200     # lelujen voittoprosentit, tekoäly vastaan tekoäly
node plush/tests/masher.mjs 50       # miten pitkälle cupissa pääsee hakkaamalla samaa nappia
python3 -m http.server 4173          # repon juuressa, sitten:
node plush/tests/browser.mjs         # 360, 390, 844x390 ja 1280 px, tai yksi: browser.mjs 390
```

`tests/look.html` näyttää lelut rivissä. `tests/film.mjs` tekee liikkeistä kuvasarjan. `index.html?debug` pysäyttää kellon ja antaa `game.run(sekunnit)`.
