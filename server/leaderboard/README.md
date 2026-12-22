# Gravel Ridgen yhteinen Top-lista

Cloudflare Worker ja yksi SQLite-pohjainen Durable Object. Peli lähettää uusintakoodin, ja palvelin lukee siitä nimimerkin, ajotilan ja ajan. Se ajaa ajon läpi pelin omalla simulaatiolla (`v07/`) ennen kuin aika pääsee listalle.

| Kutsu | Mitä tekee |
| --- | --- |
| `GET /board?mode=turnpp` tai `contact` | 20 nopeinta ja ajajien määrä |
| `GET /run/<id>` | yhden ajajan paras ajo ja sen uusinta |
| `POST /run` | tarkistaa ja tallentaa uusinnan (runko on koodi) |
| `POST /run?dry=1` | tarkistaa tallentamatta |
| `DELETE /run/<id>` | poistaa ajon, vaatii `x-admin-key`-otsakkeen |

Tallennettavat tiedot: nimimerkki, ajotila, kierrosaika, tallennusaika ja uusinta. IP-osoitetta käytetään vain muistissa lähetysten rajaamiseen (8 minuutissa), eikä sitä tallenneta. Ajotilaa kohti säilytetään 500 nopeinta ajajaa.

## Käyttöönotto

1. Luo Cloudflaressa API-avain mallista **Edit Cloudflare Workers**.
2. Lisää tähän repoon salaisuudet `CLOUDFLARE_API_TOKEN` ja `CLOUDFLARE_ACCOUNT_ID` (Settings → Secrets and variables → Actions).
3. Aja Actions-välilehdeltä **Leaderboard**. Se testaa, julkaisee ja tarkistaa lopuksi oikealla palvelimella, että uusinta ajetaan läpi. Myöhemmin julkaisu käynnistyy, kun `main` muuttuu.

Tietokantaa ei tarvitse luoda käsin. Ajojen poistamista varten aseta Workerille salaisuus `ADMIN_KEY` Cloudflaren hallinnassa. Ilman sitä poisto ei ole käytössä.

## Testit

```sh
node --test server/leaderboard/tests/board.test.mjs
cd server/leaderboard && npx wrangler dev --local --port 8790 --var ALLOWED_ORIGIN:http://127.0.0.1:4173
BOARD_URL=http://127.0.0.1:8790 node server/leaderboard/smoke.mjs
```

Pelin saa samaan paikalliseen palveluun osoitteella `http://127.0.0.1:4173/v07/?board=http://127.0.0.1:8790`.
