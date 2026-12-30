# App 1 · TV screen

- **Event:** hash8 New Year's Eve · 31 December 2026
- **Runs on:** the side TV next to the main screen, in a browser, full screen at 1920 × 1080
- **Controlled by:** App 2 · Control (laptop)
- **Theme:** Light by default, Dark as an option
- **Version:** 1.0 · 30 Dec 2026

## 1. What this app does

The main screen plays the video, the song or the live performance. This TV stands next to it and shows only what the room needs to see around that:

1. **Reactions** for what is playing right now
2. **Poll**: the question while voting is open, the result after it ends
3. **Agenda**: the full list, or one item big

Nobody touches the TV. The Control app decides which of these the TV shows, and it switches at once. The app is kept very light: it draws text and emojis, and it never plays video itself.

## 2. Screens

| # | Screen | When it shows |
|---|---|---|
| T1 | Reactions | Control picks "Reactions" |
| T2 | Reactions · big burst | The same emoji comes from 3 or more people within 2 seconds |
| T3 | Reactions · End session totals | Control presses **End session** (shows for 7 seconds) |
| T4 | Reactions · after End session | Right after T3: counts start from zero |
| T5 | Poll · voting open | Control starts a poll |
| T6 | Poll · result | Control ends the poll |
| T7 | Agenda · full list | Control picks "Agenda list" |
| T8 | Agenda · one item | Control picks "Agenda · one item" and chooses the item |

### T1 · Reactions

![T1 Reactions](screens/light/tv-reactions.jpg)

- At the top: **Now on the main screen**, with the type (Song, Video, Reel, Photo or Live), the title and who dropped it.
- Every reaction from a phone floats up as a small emoji, so the screen always feels alive.
- At the bottom: the count for each of the 6 emojis (😂 🔥 😍 👏 🎉 😮) and how many people are reacting, out of everyone in the room.

### T2 · Reactions · big burst

![T2 Big burst](screens/light/tv-burst.jpg)

- **Rule:** the same emoji from **3 or more different people within 2 seconds** sets off a big burst. In a room of 60, even 2 or 3 people reacting together is a real moment.
- The emoji appears huge in the middle and explodes outward, with a gold ring and a live count (for example "× 18 · THE ROOM IS ON FIRE"). It lasts about 3 seconds.
- The same emoji can burst again only after 10 seconds, so a different emoji can take the next moment (for example 😂 now and 🔥 a few seconds later).
- Only one burst shows at a time. Control can change the numbers (people, seconds, wait time).

### T3 · Reactions · End session totals

![T3 End session totals](screens/light/tv-wrap.jpg)

When Control presses **End session** (the person, song or video is over), the TV shows **That moment, in numbers** for 7 seconds:

- **Reactions:** total reactions in the session
- **People reacted:** how many different people reacted, out of everyone in the room
- **Top reaction:** the emoji used most, and its count
- **Biggest burst:** the largest burst, and its count

### T4 · Reactions · after End session

![T4 After End session](screens/light/tv-fresh.jpg)

All counts go back to zero for the next person, song or video. The totals from T3 are saved in Control.

### T5 · Poll · voting open

![T5 Poll open](screens/light/tv-poll-open.jpg)

- Shows the question and the options (up to 6), and says whether people pick one option or many.
- **No numbers are shown while voting is open.** Only the count of people who voted moves ("37 of 58 voted").

### T6 · Poll · result

![T6 Poll result](screens/light/tv-poll-result.jpg)

- Appears the moment Control ends the poll.
- Every option gets a bar with its percentage and number of votes. The top option is marked **WINNER**.
- Phones show the same result at the same time.

### T7 · Agenda · full list

![T7 Agenda list](screens/light/tv-agenda.jpg)

- Every agenda item has its time, title and a short note.
- Status: **DONE** (dimmed), **ON NOW** (gold), **UP NEXT** and **LATER**.
- Control sets which item is on now, and the rest follows from that.

### T8 · Agenda · one item

![T8 Agenda one item](screens/light/tv-focus.jpg)

- One item, very big: the label (UP NEXT or ON NOW), the title, the note and the time.
- A small line shows what is on now.
- Control chooses which item.

### T9 · New Year countdown

![T9 Countdown](screens/dark/tv-countdown.jpg)

- Counts down to **12:00 AM, 1 January 2027** (India time). Hours, minutes and seconds in three boxes.
- In the last 60 seconds only the seconds show, very big. In the last 10 seconds they turn red with a pop on each second ("Count with us!").
- At zero: **Happy New Year 2027** with fireworks. Reactions from phones float over it, and big bursts work again.
- It follows the **TV look**. Light: deep gold numbers with soft shadows, and gold, red and orange fireworks. Dark: glowing numbers and bright fireworks.
- It switches on **by itself 1 minute before midnight**. Control can turn that off, or show the countdown at any time.
- A **rehearsal** (a 20 second countdown) shows a small REHEARSAL tag. Phones do not see a rehearsal.
- Every screen asks the server for its time, so the TV, phones and Control reach zero together.

### T10 · Birthday wish

- Big round photo with a turning gold ring and a cake badge, **Happy Birthday**, the name and the note.
- Confetti and soft fireworks. They follow the TV look.
- A **Wishes** panel on the right with the count. Each new name slides in at the top, and a few 🎂🎉🎈 float up.
- Shown with key **6** or **Save & show on TV** in Control.

## 3. Where the data comes from

| What the TV shows | Comes from |
|---|---|
| Which screen is on | Control › TV screen |
| Now playing | Control › Media (the item set to Play) |
| Reactions and counts | Phones (App 3) through the laptop backend |
| Burst rule | Control › Reactions › Big burst rule |
| Poll question, options, result | Control › Polls |
| Agenda and status | Control › Agenda |
| Light or Dark | Control › TV screen › TV look |

The TV, the phones and Control all connect to the laptop that runs Control. If the connection drops, the TV reconnects by itself and picks up the current screen.

## 4. Theme

- **Light (default):** cream background, deep-gold text, white cards
- **Dark:** black background, gold text, velvet-red corners

Both use the event colors: gold, black and velvet red. The demo bar on the design (the buttons at the bottom) is only for trying the screens and is not part of the real TV.

## 5. Not in this app

- No buttons and no login. Nobody interacts with the TV.
- No video player. The main screen plays the media.
