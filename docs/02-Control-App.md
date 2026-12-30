# App 2 · Control (laptop)

- **Event:** hash8 New Year's Eve · 31 December 2026
- **Runs on:** one laptop at the event. The same laptop runs the backend, so it is not hosted anywhere.
- **Used by:** the event operators
- **Controls:** App 1 · TV screen. It also sends polls and results to App 3 · Participant.
- **Theme:** Light by default, Dark as an option (one switch for this app, a separate one for the TV)
- **Version:** 1.0 · 30 Dec 2026

## 1. What this app does

Everything shown on the TV and sent to phones is decided here:

- What the TV shows: Reactions, Poll, Agenda list or one Agenda item
- **Polls:** create, start, watch votes live, end and show the result
- **Media:** the list people dropped plus our own library, sorted by upvotes. Play it, mark it played or remove it.
- **Reactions:** live counts, **End session** with saved totals, and the big burst rule
- **Agenda:** what is on now, what is next, order and new items

The header always shows: TV connected, people online, what is on TV now, and the theme switch.

## 2. Screens

| # | Screen | What it is for |
|---|---|---|
| C1 | Home | Now playing, reactions, poll, agenda, New Year countdown and TV look at a glance |
| C2 | One agenda item on TV | Pick which agenda item the TV shows big |
| C3 | Polls · create | Write a new poll |
| C4 | Polls · live votes | Watch votes come in while the poll is open |
| C5 | Polls · ended | The result is on the TV and phones |
| C6 | Media · up next | The list to play, by upvotes |
| C7 | Media · played | Everything already played |
| C8 | Reactions | Live counts, End session, burst rule, ended sessions |
| C9 | Reactions · after End session | Totals of the session that just ended |
| C10 | Agenda | Run the agenda |

### Live bar (on every tab)

The bar at the top stays on screen on every tab:

- **TV live:** a small live copy of the TV, so the operator sees exactly what the room sees.
- **Show on TV:** six buttons: **1 Reactions · 2 Poll · 3 Agenda · 4 One item · 5 Countdown · 6 Birthday**. The keyboard keys **1 to 6** do the same.
- One status line: what is playing, what is next, reactions and people, and poll votes.
- Big buttons: **▶ Play next** (the top voted item), **End session**, and **End poll** while a poll is open.
- Every action shows a short message at the bottom, for example "TV: Poll".

### C1 · Home

- **Now playing:** title, who dropped it, upvotes and link. **▶ Play next** and **Mark as played**.
- **Reaction session:** reactions, people and running time, with **End session**.
- **Poll:** the question and votes, with **End poll & show result** and **Show on TV**.
- **Agenda:** on now and up next. **Move to next item**, **Show next on TV**, **Show list on TV**.
- **New Year countdown:** time left to midnight, a switch for "TV switches by itself 1 minute before midnight" (on by default), **Show countdown on TV** and **Rehearse on TV (20 sec)** / **Stop rehearsal**.
- **Birthday wish:** name, a short note and a photo (cropped to a square on the laptop, then saved on the server only, never in git). **Save & show on TV** puts it on the TV and opens the wish pop-up on every phone. Key **6** without a saved name takes you to the card first. The card shows the wish count and the names. **Clear wishes** starts over. Changing the name starts a new birthday with no wishes.
- **TV look:** Light or Dark. The countdown and birthday follow it too.

### C2 · One agenda item on TV

Use **Show on TV** on any agenda row (Agenda tab), or **Show next on TV** on Home. Key **4** shows the item chosen last.

### C3 · Polls · create

![C3 Create poll](screens/light/ctl-poll-create.jpg)

- **Question**
- **People can choose:** **Only one option** or **Many options**
- **Options:** 2 to 6. Add or remove them.
- **Quick start:** Food, Best performance or Blank fills in a starting poll.
- **Start poll & show on TV** opens voting on every phone and puts the poll on the TV.
- It shows a message if the question or the 2 options are missing.
- Results stay hidden on TV and phones until the poll ends.

### C4 · Polls · live votes

![C4 Live votes](screens/light/ctl-poll-live.jpg)

- Votes come in live, with bars, counts and percentages. **Only Control sees these numbers** while the poll is open.
- It shows how many of everyone in the room have voted.
- **End poll & show result** closes voting and sends the result to the TV and phones.
- **Show on TV** puts the poll back on the TV.

### C5 · Polls · ended

![C5 Poll ended](screens/light/ctl-poll-ended.jpg)

- The final result, with the winner highlighted.
- **Create a new poll** opens C3.
- **Earlier polls** lists past polls with their winner and number of votes.

### C6 · Media · up next

![C6 Media up next](screens/light/ctl-media.jpg)

- **Now playing** at the top, with **Mark as played**.
- **Up next** list, **sorted by upvotes** (most votes first). Each row has the type (Song, Video, Reel or Photo), the title, who dropped it and the votes.
- Actions on each row:
  - **Play:** it becomes Now playing, and the TV shows it on the Reactions screen. Whatever was playing moves to Played.
  - **Played:** move it straight to Played without playing it.
  - **Remove:** take it off the list.
- **Filter:** All, From people or Our library.
- **Add from our library:** type and title. It goes into the same list.

### C7 · Media · played

![C7 Media played](screens/light/ctl-media-played.jpg)

Everything already played, with the time it played and the reactions it got. **Put back in list** returns an item to Up next.

### C8 · Reactions

![C8 Reactions](screens/light/ctl-reactions.jpg)

- **Counting for:** what the current session is for (a song, video, reel or live person).
- Totals: reactions, people reacted (out of everyone in the room), top reaction, running time.
- **By emoji:** a bar for each of the 6 emojis.
- **Big bursts shown on TV:** each burst, with its count and time.
- **End session:** press when the person, song or video is over (see C9).
- **Big burst rule:** the same emoji from **N people** (default 3) within **2 seconds** goes big on the TV. The same emoji can burst again after **X seconds** (default 10).
- **End the session by itself when I press Play on the next media:** on by default. Leave it on for media, and use the End session button for live people.
- **Ended sessions:** a table of every session, with what played, how long, reactions, people, top reaction and biggest burst.

### C9 · Reactions · after End session

![C9 After End session](screens/light/ctl-session-ended.jpg)

After **End session**:

1. A **Session ended** card shows the totals: reactions, people reacted, top reaction, biggest burst and how long it ran.
2. The TV shows the same totals for 7 seconds (TV screen T3).
3. Counts start again from zero for the next one.
4. The session is saved as the first row of **Ended sessions**.

### C10 · Agenda

![C10 Agenda](screens/light/ctl-agenda.jpg)

- Each item shows its time, title, note and status (Done, On now, Up next, Later).
- **Set as now:** this item is On now. Items before it become Done, and the next one becomes Up next.
- **Show this on TV:** shows this one item big on the TV.
- **↑ ↓** change the order.
- **Add an item:** time and title.
- **Show full list on TV** puts the agenda list on the TV.

## 3. How the apps connect

```
Phones (App 3) ──► Laptop: Control + backend ──► TV (App 1)
  reactions, votes,      decides everything,          shows what
  drops, upvotes         keeps counts, sorts list     Control picks
        ◄──────────── poll result, now playing ◄──────────────
```

- The laptop runs the backend. The TV and the phones open a link to it.
- Votes, reactions, upvotes and drops arrive here live.
- Anything Control changes reaches the TV and phones at once.

## 4. Simple words used in the apps

| Word | Meaning |
|---|---|
| Play | Put this media on the main screen now |
| Mark as played / Played | It is done, so move it to the Played list |
| Remove | Take it off the list |
| Up next | Media waiting to play, most upvotes first |
| End session | Close the reaction counting for this person, song or video and show the totals |
| Big burst | The same emoji from many people at once, shown huge on the TV |
