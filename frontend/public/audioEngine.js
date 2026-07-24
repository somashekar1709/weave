// audioEngine.js
// A real, audible playback engine using the Web Audio API — no external
// files, no licensing issues, works the instant you open the app.
//
// It does NOT play the literal song "Midnight Static by Holloway Bend" the
// way Spotify would; there's no such recording. Instead, for each track it
// generates a real, continuous musical pattern (a looping chord progression
// + bassline + simple rhythm) driven by that track's actual bpm/genre/energy/
// valence fields from the database, so different tracks genuinely sound
// different and the play/pause/seek controls genuinely control real sound.
//
// To swap in real licensed/royalty-free MP3 files later: set audioUrl on a
// track in the backend, then in playTrack() in app.js, branch to use an
// <audio> element with that src instead of calling AudioEngine.play().
// That swap doesn't require touching this file.

const AudioEngine = (() => {
  let ctx = null;
  let inputGain = null;
  let masterGain = null;
  let analyser = null;
  let eqFilters = []; // 5 BiquadFilterNodes: [60Hz, 250Hz, 1000Hz, 4000Hz, 12000Hz]
  let activeNodes = [];
  let isPlaying = false;
  let startTime = 0;
  let pauseOffset = 0;
  let currentTrack = null;
  let schedulerTimer = null;
  let onTick = null;     // callback(elapsedSec) — wired up by app.js for the progress bar
  let onEnded = null;    // callback() — wired up by app.js to advance/log completion

  const SYNTH_CEILING = 0.22;
  let userVolume = 0.7;

  // EQ Presets (Gain dB values for bands [60Hz, 250Hz, 1kHz, 4kHz, 12kHz])
  const EQ_PRESETS = {
    'Flat':         [0, 0, 0, 0, 0],
    'Bass Boost':   [6, 4, 1, 0, -1],
    'Vocal Clarity':[-2, 1, 4, 3, 1],
    'Electronic':   [5, 3, -1, 3, 5],
    'Chill':        [3, 2, -1, -2, -3],
  };
  let currentEqGains = [0, 0, 0, 0, 0];

  function ensureContext() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      
      inputGain = ctx.createGain();
      inputGain.gain.value = 1.0;

      masterGain = ctx.createGain();
      masterGain.gain.value = userVolume * SYNTH_CEILING;

      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.8;

      // 5-band EQ Filter Chain
      const freqBands = [
        { type: 'lowshelf', freq: 60 },
        { type: 'peaking',  freq: 250, Q: 1.0 },
        { type: 'peaking',  freq: 1000, Q: 1.0 },
        { type: 'peaking',  freq: 4000, Q: 1.0 },
        { type: 'highshelf', freq: 12000 }
      ];

      eqFilters = freqBands.map((b, i) => {
        const filter = ctx.createBiquadFilter();
        filter.type = b.type;
        filter.frequency.value = b.freq;
        if (b.Q) filter.Q.value = b.Q;
        filter.gain.value = currentEqGains[i] || 0;
        return filter;
      });

      // Connect: inputGain -> eq0 -> eq1 -> eq2 -> eq3 -> eq4 -> masterGain -> analyser -> destination
      let nodeChain = inputGain;
      eqFilters.forEach(filter => {
        nodeChain.connect(filter);
        nodeChain = filter;
      });
      nodeChain.connect(masterGain);
      masterGain.connect(analyser);
      analyser.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  function setVolume(v) {
    userVolume = Math.max(0, Math.min(1, v));
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(userVolume * SYNTH_CEILING, ctx.currentTime, 0.015);
    }
  }
  function getVolume() { return userVolume; }

  function setEqBand(index, gainDb) {
    currentEqGains[index] = Math.max(-12, Math.min(12, gainDb));
    if (eqFilters[index] && ctx) {
      eqFilters[index].gain.setTargetAtTime(currentEqGains[index], ctx.currentTime, 0.02);
    }
  }

  function setEqPreset(presetName) {
    const gains = EQ_PRESETS[presetName] || EQ_PRESETS['Flat'];
    gains.forEach((g, i) => setEqBand(i, g));
  }

  function getEqGains() {
    return [...currentEqGains];
  }

  function getFrequencyData(array) {
    if (analyser) {
      analyser.getByteFrequencyData(array);
    } else {
      array.fill(0);
    }
  }

  function getTimeDomainData(array) {
    if (analyser) {
      analyser.getByteTimeDomainData(array);
    } else {
      array.fill(128);
    }
  }

  const GENRE_PROFILES = {
    'Indie':        { scale: [0, 3, 5, 7, 10],     wave: 'triangle', bass: 'sine' },
    'Lo-fi':        { scale: [0, 2, 3, 7, 9],       wave: 'sine',     bass: 'sine' },
    'Hip-Hop':      { scale: [0, 3, 5, 7, 10],      wave: 'sawtooth', bass: 'square' },
    'R&B':          { scale: [0, 2, 4, 7, 9, 11],   wave: 'sine',     bass: 'sine' },
    'Electronic':   { scale: [0, 2, 4, 6, 8, 10],   wave: 'sawtooth', bass: 'sawtooth' },
    'Pop':          { scale: [0, 2, 4, 5, 7, 9, 11],wave: 'triangle', bass: 'triangle' },
    'Jazz':         { scale: [0, 2, 3, 5, 7, 9, 10],wave: 'sine',     bass: 'sine' },
    'Classical':    { scale: [0, 2, 4, 5, 7, 9, 11],wave: 'sine',     bass: 'sine' },
    'Afrobeats':    { scale: [0, 2, 4, 7, 9],       wave: 'triangle', bass: 'square' },
    'Rock':         { scale: [0, 3, 5, 7, 10],      wave: 'sawtooth', bass: 'sawtooth' },
    'Telugu Romantic': { scale: [0, 2, 4, 7, 9],    wave: 'sine',     bass: 'sine' },
    'Telugu Dance':    { scale: [0, 3, 5, 7, 10],     wave: 'triangle', bass: 'square' },
    'Telugu Folk/Melody': { scale: [0, 2, 4, 7, 9, 11], wave: 'triangle', bass: 'sine' },
    'Tamil Melody':    { scale: [0, 2, 4, 6, 7, 9, 11], wave: 'sine',  bass: 'sine' },
    'Tamil Mass':      { scale: [0, 2, 3, 5, 7, 8, 10], wave: 'sawtooth', bass: 'square' },
  };
  const DEFAULT_PROFILE = { scale: [0, 2, 4, 7, 9], wave: 'triangle', bass: 'sine' };

  function rootFreqForTrack(track) {
    let hash = 0;
    for (let i = 0; i < track.id.length; i++) hash = (hash << 5) - hash + track.id.charCodeAt(i);
    const semitoneOffset = Math.abs(hash) % 12;
    return 110 * Math.pow(2, semitoneOffset / 12);
  }

  function scheduleLoop(track) {
    const profile = GENRE_PROFILES[track.genre] || DEFAULT_PROFILE;
    const bpm = track.bpm || 100;
    const beatSec = 60 / bpm;
    const root = rootFreqForTrack(track);
    const energy = track.energy != null ? track.energy : 0.5;
    const valence = track.valence != null ? track.valence : 0.5;

    const degrees = [0, profile.scale[2] !== undefined ? 2 : 1, profile.scale[4] !== undefined ? 4 : 0, profile.scale[1] !== undefined ? 1 : 0];
    const barSec = beatSec * 4;
    const loopLengthSec = barSec * degrees.length;

    function playOneCycle(cycleStartTime) {
      degrees.forEach((degreeIndex, i) => {
        const semitone = profile.scale[degreeIndex % profile.scale.length];
        const freq = root * Math.pow(2, semitone / 12);
        const noteStart = cycleStartTime + i * barSec;

        // Main chord tone
        const osc = ctx.createOscillator();
        osc.type = profile.wave;
        osc.frequency.value = freq;
        const gain = ctx.createGain();
        gain.gain.value = 0;
        gain.gain.setValueAtTime(0, noteStart);
        gain.gain.linearRampToValueAtTime(0.4 * (0.4 + energy * 0.4), noteStart + 0.12);
        gain.gain.linearRampToValueAtTime(0.0, noteStart + barSec - 0.05);
        osc.connect(gain);
        gain.connect(inputGain);
        osc.start(noteStart);
        osc.stop(noteStart + barSec);
        activeNodes.push(osc, gain);

        // Harmonic harmony layer (5th interval above)
        const harmOsc = ctx.createOscillator();
        harmOsc.type = 'sine';
        harmOsc.frequency.value = freq * 1.5;
        const harmGain = ctx.createGain();
        harmGain.gain.setValueAtTime(0, noteStart);
        harmGain.gain.linearRampToValueAtTime(0.15 * (0.3 + valence * 0.3), noteStart + 0.2);
        harmGain.gain.linearRampToValueAtTime(0.0, noteStart + barSec - 0.05);
        harmOsc.connect(harmGain);
        harmGain.connect(inputGain);
        harmOsc.start(noteStart);
        harmOsc.stop(noteStart + barSec);
        activeNodes.push(harmOsc, harmGain);

        // Bass note
        const bassOsc = ctx.createOscillator();
        bassOsc.type = profile.bass;
        bassOsc.frequency.value = freq / 2;
        const bassGain = ctx.createGain();
        bassGain.gain.setValueAtTime(0, noteStart);
        bassGain.gain.linearRampToValueAtTime(0.35 * (0.5 + energy * 0.5), noteStart + 0.02);
        bassGain.gain.exponentialRampToValueAtTime(0.001, noteStart + beatSec * (0.8 + valence * 0.3));
        bassOsc.connect(bassGain);
        bassGain.connect(inputGain);
        bassOsc.start(noteStart);
        bassOsc.stop(noteStart + beatSec);
        activeNodes.push(bassOsc, bassGain);

        // Rhythmic texture hi-hats
        for (let b = 0; b < 4; b++) {
          const tickStart = noteStart + b * beatSec;
          const tickOsc = ctx.createOscillator();
          tickOsc.type = 'square';
          tickOsc.frequency.value = 2500 + (b % 2) * 500;
          const tickGain = ctx.createGain();
          tickGain.gain.setValueAtTime(0.04 * (0.3 + energy * 0.7), tickStart);
          tickGain.gain.exponentialRampToValueAtTime(0.001, tickStart + 0.04);
          tickOsc.connect(tickGain);
          tickGain.connect(inputGain);
          tickOsc.start(tickStart);
          tickOsc.stop(tickStart + 0.05);
          activeNodes.push(tickOsc, tickGain);
        }
      });
    }

    return { loopLengthSec, playOneCycle };
  }

  function clearActiveNodes() {
    activeNodes.forEach(node => { try { node.disconnect(); } catch (e) {} });
    activeNodes = [];
  }

  function play(track, resumeAtSec = 0) {
    ensureContext();
    stop();

    currentTrack = track;
    const { loopLengthSec, playOneCycle } = scheduleLoop(track);
    isPlaying = true;
    startTime = ctx.currentTime - resumeAtSec;
    pauseOffset = resumeAtSec;

    let scheduledUntil = resumeAtSec;
    function scheduleAhead() {
      const aheadWindowSec = 6;
      while (scheduledUntil < pauseOffset + getElapsed() + aheadWindowSec && scheduledUntil < track.durationSec) {
        const cycleIndex = Math.floor(scheduledUntil / loopLengthSec);
        const cycleStart = cycleIndex * loopLengthSec;
        if (cycleStart >= scheduledUntil - 0.001) {
          playOneCycle(startTime + cycleStart);
        }
        scheduledUntil = cycleStart + loopLengthSec;
      }
    }
    scheduleAhead();

    schedulerTimer = setInterval(() => {
      if (!isPlaying) return;
      scheduleAhead();
      const elapsed = getElapsed();
      if (onTick) onTick(elapsed);
      if (elapsed >= track.durationSec) {
        stop();
        if (onEnded) onEnded();
      }
    }, 250);
  }

  function getElapsed() {
    if (!isPlaying) return pauseOffset;
    return ctx.currentTime - startTime;
  }

  function pause() {
    if (!isPlaying) return;
    pauseOffset = getElapsed();
    isPlaying = false;
    clearInterval(schedulerTimer);
    clearActiveNodes();
  }

  function resume() {
    if (isPlaying || !currentTrack) return;
    play(currentTrack, pauseOffset);
  }

  function stop() {
    isPlaying = false;
    clearInterval(schedulerTimer);
    clearActiveNodes();
    pauseOffset = 0;
  }

  function seek(sec) {
    const wasPlaying = isPlaying;
    stop();
    pauseOffset = Math.max(0, sec);
    if (wasPlaying && currentTrack) play(currentTrack, pauseOffset);
  }

  return {
    play, pause, resume, stop, seek,
    getElapsed,
    isPlaying: () => isPlaying,
    setOnTick: (fn) => { onTick = fn; },
    setOnEnded: (fn) => { onEnded = fn; },
    setVolume, getVolume,
    setEqBand, setEqPreset, getEqGains,
    getFrequencyData, getTimeDomainData,
  };
})();
