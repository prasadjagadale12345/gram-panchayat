# Smart Gram Panchayat — स्मार्ट ग्रामपंचायत
Website + REST API in one app. Many users can use it at the same time; all data is stored on the server (`data/db.json`).
No `npm install` needed — only **Node.js 18 or newer**.

## Run
```
node server.js
```
Open http://localhost:3000 . To use it from a mobile phone on the same Wi-Fi, open `http://<computer-IP>:3000`.
Settings (optional): `PORT=8080 node server.js`, `DATA_DIR=/path/to/data`, `GP_SECRET=<long random text>` (token signing key).

## Demo logins (change these before real use!)
| Role | Email | Password |
|---|---|---|
| सरपंच | sarpanch@gp.in | sarpanch123 |
| ग्रामसेवक | gramsevak@gp.in | gramsevak123 |
| ग्रामपंचायत कर्मचारी | staff@gp.in | staff123 |
| नागरिक | citizen@gp.in | citizen123 |

Anyone can register as a citizen. The Sarpanch creates Gramsevak / staff accounts (Admin panel → कर्मचारी खाती).
To start fresh, stop the server and delete `data/db.json`.

## Use it like a mobile app (installable)
The site is an installable app (PWA): home-screen icon, full screen, bottom tab bar, opens even without internet.
1. Put it online with **HTTPS** (see below) — phones only allow "install" on https (or localhost).
2. Open the https address on the phone:
   - **Android (Chrome):** tap the "इन्स्टॉल" bar, or ⋮ menu -> *Install app / Add to Home screen*.
   - **iPhone (Safari):** Share button -> *Add to Home Screen*.
3. For a real **.apk** file / Play Store: open https://www.pwabuilder.com , enter your https address, choose *Android* -> download the package.

## Files (all in one folder)
- `server.js` — web server + API routing (rate limit on login, 8 MB body limit)
- `logic.js` — all API rules, roles and permissions, password hashing (scrypt), signed tokens (7 days)
- `index.html`, `style.css`, `app.js`, `pwa.js`, `qrcode.js`, `sw.js`, `manifest.webmanifest`, `icon-*.png`, `village.svg` — the mobile-friendly app. Map key: `config.js`

## API (JSON, send `Authorization: Bearer <token>`)
`POST /api/auth/register` · `POST /api/auth/login` · `GET /api/stats` · `GET|POST /api/notices` · `GET|POST /api/schemes` · `POST /api/schemes/:id/apply`
· `GET|POST /api/complaints` · `PUT /api/complaints/:id/status` · `GET|POST /api/certificates` · `PUT /api/certificates/:id` · `GET /api/applications` · `PUT /api/applications/:id`
· `GET|POST /api/taxes` · `POST /api/taxes/:id/pay` · `GET|POST /api/gramsabha` · `PUT /api/gramsabha/:id/minutes` · `GET|POST /api/works` · `GET /api/works/:id`
· `POST /api/works/:id/updates|expenses` · `GET /api/funds` · `GET /api/map` · `POST /api/ai/ask` · `GET /api/notifications` · `GET /api/citizens` · `GET|POST|DELETE /api/staff` · `GET /healthz`

## Going live on the internet
Host it on any Node host (Render, Railway, a VPS). Put it behind HTTPS (e.g. the host's built-in HTTPS or Nginx), set `GP_SECRET`,
keep `data/` on a persistent disk and back it up. This version stores data in one JSON file — fine for one village;
for heavy use move `logic.js` storage to a database such as PostgreSQL.
