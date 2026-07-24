# Weave — Music App with Sonic Sync

A real, runnable full-stack music app prototype: Express + JSON-file backend,
vanilla JS frontend, and a genuinely working "Sonic Sync" feature — a live
taste-matching algorithm that blends two users' actual listening history into
a hybrid playlist, visualized as two waveforms braiding together.

This is a learning/demo project, not production software. See "What's real
vs. simplified" below before you show this to anyone or try to ship it.

## Quick start

Requires Node.js 18+.

```bash
cd backend
npm install
npm run seed      # populates demo users, tracks, plays, friendships
npm start         # runs on http://localhost:4000
```

Then open `http://localhost:4000` in a browser. Pick any seeded profile
(Asha, Marcus, Priya, Theo, Nia, or Sam) to log in — no password needed in
this prototype.

## What changed in this revision

- **Volume control now actually works.** The slider was pure markup before
  — no JS ever listened to it, and `audioEngine.js` had no way to change its
  output level even if something had. Both are fixed: the slider supports
  click, drag, and touch, there's a mute toggle that remembers your last
  level, and it drives both playback paths (the real `<audio>` element and
  the generated-tone engine) consistently.
- **Cover art is now generated, not scraped or duplicated.** Earlier art was
  a handful of images reused across unrelated songs (several files were
  byte-for-byte duplicates under different names). Every track, playlist,
  and genre tile now gets a unique piece of art generated deterministically
  from its id — no external images, nothing that could be someone else's
  copyrighted movie poster or album cover.
- **A correction, in the interest of being upfront:** a previous revision of
  this repo added a `downloadTamilSongs.js` script that pulled 4 real Tamil
  film songs (Hosanna, Adiye, Karuppu Nerathazhagi, Ayyayo Nenju) from an
  unofficial archive.org mirror. That's an unlicensed copy of commercial
  recordings, not something safe to build on, so both the script and the
  downloaded files have been removed. Those tracks now fall back to the
  generated-tone engine like every other track without a linked file — see
  "Making the music actually play" below for how to add real, legally
  obtained audio instead.
- **Lyrics panel**, with time-synced line highlighting and slide/scale
  transitions as playback advances — tap the lyrics icon next to the volume
  control. Only the fictional catalog tracks have lyrics (original text
  written for this app); real commercial tracks correctly show a "not
  available" state rather than reproduced or invented lyrics — see
  `seed.js` for the reasoning.
- **4 new 2026 catalog entries**: "Chikiri Chikiri" and "Rai Rai Raa Raa"
  from *Peddi* (Telugu, music by A.R. Rahman), "Raavana Mavandaa" from
  *Jana Nayagan* (Tamil, music by Anirudh Ravichander), and "Pattampoochi"
  from *Vishwanath & Sons* (Tamil, music by G.V. Prakash Kumar) — metadata
  only (title/artist/album, verified against recent coverage), same
  generated-audio fallback as everything else without a licensed file.

## Making the music actually play (real audio)

Out of the box, tracks have no licensed audio attached (see "What's real
vs. simplified" below for why). To hear real, legal audio:

1. Download a few royalty-free / CC0 tracks from any of these (open in your
   own browser — these aren't reachable from a sandboxed dev environment,
   but work fine from a normal computer):
   - https://archive.org/details/royalty-free-music
   - https://pixabay.com/music/
   - https://mixkit.co/free-stock-music/
   - https://freemusicarchive.org/
2. Drop the downloaded `.mp3` files into `backend/public-audio/`.
3. Run:
   ```bash
   npm run link-audio
   ```
   This scans the folder and automatically attaches each file to a track
   in the database that doesn't have audio yet, and prints what it linked.
4. Restart the server (`npm start`) and play those tracks — you'll hear the
   real file. Tracks that still have no linked audio fall back to a
   generated tone pattern (see `audioEngine.js`) so the player never goes
   completely silent, but it's not real music until you do steps 1-3.

You can run `npm run link-audio` again any time after adding more files —
it only touches tracks that don't already have audio assigned.

To explore Sonic Sync: log in as Asha, go to the sidebar's "Sonic Sync" item,
pick a friend, and click "Run Sonic Sync." The taste-match, tempo-overlap,
and mood-sync percentages are computed live from the seeded play-history
data — they're different for every pair because the underlying listening
profiles are genuinely different, not randomized.

## Project structure

```
weave-app/
├── backend/
│   ├── package.json
│   └── src/
│       ├── server.js              # Express entry point, mounts all routes
│       ├── db/
│       │   ├── store.js           # tiny JSON-file datastore (read/write helpers)
│       │   ├── seed.js            # populates demo catalog, users, plays, friendships
│       │   └── data/weave.json    # the actual "database" file (created on first seed)
│       ├── routes/
│       │   ├── users.js           # GET /api/users, /api/users/:id, /api/users/:id/friends
│       │   ├── tracks.js          # GET /api/tracks, POST .../play, POST .../like
│       │   ├── playlists.js       # GET/POST /api/playlists
│       │   ├── library.js         # GET /api/library/:userId (+ /recent, /top-genres)
│       │   └── sonicSync.js       # POST /api/sonic-sync, GET /api/sonic-sync/history/:userId
│       └── services/
│           └── matchingService.js # the actual taste-matching algorithm
└── frontend/
    └── public/
        ├── index.html             # app shell, all views, lyrics panel markup
        ├── styles.css
        ├── audioEngine.js         # Web Audio synth engine + volume control
        └── app.js                 # calls the real API, generative art, lyrics — no hardcoded demo data
```

## How Sonic Sync actually works

`matchingService.js` does three real things:

1. **Genre vector** — for each user, it tallies which genres they've played
   (weighting completed plays higher than skipped ones) and normalizes that
   into a proportion vector, e.g. `{ Indie: 0.4, "Lo-fi": 0.35, Rock: 0.25 }`.
2. **Cosine similarity** — compares the two users' genre vectors
   mathematically to produce the taste-match percentage. Two people who
   both mostly listen to Indie/Lo-fi will score high; an Indie listener and
   a Hip-Hop listener will score low — and the demo data proves this (Asha
   vs. Marcus consistently lands around 15-20%, not a flattering fake 80%).
3. **Tempo & mood overlap** — averages each user's BPM and valence (a
   "musical positivity" score, 0-1) across their play history and converts
   the difference between the two into a 0-100 overlap score.

The hybrid playlist is built by interleaving each person's most-played
tracks, with tracks in a *shared* genre tagged `"blend"` and tracks unique
to one person tagged with that person's name — visible in the UI as the
colored source tags.

This is real, inspectable logic — open `matchingService.js` and change the
genre weighting or BPM formula to see results shift.

## What's real vs. simplified (read this before going further)

**Real:** the API contract, the matching algorithm, the data model, the
play/like event logging, and the fact that the frontend has zero hardcoded
content — everything you see comes from an HTTP call.

**Simplified, on purpose, for a runnable demo:**
- **No bundled licensed/royalty-free audio files.** I can't download or
  bundle audio for you directly (more on why below), but the app is fully
  wired to play real files the moment you drop them in `backend/public-audio/`
  and run `npm run link-audio` — see the "Making the music actually play"
  section above. Tracks without a linked file fall back to
  `audioEngine.js`, a Web Audio synth that generates real, audible tones
  shaped by that track's actual bpm/genre/energy fields — not silence, but
  not a recording either.
- **No actual commercial catalog (Spotify/Apple Music's songs).** That
  requires a direct licensing deal with labels, not an API key — there's no
  shortcut available to any developer, indie or otherwise.
- **No authentication.** The login screen is a profile picker, not a real
  auth flow. There's no password hashing, sessions, or JWTs wired up.
- **JSON file instead of a real database.** `store.js` reads/writes one
  JSON file on every request. This is fine for a demo with a handful of
  users; it will not hold up under concurrent writes at real scale. Swapping
  in Postgres means rewriting `store.js`'s functions to run SQL queries
  instead of file reads — the route files wouldn't need to change.
- **The "blend edit" AI-generated transition tracks from the original
  concept aren't implemented.** This version's hybrid playlist is a smart
  reordering/tagging of existing catalog tracks, which is realistic to ship.
  Actual AI-generated audio transitions between two songs would need a
  separate integration with something like Suno's or Mubert's generation
  API and is a meaningfully bigger project.

## Natural next steps, in order of effort

1. Wire `<audio>` playback against royalty-free tracks (Jamendo API) to make
   it actually play music.
2. Add real auth (even just bcrypt + sessions) before letting anyone but you
   use it.
3. Move `store.js` to Postgres once you have more than a handful of test
   users, since concurrent JSON file writes aren't safe at scale.
4. Turn the batch-style matching computation into a scheduled job (e.g. a
   nightly cron) once you have enough users that computing it live on every
   request gets slow — same pattern as Spotify Blend's daily refresh.
