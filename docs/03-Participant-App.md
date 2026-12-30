# App 3 · Participant (phone)

- **Event:** hash8 New Year's Eve · 31 December 2026
- **Runs on:** each person's phone, in the browser (no install)
- **Used by:** everyone at the event (around 60 people)
- **Theme:** Light by default, Dark from the sun/moon button
- **Version:** 1.0 · 30 Dec 2026

## 1. What this app does

Everyone uses the phone to take part:

- **React** to whatever is on the main screen
- **Poll:** vote, and see the result when the poll ends
- **Up vote** the media they want to see next
- **Drop** a song, video, reel or photo

There are 4 tabs at the bottom: **React · Poll · Up vote · Drop**.

## 2. Screens

| # | Screen | What it is for |
|---|---|---|
| P1 | Login · email | Join with a hash8 email |
| P2 | Login · code | Enter the 6-digit code |
| P3 | React | Send reactions |
| P4 | Poll · choose one | Vote when only one option is allowed |
| P5 | Poll · many options | Vote when many options are allowed |
| P6 | Poll · vote saved | Vote done, waiting for the result |
| P7 | Poll · result | Result after Control ends the poll |
| P8 | Up vote | Vote for what plays next |
| P9 | Up vote · after a drop | Your drop in the list, played list opened |
| P10 | Drop | Add a song, video, reel or photo |

### P1 · Login · email

![P1 Login email](screens/light/ph-login.jpg)

- Only **@hash8.io** emails can join. There is no password.
- Any other email shows "Please use your @hash8.io email".

### P2 · Login · code

![P2 Login code](screens/light/ph-code.jpg)

- With **LOGIN_CODE** set (what we use), everyone types the same 6-digit event code. No email is sent.
- Without it, a 6-digit code is sent to the email, with **Resend code**.
- **Join the party** checks the code. **Change email** goes back.

### P3 · React

![P3 React](screens/light/ph-react.jpg)

- At the top: **Live on the main screen**, with the type, title and who dropped it.
- 6 big buttons: 😂 Laugh, 🔥 Fire, 😍 Love, 👏 Clap, 🎉 Party, 😮 Wow. Each tap floats up on the phone and on the TV.
- People can tap as much as they like.
- **Your taps** and **whole room** counts.
- When the TV shows a big burst, a red banner appears here too (for example "🔥 ROOM IS ON FIRE · ×18 on TV").

### P4 · Poll · choose one

![P4 Poll choose one](screens/light/ph-poll.jpg)

- The question, then "Choose one". The circles mean only one pick.
- **Submit my vote** stays faded until an option is picked.

### P5 · Poll · many options

![P5 Poll many options](screens/light/ph-poll-many.jpg)

When Control allows many options, the line says "Choose all you like" and the boxes are square, so people can tick several.

### P6 · Poll · vote saved

![P6 Vote saved](screens/light/ph-poll-voted.jpg)

- **Vote saved ✓.** Results show here when the poll ends.
- **Change my vote** works until the poll ends.

### P7 · Poll · result

![P7 Poll result](screens/light/ph-poll-result.jpg)

- The same result the TV shows: a bar and percentage for each option.
- The gold ring marks the person's own pick.

### P8 · Up vote

![P8 Up vote](screens/light/ph-upvote.jpg)

- **Now playing** at the top.
- The list of media, **most votes first**. Each item is shown as a simple line: type, title and who dropped it. For example:
  - Song · Karuppa Kooda Vaa
  - Video · Jai Shree speaks about Denkanikottai
  - Reel · Comedy about Monday stand-ups
  - Reel · My motivation content, by Sudalai Mani
- **▲ button:** tap to upvote (it turns gold), and tap again to take the vote back.
- **There is no downvote.**
- The list re-sorts as the votes change.
- **Show played** opens the list of what already played.

### P9 · Up vote · after a drop

![P9 After a drop](screens/light/ph-upvote-dropped.jpg)

- After a drop, the app opens Up vote and shows "Dropped! It is in the list. Ask friends to upvote."
- The new item starts with the person's own vote.
- In this picture the played list is open at the bottom.

### P10 · Drop

![P10 Drop](screens/light/ph-drop.jpg)

- **Type:** Song, Video, Reel or Photo
- **Name:** the title people will see (for example the song name, or what the reel is about)
- **Link:** a Spotify, YouTube, Instagram or photo link
- **How it shows in the list:** a live preview of the line in Up vote
- **Drop it** adds it to the list. If the name is empty, it says "Give it a name first."

### P11 · New Year countdown

- **Last 30 minutes** before midnight, or whenever the TV shows the countdown: a dark card at the top of React shows the time left.
- **Last 10 seconds:** the phone goes full screen with the big seconds, and buzzes on each second.
- **At zero:** full screen **Happy New Year 2027** with fireworks, and a **Send 🎉 to the TV** button. It stays for 2 minutes. **Close** hides it.
- The card and the full screen follow the phone's Light/Dark theme.
- Phones always use the real midnight. A rehearsal in Control does not show on phones.

### P13 · Profile and log out

- Tap the round letter at the top right. A small menu shows your name and email and a **Log out** button.
- Log out goes back to the login screen with your email already filled in. Tap outside the menu to close it.

### P12 · Birthday wish

- When Control shows the birthday on the TV, every phone gets a full-screen **Happy Birthday** pop-up straight away, on any tab, with the photo, the name and **Wish (name) 🎂**. The phone vibrates. It comes again each time the TV switches to the birthday.
- Tap it: "Sent! Your name is on the TV". The pop-up closes. **Later** closes it without wishing.
- While the birthday is on the TV, a banner stays at the top of every tab with the photo and a **Wish 🎂** button. After wishing it shows **Wished ✓**.
- One wish per person.

## 3. What the phone sends and gets

| The phone sends | The phone gets |
|---|---|
| Reactions (every tap) | Now playing, from Control › Media |
| Poll vote | Open poll, then its result when Control ends it |
| Upvote / take vote back | The live list order and vote counts |
| Drops | Big burst banner, room reaction count |

Everything goes through the laptop that runs Control. If the network drops, the phone reconnects by itself.

## 4. Rules

- Only @hash8.io emails can join.
- Reactions have no limit.
- One vote per poll, or several when Control allows many options. The vote can change until the poll ends.
- Poll results are hidden until Control ends the poll.
- Upvote only. One upvote per item per person, and it can be taken back.
- The item with the most upvotes plays first, but Control decides when to press Play.
