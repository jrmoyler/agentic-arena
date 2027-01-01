var Ne = null;
function dy() {
  let e = window.AudioContext || window.webkitAudioContext;
  e && (Ne || (Ne = new e()), Ne.state === "suspended" && Ne.resume());
}
function At(e, t, n, l, a, u = 1) {
  let i = e.currentTime,
    o = e.createOscillator(),
    c = e.createGain();
  ((o.type = n),
    o.frequency.setValueAtTime(t, i),
    o.frequency.exponentialRampToValueAtTime(Math.max(40, t * u), i + a),
    c.gain.setValueAtTime(l, i),
    c.gain.exponentialRampToValueAtTime(0.001, i + a),
    o.connect(c),
    c.connect(e.destination),
    o.start(i),
    o.stop(i + a + 0.02));
}
function sy(e, t, n) {
  let l = e.currentTime,
    a = Math.floor(e.sampleRate * n),
    u = e.createBuffer(1, a, e.sampleRate),
    i = u.getChannelData(0);
  for (let r = 0; r < a; r += 1) i[r] = (Math.random() * 2 - 1) * (1 - r / a);
  let o = e.createBufferSource();
  o.buffer = u;
  let c = e.createBiquadFilter();
  ((c.type = "lowpass"), (c.frequency.value = 900));
  let f = e.createGain();
  (f.gain.setValueAtTime(t, l),
    f.gain.exponentialRampToValueAtTime(0.001, l + n),
    o.connect(c),
    c.connect(f),
    f.connect(e.destination),
    o.start(l));
}
function my(e, t) {
  if (t || !Ne) return;
  let n = 0.94 + Math.random() * 0.12;
  if (e === "attack") {
    (At(Ne, 90 * n, "sawtooth", 0.08, 0.22, 0.45), sy(Ne, 0.12, 0.12));
    return;
  }
  if (e === "damage" || e === "destroy") {
    (At(Ne, 70 * n, "square", 0.1, 0.28, 0.4),
      sy(Ne, 0.16, 0.18),
      At(Ne, 180 * n, "triangle", 0.04, 0.1, 0.6));
    return;
  }
  if (e === "summon") {
    (At(Ne, 220 * n, "triangle", 0.07, 0.16, 1.4),
      At(Ne, 440 * n, "sine", 0.04, 0.22, 1.2));
    return;
  }
  if (e === "heal") {
    (At(Ne, 520 * n, "sine", 0.05, 0.16, 1.25),
      At(Ne, 780 * n, "sine", 0.03, 0.2, 1.1));
    return;
  }
  if (e === "chain") {
    (At(Ne, 680 * n, "triangle", 0.06, 0.1, 1.5),
      At(Ne, 980 * n, "sine", 0.03, 0.14, 1.2));
    return;
  }
  if (e === "phase") {
    At(Ne, 360 * n, "sine", 0.035, 0.12, 1.15);
    return;
  }
  let l = { draw: [520, "triangle", 0.05], set: [240, "triangle", 0.06] },
    [a, u, i] = l[e] ?? [360, "sine", 0.04];
  At(Ne, a * n, u, i, 0.14, 0.8);
}
export { dy, my };
