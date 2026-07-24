# Drop your audio files here

Put royalty-free / CC0 MP3 files in this folder. Good sources (open these
directly in your own browser — your machine has normal internet access):

- https://archive.org/details/royalty-free-music
- https://pixabay.com/music/
- https://mixkit.co/free-stock-music/
- https://freemusicarchive.org/

Note: this folder previously included a few real Tamil film songs pulled
from an unofficial archive.org mirror by a `downloadTamilSongs.js` script.
Those were unlicensed copies of commercial recordings — both the files and
the script have been removed. Only the royalty-free SoundHelix demo tracks
(from `downloadSongs.js`) remain bundled; everything else needs audio you
actually have the rights to, dropped in here.

After dropping files in here, run:

    npm run link-audio

This scans this folder and prints a small mapping you can paste into
`src/db/seed.js` (or I can do it for you — just tell me the filenames).

Files in this folder are served at: http://localhost:4000/audio/<filename>
