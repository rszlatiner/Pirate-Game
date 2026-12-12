# The Curse of the Missing Hat

A humorous pirate choose-your-own-adventure for a creative writing class.
Single self-contained web page: open `index.html`, or host the folder on any static host (Vercel, Netlify, GitHub Pages).

## Features
- **10 endings**, items, dice-roll choices and a Rewind button
- **Crew hub:** four crew members must be visited before sailing; every side character has a job in the plot
- **8 allies** to befriend (befriend them all to unlock the Grand Alliance ending)
- **Doubloon leaderboard** (stored per device) with score breakdown and copyable score card
- **Saved journeys:** save and continue adventures, view completed routes, and back up / import with a code
- **5 Captain's Log writing prompts** (students can copy their log into a document)
- Progress saved in the student's own browser

## New: scenes, sound and vocabulary
- **Illustrated scenes:** every passage has an animated SVG scene (waves, stars, confetti, bobbing characters). Respects reduced-motion settings.
- **Sound effects:** synthesised in the browser (no audio files). Use the Sound button to mute; the choice is remembered.
- **Captain's Word Test (Grades 8-9):** optional deck activity with 5 questions from 22 Tier-2 words (fill-in-the-blank and meaning-in-context). Earn up to 5 doubloons; correct words go on the Word Wall in the Captain's Log, and a log prompt asks students to use three in a paragraph. Word Wall is included in backup codes.

## Sidekicks
Choose Gerald (parrot), Clawdia (crab), Sir Chews-a-Lot (goat) or **Koko**, a silly white shih tzu who appears beside your pirate in the illustrated scenes, with his own jokes and a yip sound effect.

## Two worlds: Pirate Seas and Deep Space
A toggle on the title screen switches between the pirate adventure and **Lost in Space: The Missing Fuel Cell**, a second humorous story with its own crew (Captain Dot, Chef Gizmo, Navigator Luna, Engineer Pip, BRENDA the AI, Gloop, Queen Zzyx, Rusty, Old Man Orbit and Duchess Fluffnut), 7 endings, new illustrated scenes, a space colour theme, and its own Grade 8-9 word test. Leaderboards are kept separately per world; Koko can join the space mission too, with a helmet.

## Koko: a joinable character in every adventure
Koko, the silly white shih tzu, is one of the sidekicks students can pick in **every** world (Pirate Seas and Deep Space). Each world also has its own sidekicks: Gerald, Clawdia and Sir Chews-a-Lot for pirates, and Bleep, Zorp and Meowton for space. When Koko is chosen he appears in every scene (with a space helmet in Deep Space), has his own jokes, and yips.

The space mission also has three extra allies: **Vendy** the advice vending machine, **Sheriff Tailswing** the comet, and **Professor Quark** the very slow space tortoise. The Galactic Alliance ending needs all eleven friends.

## Class mode (multiplayer)

Tap **👥 Class mode** on the title screen.

**Teacher:** choose *Host Pirate Seas* or *Host Deep Space*. A 4-letter room code appears; show it on the projector. When the crew has joined, press **Start the adventure**.

**Students:** open the same site on their own device, tap *Class mode*, type the code, and build a character: made-up name, job (roles differ per world), skin, outfit, hat, sidekick (Koko is available in both worlds) and a catchphrase.

How it plays:
- One shared story. The class votes on each choice; the teacher presses **Lock in the class vote** (ties are broken at random) or taps a choice to override the vote.
- A rotating **spotlight** student is the "you" of each scene. Their character is drawn into the scene and their job adds a funny line.
- Each job unlocks a one-time **role action** at the hub scenes (⭐ buttons) that earns the whole crew bonus coins, so every job matters.
- ✍️ Log prompts go to every student's device; answers collect in the teacher's **Class Log** (with a copy button).
- The vocabulary round is taken by every student; the crew's reward is the class average.
- The teacher can rewind, skip the spotlight, kick a player, clear a catchphrase, turn on auto-advance, and close the room. Refreshing the teacher's page resumes the room (Class mode, *Resume my room*).

How it works: the teacher's device runs the story and broadcasts each scene; students only send votes, log entries and word-test results. Messaging uses Supabase Realtime Broadcast, and a small `rooms` table stores a snapshot so a refresh can recover. Setup SQL is in `supabase/rooms.sql`. The project URL and publishable (anon) key are at the top of `mp.js`.

Notes: class mode needs the live site (it cannot connect inside a sandboxed preview). Rooms are open by design: anyone with the code can join, so remind students to use made-up names. Don't put personal data in names or catchphrases.
