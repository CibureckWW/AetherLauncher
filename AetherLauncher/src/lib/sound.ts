let audioContext: AudioContext | null = null;

/**
 * Chromium only lets audio start after a user gesture. Call this from a click
 * so chimes that fire much later (finished download) are audible.
 */
export function primeAudio() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();
    // Playing a silent buffer marks the context as unlocked.
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
  } catch {
    /* audio is a nice-to-have */
  }
}

/** Synthesised achievement chime — no audio assets, no network, no licensing. */
export function playAchievementChime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();

    const notes = [
      { freq: 659.25, start: 0, duration: 0.32 },
      { freq: 987.77, start: 0.11, duration: 0.36 },
      { freq: 1318.51, start: 0.23, duration: 0.55 },
    ];

    notes.forEach(({ freq, start, duration }) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      oscillator.type = "sine";
      oscillator.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = 4800;
      const t0 = ctx.currentTime + start;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(t0);
      oscillator.stop(t0 + duration + 0.05);
    });
  } catch {
    /* audio is a nice-to-have */
  }
}

/** Synthesised "game installed" chime — distinct from the achievement sound. */
export function playInstallChime() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();

    const notes = [
      { freq: 523.25, start: 0, duration: 0.28 },
      { freq: 659.25, start: 0.12, duration: 0.3 },
      { freq: 783.99, start: 0.24, duration: 0.5 },
      { freq: 1046.5, start: 0.36, duration: 0.7 },
    ];

    notes.forEach(({ freq, start, duration }) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      oscillator.type = "triangle";
      oscillator.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = 5200;
      const t0 = ctx.currentTime + start;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.09, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
      oscillator.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(t0);
      oscillator.stop(t0 + duration + 0.05);
    });

    // Warm closing chord so the install feels finished.
    [523.25, 659.25, 783.99].forEach((freq, index) => {
      const oscillator = ctx.createOscillator();
      const gain = ctx.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = freq;
      const t0 = ctx.currentTime + 0.44 + index * 0.01;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.045, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(t0);
      oscillator.stop(t0 + 0.95);
    });
  } catch {
    /* audio is a nice-to-have */
  }
}

export function playUiClick() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext ?? new Ctx();
    const ctx = audioContext;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.09);
  } catch {
    /* ignore */
  }
}
