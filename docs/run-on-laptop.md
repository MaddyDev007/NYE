# Eve Night · how to run

The **Control laptop** runs everything: the backend and all three apps. Nothing is hosted in the cloud.

| App | Open on | Address |
|---|---|---|
| Control | the laptop | `http://localhost:3000/control` |
| TV screen | the side TV's browser, full screen (F11) | `http://<laptop-ip>:3000/tv` |
| Participant | every phone | `http://<laptop-ip>:3000/` (same Wi-Fi), or the tunnel link |

## 1. One time setup

You need Node.js 18 or newer.

```bash
npm install
cp .env.example .env      # then fill it in (see below)
```

The settings in `.env`:

- **CONTROL_KEY:** the key that opens Control. If you leave it empty, one is made and printed when the server starts. It is saved in `data/control-key.txt`.
- **ROOM_SIZE:** how many people are in the room (default 58). The apps use it for "52 / 58".
- **Login mail (optional, recommended):** codes are sent by email.
  - For Gmail, turn on 2-step verification for the sending account. Then create an **App password** (Google Account › Security › App passwords).
  - Put the email in `SMTP_USER` and the app password in `SMTP_PASS`.
  - **Type it yourself into `.env` and never share it.**
  - If mail is not set up, the codes appear in Control under **Login codes**, and the operator tells people their code.

## 2. On the night

The easy way: one script does it all. It installs packages the first time, makes `.env` if it is missing, and starts the server.

```bash
./scripts/start.sh            # Linux / Mac
./scripts/start.sh tunnel     # also prints a https link for phones on any network
./scripts/start.sh reset      # asks, clears test data, then starts
```

On Windows, double-click `scripts\start.bat`, or run `scripts\start.bat tunnel` / `scripts\start.bat reset`.

Or start it by hand:

```bash
npm start
```

The terminal prints the Control key, the TV and phone addresses, and a **QR code** phones can scan to join.

**Join QR on the big screen:** open `http://<laptop-ip>:3000/join` on the TV or the main screen. It shows a large QR code and the link. With `./scripts/start.sh tunnel` the QR points to the Cloudflare link, so it works on any network.

**Phones cannot open the link on Wi-Fi?**
- The laptop firewall may block it. On Linux run once: `sudo ufw allow 3000/tcp`. On Windows, click **Allow** when the firewall asks on first start.
- Some office and guest Wi-Fi networks stop devices from seeing each other. Use `./scripts/start.sh tunnel` instead.

1. On the laptop, open `http://localhost:3000/control` and enter the key.
2. On the TV, open the TV address and press F11 for full screen. The "TV connected" chip in Control turns green.
3. Phones on the **same Wi-Fi** open the phone address.

**Phones on mobile data, or a Wi-Fi that blocks devices from seeing each other:** start a free Cloudflare tunnel in a second terminal and share the `https://….trycloudflare.com` link it prints:

```bash
npm run tunnel
```

The link changes every time the tunnel starts. Make a QR code of it for the room.

## 3. Good to know

- **Keep the laptop awake and on charge.** Turn off sleep for the night.
- Everything is saved in `data/state.json`. If the laptop restarts, run `npm start` again and everything carries on: logins, counts, polls, media, ended sessions.
- **Start the event with clean data** (after testing): `npm run reset`. This clears polls, media, sessions and logins. The agenda goes back to the sample, so edit it in Control.
- Theme: each phone and the Control laptop have their own Light/Dark switch. Control › TV screen › **TV look** sets the TV.
- Limits: one person can tap at most 8 reactions a second and have up to 10 drops waiting.
- A load test with 60 phones sending 280 reactions a second used about 12% CPU and 80 MB of memory on the server.

## Files

```
src/index.js        web server, realtime connections, login endpoints
src/event.js        all event rules: reactions, bursts, End session, polls, media, agenda
src/auth.js         login (@hash8.io only)
src/config.js       reads .env
public/tv/          App 1 · TV screen
public/control/     App 2 · Control
public/phone/       App 3 · Participant
public/shared/      theme (light/dark) and helpers
data/               saved event data (made at first start)
```
