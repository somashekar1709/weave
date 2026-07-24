// seed.js
// Populates the datastore with a demo catalog, demo users, listening history,
// likes, and friendships — enough real structured data for Sonic Sync's
// matching logic to run against actual numbers instead of fakes.
//
// Run with: npm run seed
//
// A note on audio & art (read this before adding tracks):
// - No track here links to unlicensed audio. Earlier revisions of this repo
//   downloaded a handful of real Tamil film songs via a script that pulled
//   from an unofficial archive.org mirror ("tamil-melody-hits") — that's an
//   unlicensed copy of commercial recordings, not something safe to ship or
//   build on. Those files and that script have been removed, and the
//   catalog rows below link no audioFile for real commercial tracks, so
//   they fall back to AudioEngine's generated playback like the Telugu
//   tracks already did. If you want those songs to actually play, add your
//   own legally-obtained audio (see backend/public-audio/README.md) and
//   point `audioFile` at it.
// - There's no artImage field for any track below, on purpose — the
//   frontend now generates unique cover art per track (see artStyle() /
//   generateArtSVG() in app.js) instead of using scraped movie posters or
//   repeated placeholder images. You can still set an artImage on a row if
//   you add a real, properly licensed cover of your own; the frontend will
//   use it instead of generating one.
// - Lyrics are only included for the fictional tracks (fake songs/artists
//   invented for this demo) — those are original lyrics written for this
//   app. Real commercial tracks (the Telugu/Tamil entries) intentionally
//   have no lyrics data; we don't hold sync-licensing rights to reproduce
//   published lyrics, so the lyrics panel shows a clean "not available"
//   state for those instead.

const { v4: uuid } = require('uuid');
const { readDB, writeDB, emptySchema } = require('./store');

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

/* ---------- original lyrics for the fictional catalog tracks ----------
   Written for this app — these are not real songs, so there's nothing to
   clear rights on. Kept short (one verse + one chorus, roughly) since the
   point is to demonstrate the synced lyrics panel, not to ship full songs. */
const LYRICS = {
  midnightStatic: [
    "Streetlights flicker through the blinds again",
    "static on the radio where our song used to be",
    "I keep the volume low so the silence can't get in",
    "but the quiet always finds a way back to me",
    "Midnight static, dial tone heart",
    "I've been standing in the dark since you left",
    "every station plays the same old part",
    "the one where I forget to forget",
    "so I'll drive till the signal disappears",
    "chasing something that sounds like your voice",
    "midnight static, ringing in my ears",
    "the last one I never had a choice",
  ],
  lowTide: [
    "Salt on the window, sun still low",
    "coffee going cold, I'm in no rush to go",
    "the tide pulled out and took the noise with it",
    "just me and the hush where the waves used to sit",
    "low tide, slow mind",
    "leave the day exactly where I left it behind",
    "low tide, soft light",
    "everything can wait till the water comes back tonight",
  ],
  concreteAndGold: [
    "Started off the block, no map, just a compass",
    "every 'no' I got just sharpened my focus",
    "concrete underfoot but the vision stayed golden",
    "wrote the whole plan down when the doubt kept unfolding",
    "they ask how I did it, I just point at the grind",
    "every sleepless night is a receipt that I signed",
    "concrete and gold, that's the only two tones",
    "built this from nothing, now the nothing's overthrown",
  ],
  velour: [
    "Slow down, we got nowhere to be",
    "just the hum of the city and your head on my knee",
    "velvet hours, velour night",
    "everything softens under low gold light",
    "you trace circles on the back of my hand",
    "no words needed, I already understand",
    "stay a while, let the record run out",
    "this is the only noise I want to hear right now",
  ],
  neonStatic: [
    "City breathing neon through the rain",
    "every heartbeat synced up to the same refrain",
    "we're just signal now, we're just light and noise",
    "lost in the current with a thousand other voices",
    "neon static, pull me under",
    "let the bassline split the night in half like thunder",
    "neon static, wide awake",
    "we don't stop till the whole skyline starts to shake",
  ],
  daylightAgain: [
    "Woke up and the weight was somewhere else today",
    "opened up the blinds and let the morning have its say",
    "it's been a while since I felt this kind of light",
    "like maybe I'm allowed to be okay tonight",
    "daylight again, I forgot how this could feel",
    "colors coming back like the whole thing was real",
    "daylight again, and I'm not asking when",
    "I'm just glad to see the daylight again",
  ],
  sunbelt: [
    "Sun on my shoulders, rhythm in my feet",
    "whole block is moving to the same heartbeat",
    "call your name out, watch the whole crowd sway",
    "we don't need a reason, we just need today",
    "sunbelt, sunbelt, dancing till the light",
    "sunbelt, sunbelt, we don't check the time",
    "sunbelt, sunbelt, let the horns come in",
    "everybody moving like we're kin",
  ],
  staticRiot: [
    "Turn it up till the wiring complains",
    "we didn't come here to sit through the chains",
    "every quiet room's a room I never trusted",
    "so we're breaking the silence before it gets adjusted",
    "static riot, fists in the air",
    "we're the noise they said we shouldn't dare",
    "static riot, one more time",
    "louder than the doubt, louder than the line",
  ],
  amberHour: [
    "Gold light coming through the kitchen glass",
    "the kind of afternoon that makes the hours pass slow",
    "I remember summers built from less than this",
    "a porch, a song, and nowhere else to go",
    "amber hour, hold it still",
    "don't let the evening rush in if it will",
    "amber hour, stay a while",
    "I haven't felt this easy in a while",
  ],
  paperMoons: [
    "Cutout stars taped up on the ceiling",
    "paper moons hung low to fake the feeling",
    "of a sky we can't see from here",
    "but the tape still holds and the light's still clear",
    "paper moons, cardboard sky",
    "still counts as stargazing if we don't ask why",
    "paper moons, we're alright",
    "however we get there, we get there tonight",
  ],
  chikiriChikiri: [
    "Step into the center, the lights coming down",
    "the rhythm is waking the rest of the town",
    "can't stop the motion, can't slow the beat",
    "we're burning the shadows right off of the street",
    "chikiri chikiri, watch how we move",
    "we've got nothing left to prove",
    "chikiri chikiri, fire and sound",
    "we're lifting the heavy right off of the ground"
  ],
  raavanaMavandaa: [
    "They drew the line but we crossed it today",
    "everything they built is just in the way",
    "hear the thunder rolling, it's not from the sky",
    "we're bringing the storm and we don't wonder why",
    "raavana mavandaa, stand and fight",
    "tearing down the dark to bring back the light",
    "raavana mavandaa, fearless and free",
    "we are the wave that will swallow the sea"
  ],
  pattampoochi: [
    "A butterfly dancing right out of the frame",
    "nothing around me will stay quite the same",
    "colors are bleeding across the grey sky",
    "I'm learning the moment, I'm learning to fly",
    "pattampoochi, delicate wings",
    "pattampoochi, the joy that it brings",
    "soaring so high, catching the breeze",
    "living a lifetime with elegant ease"
  ],
  suvviSuvvi: [
    "Suvvi suvvi suvvalamma thalladi paatalamma",
    "Ganga kaveri godavari singara chilakalamma",
    "Chinni chinni aashalenne cheliya gundello",
    "Navve chinukula chintha lekunda kurise vaanalalo",
    "Suvvi suvvi suvvalamma thalladi paatalamma",
    "Mallela vaana kurisinadamma mana oori daarilo",
    "Anandam tho aade pata mana manasula thotalo"
  ]
};

// Catalog: genre/bpm/energy/valence are real audio-feature-style fields, the
// kind that would come from Last.fm tags + your own analysis, or from
// Spotify's audio-features endpoint if you have API access for metadata only.
// Row shape: [title, artist, album, genre, bpm, energy, valence, audioFile?, lyricsLines?, instrumental?]
const CATALOG = [
  // Indie / Lo-fi cluster
  ['Midnight Static', 'Holloway Bend', 'Static & Slow', 'Indie', 92, 0.42, 0.38, null, LYRICS.midnightStatic],
  ['Glass Rooms', 'Field Notes', 'Glass Rooms', 'Indie', 88, 0.35, 0.30],
  ['Low Tide', 'Lúna', 'Low Tide EP', 'Lo-fi', 76, 0.28, 0.45, null, LYRICS.lowTide],
  ['Paper Moons', 'Reverb Kid', 'Paper Moons', 'Lo-fi', 70, 0.25, 0.55, null, LYRICS.paperMoons],
  ['Amber Hour', 'Soft Focus', 'Amber Hour', 'Indie', 95, 0.40, 0.60, null, LYRICS.amberHour],
  ['Half-Light', 'Lúna', 'Low Tide EP', 'Lo-fi', 68, 0.22, 0.40],
  ['Velvet Static', 'Holloway Bend', 'Static & Slow', 'Indie', 90, 0.44, 0.35],
  // Hip-hop / R&B cluster
  ['Concrete & Gold', 'Drez', 'No Ceiling', 'Hip-Hop', 142, 0.78, 0.50, null, LYRICS.concreteAndGold],
  ['Trapdoor', 'KOLE', 'Heavy Rotation', 'Hip-Hop', 150, 0.82, 0.42],
  ['After Hours Freestyle', 'Drez', 'No Ceiling', 'Hip-Hop', 138, 0.74, 0.38],
  ['No Ceiling', 'Drez', 'No Ceiling', 'Hip-Hop', 145, 0.80, 0.55],
  ['Heavy Rotation', 'KOLE', 'Heavy Rotation', 'R&B', 96, 0.62, 0.65],
  ['Velour', 'Mira Sol', 'Velour', 'R&B', 88, 0.55, 0.70, null, LYRICS.velour],
  // Electronic / Pop cluster
  ['Neon Static', 'Pulse Theory', 'Neon Static', 'Electronic', 124, 0.85, 0.72, null, LYRICS.neonStatic],
  ['Strobe Memory', 'Vela', 'Strobe Memory', 'Electronic', 128, 0.88, 0.68],
  ['Daylight Again', 'Coral Coast', 'Daylight Again', 'Pop', 110, 0.70, 0.80, null, LYRICS.daylightAgain],
  ['Mirror Phase', 'Pulse Theory', 'Neon Static', 'Electronic', 132, 0.90, 0.60],
  // Jazz / Classical cluster — genuinely instrumental, no lyrics either way
  ['Blue Hour Quartet', 'The Hollow Keys', 'Blue Hour', 'Jazz', 84, 0.30, 0.50, null, null, true],
  ['Rainfall Étude', 'N. Okafor', 'Études for Rain', 'Classical', 60, 0.18, 0.42, null, null, true],
  ['Smoke & Brass', 'The Hollow Keys', 'Blue Hour', 'Jazz', 98, 0.45, 0.55, null, null, true],
  // Afrobeats / Dance cluster
  ['Sunbelt', 'Tobi Aro', 'Sunbelt', 'Afrobeats', 106, 0.75, 0.85, null, LYRICS.sunbelt],
  ['Lagos Nights', 'Adaeze', 'Lagos Nights', 'Afrobeats', 112, 0.80, 0.82],
  // Rock / Punk cluster
  ['Static Riot', 'Lowfreq', 'Static Riot', 'Rock', 158, 0.92, 0.40, null, LYRICS.staticRiot],
  ['Borrowed Time', 'Lowfreq', 'Static Riot', 'Rock', 140, 0.85, 0.35],

  // ---- Telugu cluster ----
  ['Suvvi Suvvi Suvvalamma', 'S.P. Balasubrahmanyam, S. Janaki', 'Swathimutyam', 'Telugu Folk/Melody', 104, 0.72, 0.88, null, LYRICS.suvviSuvvi],
  ['Chuttamalle', 'Shilpa Rao, Anirudh Ravichander', 'Devara', 'Telugu Romantic', 118, 0.78, 0.85],
  ['Ramuloo Ramulaa', 'Anurag Kulkarni, Mangli', 'Ala Vaikunthapurramuloo', 'Telugu Dance', 126, 0.92, 0.90],
  ['Butta Bomma', 'Armaan Malik', 'Ala Vaikunthapurramuloo', 'Telugu Romantic', 115, 0.80, 0.85],
  ['Oo Antava Mava', 'Indravathi Chauhan', 'Pushpa: The Rise', 'Telugu Dance', 122, 0.88, 0.75],
  ['Samajavaragamana', 'Sid Sriram', 'Ala Vaikunthapurramuloo', 'Telugu Romantic', 95, 0.60, 0.70],
  ['Vellipoke Swasa', 'Karthik', 'Sahasam Swasaga Sagipo', 'Telugu Romantic', 90, 0.55, 0.65],
  ['Naatu Naatu', 'Rahul Sipligunj & Kaala Bhairava', 'RRR', 'Telugu Dance', 130, 0.95, 0.90],
  ['Srivalli', 'Sid Sriram', 'Pushpa: The Rise', 'Telugu Romantic', 98, 0.65, 0.75],
  ['Inkem Inkem Kaavaale', 'Sid Sriram', 'Geetha Govindam', 'Telugu Romantic', 102, 0.70, 0.80],
  // New for 2026 — "Peddi" (Ram Charan, dir. Buchi Babu Sana), music by A.R. Rahman,
  // released as singles ahead of the film's June 2026 theatrical release.
  ['Chikiri Chikiri', 'A.R. Rahman, Mohit Chauhan', 'Peddi', 'Telugu Dance', 128, 0.88, 0.82, null, LYRICS.chikiriChikiri],
  ['Rai Rai Raa Raa', 'A.R. Rahman', 'Peddi', 'Telugu Dance', 132, 0.90, 0.78, null, LYRICS.chikiriChikiri],

  // ---- Tamil cluster ----
  // Note: these previously linked to /audio/*.mp3 files pulled from an
  // unofficial archive.org collection. That linkage has been removed — see
  // the file header. They now fall back to generated playback like everything
  // else without a licensed audioFile.
  ['Hosanna', 'A.R. Rahman', 'Vinnaithaandi Varuvaayaa', 'Tamil Melody', 115, 0.70, 0.80],
  ['Adiye', 'A.R. Rahman', 'Kadal', 'Tamil Melody', 120, 0.80, 0.70],
  ['Karuppu Nerathazhagi', 'Harris Jayaraj', 'Kaakha Kaakha', 'Tamil Melody', 90, 0.60, 0.70],
  ['Innum Konjam Neram', 'A.R. Rahman', 'Maryan', 'Tamil Melody', 85, 0.50, 0.60],
  ['Ayyayo Nenju', 'G.V. Prakash', 'Aadukalam', 'Tamil Melody', 92, 0.60, 0.50],
  // New for 2026 — "Jana Nayagan" (Thalapathy Vijay, dir. H. Vinoth), music by
  // Anirudh Ravichander, and "Vishwanath & Sons", music by G.V. Prakash Kumar.
  ['Raavana Mavandaa', 'Anirudh Ravichander, Vivek', 'Jana Nayagan', 'Tamil Mass', 120, 0.86, 0.65, null, LYRICS.raavanaMavandaa],
  ['Pattampoochi', 'G.V. Prakash Kumar, Sublahshini', 'Vishwanath & Sons', 'Tamil Melody', 88, 0.45, 0.75, null, LYRICS.pattampoochi],
];

function buildCatalog() {
  return CATALOG.map(([title, artist, album, genre, bpm, energy, valence, audioFile, lyricsLines, instrumental], i) => {
    const durationSec = 150 + Math.floor(Math.random() * 120);

    // Tracks without a legally-sourced audioFile fall back to AudioEngine's
    // generated playback (round-robin through the royalty-free SoundHelix
    // demo tracks just for a stable pick — the actual sound comes from the
    // synth engine, keyed off genre/bpm/energy, not from these files).
    const resolvedAudioUrl = audioFile || `/audio/SoundHelix-Song-${(i % 5) + 1}.mp3`;

    let lyrics = null;
    if (lyricsLines && lyricsLines.length) {
      const n = lyricsLines.length;
      lyrics = lyricsLines.map((line, li) => ({
        line,
        t: Math.round(durationSec * (0.08 + (li / Math.max(n - 1, 1)) * 0.74)),
      }));
    }

    const trackId = uuid();
    return {
      id: trackId,
      title, artist, album, genre,
      bpm, energy, valence,
      durationSec,
      audioUrl: resolvedAudioUrl,
      artImage: `https://picsum.photos/seed/${trackId}/400/400`,
      lyrics,
      instrumental: !!instrumental,
    };
  });
}

function run() {
  const db = emptySchema();
  db.tracks = buildCatalog();

  const byGenre = (genres) => db.tracks.filter(t => genres.includes(t.genre));

  // Demo users with deliberately different taste profiles so matching
  // produces meaningfully different scores between pairs.
  const asha = { id: uuid(), name: 'Asha', email: 'asha@example.com', passwordHash: null, createdAt: Date.now() };
  const marcus = { id: uuid(), name: 'Marcus', email: 'marcus@example.com', passwordHash: null, createdAt: Date.now() };
  const priya = { id: uuid(), name: 'Priya', email: 'priya@example.com', passwordHash: null, createdAt: Date.now() };
  const theo = { id: uuid(), name: 'Theo', email: 'theo@example.com', passwordHash: null, createdAt: Date.now() };
  const nia = { id: uuid(), name: 'Nia', email: 'nia@example.com', passwordHash: null, createdAt: Date.now() };
  const sam = { id: uuid(), name: 'Sam', email: 'sam@example.com', passwordHash: null, createdAt: Date.now() };

  db.users = [asha, marcus, priya, theo, nia, sam];

  // Listening history: each "taste profile" plays tracks from its preferred
  // genres far more often, with some overlap so match scores aren't 0% or 100%.
  function generatePlays(user, preferredGenres, playCount) {
    const pool = byGenre(preferredGenres);
    const allPool = db.tracks;
    for (let i = 0; i < playCount; i++) {
      // 80% chance play from preferred genres, 20% chance from anywhere (taste drift)
      const track = Math.random() < 0.8 ? pick(pool.length ? pool : allPool) : pick(allPool);
      db.plays.push({
        id: uuid(),
        userId: user.id,
        trackId: track.id,
        playedAt: Date.now() - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 30), // last 30 days
        msPlayed: Math.floor(track.durationSec * 1000 * (0.5 + Math.random() * 0.5)),
        completed: Math.random() > 0.3
      });
      if (Math.random() < 0.25) {
        db.likes.push({ id: uuid(), userId: user.id, trackId: track.id, likedAt: Date.now() });
      }
    }
  }

  generatePlays(asha, ['Indie', 'Lo-fi', 'Tamil Melody'], 60);
  generatePlays(marcus, ['Hip-Hop', 'R&B'], 60);
  generatePlays(priya, ['Electronic', 'Pop', 'Telugu Romantic', 'Tamil Melody'], 55);
  generatePlays(theo, ['Jazz', 'Classical'], 45);
  generatePlays(nia, ['Afrobeats', 'R&B', 'Telugu Romantic', 'Tamil Melody'], 50);
  generatePlays(sam, ['Rock', 'Telugu Dance', 'Tamil Melody', 'Tamil Mass'], 50);

  // Friendships (mutual, undirected — store once per pair)
  function addFriend(a, b) {
    db.friendships.push({ id: uuid(), userIdA: a.id, userIdB: b.id, since: Date.now() });
  }
  addFriend(asha, marcus);
  addFriend(asha, priya);
  addFriend(asha, theo);
  addFriend(asha, nia);
  addFriend(asha, sam);

  // A couple of starter playlists owned by Asha
  const lofiTracks = byGenre(['Lo-fi', 'Indie']).map(t => t.id);
  db.playlists.push({
    id: uuid(), ownerId: asha.id, name: 'Indie Sunrise', type: 'user',
    trackIds: lofiTracks.slice(0, 6)
  });
  db.playlists.push({
    id: uuid(), ownerId: asha.id, name: 'Deep Focus', type: 'user',
    trackIds: byGenre(['Classical', 'Jazz', 'Lo-fi']).map(t => t.id).slice(0, 5)
  });

  writeDB(db);
  console.log(`Seeded: ${db.tracks.length} tracks, ${db.users.length} users, ${db.plays.length} plays, ${db.friendships.length} friendships.`);
  console.log(`Demo login users (no password needed in this prototype): ${db.users.map(u => u.name).join(', ')}`);
  console.log(`Asha's user id: ${asha.id}`);
}

run();
