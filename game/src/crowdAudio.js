// Procedural Web Audio sound effects: crowd roar, referee whistle, kicks, tackles, and post clangs.

export function createCrowdAudio() {
  let ctx = null;
  let noiseBuf = null;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.85 * b0 + w * 0.15;
        data[i] = b0 * 2.2;
      }
      return ctx;
    } catch {
      return null;
    }
  }

  function playTone(freq0, freq1, dur, gainPeak, type = 'sine', delay = 0) {
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq0, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq1), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function playWhistleBlast(delay, dur) {
    const ac = ensureContext();
    if (!ac) return;
    const t0 = ac.currentTime + delay;
    const osc1 = ac.createOscillator();
    const osc2 = ac.createOscillator();
    const lfo = ac.createOscillator();
    const lfoGain = ac.createGain();
    const g = ac.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(2860, t0);
    osc2.frequency.setValueAtTime(2940, t0);
    lfo.frequency.setValueAtTime(30, t0);
    lfoGain.gain.setValueAtTime(85, t0);

    lfo.connect(lfoGain);
    lfoGain.connect(osc1.frequency);

    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.11, t0 + 0.025);
    g.gain.setValueAtTime(0.1, t0 + Math.max(0.04, dur - 0.05));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc1.connect(g);
    osc2.connect(g);
    g.connect(ac.destination);
    osc1.start(t0); osc2.start(t0); lfo.start(t0);
    osc1.stop(t0 + dur + 0.02); osc2.stop(t0 + dur + 0.02); lfo.stop(t0 + dur + 0.02);
  }

  return {
    unlock() {
      ensureContext();
    },
    playKick(power = 0.6) {
      playTone(145 + power * 45, 42, 0.11, 0.2 + power * 0.12, 'triangle');
      playTone(320, 90, 0.04, 0.08, 'sine');
    },
    playPass() {
      playTone(190, 68, 0.075, 0.14, 'triangle');
    },
    playTackle() {
      const ac = ensureContext();
      if (!ac || !noiseBuf) return;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      const filt = ac.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1100;
      const g = ac.createGain();
      const t0 = ac.currentTime;
      g.gain.setValueAtTime(0.14, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16);
      src.connect(filt).connect(g).connect(ac.destination);
      src.start(t0);
      src.stop(t0 + 0.18);
    },
    playPostHit() {
      playTone(690, 640, 0.24, 0.18, 'square');
      playTone(1160, 1080, 0.2, 0.12, 'triangle');
    },
    playWhistle(kind = 'kickoff') {
      if (kind === 'kickoff') {
        playWhistleBlast(0, 0.28);
      } else if (kind === 'halftime') {
        playWhistleBlast(0, 0.2);
        playWhistleBlast(0.28, 0.42);
      } else {
        playWhistleBlast(0, 0.18);
        playWhistleBlast(0.24, 0.18);
        playWhistleBlast(0.5, 0.52);
      }
    },
    playGoalRoar() {
      const ac = ensureContext();
      if (!ac || !noiseBuf) return;
      const t0 = ac.currentTime;
      const src = ac.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      const filt = ac.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.setValueAtTime(520, t0);
      filt.frequency.linearRampToValueAtTime(1250, t0 + 0.45);
      filt.frequency.linearRampToValueAtTime(760, t0 + 2.2);
      filt.Q.value = 1.1;

      const g = ac.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.32, t0 + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 2.35);

      src.connect(filt).connect(g).connect(ac.destination);
      src.start(t0);
      src.stop(t0 + 2.4);

      // Celebratory stadium horn chord
      playTone(220, 220, 0.55, 0.08, 'sawtooth', 0.05);
      playTone(330, 330, 0.55, 0.07, 'sawtooth', 0.05);
    },
  };
}
