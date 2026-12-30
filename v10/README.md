# GOPs Rally 0.10: uusi ulkoasu, moottoriäänet ja rata joka autolle

0.9 (kuvaus: [v09/README.md](../v09/README.md)) ja sen päälle tarkempi piirto, omat moottoriäänet kaikille autoille ja kaksi uutta rataa. Ajomalli, autojen luvut ja 0.9:n neljä rataa ovat tavulleen ennallaan, joten kierrosajat ja uusinnat ovat samat. `tests/same.test.mjs` valvoo tätä. Tallennusavaimet (`gops.rally9.*`) ja uusintaversio ovat siksi yhteiset 0.9:n kanssa.

## Radat ja autot

Kovaa ajavan testikuljettajan (`tests/hard-driver.mjs`) paras lentävä kierros eteenpäin, ero radan nopeimpaan:

| Rata | KETTU | SUSI | ILVES | KARHU |
|---|---|---|---|---|
| Gravel Ridge | +0,5 % | **nopein** | +3,2 % | +5,5 % |
| Rainy Hollow | +2,1 % | **nopein** | +6,2 % | +7,1 % |
| Frost Lake | **nopein** | +7,8 % | +2,6 % | +0,2 % |
| Salmonsnake Tail | +0,4 % | **nopein** | +3,8 % | +10,1 % |
| Lynx Lanes (uusi) | +3,5 % | +6,1 % | **nopein** | +10,4 % |
| Bear Mire (uusi) | +2,7 % | +3,5 % | +7,9 % | **nopein** |

- **Lynx Lanes** (3,3 km, `lynx.mjs`): kyläteitä mäkeen ja alas, mutka toisensa perään, puolet asfalttia ja puolet soraa. Ei hyppyjä. Takaperin KETTU on 0,2 % päässä ILVEKSESTÄ.
- **Bear Mire** (3,4 km, `bear.mjs`): pitkiä mutapätkiä ja kahlaamoita suon ympäri, yksi hyppy lähtösuoralla.

`circuit-driver.mjs` ajaa mutkat niin varovasti, että pito tuskin vaikuttaa. Autojen vertailuun sitä ei voi käyttää.

## Piirto

- `forest.mjs` piirtää radan latauksessa kerran tienvarren metsän ja rinteet nauhaksi (4096 × 128), josta märkä asfaltti ja lätäköt lukevat heijastuksen. Nauha on sidottu tiehen eikä kameraan, joten kallistus ei hypäytä kuvaa. Heijastusta venytetään katsojaa kohti, koska pystynäytön korkea kamera näkisi muuten lähes pelkkää taivasta.
- `fine.mjs` tekee autojen, puiden ja talojen lähimallit ja pintojen tekstuurit, `objects.mjs` ihmiset, eläimet, kaluston ja helikopterin. Tarkat mallit piirretään vain lähellä. Törmäysmuodot ja paikat eivät muutu.
- `flight.mjs`: helikopteri lentää tasoitettua linjaa ja kallistuu kiihtyvyytensä mukaan.

## Äänet

`engine.mjs` tekee joka autolle oman moottorin samalla tavalla: sylinterien paineiskut soivat pakoputken läpi. Ei näytteitä eikä oskillaattoreita. KETTU on malli ja ennallaan. SUSI on ulvova V6, ILVES korkealla kiertävä kuiva nelonen ja KARHU avoputkinen V8. Vanha saha-aaltoääni on poistettu; sen voi yhä kuulla `v09/`:ssä. `tests/listen.html` soittaa autot peräkkäin ja sokkona.

## Rajat

- Yhteistä listaa ei ole, kuten ei 0.9:ssäkään: `OPEN` (`community.mjs`).
- Mitalirajat uusille radoille on arvioitu testikuljettajasta, ei ihmisistä.
- Kaadetut kyltit ja liikkuvat eläimet eivät näy heijastuksissa.
- Safari on testaamatta. Oikean puhelimen ruutunopeus uusilla radoilla on mittaamatta.

## Tarkistukset

Palvelin ja muuttujat kuten `v08/README.md`:ssä, osoite http://127.0.0.1:4173/v10/.

```sh
node --test v10/tests/*.test.mjs
node v10/tests/phone.mjs
node v10/tests/circuit-browser.mjs
node v10/tests/budget.mjs
```
