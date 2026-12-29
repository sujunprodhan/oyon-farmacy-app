let sharedAudioCtx = null;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playAddBeep() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(3200, now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1174.66, now);
    osc.frequency.exponentialRampToValueAtTime(1567.98, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    // ignore audio errors
  }
}

export function playSuccessSound() {
  try {
    const ctx = getAudioContext();
    if (ctx) {
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2800, now);
      filter.connect(ctx.destination);

      const chord = [
        { freq: 523.25, delay: 0, dur: 0.24, vol: 0.08 },
        { freq: 659.25, delay: 0.065, dur: 0.26, vol: 0.08 },
        { freq: 783.99, delay: 0.13, dur: 0.3, vol: 0.09 },
        { freq: 1046.5, delay: 0.195, dur: 0.42, vol: 0.1 },
      ];

      for (const note of chord) {
        const osc = ctx.createOscillator();
        const shimmer = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = now + note.delay;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, start);

        shimmer.type = 'triangle';
        shimmer.frequency.setValueAtTime(note.freq * 2, start);

        const shimmerGain = ctx.createGain();
        shimmerGain.gain.setValueAtTime(0.18, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(note.vol, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, start + note.dur);

        osc.connect(gain);
        shimmer.connect(shimmerGain);
        shimmerGain.connect(gain);
        gain.connect(filter);

        osc.start(start);
        shimmer.start(start);
        osc.stop(start + note.dur);
        shimmer.stop(start + note.dur);
      }
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setTimeout(() => {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance('Success');
          const voices = window.speechSynthesis.getVoices?.() || [];
          const preferred =
            voices.find(
              (v) =>
                v.lang?.startsWith('en') &&
                /natural|google|zira|samantha|aria|jenny/i.test(v.name)
            ) || voices.find((v) => v.lang?.startsWith('en'));
          if (preferred) utter.voice = preferred;
          utter.lang = 'en-US';
          utter.rate = 0.98;
          utter.pitch = 1.02;
          utter.volume = 0.75;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore speech errors
        }
      }, 180);
    }
  } catch {
    // ignore audio/speech errors
  }
}

export function playChatClickSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [659.25, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + i * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.08, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.14);
    });
  } catch {
    // ignore audio errors
  }
}

export function playNotificationSound() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [
      { freq: 783.99, delay: 0, dur: 0.22 },
      { freq: 1046.5, delay: 0.11, dur: 0.32 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + n.delay;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.09, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + n.dur);
    }
  } catch {
    // ignore audio errors
  }
}
