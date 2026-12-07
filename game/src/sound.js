// Synthesized sound effects with WebAudio — no audio files, no network.
// Every effect is built from oscillators and filtered noise, and the whole
// board stays silent until the player first interacts (browser policy).

export function createSound() {
  let ctx = null;
  let master = null;
  let muted = false;
  let crowdGain = null;
  let crowdNodes = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t);
    if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  return {
    // Call from the first user gesture; browsers block audio before it.
    unlock() {
      if (!ensure()) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },

    get muted() {
      return muted;
    },

    toggleMute() {
      muted = !muted;
      if (muted) this.stopCrowd();
      return muted;
    },

    kick(power) {
      this.unlock();
      noise(0.09, 0.25 + power * 0.45, 300 + power * 500, 120);
      tone(150 + power * 60, 0.08, 'sine', 0.35, 60);
    },

    pass() {
      this.unlock();
      noise(0.06, 0.18, 700, 300);
    },

    bounce() {
      this.unlock();
      tone(220, 0.06, 'triangle', 0.15, 140);
    },

    whistle(long) {
      this.unlock();
      const dur = long ? 0.9 : 0.35;
      tone(2350, dur, 'square', 0.07);
      tone(2470, dur, 'square', 0.05);
    },

    goalCheer() {
      this.unlock();
      noise(2.4, 0.5, 900, 500);
      tone(523, 0.5, 'sine', 0.1, 784);
      tone(659, 0.5, 'sine', 0.08, 988);
    },

    click() {
      this.unlock();
      tone(660, 0.05, 'square', 0.08);
    },

    // A low crowd bed that swells after a goal and fades back down.
    startCrowd() {
      if (!ensure() || muted || crowdNodes) return;
      const len = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.035;
      src.connect(filter);
      filter.connect(crowdGain);
      crowdGain.connect(master);
      src.start();
      crowdNodes = { src };
    },

    crowdSwell() {
      if (!crowdGain || muted) return;
      const t = ctx.currentTime;
      crowdGain.gain.cancelScheduledValues(t);
      crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
      crowdGain.gain.linearRampToValueAtTime(0.14, t + 0.4);
      crowdGain.gain.linearRampToValueAtTime(0.035, t + 3.2);
    },

    stopCrowd() {
      if (crowdNodes) {
        try {
          crowdNodes.src.stop();
        } catch {
          // Already stopped.
        }
        crowdNodes = null;
        crowdGain = null;
      }
    },
  };
}
