# Eve Night · hash8 New Year's Eve event apps

Three small web apps for the hash8 New Year's Eve party on **31 December 2026** (about 58 people). One Node.js server runs all three.

| App | Address | Runs on | What it does |
|---|---|---|---|
| **TV screen** | `/tv` | Side TV next to the main screen | Shows reactions (with big bursts), the poll and its result, the agenda, or the New Year countdown |
| **Control** | `/control` | The operator's laptop (needs the Control key) | Picks what the TV shows, runs polls, plays media by upvotes, ends reaction sessions, edits the agenda |
| **Participant** | `/` | Every phone (@hash8.io login) | React, Poll, Up vote, Drop a song or video |
| Join QR | `/join` | TV or main screen | A big QR code that opens the phone app |

Theme: gold, black and velvet red. Light by default, Dark as an option in every app.

## Project structure

```
src/                 server (Node.js + Express + Socket.IO)
  index.js           web server, realtime connections, login endpoints, join QR
  event.js           event rules: reactions, bursts, End session, polls, media, agenda
  auth.js            login (@hash8.io only): one event code, or a code by email
  config.js          settings from .env or the host's environment
public/              the three apps (plain HTML, CSS and JS, no build step)
  tv/  control/  phone/  shared/
scripts/             start.sh (Linux/Mac) and start.bat (Windows) for running on a laptop
docs/                app documents, screens, PDFs and the design source
Dockerfile           container for any cloud host
render.yaml          one-click setup on Render
railway.json         setup on Railway
.env.example         every setting, with notes
```

Event data is saved in one JSON file in `DATA_DIR` (default `data/`). There is no database.

## Run on a laptop

You need Node.js 18 or newer.

```bash
npm install
cp .env.example .env      # set CONTROL_KEY, LOGIN_CODE, ROOM_SIZE
./scripts/start.sh        # Windows: scripts\start.bat
```

The terminal prints the Control key, the TV and phone links, and a QR code. Phones must be on the same Wi-Fi. For phones on any network, run `./scripts/start.sh tunnel`, which adds a free Cloudflare link.

The full guide, with Wi-Fi and firewall tips, is in [docs/run-on-laptop.md](docs/run-on-laptop.md).

## Host it online

### Render (recommended)

1. Sign in at render.com with GitHub.
2. Open **New › Blueprint** and pick this repo. Render reads `render.yaml`.
3. When it asks for values, set:
   - **LOGIN_CODE:** the 6-digit event code
   - **SMTP_USER / SMTP_PASS:** leave empty unless you send codes by email
4. Click **Apply**. When the deploy is done, the service page shows the address, e.g. `https://eve-night.onrender.com`.
5. Find the Control key under **Environment › CONTROL_KEY**. Render generates it.

`render.yaml` uses the **Starter** plan with a 1 GB disk, so logins, polls and media survive restarts and deploys. On the Free plan there is no disk. The server also sleeps after 15 minutes without visitors, and data is lost when it sleeps or redeploys. To use Free anyway, change `plan: starter` to `plan: free`, delete the `disk:` block, and delete `DATA_DIR`.

### Railway

1. Go to railway.com › **New Project › Deploy from GitHub repo** and pick this repo. It builds from the `Dockerfile`.
2. Under **Settings › Networking**, click **Generate Domain**.
3. Add a **Volume** mounted at `/data`, so data is kept.
4. Under **Variables**, add `CONTROL_KEY` and `LOGIN_CODE`.

### Any server with Docker

```bash
docker build -t eve-night .
docker run -d -p 3000:3000 -v eve-data:/data -e CONTROL_KEY=your-key -e LOGIN_CODE=123456 eve-night
```

**Keep one instance only.** The live state is held in memory by one server.

## Settings

| Variable | Default | What it does |
|---|---|---|
| `CONTROL_KEY` | made at start | Key to open Control. **Always set this online.** |
| `LOGIN_CODE` | empty | One 6-digit code for everyone. When set, no email is sent. |
| `ALLOWED_DOMAIN` | `hash8.io` | Only this email domain can join |
| `ROOM_SIZE` | `58` | People in the room, shown as "52 / 58" |
| `DATA_DIR` | `data` | Where event data is saved. Use the persistent disk online. |
| `PUBLIC_URL` | auto | The https address for the join QR. Render and Railway fill it in. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | Gmail | Send login codes by email (Gmail needs an App password) |
| `COUNTDOWN_TO` | `2027-01-01T00:00:00+05:30` | The moment the New Year countdown reaches zero |
| `PORT` | `3000` | Cloud hosts set this for you |

Never commit `.env`. Put secrets in the host's environment settings.

## Commands

```bash
npm start          # start the server
npm run dev        # restart on file changes
npm run reset      # clear event data (polls, media, sessions, logins)
npm run check      # syntax check of the server files
npm run deploy     # push to GitHub and start a Render deploy (needs RENDER_DEPLOY_HOOK in .env)
```

## Documents

- [docs/01-TV-App.md](docs/01-TV-App.md), [docs/02-Control-App.md](docs/02-Control-App.md), [docs/03-Participant-App.md](docs/03-Participant-App.md): one document per app
- `docs/screens/`: every screen in light and dark
- `docs/pdf/`: the screens and documents as PDF
- `docs/design/`: source of the clickable screens
