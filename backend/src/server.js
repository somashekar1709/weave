// server.js
// Entry point: wires up middleware, routes, and serves the frontend build.
//
// Run with: npm start   (after npm run seed at least once)

const express = require('express');
const cors = require('cors');
const path = require('path');

const usersRouter = require('./routes/users');
const tracksRouter = require('./routes/tracks');
const playlistsRouter = require('./routes/playlists');
const libraryRouter = require('./routes/library');
const sonicSyncRouter = require('./routes/sonicSync');
const moodDjRouter = require('./routes/moodDj');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json({ limit: '50mb' }));

// Simple request log — useful when you're wiring up the frontend and
// want to see which endpoints are actually being hit.
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

app.get('/api/health', (req, res) => res.json({ status: 'ok', time: Date.now() }));

app.use('/api/users', usersRouter);
app.use('/api/tracks', tracksRouter);
app.use('/api/playlists', playlistsRouter);
app.use('/api/library', libraryRouter);
app.use('/api/sonic-sync', sonicSyncRouter);
app.use('/api/mood-dj', moodDjRouter);

// Serve user-supplied royalty-free audio files (see backend/public-audio/README.md)
const AUDIO_DIR = path.join(__dirname, '..', 'public-audio');
app.use('/audio', express.static(AUDIO_DIR));

// Serve the built frontend as static files so the whole app runs from one process.
const FRONTEND_DIR = path.join(__dirname, '..', '..', 'frontend', 'public');
app.use(express.static(FRONTEND_DIR));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

app.use((req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong on the server.' });
});

app.listen(PORT, () => {
  console.log(`Weave backend running at http://localhost:${PORT}`);
  console.log(`If this is your first run, stop this and run: npm run seed`);
});
