// app.js
// All data in this file comes from real HTTP calls to the Express backend —
// nothing here is hardcoded demo content. See API_BASE calls throughout.

const API_BASE = '/api';

const GRADIENTS = [
  'linear-gradient(135deg,#FF6B5B,#C4493A)', 'linear-gradient(135deg,#7B5FFF,#4A3B99)',
  'linear-gradient(135deg,#3DDC97,#2BAF7A)', 'linear-gradient(135deg,#3E8EF7,#1E4FA0)',
  'linear-gradient(135deg,#FFC857,#D99A2B)', 'linear-gradient(135deg,#FF6FAE,#B8336A)',
  'linear-gradient(135deg,#5BD0FF,#2B7FA0)', 'linear-gradient(135deg,#B98EFF,#6A47B8)'
];
function gradientFor(track){ return track.artGradient || GRADIENTS[Math.abs(hashCode(track.id||track.title||''))%GRADIENTS.length]; }
function hashCode(str){ let h=0; for(let i=0;i<str.length;i++){h=(h<<5)-h+str.charCodeAt(i); h|=0;} return h; }
function fmtTime(sec){ const m=Math.floor(sec/60), s=Math.floor(sec%60); return `${m}:${String(s).padStart(2,'0')}`; }
function initials(name){ return name ? name.charAt(0).toUpperCase() : '?'; }
function escapeHtml(str){ const d=document.createElement('div'); d.textContent = str==null ? '' : String(str); return d.innerHTML; }

/* ====================== GENERATIVE ALBUM ART ======================
   Weave doesn't ship real cover art. Using actual movie posters, label
   artwork, or scraped stills would mean redistributing images we don't
   hold the rights to — so instead every track, playlist, genre tile, and
   blend card gets a unique piece of art generated deterministically from
   its id. It echoes the twin-arc "weave" motif from the brand mark and the
   Sonic Sync canvas, so the catalog feels designed rather than stubbed out,
   without using anyone else's copyrighted imagery. Same track → same art,
   every time; brand-new catalog entries get good-looking art automatically,
   with no image asset to source or maintain. */
function seededRand(seed) {
  let t = seed >>> 0;
  return function () {
    t += 0x6D2B79F5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}
const artCache = new Map();
function generateArtSVG(seedStr, letter) {
  const cacheKey = seedStr + '::' + letter;
  if (artCache.has(cacheKey)) return artCache.get(cacheKey);

  const h = Math.abs(hashCode(seedStr));
  const rand = seededRand(h);
  const hexes = GRADIENTS[h % GRADIENTS.length].match(/#[0-9A-Fa-f]{6}/g);
  const gradId = 'g' + (h % 1000000);
  const arcCount = 2 + (h % 3);
  let arcs = '';
  for (let i = 0; i < arcCount; i++) {
    const yBase = 55 + rand() * 95;
    const amp = 26 + rand() * 58;
    const dir = rand() > 0.5 ? 1 : -1;
    const opacity = (0.14 + rand() * 0.22).toFixed(2);
    const strokeW = (1.4 + rand() * 2.4).toFixed(1);
    arcs += `<path d="M -20 ${yBase.toFixed(0)} Q 100 ${(yBase - amp * dir).toFixed(0)} 220 ${yBase.toFixed(0)}" stroke="#fff" stroke-width="${strokeW}" fill="none" opacity="${opacity}" stroke-linecap="round"/>`;
  }
  const dotCount = 4 + (h % 6);
  let dots = '';
  for (let i = 0; i < dotCount; i++) {
    dots += `<circle cx="${(rand() * 200).toFixed(0)}" cy="${(rand() * 200).toFixed(0)}" r="${(1 + rand() * 1.6).toFixed(1)}" fill="#fff" opacity="${(0.15 + rand() * 0.25).toFixed(2)}"/>`;
  }
  const rot = (rand() * 40 - 20).toFixed(0);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
<defs><linearGradient id="${gradId}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hexes[0]}"/><stop offset="1" stop-color="${hexes[1]}"/></linearGradient></defs>
<rect width="200" height="200" fill="url(#${gradId})"/>
<g transform="rotate(${rot} 100 100)">${arcs}</g>
${dots}
<text x="12" y="182" font-family="Space Grotesk, sans-serif" font-weight="700" font-size="76" fill="#fff" opacity="0.15">${letter}</text>
</svg>`;
  const uri = 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
  artCache.set(cacheKey, uri);
  return uri;
}
// artStyle(entity): CSS background value for any track / playlist / genre
// tile / blend card. Respects a real artImage if one is ever supplied (e.g.
// a properly licensed cover you've added yourself); otherwise generates art.
function artStyle(entity) {
  if (entity.artImage) return `url(${entity.artImage}) center/cover`;
  const seed = String(entity.id || entity.title || entity.name || 'weave');
  const label = (entity.title || entity.name || '?').charAt(0).toUpperCase();
  return `url("${generateArtSVG(seed, label)}") center/cover`;
}

let CURRENT_USER = null; // { id, name, email }
let FRIENDS = [];
let selectedFriend = null;

/* ====================== API HELPERS ====================== */
async function api(path, opts = {}) {
  const res = await fetch(API_BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

/* ====================== LOGIN GATE ====================== */
async function loadLoginList() {
  const listEl = document.getElementById('loginList');
  try {
    const users = await api('/users');
    listEl.innerHTML = users.map(u => `
      <div class="login-item" data-id="${u.id}" data-name="${u.name}">
        <div class="login-avatar" style="background:${gradientFor({id:u.id})}">${initials(u.name)}</div>
        <div class="login-name">${u.name}</div>
      </div>
    `).join('');
    listEl.querySelectorAll('.login-item').forEach(item => {
      item.addEventListener('click', () => {
        CURRENT_USER = { id: item.getAttribute('data-id'), name: item.getAttribute('data-name') };
        enterApp();
      });
    });
  } catch (err) {
    listEl.innerHTML = `<div class="login-error">Couldn't reach the backend (${err.message}). Make sure the server is running and seeded.</div>`;
  }
}

function enterApp() {
  document.getElementById('loginGate').style.display = 'none';
  document.getElementById('app').style.display = 'grid';
  document.getElementById('topbarName').textContent = CURRENT_USER.name;
  document.getElementById('topbarAvatar').style.background = gradientFor({id: CURRENT_USER.id});
  document.getElementById('heroGreeting').textContent = `Good evening, ${CURRENT_USER.name}`;
  document.getElementById('youName').textContent = CURRENT_USER.name + ' (You)';
  document.getElementById('youAvatar').style.background = gradientFor({id: CURRENT_USER.id});
  document.getElementById('youAvatar').textContent = initials(CURRENT_USER.name);

  loadHome();
  loadFriends();
  loadGenres();
}

document.getElementById('switchUserBtn').addEventListener('click', () => {
  CURRENT_USER = null;
  document.getElementById('app').style.display = 'none';
  document.getElementById('loginGate').style.display = 'flex';
});

/* ====================== HOME VIEW ====================== */
function renderCardRow(containerId, items, opts = {}) {
  const el = document.getElementById(containerId);
  if (!items.length) {
    el.innerHTML = `<div class="card-empty">${opts.emptyText || 'Nothing here yet.'}</div>`;
    return;
  }
  el.innerHTML = items.map(it => `
    <div class="card" data-id="${it.id || ''}">
      <div class="card-art" style="background:${artStyle(it)}"></div>
      <div class="card-title">${it.title || it.name}</div>
      <div class="card-sub">${it.sub || it.artist || ''}</div>
      <button class="play-fab"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>
    </div>
  `).join('');
  if (opts.onPlay) {
    el.querySelectorAll('.card').forEach((card, i) => {
      card.querySelector('.play-fab').addEventListener('click', (e) => {
        e.stopPropagation();
        opts.onPlay(items[i]);
      });
      card.addEventListener('click', () => opts.onPlay(items[i]));
    });
  }
}

async function loadHome() {
  try {
    const [recent, library, topGenres, allTracks] = await Promise.all([
      api(`/library/${CURRENT_USER.id}/recent`),
      api(`/library/${CURRENT_USER.id}`),
      api(`/library/${CURRENT_USER.id}/top-genres`),
      api('/tracks')
    ]);

    renderCardRow('recentRow', recent, { emptyText: 'No listening history yet.', onPlay: playTrack });
    renderCardRow('homePlaylistRow', library.playlists.map(p => ({ id: p.id, title: p.name, sub: `${p.tracks.length} tracks` })),
      { emptyText: 'No playlists yet.', onPlay: (p) => openPlaylistView(library.playlists.find(pl => pl.id === p.id)) });

    // Telugu Hits & Melodies Row
    const teluguTracks = allTracks.filter(t => t.genre && t.genre.toLowerCase().includes('telugu'));
    renderCardRow('teluguRow', teluguTracks, { emptyText: 'No Telugu tracks found.', onPlay: playTrack });

    if (topGenres.length) {
      document.getElementById('madeForTitle').textContent = `Made for ${CURRENT_USER.name} — ${topGenres[0]} & more`;
      const tracks = await api(`/tracks?genre=${encodeURIComponent(topGenres[0])}`);
      renderCardRow('madeForRow', tracks.slice(0, 8), { emptyText: 'Listen to more to unlock this.', onPlay: playTrack });
    } else {
      document.getElementById('madeForTitle').textContent = 'Made for you';
      renderCardRow('madeForRow', [], { emptyText: 'Play a few tracks to get personalized picks.' });
    }

    // All Catalog Tracks Row
    renderCardRow('allTracksRow', allTracks.slice(0, 12), { emptyText: 'No catalog tracks available.', onPlay: playTrack });

    const history = await api(`/sonic-sync/history/${CURRENT_USER.id}`);
    const blendSection = document.getElementById('blendSection');
    if (history.length) {
      blendSection.style.display = '';
      renderCardRow('blendHistoryRow', history.map(h => ({
        id: h.id, title: `You × ${h.with}`, sub: `${h.tasteMatch}% match`
      })), { onPlay: () => switchView('sync') });
    } else {
      blendSection.style.display = 'none';
    }
  } catch (err) {
    console.error('Failed to load home view:', err);
  }
}

function openPlaylistView(playlist) {
  // Reuse the library view as a quick playlist viewer
  switchView('library');
  const container = document.getElementById('libraryPlaylists');
  container.innerHTML = `<div class="section-title" style="font-size:16px; margin-bottom:10px;">${playlist.name}</div>`;
  const table = document.createElement('div');
  table.className = 'track-table';
  table.innerHTML = playlist.tracks.map((t, i) => trackRowHtml(t, i)).join('');
  container.appendChild(table);
  wireTrackRows(table, playlist.tracks);
}

/* ====================== SEARCH / GENRES ====================== */
let allCatalogTracks = [];
function initSearch() {
  const input = document.getElementById('searchInput');
  if (!input) return;
  input.addEventListener('input', async (e) => {
    const q = e.target.value.trim().toLowerCase();
    const resultsSection = document.getElementById('searchResultsSection');
    const table = document.getElementById('searchResultsTable');
    if (!q) {
      resultsSection.style.display = 'none';
      return;
    }
    if (!allCatalogTracks.length) {
      allCatalogTracks = await api('/tracks');
    }
    const matches = allCatalogTracks.filter(t => 
      t.title.toLowerCase().includes(q) || 
      t.artist.toLowerCase().includes(q) || 
      (t.album && t.album.toLowerCase().includes(q)) || 
      (t.genre && t.genre.toLowerCase().includes(q))
    );
    document.getElementById('searchResultsTitle').textContent = `Search Results for "${e.target.value}" (${matches.length})`;
    resultsSection.style.display = 'block';
    table.innerHTML = matches.map((t, i) => trackRowHtml(t, i)).join('') || '<div class="card-empty" style="padding:16px 0;">No matching songs found.</div>';
    wireTrackRows(table, matches);
  });
}

async function loadGenres() {
  try {
    initSearch();
    const tracks = await api('/tracks');
    const genres = [...new Set(tracks.map(t => t.genre))];
    renderCardRow('genreRow', genres.map(g => ({ title: g })), { onPlay: (g) => loadGenreResults(g.title) });
  } catch (err) {
    console.error('Failed to load genres:', err);
  }
}

async function loadGenreResults(genre) {
  const tracks = await api(`/tracks?genre=${encodeURIComponent(genre)}`);
  const container = document.getElementById('genreResults');
  container.innerHTML = `<div class="section-title" style="font-size:16px; margin-bottom:10px;">${genre}</div>`;
  const table = document.createElement('div');
  table.className = 'track-table';
  table.innerHTML = tracks.map((t, i) => trackRowHtml(t, i)).join('');
  container.appendChild(table);
  wireTrackRows(table, tracks);
}

/* ====================== TRACK ROWS & PLAYBACK ====================== */
function trackRowHtml(t, i) {
  return `
    <div class="track-row" data-id="${t.id}">
      <div class="track-num">${i + 1}</div>
      <div class="track-info">
        <div class="track-art" style="background:${artStyle(t)}"></div>
        <div class="track-meta">
          <div class="track-name">${t.title}</div>
          <div class="track-artist">${t.artist}</div>
        </div>
      </div>
      <div class="track-dur">${fmtTime(t.durationSec)}</div>
    </div>
  `;
}
function wireTrackRows(container, tracks) {
  container.querySelectorAll('.track-row').forEach((row, i) => {
    row.addEventListener('click', () => playTrack(tracks[i]));
  });
}

let currentTrack = null;
let elapsedSec = 0;

// A real <audio> element for tracks that have a genuine audioUrl (i.e. you've
// dropped royalty-free files into backend/public-audio/ and run `npm run link-audio`).
// Tracks without an audioUrl fall back to AudioEngine's generated playback.
const realAudio = new Audio();
realAudio.addEventListener('loadedmetadata', () => {
  if (currentTrack && realAudio.duration) {
    currentTrack.durationSec = realAudio.duration;
    document.getElementById('npDuration').textContent = fmtTime(realAudio.duration);
  }
});
realAudio.addEventListener('timeupdate', () => {
  if (!currentTrack || !currentTrack.audioUrl) return;
  elapsedSec = realAudio.currentTime;
  document.getElementById('npElapsed').textContent = fmtTime(elapsedSec);
  document.getElementById('npBarFill').style.width = `${(elapsedSec / currentTrack.durationSec) * 100}%`;
  updateActiveLyricLine(elapsedSec);
});
realAudio.addEventListener('ended', () => {
  if (currentTrack) logPlay(currentTrack, true);
  document.getElementById('npPlayIcon').innerHTML = '<path d="M8 5v14l11-7z"/>';
});

// Wire AudioEngine callbacks once, at load time, rather than per-track.
AudioEngine.setOnTick((elapsed) => {
  elapsedSec = elapsed;
  const dur = currentTrack ? currentTrack.durationSec : 1;
  document.getElementById('npElapsed').textContent = fmtTime(elapsed);
  document.getElementById('npBarFill').style.width = `${Math.min((elapsed / dur) * 100, 100)}%`;
  updateActiveLyricLine(elapsed);
});
AudioEngine.setOnEnded(() => {
  if (currentTrack) logPlay(currentTrack, true);
  document.getElementById('npPlayIcon').innerHTML = '<path d="M8 5v14l11-7z"/>';
});

function usesRealAudio(track) {
  return !!track.audioUrl;
}

async function playTrack(track) {
  currentTrack = track;
  elapsedSec = 0;

  const artEl = document.getElementById('npArt');
  artEl.textContent = '';
  artEl.style.background = artStyle(track);
  artEl.classList.remove('np-art-pulse'); void artEl.offsetWidth; artEl.classList.add('np-art-pulse');

  const metaEl = document.querySelector('.np-meta');
  metaEl.classList.remove('np-text-in'); void metaEl.offsetWidth; metaEl.classList.add('np-text-in');
  document.getElementById('npName').textContent = track.title;
  document.getElementById('npArtist').textContent = track.artist;

  document.getElementById('npDuration').textContent = fmtTime(track.durationSec);
  document.getElementById('npElapsed').textContent = '0:00';
  document.getElementById('npBarFill').style.width = '0%';
  document.getElementById('npPlayIcon').innerHTML = '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>'; // pause icon, since we auto-play

  // Stop whichever engine might already be running before switching tracks.
  AudioEngine.stop();
  realAudio.pause();

  if (usesRealAudio(track)) {
    realAudio.src = track.audioUrl;
    realAudio.currentTime = 0;
    realAudio.volume = currentVolume;
    realAudio.play().catch(err => console.error('Real audio playback failed:', err));
  } else {
    AudioEngine.play(track, 0);
    AudioEngine.setVolume(currentVolume);
  }

  // Keep the lyrics panel in sync if it's open when the track changes.
  if (lyricsOpen) renderLyricsPanel();

  // Log a "started" play event immediately so history reflects real usage;
  // completion gets logged separately when playback reports ended.
  logPlay(track, false);
}

async function logPlay(track, completed) {
  try {
    await api(`/tracks/${track.id}/play`, {
      method: 'POST',
      body: JSON.stringify({ userId: CURRENT_USER.id, msPlayed: Math.round(elapsedSec * 1000), completed })
    });
  } catch (err) {
    console.error('Failed to log play:', err);
  }
}

document.getElementById('npPlayBtn').addEventListener('click', () => {
  const icon = document.getElementById('npPlayIcon');
  if (!currentTrack) return;
  const usingReal = usesRealAudio(currentTrack);
  const playing = usingReal ? !realAudio.paused : AudioEngine.isPlaying();

  if (playing) {
    if (usingReal) realAudio.pause(); else AudioEngine.pause();
    icon.innerHTML = '<path d="M8 5v14l11-7z"/>';
  } else {
    if (usingReal) realAudio.play().catch(err => console.error(err)); else AudioEngine.resume();
    icon.innerHTML = '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';
  }
});

/* ---- shared drag helper (progress bar + volume bar both use this) ---- */
function xFromEvent(e) {
  return (e.touches && e.touches[0]) ? e.touches[0].clientX : e.clientX;
}
function fractionFromBar(bar, e) {
  const rect = bar.getBoundingClientRect();
  return Math.min(Math.max((xFromEvent(e) - rect.left) / rect.width, 0), 1);
}

// Click-and-drag seeking on the progress bar.
const npBarEl = document.querySelector('.np-bar');
function applySeek(fraction) {
  if (!currentTrack) return;
  const seekSec = fraction * currentTrack.durationSec;
  if (usesRealAudio(currentTrack)) realAudio.currentTime = seekSec; else AudioEngine.seek(seekSec);
  document.getElementById('npElapsed').textContent = fmtTime(seekSec);
  document.getElementById('npBarFill').style.width = `${fraction * 100}%`;
  updateActiveLyricLine(seekSec);
}
let draggingProgress = false;
npBarEl.addEventListener('mousedown', (e) => { draggingProgress = true; applySeek(fractionFromBar(npBarEl, e)); });
window.addEventListener('mousemove', (e) => { if (draggingProgress) applySeek(fractionFromBar(npBarEl, e)); });
window.addEventListener('mouseup', () => { draggingProgress = false; });
npBarEl.addEventListener('touchstart', (e) => { draggingProgress = true; applySeek(fractionFromBar(npBarEl, e)); }, { passive: true });
window.addEventListener('touchmove', (e) => { if (draggingProgress) applySeek(fractionFromBar(npBarEl, e)); }, { passive: true });
window.addEventListener('touchend', () => { draggingProgress = false; });

document.getElementById('npLike').addEventListener('click', async (e) => {
  if (!currentTrack) return;
  const el = e.target.closest('.np-like');
  try {
    const result = await api(`/tracks/${currentTrack.id}/like`, {
      method: 'POST',
      body: JSON.stringify({ userId: CURRENT_USER.id })
    });
    el.classList.toggle('liked', result.liked);
  } catch (err) {
    console.error('Failed to toggle like:', err);
  }
});

/* ====================== VOLUME CONTROL ======================
   This was previously just static markup — the slider always showed a fixed
   65% and dragging it did nothing, because no JS ever listened for input on
   it and AudioEngine had no volume knob to turn. Both are fixed here:
   AudioEngine now exposes setVolume/getVolume (see audioEngine.js), and this
   section wires the bar up to both playback engines with click, drag, and
   touch support, plus a mute toggle that remembers the last level. */
let currentVolume = 0.7;
let volumeBeforeMute = 0.7;
const volBar = document.getElementById('volBar');
const volFill = document.getElementById('volFill');
const volMuteBtn = document.getElementById('volMuteBtn');
const VOL_ICON_ON = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M19 5a9 9 0 010 14M15.5 8.5a5 5 0 010 7"/>';
const VOL_ICON_MUTED = '<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>';

function applyVolume(v) {
  currentVolume = Math.max(0, Math.min(1, v));
  realAudio.volume = currentVolume;
  AudioEngine.setVolume(currentVolume);
  volFill.style.width = `${currentVolume * 100}%`;
  volMuteBtn.classList.toggle('muted', currentVolume === 0);
  volMuteBtn.innerHTML = currentVolume === 0 ? VOL_ICON_MUTED : VOL_ICON_ON;
}

let draggingVol = false;
volBar.addEventListener('mousedown', (e) => { draggingVol = true; volBar.classList.add('dragging'); applyVolume(fractionFromBar(volBar, e)); });
window.addEventListener('mousemove', (e) => { if (draggingVol) applyVolume(fractionFromBar(volBar, e)); });
window.addEventListener('mouseup', () => { draggingVol = false; volBar.classList.remove('dragging'); });
volBar.addEventListener('touchstart', (e) => { draggingVol = true; applyVolume(fractionFromBar(volBar, e)); }, { passive: true });
window.addEventListener('touchmove', (e) => { if (draggingVol) applyVolume(fractionFromBar(volBar, e)); }, { passive: true });
window.addEventListener('touchend', () => { draggingVol = false; volBar.classList.remove('dragging'); });

volMuteBtn.addEventListener('click', () => {
  if (currentVolume > 0) { volumeBeforeMute = currentVolume; applyVolume(0); }
  else { applyVolume(volumeBeforeMute || 0.7); }
});

applyVolume(currentVolume); // initialize slider position + both engines on load

/* ====================== LYRICS PANEL ======================
   Real commercial lyrics aren't included — we don't hold sync-licensing
   rights to reproduce them, so those tracks (and any track without hand-
   written lyrics) show a clean "not available" state instead of fabricated
   or scraped text. The fictional catalog tracks get real original lyrics
   (written for this app, timed proportionally to each track's actual
   duration) so the synced, animated scrolling has real content to show off.
   Instrumental tracks get their own state rather than an empty list. */
let lyricsOpen = false;
const lyricsPanel = document.getElementById('lyricsPanel');
const lyricsToggleBtn = document.getElementById('lyricsToggleBtn');

function openLyrics() {
  if (!currentTrack) return;
  renderLyricsPanel();
  lyricsPanel.classList.add('open');
  lyricsToggleBtn.classList.add('lyrics-active');
  lyricsOpen = true;
}
function closeLyrics() {
  lyricsPanel.classList.remove('open');
  lyricsToggleBtn.classList.remove('lyrics-active');
  lyricsOpen = false;
}
lyricsToggleBtn.addEventListener('click', () => { lyricsOpen ? closeLyrics() : openLyrics(); });
document.getElementById('lyricsCloseBtn').addEventListener('click', closeLyrics);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && lyricsOpen) closeLyrics(); });

function renderLyricsPanel() {
  if (!currentTrack) return;
  document.getElementById('lyricsArt').style.background = artStyle(currentTrack);
  document.getElementById('lyricsTitle').textContent = currentTrack.title;
  document.getElementById('lyricsArtist').textContent = currentTrack.artist;
  const linesEl = document.getElementById('lyricsLines');
  const emptyEl = document.getElementById('lyricsEmpty');

  if (currentTrack.instrumental) {
    linesEl.innerHTML = ''; linesEl.style.display = 'none';
    emptyEl.style.display = 'block';
    emptyEl.innerHTML = '<div class="eq-bars"><span></span><span></span><span></span><span></span></div>Instrumental — no vocals on this track.';
  } else if (currentTrack.lyrics && currentTrack.lyrics.length) {
    emptyEl.style.display = 'none'; linesEl.style.display = 'flex';
    linesEl.innerHTML = currentTrack.lyrics.map(l => `<div class="lyric-line" data-t="${l.t}">${escapeHtml(l.line)}</div>`).join('');
    linesEl.querySelectorAll('.lyric-line').forEach(el => {
      el.addEventListener('click', () => {
        const t = parseFloat(el.getAttribute('data-t'));
        if (usesRealAudio(currentTrack)) realAudio.currentTime = t; else AudioEngine.seek(t);
      });
    });
    updateActiveLyricLine(elapsedSec);
  } else {
    linesEl.innerHTML = ''; linesEl.style.display = 'none';
    emptyEl.style.display = 'block';
    emptyEl.innerHTML = 'No lyrics available for this track.';
  }
}

function updateActiveLyricLine(t) {
  if (!lyricsOpen || !currentTrack || !currentTrack.lyrics || !currentTrack.lyrics.length) return;
  const lines = document.querySelectorAll('#lyricsLines .lyric-line');
  if (!lines.length) return;
  let activeIdx = -1;
  currentTrack.lyrics.forEach((l, i) => { if (t >= l.t) activeIdx = i; });
  lines.forEach((el, i) => {
    el.classList.toggle('active', i === activeIdx);
    el.classList.toggle('passed', i < activeIdx);
  });
  if (activeIdx >= 0 && lines[activeIdx]) lines[activeIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
}

/* ====================== LIBRARY VIEW ====================== */
async function loadLibrary() {
  try {
    const library = await api(`/library/${CURRENT_USER.id}`);
    const container = document.getElementById('libraryPlaylists');
    container.innerHTML = `
      <div class="card-row">
        ${library.playlists.map(p => `
          <div class="card" data-id="${p.id}">
            <div class="card-art" style="background:${artStyle({ id: p.id, title: p.name })}"></div>
            <div class="card-title">${p.name}</div>
            <div class="card-sub">${p.tracks.length} tracks</div>
          </div>
        `).join('') || '<div class="card-empty">No playlists yet.</div>'}
      </div>
    `;
    container.querySelectorAll('.card').forEach((card, i) => {
      card.addEventListener('click', () => openPlaylistView(library.playlists[i]));
    });

    const likedTable = document.getElementById('libraryLikedTable');
    likedTable.innerHTML = library.likedTracks.map((t, i) => trackRowHtml(t, i)).join('') || '<div class="card-empty">No liked songs yet.</div>';
    wireTrackRows(likedTable, library.likedTracks);
  } catch (err) {
    console.error('Failed to load library:', err);
  }
}

/* ====================== NAVIGATION ====================== */
function switchView(view) {
  document.querySelectorAll('.nav-item[data-view]').forEach(n => n.classList.toggle('active', n.getAttribute('data-view') === view));
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById('view-' + view).classList.add('active');
  document.getElementById('mainScroll').scrollTop = 0;
  if (view === 'library') loadLibrary();
  if (view === 'studio') startStudioVisualizer();
}
document.querySelectorAll('.nav-item[data-view]').forEach(item => {
  item.addEventListener('click', () => switchView(item.getAttribute('data-view')));
});

/* ====================== FRIENDS & SONIC SYNC ====================== */
async function loadFriends() {
  try {
    FRIENDS = await api(`/users/${CURRENT_USER.id}/friends`);
    if (FRIENDS.length) {
      selectedFriend = FRIENDS[0];
      document.getElementById('syncBtn').disabled = false;
    }
    renderFriendPicker();
    updateSelectedFriendCard();
  } catch (err) {
    console.error('Failed to load friends:', err);
  }
}

function renderFriendPicker() {
  const el = document.getElementById('friendPicker');
  if (!FRIENDS.length) {
    el.innerHTML = '<div class="card-empty">No friends found for this profile in the seeded data.</div>';
    return;
  }
  el.innerHTML = FRIENDS.map(f => `
    <div class="friend-chip ${selectedFriend && f.id === selectedFriend.id ? 'active' : ''}" data-id="${f.id}">
      <div class="fav" style="background:${gradientFor({id:f.id})}">${initials(f.name)}</div>
      ${f.name}
    </div>
  `).join('');
  el.querySelectorAll('.friend-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      selectedFriend = FRIENDS.find(f => f.id === chip.getAttribute('data-id'));
      renderFriendPicker();
      updateSelectedFriendCard();
      resetWeave();
    });
  });
}

function updateSelectedFriendCard() {
  if (!selectedFriend) return;
  document.getElementById('selectedFriendAvatar').style.background = gradientFor({id: selectedFriend.id});
  document.getElementById('selectedFriendAvatar').textContent = initials(selectedFriend.name);
  document.getElementById('selectedFriendName').textContent = selectedFriend.name;
  document.getElementById('selectedFriendTag').textContent = 'Tap "Run Sonic Sync" to analyze';
  document.getElementById('friendSignalLabel').textContent = selectedFriend.name.toUpperCase() + "'S SIGNAL";
}

function resetWeave() {
  document.getElementById('weaveStage').classList.remove('show');
  document.getElementById('hybridPlaylist').classList.remove('show');
  document.getElementById('syncBtnLabel').textContent = 'Run Sonic Sync';
  cancelAnimationFrame(weaveAnim);
}

/* ====================== WEAVE CANVAS ANIMATION ====================== */
const canvas = document.getElementById('weaveCanvas');
const ctx = canvas.getContext('2d');
let weaveAnim;
let weaveStart = null;
const WEAVE_DURATION = 2600;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}

function drawWeaveFrame(progress, t) {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  ctx.clearRect(0, 0, w, h);
  const midY = h / 2;
  const amp = h * 0.32;
  const segments = 140;
  const blendStart = w * 0.5 - (w * 0.18 * progress);
  const blendEnd = w * 0.5 + (w * 0.18 * progress);

  function waveY(x, phase, freqMul) {
    return midY + Math.sin((x * 0.025 * freqMul) + phase) * amp * (0.55 + 0.45 * Math.sin(x * 0.004 + t * 0.0015));
  }

  ctx.beginPath();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#3DDC97'; ctx.shadowColor = 'rgba(61,220,151,0.5)'; ctx.shadowBlur = 8;
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * w;
    if (x > blendEnd && progress > 0.05) continue;
    let y = waveY(x, t * 0.0028, 1.0);
    let fade = 1;
    if (x > blendStart) fade = 1 - Math.min((x - blendStart) / (blendEnd - blendStart), 1) * 0.5;
    const drawY = midY + (y - midY) * fade;
    if (i === 0) ctx.moveTo(x, drawY); else ctx.lineTo(x, drawY);
  }
  ctx.stroke();

  ctx.beginPath();
  ctx.lineWidth = 2.4; ctx.strokeStyle = '#FF6B5B'; ctx.shadowColor = 'rgba(255,107,91,0.5)'; ctx.shadowBlur = 8;
  for (let i = 0; i <= segments; i++) {
    const x = (i / segments) * w;
    if (x < blendStart && progress > 0.05) continue;
    let y = waveY(x, t * 0.0028 + Math.PI * 0.6, 1.35);
    let fade = 1;
    if (x < blendEnd) fade = 1 - Math.min((blendEnd - x) / (blendEnd - blendStart), 1) * 0.5;
    const drawY = midY + (y - midY) * fade;
    if (i === 0) ctx.moveTo(x, drawY); else ctx.lineTo(x, drawY);
  }
  ctx.stroke();

  if (progress > 0.02) {
    ctx.beginPath();
    ctx.lineWidth = 3; ctx.strokeStyle = '#7B5FFF'; ctx.shadowColor = 'rgba(123,95,255,0.7)'; ctx.shadowBlur = 14;
    const braidStart = w * 0.5 - (w * 0.22 * progress);
    const braidEnd = w * 0.5 + (w * 0.22 * progress);
    for (let i = 0; i <= segments; i++) {
      const x = (i / segments) * w;
      if (x < braidStart || x > braidEnd) continue;
      const y1 = waveY(x, t * 0.0028, 1.0);
      const y2 = waveY(x, t * 0.0028 + Math.PI * 0.6, 1.35);
      const twist = Math.sin(x * 0.05 + t * 0.004) * 0.5 + 0.5;
      const y = y1 * twist + y2 * (1 - twist);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();

    if (progress > 0.3) {
      for (let p = 0; p < 6; p++) {
        const px = braidStart + (braidEnd - braidStart) * ((p / 6 + t * 0.0002) % 1);
        const py = midY + Math.sin(px * 0.05 + t * 0.004) * amp * 0.3;
        ctx.beginPath(); ctx.fillStyle = 'rgba(242,239,233,0.85)'; ctx.arc(px, py, 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.shadowBlur = 0;
}

function animateWeave(timestamp) {
  if (!weaveStart) weaveStart = timestamp;
  const elapsed = timestamp - weaveStart;
  const progress = Math.min(elapsed / WEAVE_DURATION, 1);
  drawWeaveFrame(progress, timestamp);
  weaveAnim = requestAnimationFrame(animateWeave);
}

function animateCount(id, target, suffix) {
  const el = document.getElementById(id);
  let current = 0;
  const step = Math.max(1, Math.floor(Math.abs(target) / 24)) || 1;
  const interval = setInterval(() => {
    current += step;
    if (current >= target) { current = target; clearInterval(interval); }
    el.textContent = current + suffix;
  }, 30);
}

/* ====================== RUN SONIC SYNC (real API call) ====================== */
const syncBtn = document.getElementById('syncBtn');
syncBtn.addEventListener('click', async () => {
  if (!selectedFriend) return;
  syncBtn.classList.add('loading');
  document.getElementById('syncBtnLabel').textContent = 'Analyzing both signals…';
  document.getElementById('weaveStage').classList.remove('show');
  document.getElementById('hybridPlaylist').classList.remove('show');
  cancelAnimationFrame(weaveAnim);

  let result;
  try {
    result = await api('/sonic-sync', {
      method: 'POST',
      body: JSON.stringify({ userIdA: CURRENT_USER.id, userIdB: selectedFriend.id })
    });
  } catch (err) {
    document.getElementById('syncBtnLabel').textContent = 'Run Sonic Sync';
    syncBtn.classList.remove('loading');
    alert('Sonic Sync failed: ' + err.message);
    return;
  }

  resizeCanvas();
  document.getElementById('weaveStage').classList.add('show');
  weaveStart = null;
  weaveAnim = requestAnimationFrame(animateWeave);

  setTimeout(() => {
    animateCount('statTempo', result.tempoOverlap, '%');
    animateCount('statMatch', result.tasteMatch, '%');
    animateCount('statMood', result.moodSync, '%');
    document.getElementById('sharedGenres').innerHTML = result.sharedGenres.length
      ? result.sharedGenres.map(g => `<span>${g}</span>`).join('')
      : '<span>No overlapping genres found — this blend leans on each of your top picks instead.</span>';
  }, 900);

  setTimeout(() => {
    document.getElementById('hybridTitle').textContent = `${result.userA.name} × ${result.userB.name}`;
    document.getElementById('hybridSub').textContent = `Generated just now · ${result.tracks.length} tracks · Real match from your listening history`;
    document.getElementById('hybridTracks').innerHTML = result.tracks.map(t => {
      const tagClass = t.source === 'userA' ? 'source-userA' : t.source === 'userB' ? 'source-userB' : 'source-blend';
      const tagLabel = t.source === 'userA' ? `FROM ${result.userA.name.toUpperCase()}` : t.source === 'userB' ? `FROM ${result.userB.name.toUpperCase()}` : 'SHARED GENRE';
      return `
        <div class="hybrid-track" data-id="${t.id}">
          <div class="hybrid-track-art" style="background:${artStyle(t)}"></div>
          <div>
            <div class="hybrid-tname">${t.title}</div>
            <div class="hybrid-tartist">${t.artist}</div>
          </div>
          <span class="source-tag ${tagClass}">${tagLabel}</span>
          <span class="hybrid-dur">${fmtTime(t.durationSec)}</span>
        </div>`;
    }).join('');
    document.querySelectorAll('#hybridTracks .hybrid-track').forEach((row, i) => {
      row.addEventListener('click', () => playTrack(result.tracks[i]));
    });
    document.getElementById('hybridPlaylist').classList.add('show');
    syncBtn.classList.remove('loading');
    document.getElementById('syncBtnLabel').textContent = 'Run Sonic Sync Again';
  }, 2200);
});

window.addEventListener('resize', () => { 
  if (document.getElementById('weaveStage').classList.contains('show')) resizeCanvas(); 
  if (document.getElementById('view-studio').classList.contains('active')) resizeStudioCanvas();
});

/* ====================== SONIC STUDIO & AI MOOD DJ ====================== */
let studioCanvas = null;
let studioCtx = null;
let studioVisAnim = null;
let visMode = 'bars'; // 'bars' | 'wave'
const freqArray = new Uint8Array(64);
const timeArray = new Uint8Array(128);

function initStudio() {
  studioCanvas = document.getElementById('studioCanvas');
  if (!studioCanvas) return;
  studioCtx = studioCanvas.getContext('2d');

  // Vis mode toggles
  const btnBars = document.getElementById('visModeBars');
  const btnWave = document.getElementById('visModeWave');
  if (btnBars && btnWave) {
    btnBars.addEventListener('click', () => {
      visMode = 'bars';
      btnBars.classList.add('active');
      btnWave.classList.remove('active');
    });
    btnWave.addEventListener('click', () => {
      visMode = 'wave';
      btnWave.classList.add('active');
      btnBars.classList.remove('active');
    });
  }

  // EQ Sliders
  for (let i = 0; i < 5; i++) {
    const slider = document.getElementById(`eqSlider${i}`);
    const dbLabel = document.getElementById(`eqDb${i}`);
    if (slider) {
      slider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value, 10);
        if (dbLabel) dbLabel.textContent = (val > 0 ? '+' : '') + val + 'dB';
        AudioEngine.setEqBand(i, val);
        document.querySelectorAll('#eqPresets .preset-pill').forEach(p => p.classList.remove('active'));
      });
    }
  }

  // EQ Presets
  const presetPills = document.querySelectorAll('#eqPresets .preset-pill');
  presetPills.forEach(pill => {
    pill.addEventListener('click', () => {
      presetPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const presetName = pill.getAttribute('data-preset');
      AudioEngine.setEqPreset(presetName);
      const gains = AudioEngine.getEqGains();
      gains.forEach((g, i) => {
        const slider = document.getElementById(`eqSlider${i}`);
        const dbLabel = document.getElementById(`eqDb${i}`);
        if (slider) slider.value = g;
        if (dbLabel) dbLabel.textContent = (g > 0 ? '+' : '') + g + 'dB';
      });
    });
  });

  // Mood Sliders text updates
  const sEnergy = document.getElementById('sliderEnergy');
  const sValence = document.getElementById('sliderValence');
  const sBpm = document.getElementById('sliderBpm');

  if (sEnergy) {
    sEnergy.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      const text = v < 35 ? `${v}% (Chill)` : v > 70 ? `${v}% (High Energy)` : `${v}% (Moderate)`;
      document.getElementById('valEnergy').textContent = text;
    });
  }

  if (sValence) {
    sValence.addEventListener('input', (e) => {
      const v = parseInt(e.target.value, 10);
      const text = v < 35 ? `${v}% (Melancholic)` : v > 70 ? `${v}% (Euphoric)` : `${v}% (Balanced)`;
      document.getElementById('valValence').textContent = text;
    });
  }

  if (sBpm) {
    sBpm.addEventListener('input', (e) => {
      document.getElementById('valBpm').textContent = `${e.target.value} BPM`;
    });
  }

  // Generate Mood Set button
  const genBtn = document.getElementById('generateMoodBtn');
  if (genBtn) genBtn.addEventListener('click', generateMoodSet);

  // Now Playing Bar Studio button
  const studioToggleBtn = document.getElementById('studioToggleBtn');
  if (studioToggleBtn) {
    studioToggleBtn.addEventListener('click', () => switchView('studio'));
  }
}

function resizeStudioCanvas() {
  if (!studioCanvas) return;
  const rect = studioCanvas.getBoundingClientRect();
  studioCanvas.width = rect.width * window.devicePixelRatio;
  studioCanvas.height = rect.height * window.devicePixelRatio;
  studioCtx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
}

function renderStudioVisualizer(timestamp) {
  if (!studioCanvas || !document.getElementById('view-studio').classList.contains('active')) {
    cancelAnimationFrame(studioVisAnim);
    return;
  }

  const rect = studioCanvas.getBoundingClientRect();
  const w = rect.width, h = rect.height;
  studioCtx.clearRect(0, 0, w, h);

  const isPlaying = AudioEngine.isPlaying();

  if (visMode === 'bars') {
    AudioEngine.getFrequencyData(freqArray);
    const barCount = 32;
    const barWidth = (w - (barCount * 4)) / barCount;

    for (let i = 0; i < barCount; i++) {
      let val = isPlaying ? freqArray[i * 2] : Math.sin((timestamp || 0) * 0.003 + i * 0.2) * 15 + 20;
      const percent = val / 255;
      const barHeight = Math.max(4, percent * h * 0.85);

      const x = i * (barWidth + 4) + 2;
      const y = h - barHeight;

      const grad = studioCtx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#7b5fff');
      grad.addColorStop(0.5, '#00f2fe');
      grad.addColorStop(1, '#3ddc97');

      studioCtx.fillStyle = grad;
      studioCtx.shadowColor = 'rgba(0,242,254,0.4)';
      studioCtx.shadowBlur = isPlaying ? 8 : 0;
      studioCtx.beginPath();
      if (studioCtx.roundRect) {
        studioCtx.roundRect(x, y, barWidth, barHeight, 3);
      } else {
        studioCtx.rect(x, y, barWidth, barHeight);
      }
      studioCtx.fill();
    }
  } else {
    AudioEngine.getTimeDomainData(timeArray);
    studioCtx.lineWidth = 2.5;
    studioCtx.strokeStyle = '#00f2fe';
    studioCtx.shadowColor = 'rgba(0,242,254,0.6)';
    studioCtx.shadowBlur = isPlaying ? 10 : 2;
    studioCtx.beginPath();

    const sliceWidth = w / timeArray.length;
    let x = 0;

    for (let i = 0; i < timeArray.length; i++) {
      let v = isPlaying ? timeArray[i] / 128.0 : (128 + Math.sin((timestamp || 0) * 0.004 + i * 0.1) * 10) / 128.0;
      let y = (v * h) / 2;

      if (i === 0) studioCtx.moveTo(x, y);
      else studioCtx.lineTo(x, y);

      x += sliceWidth;
    }
    studioCtx.stroke();
  }

  studioCtx.shadowBlur = 0;
  studioVisAnim = requestAnimationFrame(renderStudioVisualizer);
}

function startStudioVisualizer() {
  resizeStudioCanvas();
  cancelAnimationFrame(studioVisAnim);
  studioVisAnim = requestAnimationFrame(renderStudioVisualizer);
}

async function generateMoodSet() {
  const btn = document.getElementById('generateMoodBtn');
  btn.classList.add('loading');

  const energy = parseInt(document.getElementById('sliderEnergy').value, 10) / 100;
  const valence = parseInt(document.getElementById('sliderValence').value, 10) / 100;
  const targetBpm = parseInt(document.getElementById('sliderBpm').value, 10);

  try {
    const res = await api('/mood-dj', {
      method: 'POST',
      body: JSON.stringify({ energy, valence, targetBpm, limit: 10 })
    });

    document.getElementById('moodSetTitle').textContent = `AI Mood DJ Set (${Math.round(energy*100)}% Energy · ${targetBpm} BPM)`;
    document.getElementById('moodSetSub').textContent = `Generated set · ${res.tracks.length} tracks ordered by acoustic proximity`;

    const container = document.getElementById('moodTracksList');
    container.innerHTML = res.tracks.map(t => `
      <div class="hybrid-track" data-id="${t.id}">
        <div class="hybrid-track-art" style="background:${artStyle(t)}"></div>
        <div>
          <div class="hybrid-tname">${t.title}</div>
          <div class="hybrid-tartist">${t.artist} · <span style="color:var(--text-dim); font-size:12px;">${t.bpm || 100} BPM</span></div>
        </div>
        <span class="source-tag source-blend">${t.matchPercentage}% MATCH</span>
        <span class="hybrid-dur">${fmtTime(t.durationSec)}</span>
      </div>
    `).join('');

    container.querySelectorAll('.hybrid-track').forEach((row, i) => {
      row.addEventListener('click', () => playTrack(res.tracks[i]));
    });

    document.getElementById('moodPlaylistSection').style.display = 'block';
  } catch (err) {
    alert('Failed to generate mood set: ' + err.message);
  } finally {
    btn.classList.remove('loading');
  }
}

/* ====================== INIT ====================== */
initStudio();
loadLoginList();
