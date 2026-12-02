/* Lyden fra platespilleren og vekkerklokka lages her, så det ikke lastes noen
   lydfiler. Ingenting lages eller spilles før brukeren klikker. */

const BPM = 74;
const STEP = 60 / BPM / 4;
const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Fire takter: Fmaj7, Em7, Dm9, Cmaj7.
const CHORDS = [
  [53, 57, 60, 64],
  [52, 55, 59, 62],
  [50, 53, 57, 64],
  [48, 52, 55, 59],
];
const BASS = [41, 40, 38, 36];
// Melodien er pentaton og glissen: −1 er pause.
const LEAD = [72, -1, -1, 69, -1, 67, -1, -1, 64, -1, 67, -1, -1, -1, 69, -1];

export class DeskAudio {
  private ctx: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private crackle: AudioBufferSourceNode | null = null;
  private timer = 0;
  private next = 0;
  private step = 0;
  playing = false;

  private open(): AudioContext | null {
    if (this.ctx) return this.ctx;
    try {
      const ctx = new AudioContext();
      const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = n.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.noise = n;
      this.ctx = ctx;
      return ctx;
    } catch {
      return null;
    }
  }

  private tone(t: number, f: number, len: number, vol: number, type: OscillatorType, cut: number) {
    const ctx = this.ctx;
    if (!ctx || !this.out) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    o.type = type;
    o.frequency.value = f;
    // Litt ustø tonehøyde, som en plate med skjevt hull.
    o.detune.value = Math.sin(t * 2.1) * 7;
    lp.type = "lowpass";
    lp.frequency.value = cut;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(lp).connect(g).connect(this.out);
    o.start(t);
    o.stop(t + len + 0.05);
  }

  private hit(t: number, len: number, vol: number, type: BiquadFilterType, f: number) {
    const ctx = this.ctx;
    if (!ctx || !this.out || !this.noise) return;
    const s = ctx.createBufferSource();
    const g = ctx.createGain();
    const b = ctx.createBiquadFilter();
    s.buffer = this.noise;
    b.type = type;
    b.frequency.value = f;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(g).connect(this.out);
    s.start(t, Math.random());
    s.stop(t + len + 0.02);
  }

  private kick(t: number) {
    const ctx = this.ctx;
    if (!ctx || !this.out) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.26);
    o.connect(g).connect(this.out);
    o.start(t);
    o.stop(t + 0.3);
  }

  private schedule = () => {
    const ctx = this.ctx;
    if (!ctx) return;
    while (this.next < ctx.currentTime + 0.25) {
      const s = this.step % 16;
      const bar = Math.floor(this.step / 16) % 4;
      // Annethvert slag kommer litt sent.
      const t = this.next + (s % 2 ? STEP * 0.22 : 0);
      if (s === 0 || s === 10) {
        for (const n of CHORDS[bar]) this.tone(t, midi(n), 1.9, 0.055, "triangle", 1100);
        this.tone(t, midi(BASS[bar]), 1.0, 0.16, "sine", 420);
      }
      if (s === 0 || s === 7 || s === 10) this.kick(t);
      if (s === 4 || s === 12) this.hit(t, 0.16, 0.14, "bandpass", 1700);
      if (s % 2 === 0) this.hit(t, 0.04, s % 4 === 2 ? 0.045 : 0.025, "highpass", 7000);
      const l = LEAD[(s + bar * 5) % 16];
      if (l > 0 && bar !== 3) this.tone(t, midi(l), 0.7, 0.045, "sine", 2400);
      this.next += STEP;
      this.step++;
    }
  };

  start() {
    const ctx = this.open();
    if (!ctx || this.playing) return;
    void ctx.resume();
    this.playing = true;
    const out = ctx.createGain();
    out.gain.setValueAtTime(0, ctx.currentTime);
    out.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 0.6);
    out.connect(ctx.destination);
    this.out = out;
    const c = ctx.createBufferSource();
    const hp = ctx.createBiquadFilter();
    const g = ctx.createGain();
    c.buffer = this.noise;
    c.loop = true;
    hp.type = "highpass";
    hp.frequency.value = 5200;
    g.gain.value = 0.012;
    c.connect(hp).connect(g).connect(out);
    c.start();
    this.crackle = c;
    this.next = ctx.currentTime + 0.7;
    this.step = 0;
    this.timer = window.setInterval(this.schedule, 90);
  }

  stop() {
    if (!this.playing || !this.ctx || !this.out) return;
    this.playing = false;
    clearInterval(this.timer);
    const out = this.out;
    const t = this.ctx.currentTime;
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(out.gain.value, t);
    out.gain.linearRampToValueAtTime(0, t + 0.5);
    const c = this.crackle;
    window.setTimeout(() => {
      c?.stop();
      out.disconnect();
    }, 650);
    this.out = null;
    this.crackle = null;
  }

  /** To små bjelleslag fra vekkerklokka. */
  ring() {
    const ctx = this.open();
    if (!ctx) return;
    void ctx.resume();
    const keep = this.out;
    const out = ctx.createGain();
    out.gain.value = 0.35;
    out.connect(ctx.destination);
    this.out = out;
    for (let i = 0; i < 12; i++)
      this.tone(ctx.currentTime + i * 0.055, i % 2 ? 2093 : 1760, 0.12, 0.06, "sine", 6000);
    this.out = keep;
    window.setTimeout(() => out.disconnect(), 1200);
  }

  dispose() {
    this.stop();
    const ctx = this.ctx;
    this.ctx = null;
    window.setTimeout(() => void ctx?.close(), 800);
  }
}
