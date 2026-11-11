// 第 7 讲音效：全部用 WebAudio 现场合成，不带音频文件。
// 拖动：弹簧拉伸声（拉得越长音调越高，手不动就不响）；松手：「嘣」；快门：「咔」。
let ctx = null, muted = false, drag = null;

function audio() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export const isMuted = () => muted;
export function setMuted(v) { muted = v; if (v) dragStop(); }

function noiseBuffer(c, seconds) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

// stretch: 0~1（拉开程度），speed: 0~1（手移动快慢）
export function dragTone(stretch, speed) {
  if (muted) return;
  const c = audio();
  if (!drag) {
    const osc = c.createOscillator(), gain = c.createGain(), filter = c.createBiquadFilter();
    osc.type = 'sawtooth'; filter.type = 'bandpass'; filter.Q.value = 6; gain.gain.value = 0;
    osc.connect(filter).connect(gain).connect(c.destination); osc.start();
    drag = { osc, gain, filter };
  }
  const f = 140 + 520 * stretch;
  drag.osc.frequency.setTargetAtTime(f, c.currentTime, 0.03);
  drag.filter.frequency.setTargetAtTime(f * 2, c.currentTime, 0.03);
  drag.gain.gain.setTargetAtTime(0.06 * Math.min(1, speed), c.currentTime, 0.05);
}
export function dragStop() {
  if (!drag || !ctx) return;
  const d = drag; drag = null;
  d.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
  setTimeout(() => d.osc.stop(), 300);
}

export function thump() {
  if (muted) return;
  const c = audio(), t = c.currentTime;
  const osc = c.createOscillator(), gain = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(180, t); osc.frequency.exponentialRampToValueAtTime(60, t + 0.18);
  gain.gain.setValueAtTime(0.35, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
  osc.connect(gain).connect(c.destination); osc.start(t); osc.stop(t + 0.3);
}

export function shutter() {
  if (muted) return;
  const c = audio(), t = c.currentTime;
  for (const [delay, freq, len] of [[0, 3200, 0.025], [0.045, 1800, 0.04]]) {
    const src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain();
    src.buffer = noiseBuffer(c, len); filter.type = 'bandpass'; filter.frequency.value = freq; filter.Q.value = 1.2;
    gain.gain.setValueAtTime(0.5, t + delay); gain.gain.exponentialRampToValueAtTime(0.001, t + delay + len);
    src.connect(filter).connect(gain).connect(c.destination); src.start(t + delay);
  }
}
