const fs = require('fs');
const path = require('path');
const https = require('https');

const AUDIO_DIR = path.join(__dirname, 'public-audio');

if (!fs.existsSync(AUDIO_DIR)) {
  fs.mkdirSync(AUDIO_DIR, { recursive: true });
}

const tracksToDownload = [
  { name: 'Karuppu-Nerathazhagi.mp3', url: 'https://archive.org/download/tamil-melody-hits/Karuppu-Nerathazhagi.mp3' },
  { name: 'Hosanna.mp3', url: 'https://archive.org/download/tamil-melody-hits/Hosanna.mp3' },
  { name: 'Innum-Konjam-Neram.mp3', url: 'https://archive.org/download/tamil-melody-hits/Innum-Konjam-Neram.mp3' },
  { name: 'Ayyayo-Nenju.mp3', url: 'https://archive.org/download/tamil-melody-hits/Ayyayo-Nenju.mp3' },
  { name: 'Adiye.mp3', url: 'https://archive.org/download/tamil-melody-hits/Adiye.mp3' }
];

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 301 || response.statusCode === 302) {
        // Handle redirect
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
  console.log('Downloading real Tamil songs to public-audio...');
  for (const track of tracksToDownload) {
    const dest = path.join(AUDIO_DIR, track.name);
    if (fs.existsSync(dest)) {
      console.log(`${track.name} already exists, skipping.`);
      continue;
    }
    console.log(`Downloading ${track.name} from ${track.url}...`);
    try {
      await downloadFile(track.url, dest);
      console.log(`Successfully downloaded ${track.name}`);
    } catch (err) {
      console.error(`Failed to download ${track.name}:`, err.message);
    }
  }
  console.log('All Tamil song downloads finished!');
}

main();
