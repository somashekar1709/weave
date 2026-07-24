// matchingService.js
// Real taste-matching logic for Sonic Sync, computed from each user's actual
// play history rather than randomized demo numbers. This is the part that
// would, in a production system, run as a periodic batch job — here it
// runs on-demand since the dataset is small, but the function signature
// is written so it can be moved to a cron/queue job without changing callers.

function buildGenreVector(plays, tracks) {
  const trackById = Object.fromEntries(tracks.map(t => [t.id, t]));
  const vector = {};
  let total = 0;
  for (const play of plays) {
    const track = trackById[play.trackId];
    if (!track) continue;
    const weight = play.completed ? 1 : 0.4; // completed listens count more
    vector[track.genre] = (vector[track.genre] || 0) + weight;
    total += weight;
  }
  if (total === 0) return vector;
  for (const genre in vector) vector[genre] /= total; // normalize to proportions
  return vector;
}

function cosineSimilarity(vecA, vecB) {
  const genres = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);
  let dot = 0, magA = 0, magB = 0;
  for (const g of genres) {
    const a = vecA[g] || 0;
    const b = vecB[g] || 0;
    dot += a * b;
    magA += a * a;
    magB += b * b;
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

function averageFeature(plays, tracks, featureKey) {
  const trackById = Object.fromEntries(tracks.map(t => [t.id, t]));
  let sum = 0, count = 0;
  for (const play of plays) {
    const track = trackById[play.trackId];
    if (!track || typeof track[featureKey] !== 'number') continue;
    sum += track[featureKey];
    count++;
  }
  return count ? sum / count : null;
}

/**
 * Computes a Sonic Sync result between two users.
 * @returns {{tasteMatch:number, tempoOverlap:number, moodSync:number, sharedGenres:string[]}}
 */
function computeMatch(userAId, userBId, allPlays, allTracks) {
  const playsA = allPlays.filter(p => p.userId === userAId);
  const playsB = allPlays.filter(p => p.userId === userBId);

  const vecA = buildGenreVector(playsA, allTracks);
  const vecB = buildGenreVector(playsB, allTracks);

  const similarity = cosineSimilarity(vecA, vecB); // 0..1
  const tasteMatch = Math.round(similarity * 100);

  const bpmA = averageFeature(playsA, allTracks, 'bpm');
  const bpmB = averageFeature(playsB, allTracks, 'bpm');
  let tempoOverlap = 50;
  if (bpmA != null && bpmB != null) {
    const diff = Math.abs(bpmA - bpmB);
    // Map BPM difference to a 0-100 overlap score: 0 diff = 100, 80+ diff ≈ 0
    tempoOverlap = Math.max(0, Math.round(100 - (diff / 80) * 100));
  }

  const valenceA = averageFeature(playsA, allTracks, 'valence');
  const valenceB = averageFeature(playsB, allTracks, 'valence');
  let moodSync = 50;
  if (valenceA != null && valenceB != null) {
    const diff = Math.abs(valenceA - valenceB);
    moodSync = Math.max(0, Math.round(100 - diff * 100));
  }

  const sharedGenres = Object.keys(vecA).filter(g => vecB[g] > 0);

  return { tasteMatch, tempoOverlap, moodSync, sharedGenres, vecA, vecB };
}

/**
 * Builds a hybrid playlist from both users' top tracks plus the genres
 * they share, and labels each track by source so the UI can show
 * attribution (from you / from friend / blend pick).
 */
function buildHybridPlaylist(userAId, userBId, allPlays, allTracks, size = 14) {
  const trackById = Object.fromEntries(allTracks.map(t => [t.id, t]));

  function topTracksFor(userId) {
    const plays = allPlays.filter(p => p.userId === userId);
    const counts = {};
    for (const p of plays) counts[p.trackId] = (counts[p.trackId] || 0) + (p.completed ? 1 : 0.4);
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([trackId]) => trackById[trackId])
      .filter(Boolean);
  }

  const topA = topTracksFor(userAId);
  const topB = topTracksFor(userBId);

  const match = computeMatch(userAId, userBId, allPlays, allTracks);
  const sharedGenreSet = new Set(match.sharedGenres);

  const result = [];
  const used = new Set();

  function addTrack(track, source) {
    if (!track || used.has(track.id)) return false;
    used.add(track.id);
    result.push({ track, source });
    return true;
  }

  // Interleave: alternate from each person's top tracks, prioritizing
  // tracks that fall in genres they actually share (these get tagged "blend").
  let ai = 0, bi = 0;
  while (result.length < size && (ai < topA.length || bi < topB.length)) {
    if (ai < topA.length) {
      const t = topA[ai++];
      const source = sharedGenreSet.has(t.genre) ? 'blend' : 'userA';
      addTrack(t, source);
    }
    if (result.length >= size) break;
    if (bi < topB.length) {
      const t = topB[bi++];
      const source = sharedGenreSet.has(t.genre) ? 'blend' : 'userB';
      addTrack(t, source);
    }
  }

  return { tracks: result, match };
}

module.exports = { computeMatch, buildHybridPlaylist };
