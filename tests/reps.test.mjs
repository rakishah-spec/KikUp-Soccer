// Simulated-movement tests for the rep counters. Run: node tests/reps.test.mjs
import { JuggleCounter, TapCounter, TouchCounter, KickCounter, TripCounter, CheckCounter, MoveCounter, StopCounter, FlickCounter, EightCounter, CatchCounter, RollCounter } from '../js/reps.js';
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const noise = (a) => (rnd() - 0.5) * 2 * a;
const FPS = 15, dt = 1000 / FPS;
const pose = (o = {}) => ({ lf: { x: .45, y: .92 }, rf: { x: .55, y: .92 }, la: { x: .45, y: .9 }, ra: { x: .55, y: .9 }, lk: { x: .45, y: .72 }, rk: { x: .55, y: .72 },
  lh: { x: .45, y: .55 }, rh: { x: .55, y: .55 }, ls: { x: .42, y: .3 }, rs: { x: .58, y: .3 }, nose: { x: .5, y: .2 }, ...o });
let fails = 0;
const check = (name, got, want, tol = 0) => { const ok = Math.abs(got - want) <= tol; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} ${name}: counted ${got}, expected ${want}${tol ? ' ±' + tol : ''}`); };

// Juggling: 12 juggles (~2.2/s), drop, rest on ground, then 7 more. Best streak = 12.
{ const c = new JuggleCounter(); let t = 0; const per = 450, run = (n, missRate) => {
    for (let i = 0; i < n * per / dt; i++, t += dt) { const ph = ((i * dt) % per) / per; const y = .85 - .3 * Math.sin(Math.PI * ph);
      c.update({ t, pose: pose(), ball: rnd() < missRate ? null : { x: .5 + noise(.01), y: y + noise(.006), r: .03 } }); } };
  run(12, 0.1);
  for (let i = 0; i < 25; i++, t += dt) c.update({ t, pose: pose(), ball: { x: .6, y: .89 + noise(.002), r: .03 } });
  run(7, 0.1); const r = c.update({ t, pose: pose(), ball: null });
  check('juggling best streak', r.best, 12, 1); check('juggling total touches', r.total, 19, 2); }

// Toe taps: alternate feet tap the ball top 40 times in 20s (2 per second).
{ const c = new TapCounter(); let t = 0, n = 0; const ball = { x: .5, y: .88, r: .035 };
  for (let k = 0; k < 40; k++) { const side = k % 2 ? 'r' : 'l';
    for (let i = 0; i < 7; i++, t += dt) { const down = i >= 2 && i <= 3; const p = pose();
      const f = down ? { x: .5 + noise(.005), y: ball.y - ball.r + noise(.005) } : { x: side === 'l' ? .42 : .58, y: .92 };
      p[side + 'f'] = f; n = c.update({ t, pose: p, ball: rnd() < .2 ? null : { ...ball, x: ball.x + noise(.004) } }).count; } }
  check('toe taps', n, 40, 1); }

// Tight box touches: ball shuttles between feet, 30 touches.
{ const c = new TouchCounter(); let t = 0, n = 0;
  for (let k = 0; k < 30; k++) { const from = k % 2 ? .58 : .42, to = k % 2 ? .42 : .58;
    for (let i = 0; i < 6; i++, t += dt) { const x = from + (to - from) * (i / 5);
      n = c.update({ t, pose: pose({ lf: { x: .42, y: .9 }, rf: { x: .58, y: .9 } }), ball: rnd() < .1 ? null : { x: x + noise(.005), y: .88, r: .03 } }).count; } }
  check('tight box touches', n, 30, 3); }

// Wall passes: 15 passes. Ball rolls in slowly, gets controlled, then kicked away fast.
const passes = (foot, strongKicks = 0) => { const c = new KickCounter({ foot }); let t = 0, n = 0;
  for (let k = 0; k < 15 + strongKicks; k++) { const kicker = k < 15 ? (foot || 'r') : 'r', fx = kicker === 'l' ? .42 : .58;
    const frames = [];
    for (let i = 0; i < 10; i++) frames.push({ x: fx + .6 - .6 * (i / 9), y: .88 });   // rolls back in
    for (let i = 0; i < 4; i++) frames.push({ x: fx + .01, y: .88 });                    // controlled
    for (let i = 0; i < 6; i++) frames.push({ x: fx + .15 * (i + 1), y: .88 });          // kicked away
    for (const b of frames) { t += dt; n = c.update({ t, pose: pose(), ball: { x: b.x + noise(.004), y: b.y, r: .03 } }).count; } }
  return n; };
check('wall passes (any foot)', passes(null), 15, 1);
check('weak foot only counts left foot (5 right-foot kicks ignored)', passes('l', 5), 15, 1);

// Cone dribble: 4 trips across the frame and back.
{ const c = new TripCounter(); let t = 0, n = 0;
  for (let k = 0; k < 8; k++) for (let i = 0; i < 30; i++, t += dt) { const p = i / 29, x = k % 2 ? .9 - .8 * p : .1 + .8 * p;
    n = c.update({ t, pose: pose({ lh: { x: x - .03, y: .55 }, rh: { x: x + .03, y: .55 } }) }).count; }
  check('cone dribble trips', n, 4); }

// Shoulder checks: 10 head turns, alternating sides.
{ const c = new CheckCounter(); let t = 0, n = 0;
  for (let k = 0; k < 10; k++) for (let i = 0; i < 12; i++, t += dt) { const turn = i >= 4 && i <= 7, dir = k % 2 ? 1 : -1;
    n = c.update({ t, pose: pose({ nose: { x: .5 + (turn ? dir * .07 : 0) + noise(.004), y: .2 } }) }).count; }
  check('shoulder checks', n, 10); }


// Skill moves (cuts, step-overs...): 6 reps of dribble forward, burst off sideways, stop, walk the ball back.
{ const c = new MoveCounter(); let t = 0, n = 0; const step = (x, y) => { t += dt; n = c.update({ t, pose: pose(), ball: { x: x + noise(.004), y: y + noise(.004), r: .03 } }).count; };
  for (let k = 0; k < 6; k++) { const side = k % 2 ? 1 : -1;
    for (let i = 0; i <= 15; i++) step(.5, .9 - .3 * i / 15);                      // dribble at the cone (1s)
    for (let i = 1; i <= 8; i++) step(.5 + side * .45 * i / 8, .6 - .05 * i / 8);   // the move: burst off sideways (0.5s)
    for (let i = 0; i < 30; i++) step(.5 + side * .45, .55);                        // stop the ball (2s)
    for (let i = 1; i <= 45; i++) step(.5 + side * .45 * (1 - i / 45), .55 + .35 * i / 45); } // walk it back (3s)
  check('skill moves (direction changes)', n, 6); }

// Sole stop: ball rolled in, stopped under the foot, 8 times.
{ const c = new StopCounter(); let t = 0, n = 0;
  for (let k = 0; k < 8; k++) { for (let i = 0; i <= 12; i++, t += dt) n = c.update({ t, pose: pose(), ball: { x: .55, y: .4 + .48 * i / 12, r: .03 } }).count;
    for (let i = 0; i < 20; i++, t += dt) n = c.update({ t, pose: pose(), ball: { x: .55 + noise(.002), y: .88 + noise(.002), r: .03 } }).count; }
  check('sole stops', n, 8); }

// Rainbow flick: ball goes over the head 5 times.
{ const c = new FlickCounter(); let t = 0, n = 0;
  for (let k = 0; k < 5; k++) for (let i = 0; i < 30; i++, t += dt) { const u = i / 29; n = c.update({ t, pose: pose(), ball: { x: .45 + .4 * u, y: .88 - .8 * Math.sin(Math.PI * u), r: .03 } }).count; }
  check('rainbow flicks', n, 5); }


// ---- Feet-only framing: no body found, counting from the ball alone ----
{ const c = new JuggleCounter(); let t = 0; const per = 450;
  for (let i = 0; i < 10 * per / dt; i++, t += dt) { const ph = ((i * dt) % per) / per; c.update({ t, pose: null, ball: rnd() < .1 ? null : { x: .5 + noise(.01), y: .85 - .3 * Math.sin(Math.PI * ph) + noise(.006), r: .04 } }); }
  for (let i = 0; i < 20; i++, t += dt) c.update({ t, pose: null, ball: { x: .6, y: .89, r: .04 } });
  const r = c.update({ t, pose: null, ball: { x: .6, y: .89, r: .04 } }); check('feet-only: juggling streak', r.best, 10, 1); }
{ const c = new TouchCounter(); let t = 0, n = 0;
  for (let k = 0; k < 30; k++) { const from = k % 2 ? .62 : .38, to = k % 2 ? .38 : .62;
    for (let i = 0; i < 6; i++, t += dt) n = c.update({ t, pose: null, ball: rnd() < .1 ? null : { x: from + (to - from) * (i / 5) + noise(.004), y: .8, r: .05 } }).count; }
  check('feet-only: tight box touches', n, 30, 4); }
{ const c = new KickCounter(); let t = 0, n = 0;
  for (let i = 0; i < 12; i++) { t += dt; c.update({ t, pose: null, ball: { x: .55 + noise(.003), y: .8, r: .05 } }); }   // starts with the ball at the feet
  for (let k = 0; k < 15; k++) { const fr = [];
    for (let i = 1; i <= 6; i++) fr.push(.55 + .4 * (i / 6));    // kicked to the wall
    for (let i = 1; i <= 10; i++) fr.push(.95 - .4 * (i / 10));  // rebounds and rolls back
    for (let i = 0; i < 5; i++) fr.push(.55);                     // controlled
    for (const x of fr) { t += dt; n = c.update({ t, pose: null, ball: { x: x + noise(.003), y: .8, r: .05 } }).count; } }
  check('feet-only: wall passes', n, 15, 1); }
{ const c = new TripCounter(); let t = 0, n = 0;
  for (let k = 0; k < 8; k++) for (let i = 0; i < 30; i++, t += dt) { const p = i / 29, x = k % 2 ? .9 - .8 * p : .1 + .8 * p; n = c.update({ t, pose: null, ball: { x, y: .8, r: .04 } }).count; }
  check('feet-only: cone dribble trips', n, 4); }
{ const c = new FlickCounter(); let t = 0, n = 0;
  for (let k = 0; k < 5; k++) for (let i = 0; i < 40; i++, t += dt) { const u = Math.min(1, i / 29); n = c.update({ t, pose: null, ball: { x: .3 + .4 * u, y: .9 - .75 * Math.sin(Math.PI * u), r: .04 } }).count; }
  check('feet-only: rainbow flicks', n, 5); }
{ const c = new TapCounter(); let t = 0, n = 0;
  for (let k = 0; k < 30; k++) for (let i = 0; i < 5; i++, t += dt) n = c.update({ t, pose: null, ball: { x: .5, y: .85, r: .05 }, tap: i === 1 || i === 2 ? 25 + noise(4) : 3 + noise(2) }).count;
  check('feet-only: toe taps (movement on top of the ball)', n, 30, 1); }
{ const cs = [new JuggleCounter(), new TouchCounter(), new KickCounter(), new TapCounter(), new MoveCounter()]; let t = 0; const out = cs.map(() => 0);
  for (let i = 0; i < 300; i++, t += dt) cs.forEach((c, j) => out[j] = c.update({ t, pose: null, ball: { x: .6 + noise(.005), y: .85 + noise(.005), r: .05 }, tap: 3 + noise(2) }).count);
  check('feet-only: no false reps while idle', out.reduce((a, b) => a + b, 0), 0); }


// Figure 8s: a small figure 8 in the middle of the picture (two close cones), 6 laps, with and without a body.
for (const withPose of [true, false]) { const c = new EightCounter(); let t = 0, n = 0; const per = 3000;
  for (let i = 0; i < 6 * per / dt; i++, t += dt) { const a = (t / per) * Math.PI * 2;
    n = c.update({ t, pose: withPose ? pose() : null, ball: { x: .5 + .14 * Math.sin(a) + noise(.004), y: .85 + .05 * Math.sin(2 * a), r: .03 } }).count; }
  check(`figure 8s (${withPose ? 'whole body' : 'feet only'})`, n, 6, 1); }


// First-time finish: ball tapped forward slowly, then struck first time, 8 times (with and without a body).
for (const withPose of [true, false]) { const c = new KickCounter(); let t = 0, n = 0;
  for (let k = 0; k < 8; k++) { const fr = [];
    for (let i = 0; i <= 12; i++) fr.push([.4 + .12 * i / 12, .85]);           // tapped forward, rolling slowly
    for (let i = 1; i <= 6; i++) fr.push([.52 + .08 * i, .85 - .06 * i]);      // shot first time
    for (let i = 0; i < 25; i++) fr.push(null);                                // ball gone, player fetches another
    for (const b of fr) { t += dt; n = c.update({ t, pose: withPose ? pose({ rf: { x: .5, y: .88 } }) : null, ball: b ? { x: b[0] + noise(.003), y: b[1], r: .04 } : null }).count; } }
  check(`first-time shots (${withPose ? 'whole body' : 'feet only'})`, n, 8, 1); }


// Goalkeeper catches: thrown at a wall, rebound caught and held in the hands (waist height), 10 times; balls dropped on the ground don't count.
for (const withPose of [true, false]) { const c = new CatchCounter(); let t = 0, n = 0;
  const step = (x, y) => { t += dt; n = c.update({ t, pose: withPose ? pose() : null, ball: { x: x + noise(.004), y: y + noise(.004), r: .04 } }).count; };
  for (let k = 0; k < 10; k++) {
    for (let i = 1; i <= 6; i++) step(.5 + .35 * i / 6, .6);          // thrown to the wall
    for (let i = 1; i <= 6; i++) step(.85 - .35 * i / 6, .6);          // rebound
    for (let i = 0; i < 12; i++) step(.5, .6);                         // caught, held
  }
  if (withPose) { for (let i = 1; i <= 6; i++) step(.5, .6 + .3 * i / 6); for (let i = 0; i < 12; i++) step(.5, .9); }   // dropped: lands by the feet
  check(`keeper catches (${withPose ? 'whole body' : 'feet only'})`, n, 10, withPose ? 0 : 1); }


// REAL-WORLD TOE TAPS (what failed on a real phone): fast alternating taps, 3 per second. The tapping
// foot's toe point lands a little IN FRONT of the ball's top, and feet never move far from the ball.
for (const withPose of [true, false]) { const c = new TapCounter(); let t = 0, n = 0; const B = { x: .5, y: .85, r: .04 };
  for (let k = 0; k < 30; k++) { const side = k % 2 ? 'r' : 'l';
    for (let i = 0; i < 5; i++, t += dt) { const up = Math.sin(Math.PI * i / 4);       // foot goes up onto the ball and back down
      const p = pose({ lf: { x: .45 + noise(.006), y: .91 + noise(.006) }, rf: { x: .55 + noise(.006), y: .91 + noise(.006) } });
      p[side + 'f'] = { x: (side === 'l' ? .45 : .55) + (B.x + .04 - (side === 'l' ? .45 : .55)) * up + noise(.006), y: .91 - (.91 - (B.y - B.r - .01)) * up + noise(.006) };
      const tap = withPose ? null : (i === 2 || i === 3 ? 22 + noise(5) : i === 1 || i === 4 ? 14 + noise(4) : 9 + noise(3));   // feet keep moving: no calm frames
      n = c.update({ t, pose: withPose ? p : null, ball: rnd() < .15 ? null : { x: B.x + noise(.004), y: B.y + noise(.004), r: B.r }, tap }).count; } }
  check(`real-world toe taps, fast and alternating (${withPose ? 'feet tracked' : 'feet-only'})`, n, 30, 2); }

// REAL-WORLD SOLE ROLLS: ball rolled side to side under the soles, 3 rolls per second, feet always on or by the ball.
for (const withPose of [true, false]) { const c = new RollCounter(); let t = 0, n = 0;
  for (let i = 0; i < 30 * 5; i++, t += dt) { const x = .5 + .06 * Math.sin(Math.PI * i / 5);
    n = c.update({ t, pose: withPose ? pose({ lf: { x: x - .04, y: .86 }, rf: { x: x + .04, y: .86 } }) : null, ball: rnd() < .12 ? null : { x: x + noise(.005), y: .86 + noise(.004), r: .04 } }).count; }
  check(`real-world sole rolls (${withPose ? 'feet tracked' : 'feet-only'})`, n, 30, 2); }


// REAL-WORLD WALL PASSES (counted ~50 for 36 on a phone): the ball comes back FAST, straight to the foot,
// gets controlled (or not), then is passed back. Only the pass away from the player should count.
for (const [label, oneTouch, jitter, withPose] of [['two-touch', false, 0, true], ['one-touch', true, 0, true], ['two-touch, jumpy ball detection', false, 1, true], ['two-touch, jumpy, feet-only', false, 1, false], ['one-touch, jumpy, feet-only', true, 1, false]]) { const c = new KickCounter({ foot: withPose ? 'l' : null }); let t = 0, n = 0;
  const foot = { x: .45, y: .86 }, wallY = .25;
  const step = (y, x = foot.x + .01, fx = Math.min(x - .01, foot.x + .07)) => { t += dt;
    const j = jitter && rnd() < .25 ? noise(.05) : 0, nz = jitter ? .012 : .004;          // real detections wobble and sometimes jump
    n = c.update({ t, pose: withPose ? pose({ lf: { x: fx + noise(.006), y: foot.y + noise(.006) }, rf: { x: .58 + noise(.006), y: .9 } }) : null,
      ball: rnd() < .1 ? null : { x: x + noise(nz) + j, y: y + noise(nz) + j * .6, r: .035 * (1 + (jitter ? noise(.25) : 0)) } }).count; };
  for (let i = 0; i < 12; i++) step(foot.y - .04);                              // the drill starts with the ball at the feet
  for (let k = 0; k < 20; k++) {
    for (let i = 1; i <= 5; i++) step(wallY + (foot.y - .04 - wallY) * i / 5);      // rebound arrives fast at the foot
    if (!oneTouch) { for (let i = 0; i < 2; i++) step(foot.y - .04);                // controlled
      for (let i = 1; i <= 2; i++) step(foot.y - .04, foot.x + .01 + .035 * i);    // set-up touch: a quick nudge to the side
      for (let i = 0; i < 2; i++) step(foot.y - .04, foot.x + .08); }
    for (let i = 1; i <= 5; i++) step(foot.y - .04 - (foot.y - .04 - wallY) * i / 5, oneTouch ? foot.x + .01 : foot.x + .08 - .07 * i / 5); // passed back to the wall
    for (let i = 0; i < 2; i++) step(wallY);                                       // at the wall
  }
  check(`real-world weak-foot wall passes, ${label}`, n, 20, 1); }


// VOLLEYS / CLEARANCES: ball held, tossed straight up, then volleyed away forward. Only the volley counts.
{ const c = new KickCounter({ sideways: true }); let t = 0, n = 0; const step = (x, y) => { t += dt; n = c.update({ t, pose: pose(), ball: { x: x + noise(.004), y: y + noise(.004), r: .035 } }).count; };
  for (let k = 0; k < 10; k++) {
    for (let i = 0; i < 6; i++) step(.52, .6);                                 // held in the hands
    for (let i = 1; i <= 5; i++) step(.52, .6 - .3 * Math.sin(Math.PI / 2 * i / 5));   // tossed straight up
    for (let i = 1; i <= 5; i++) step(.53, .3 + .52 * (i / 5) * (i / 5));      // drops to the foot
    for (let i = 1; i <= 6; i++) step(.53 + .12 * i, .82 - .1 * i);           // volleyed up and away
    for (let i = 0; i < 8; i++) step(1.5, .5); }                              // gone; fetches it
  check('volleys: the toss up doesn\'t count, the volley does', n, 10, 1); }


// ---------- CAMERA ANGLES: from behind the player, and from the side ----------
// A pose seen at a distance: everything shrinks toward the horizon (k = 1 is the normal pose, smaller is further away).
const far = (k, o = {}) => { const P = pose(), out = {}; const gy = .92 - (1 - k) * .45;
  for (const [n, q] of Object.entries(P)) out[n] = { x: .5 + (q.x - .5) * k, y: gy - (.92 - q.y) * k }; return { ...out, ...o }; };

// From BEHIND: cone dribble straight away from the camera and back (the player gets smaller, then bigger). 4 trips.
{ const c = new TripCounter(); let t = 0, n = 0;
  for (let k = 0; k < 8; k++) for (let i = 0; i < 40; i++, t += dt) { const p = i / 39, s = k % 2 ? .4 + .6 * p : 1 - .6 * p;
    const P = far(s * (1 + noise(.03))); n = c.update({ t, pose: P }).count; }
  check('from behind: cone dribble away and back', n, 4); }

// From BEHIND: figure 8s (following the ball), the cones one behind the other. 5 laps.
{ const c = new EightCounter(); let t = 0, n = 0;
  for (let i = 0; i < 5 * 45; i++, t += dt) { const a = (i / 45) * 2 * Math.PI, s = .7 + .3 * Math.cos(a);   // near cone, far cone, near...
    n = c.update({ t, pose: far(s), ball: { x: .5 + .08 * Math.sin(2 * a) * s + noise(.004), y: .92 - (1 - s) * .45, r: .035 * s * (1 + noise(.05)) } }).count; }
  check('from behind: figure 8s with the cones in a line', n, 5, 1); }

// From BEHIND, facing a wall: each pass goes up the picture and gets much smaller, then comes back bigger.
// Two-touch: settle, pass, rebound, settle. 15 passes, with jumpy size detection.
{ const c = new KickCounter(); let t = 0, n = 0; const P = pose();
  const step = (x, y, r) => { t += dt; n = c.update({ t, pose: P, ball: { x: x + noise(.004), y: y + noise(.004), r: r * (1 + noise(.06)) } }).count; };
  for (let i = 0; i < 12; i++) step(.53, .9, .035);
  for (let k = 0; k < 15; k++) {
    for (let i = 1; i <= 8; i++) { const q = i / 8; step(.53 + .01 * q, .9 - .16 * q, .035 - .019 * q); }    // out to the wall
    for (let i = 1; i <= 8; i++) { const q = i / 8; step(.54 - .01 * q, .74 + .16 * q, .016 + .019 * q); }   // rebound back
    for (let i = 0; i < 8; i++) step(.53, .9, .035); }                                                       // control
  check('from behind: wall passes (ball shrinks going away)', n, 15, 1); }

// From the SIDE: shoulder checks. Shoulders overlap, the face is in profile; looking back toward the camera
// moves the nose and near ear one way, looking further away moves them the other way. 10 checks.
{ const c = new CheckCounter(); let t = 0, n = 0;
  for (let k = 0; k < 10; k++) for (let i = 0; i < 14; i++, t += dt) { const turn = i >= 5 && i <= 8, dir = k % 2 ? 1 : -1, d = turn ? dir * .045 : 0;
    n = c.update({ t, pose: pose({ ls: { x: .49, y: .3 }, rs: { x: .51, y: .3 }, nose: { x: .56 + d + noise(.003), y: .2, vis: .9 },
      le: { x: .5 + d * .9 + noise(.003), y: .19, vis: .9 }, re: { x: .5, y: .19, vis: .1 } }) }).count; }
  check('from the side: shoulder checks', n, 10); }

// From BEHIND: shoulder checks. The face is hidden; turning the head shifts both ears sideways. 10 checks.
{ const c = new CheckCounter(); let t = 0, n = 0;
  for (let k = 0; k < 10; k++) for (let i = 0; i < 14; i++, t += dt) { const turn = i >= 5 && i <= 8, dir = k % 2 ? 1 : -1, d = turn ? dir * .04 : 0;
    n = c.update({ t, pose: pose({ nose: { x: .5, y: .2, vis: .1 }, le: { x: .47 + d + noise(.003), y: .19, vis: .8 }, re: { x: .53 + d + noise(.003), y: .19, vis: .8 } }) }).count; }
  check('from behind: shoulder checks', n, 10); }

// From the SIDE: sole rolls. Foot to foot is toward/away from the camera, which shows up as the ball
// moving a little up and down the picture. 30 rolls in 15 seconds.
{ const c = new RollCounter(); let t = 0, n = 0;
  for (let i = 0; i < 15 * FPS; i++, t += dt) { const y = .885 + .018 * Math.sin(2 * Math.PI * i / FPS);
    n = c.update({ t, pose: pose(), ball: { x: .5 + noise(.004), y: y + noise(.003), r: .03 } }).count; }
  check('from the side: sole rolls (the first second is spent learning which way the ball goes)', n, 30, 3); }

// From BEHIND, standing still with a ball whose detected size keeps jumping: nothing should count.
{ const cs = [new KickCounter(), new MoveCounter(), new StopCounter(), new RollCounter(), new TripCounter(), new EightCounter()]; let t = 0; const out = cs.map(() => 0);
  for (let i = 0; i < 300; i++, t += dt) cs.forEach((c, j) => out[j] = c.update({ t, pose: far(.8 * (1 + noise(.03))), ball: { x: .52 + noise(.005), y: .84 + noise(.005), r: .028 * (1 + noise(.08)) } }).count);
  ['kicks', 'skill moves', 'sole stop', 'rolls', 'trips', 'figure 8s'].forEach((nm, j) => check(`from behind: no false reps while idle (${nm})`, out[j], 0)); }

// Standing still with a noisy ball should count nothing.
{ const cs = [new JuggleCounter(), new TapCounter(), new TouchCounter(), new KickCounter(), new MoveCounter(), new StopCounter(), new FlickCounter()]; let t = 0; const out = cs.map(() => 0);
  for (let i = 0; i < 300; i++, t += dt) cs.forEach((c, j) => out[j] = c.update({ t, pose: pose(), ball: { x: .7 + noise(.006), y: .88 + noise(.006), r: .03 } }).count);
  check('no false reps while idle (juggle)', out[0], 0); check('no false reps while idle (taps)', out[1], 0);
  check('no false reps while idle (touches)', out[2], 0); check('no false reps while idle (kicks)', out[3], 0);
  check('no false reps while idle (skill moves)', out[4], 0); check('no false reps while idle (sole stop)', out[5], 0); check('no false reps while idle (flick)', out[6], 0); }

console.log(fails ? `\n${fails} FAILED` : '\nAll passed'); process.exit(fails ? 1 : 0);
