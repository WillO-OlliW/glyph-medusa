// Glyph Medusa, played on the GPU over the still scene from scene.js.
//
// The picture of the Svg is warped and lit here, so the drawing itself never
// has to move: the bell squeezes and lurches forward on each beat, waves run
// down the tentacles, the animal roams, light pulses down the tentacles after
// every beat, each glyph cell shimmers like a frame of ASCII video, a sonar
// line sweeps the body, motes drift through the water, the status meter runs
// and the heartbeat trace scrolls. The pointer carries a soft light, and a
// press sends out one ring and startles the medusa into a flash.
//
// Flashing: dense glyphs never move faster than about 6 units a second, so no
// spot swings light to dark more than about twice a second; every band of
// light passes a spot at most once a beat (0.8 a second when busy).
//
// Geometry is scene.js's, in its 1600 by 1000 box with y down: keep in step.
import type { Buffer } from 'claude-code/shader'
import {
  PI,
  buffer,
  dot,
  exp,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  picture,
  pointers,
  range,
  scene,
  shader,
  sin,
  size,
  smoothstep,
  step,
  time,
  values,
  vec2,
  vec3,
  vec4,
} from 'claude-code/shader'

// busy: Claude is working.
const v = values({ busy: [0, 1] })

const TAU = PI * 2
const AX = 1310
const AY = 150
const TC = 0.9612617 // cos 16 degrees
const TS = 0.2756374 // sin 16 degrees
const BH = 168
const HALF = 136
const CW = 6.6
const LH = 11

// ---------------------------------------------------------------- helpers

function sq(x: number): number {
  return x * x
}

function hash(p: vec2): number {
  let q = vec2(fract(p * vec2(123.34, 456.21)))
  q = vec2(q + dot(q, q + 45.32))
  return fract(q.x * q.y)
}

// The Svg fills the window by slice: points per scene unit, and where its
// origin sits.
function fitScale(): number {
  return max(size.x / 1600, size.y / 1000)
}

function fitOff(): vec2 {
  return vec2((size - vec2(1600, 1000) * fitScale()) * 0.5)
}

// A point (y up) to the scene's units (y down), and back.
function toSvg(P: vec2): vec2 {
  const s = fitScale()
  const o = fitOff()
  return vec2((P.x - o.x) / s, 1000 - (P.y - o.y) / s)
}

function toPoint(q: vec2): vec2 {
  const s = fitScale()
  const o = fitOff()
  return vec2(o.x + q.x * s, o.y + (1000 - q.y) * s)
}

// Where scene.js's @media rules put the medusa for this window's shape: x, y
// and scale; and the readouts on the left.
function place(): vec3 {
  const a = size.x / size.y
  return a <= 1 ? vec3(-260, 200, 0.82) : a <= 1.3 ? vec3(-170, 0, 1) : a <= 1.5 ? vec3(-70, 0, 1) : vec3(0, 0, 1)
}

function hudShift(): vec2 {
  const a = size.x / size.y
  return a <= 1 ? vec2(530, 40) : a <= 1.3 ? vec2(170, 0) : a <= 1.5 ? vec2(70, 0) : vec2(0, 0)
}

// The scene's units to the medusa's body frame (u across the bell, v down its
// axis from the apex), and back.
function toBody(q: vec2, k: vec3): vec2 {
  const r = vec2((q - vec2(k.x, k.y)) / k.z - vec2(AX, AY))
  return vec2(r.x * TC + r.y * TS, r.y * TC - r.x * TS)
}

function fromBody(b: vec2, k: vec3): vec2 {
  const r = vec2(b.x * TC - b.y * TS, b.x * TS + b.y * TC)
  return vec2((r + vec2(AX, AY)) * k.z + vec2(k.x, k.y))
}

// One stroke of the bell, 0 to 1: a quick squeeze, then a slow release.
function beat(t: number, period: number): number {
  const f = fract(t / period)
  return f < 0.4 ? smoothstep(0, 0.4, f) : 1 - smoothstep(0.4, 1, f)
}

// Where the band of light running down the tentacles has got to since the
// last beat.
function bandHead(t: number, period: number): number {
  return fract(t / period - 0.2) * 840 - 30
}

function band(depth: number, head: number): number {
  return exp(-sq((depth - head) / (26 + head * 0.04))) * (1 - smoothstep(320, 840, head))
}

// The slow roam of the whole animal, in its own frame.
function roam(t: number): vec2 {
  return vec2(9 * sin(t * 0.21) + 5 * sin(t * 0.113 + 1.3), 7 * sin(t * 0.17 + 0.6) + 3 * sin(t * 0.29))
}

// How far the drawing at body point b has moved, in scene units. `sq1` is the
// bell's squeeze now, `sq2` a moment later, for what hangs below.
function shift(b: vec2, t: number, r: vec2, sq1: number, sq2: number): vec2 {
  const depth = max(b.y - BH, 0)
  const inBell = 1 - smoothstep(BH - 20, BH + 40, b.y)
  const below = 1 - inBell
  // The bell narrows and lurches forward; what hangs below follows a moment later.
  const dx = -b.x * 0.02 * sq1 * inBell + b.x * 0.022 * sq2 * below * exp(-depth / 300)
  const dy = (b.y * 0.012 - 3.2) * sq1 * inBell - 3.2 * sq2 * below * exp(-depth / 400)
  // A wave runs down the tentacles, growing toward the tips.
  const amp = 9 * smoothstep(0, 380, depth) * (1 - smoothstep(HALF, HALF + 30, b.x))
  const wave = amp * sin(depth * (TAU / 320) - t * (TAU / 8) + b.x * 0.025)
  return vec2(vec2(dx + wave, dy) + r)
}

// 1 over the medusa and its readouts, easing to 0 around them.
function medusaMask(b: vec2): number {
  const ux = smoothstep(-HALF - 210, -HALF - 150, b.x) * (1 - smoothstep(HALF + 250, HALF + 300, b.x))
  const vy = smoothstep(-150, -110, b.y) * (1 - smoothstep(BH + 700, BH + 780, b.y))
  return ux * vy
}

// Soft motes drifting down through the water, one layer, in points.
function motes(P: vec2, t: number, G: number, speed: number, r: number, seed: number): number {
  const Q = vec2(P.x + 5 * sin(t * 0.17 + seed + P.y * 0.006), P.y + t * speed)
  const cell = vec2(floor(Q / G))
  const h = hash(vec2(cell + seed))
  const ctr = vec2((cell + vec2(0.2 + 0.6 * h, 0.2 + 0.6 * fract(h * 13.7))) * G)
  const dd = length(Q - ctr)
  return step(0.62, fract(h * 7.31)) * exp(-(dd * dd) / (r * r)) * (0.55 + 0.45 * sin(t * 0.9 + h * TAU))
}

// A ring that grows from a point once a period.
function ping(P: vec2, at: vec2, t: number, period: number, s: number): number {
  const f = fract(t / period)
  const d = length(P - at)
  return exp(-sq((d - (2 + f * 18) * s) / (0.9 * s))) * (1 - f)
}

// ---------------------------------------------------------------- this frame

// What every pixel needs to know about this frame, worked out once:
// 0: the roam, the squeeze now and a moment later; 1: the beat, the bell's
// heart in points; 2: the readouts' anchors in points; 3: the light bands.
const now: Buffer = buffer({ size: [4, 1], float: 32, filter: 'nearest' }, p => {
  const t = time
  const busy = v.busy
  const k = place()
  const r = roam(t)
  const sq1 = mix(beat(t, 2.4), beat(t, 1.25) * 0.5, busy)
  const sq2 = mix(beat(t - 0.45, 2.4), beat(t - 0.25, 1.25) * 0.5, busy)
  const pulse = mix(beat(t, 2.4), beat(t, 1.25), busy)
  const heart = toPoint(fromBody(vec2(vec2(0, BH * 0.5) + r), k))
  const a = toPoint(fromBody(vec2(vec2(HALF * 0.52, BH * 0.1) + r), k))
  const b = toPoint(fromBody(vec2(vec2(HALF + 2, BH - 2) + r), k))
  const i = p.cell.x
  return i < 0.5
    ? vec4(r.x, r.y, sq1, sq2)
    : i < 1.5
      ? vec4(pulse, heart.x, heart.y, 0)
      : i < 2.5
        ? vec4(a.x, a.y, b.x, b.y)
        : vec4(bandHead(t, 2.4), bandHead(t, 1.25), 0, 0)
})

// ---------------------------------------------------------------- glow

// The picture softened twice, at an eighth of a point's sharpness, for bloom.
const soft = buffer({ scale: 0.125, filter: 'linear' }, p => {
  let acc = vec3(0)
  for (const i of range(4)) {
    for (const j of range(4)) {
      const o = vec2((i - 1.5) * 2, (j - 1.5) * 2)
      acc = vec3(acc + scene.sample(vec2(p.uv + o / size)).rgb)
    }
  }
  return vec4(acc / 16, 1)
})

const glow = buffer({ scale: 0.125, filter: 'linear' }, p => {
  let acc = vec3(0)
  let wsum = 0
  for (const i of range(5)) {
    for (const j of range(5)) {
      const o = vec2(i - 2, j - 2)
      const w = exp(-dot(o, o) / 3)
      acc = vec3(acc + soft.sample(vec2(p.uv + (o * 8) / size)).rgb * w)
      wsum = wsum + w
    }
  }
  return vec4(acc / wsum, 1)
})

// ---------------------------------------------------------------- the picture

export default shader({
  fps: 30,
  passes: [
    now,
    soft,
    glow,
    picture(p => {
      const t = time
      const busy = v.busy
      const P = vec2(p.point)
      const s = fitScale()
      const k = place()
      const q = toSvg(P)
      const b = toBody(q, k)
      const mask = medusaMask(b)
      const f0 = now.at(vec2(0, 0))
      const f1 = now.at(vec2(1, 0))
      const f2 = now.at(vec2(2, 0))
      const f3 = now.at(vec2(3, 0))
      const r = vec2(f0.x, f0.y)
      const pulse = f1.x

      // Where to read the picture: the medusa moved, and the trace scrolls.
      const src = fromBody(vec2(b - shift(b, t, r, f0.z, f0.w) * mask), k)
      const hq = vec2(q - hudShift())
      const inScope = step(60, hq.x) * step(hq.x, 220) * step(130, hq.y) * step(hq.y, 152)
      const scroll = mix(fract(t / 2.4), fract(t / 1.25), busy) * 80
      const scoped = vec2(q.x + inScope * (mod(hq.x - 60 + scroll, 160) + 60 - hq.x), q.y)
      const read = vec2(src * mask + scoped * (1 - mask))
      const uv = vec2(p.uv + (toPoint(read) - P) / size)
      const c = scene.sample(uv)
      const g = glow.sample(uv)

      // Light on the medusa: the beat, bands down the tentacles, the sonar
      // line, and each glyph cell shimmering on its own slow clock.
      const depth = max(b.y - BH, 0)
      const bandL = mix(band(depth, f3.x), band(depth, f3.y), busy) * step(BH - 6, b.y)
      const cell = vec2(floor(vec2((read - vec2(k.x, k.y)) / k.z) / vec2(CW, LH)))
      const h1 = hash(cell)
      const h2 = hash(vec2(cell + 17.3))
      const shimmer = 0.72 + 0.28 * sin(t * TAU * (0.22 + 0.45 * h2) + h1 * TAU)
      const scan = exp(-sq((b.y - (fract(t / 7) * 1000 - 120)) / 16))

      // The pointer: a soft light where it rests, and for each press one ring
      // and a startled flash, gone within a second or so.
      let torch = 0
      let ring = 0
      let startle = 0
      for (const ptr of pointers) {
        const d = length(P - ptr.at)
        const fade = 1 - smoothstep(0, 1, ptr.age)
        torch = torch + (1 - ptr.down) * (1 - min(ptr.gone, 1)) * exp(-sq(d / 150))
        ring = ring + ptr.down * exp(-sq((d - ptr.age * 380) / 6)) * fade * fade
        startle = max(startle, ptr.down * (1 - smoothstep(0, 1.4, ptr.age)))
      }

      const lift = 1 + mask * (shimmer - 1 + 0.35 * pulse + 1.5 * bandL + 0.7 * scan + 1.2 * startle)
      let col = vec3(c.rgb * lift * (1 + 0.8 * torch))
      col = vec3(col + g.rgb * mask * (0.45 + 0.5 * pulse + 0.6 * bandL + 1.6 * startle))

      // The water: motes in three depths, a sonar ring from the bell, the
      // pointer's light and rings.
      const cyan = vec3(0.36, 0.82, 1)
      const dust = motes(P, t, 34, 3, 0.9, 1.7) * 0.2 + motes(P, t, 64, 6, 1.4, 5.3) * 0.3 + motes(P, t, 130, 11, 2.8, 9.1) * 0.2
      const f9 = fract(t / 9)
      const sonar = exp(-sq((length(P - vec2(f1.y, f1.z)) / s - f9 * 950) / 4)) * (1 - f9) * 0.07
      col = vec3(col + cyan * (dust + sonar + 0.03 * torch + 0.35 * ring))

      // Pings at the readouts' anchors, on the beat.
      const period = mix(2.4, 1.25, busy)
      const pings = ping(P, vec2(f2.x, f2.y), t, period, s) + ping(P, vec2(f2.z, f2.w), t + 0.6, period, s)
      col = vec3(col + vec3(0.8, 0.92, 1) * pings * 0.5)

      // The status meter: a light runs along its ten cells, quicker when busy.
      const i = floor((hq.x - 112) / 7)
      const lx = hq.x - 112 - i * 7
      const inCell = step(0, i) * step(i, 9) * step(0, lx) * step(lx, 5) * step(115, hq.y) * step(hq.y, 122)
      const cursor = mix(fract(t / 3), fract(t), busy) * 12 - 1
      col = vec3(col + vec3(0.45, 0.85, 1) * inCell * exp(-sq(i - cursor) / 0.7) * 0.85)

      return vec4(min(col, vec3(1)), 1)
    }),
  ],
})
