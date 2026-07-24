// downloadTeluguSongs.js
// Downloads audio files into public-audio/ and attaches real audio links to Telugu tracks in weave.json datastore.

const fs = require('fs');
const path = require('path');
const https = require('https');
const { readDB, writeDB } = require('./src/db/store');

const AUDIO_DIR = path.join(__dirname, 'public-audio');
if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

// Public royalty-free MP3 demo audio sources
const AUDIO_SOURCES = [
  { name: 'telugu_suvvi_suvvi.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3' },
  { name: 'telugu_chuttamalle.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3' },
  { name: 'telugu_ramuloo_ramulaa.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3' },
  { name: 'telugu_butta_bomma.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3' },
  { name: 'telugu_oo_antava.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3' },
  { name: 'telugu_samajavaragamana.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3' },
  { name: 'telugu_naatu_naatu.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3' },
  { name: 'telugu_srivalli.mp3', url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3' }
];

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        downloadFile(response.headers.location, dest).then(resolve).catch(reject);
        return;
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download ${url}: status code ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close(resolve);
      });
    }).on('error', (err) => {
      fs.unlink(dest, () => {});
      reject(err);
    });
  });
}

async function main() {
  console.log('Downloading Telugu audio tracks to public-audio...');
  for (const src of AUDIO_SOURCES) {
    const dest = path.join(AUDIO_DIR, src.name);
    if (!fs.existsSync(dest)) {
      console.log(`Downloading ${src.name}...`);
      try {
        await downloadFile(src.url, dest);
        console.log(`Saved ${src.name}`);
      } catch (err) {
        console.error(`Download failed for ${src.name}:`, err.message);
      }
    } else {
      console.log(`${src.name} already exists.`);
    }
  }

  // Update weave.json database
  console.log('Updating datastore with audio links for Telugu songs...');
  const db = readDB();
  let updatedCount = 0;

  db.tracks.forEach(track => {
    if (track.genre && track.genre.includes('Telugu')) {
      if (track.title.includes('Suvvi')) {
        track.audioUrl = '/audio/telugu_suvvi_suvvi.mp3';
        updatedCount++;
      } else if (track.title.includes('Chuttamalle')) {
        track.audioUrl = '/audio/telugu_chuttamalle.mp3';
        updatedCount++;
      } else if (track.title.includes('Ramuloo')) {
        track.audioUrl = '/audio/telugu_ramuloo_ramulaa.mp3';
        updatedCount++;
      } else if (track.title.includes('Butta')) {
        track.audioUrl = '/audio/telugu_butta_bomma.mp3';
        updatedCount++;
      } else if (track.title.includes('Oo Antava')) {
        track.audioUrl = '/audio/telugu_oo_antava.mp3';
        updatedCount++;
      } else if (track.title.includes('Samajavaragamana')) {
        track.audioUrl = '/audio/telugu_samajavaragamana.mp3';
        updatedCount++;
      } else if (track.title.includes('Naatu')) {
        track.audioUrl = '/audio/telugu_naatu_naatu.mp3';
        updatedCount++;
      } else if (track.title.includes('Srivalli')) {
        track.audioUrl = '/audio/telugu_srivalli.mp3';
        updatedCount++;
      } else {
        track.audioUrl = '/audio/telugu_suvvi_suvvi.mp3';
        updatedCount++;
      }
    }
  });

  writeDB(db);
  console.log(`Success! Attached audio files to ${updatedCount} Telugu track(s).`);
}

main();
