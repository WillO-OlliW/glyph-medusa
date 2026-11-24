// The Glyph Medusa backdrop: a jellyfish drawn in monospace glyphs, drifting up
// through black water. Every part is rasterized into a character grid here, at
// load: the bell (a translucent dome with a bright rim and magenta gonads),
// frilled oral arms, and trailing tentacles that step down the grid the way an
// ASCII render does. Marine snow, a distant second medusa, and small instrument
// readouts with leader lines finish it.
//
// Two forms. `still` is the finished picture with nothing moving: the desktop
// plays it under the GPU shader in abyss.ts, which does all the moving, and it
// is what anyone who asked for reduced motion sees. The other form moves with
// light CSS, for surfaces that play no shader. Its motion is kept slow so no
// spot of dense glyphs swings light to dark more than about twice a second.
//
// abyss.ts reads this geometry: AX, AY, TILT, BH, HALF, the @media placements
// and the meter. Change them together.

const W = 1600
const H = 1000
const FONT = 11
const CW = 6.6 // one character's advance at 11px, pinned with textLength
const LH = 11 // row height

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const n = v => String(Math.round(v * 10) / 10)

// A seeded random source, so the scene is the same drawing every time.
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rand = seeded(20261123)

// Sparse to dense. No characters the scene's rules would refuse.
const RAMP = ".'`,:;-~=+*icl1tjfrxnvuzsoaeXYUJCLQ0OZmwqpdbkhMW8B%@#"
const glyph = v => {
  const i = Math.round(Math.max(0, Math.min(1, v)) * (RAMP.length - 1) + (rand() - 0.5) * 7)
  return RAMP[Math.max(0, Math.min(RAMP.length - 1, i))]
}
const clamp = v => Math.max(0, Math.min(1, v))
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

// ---------------------------------------------------------------------------
// The body frame: the bell's apex on screen, tilted so it swims up and right
// and its tentacles trail down and left. u runs across the bell, v down it.

const TILT_DEG = 16
const TILT = (TILT_DEG * Math.PI) / 180
const AX = 1310
const AY = 150
const rX = Math.cos(TILT)
const rY = Math.sin(TILT)
const dX = -Math.sin(TILT)
const dY = Math.cos(TILT)
const toScreen = (u, v) => [AX + u * rX + v * dX, AY + u * rY + v * dY]
const toBody = (x, y) => {
  const px = x - AX
  const py = y - AY
  return [px * rX + py * rY, px * dX + py * dY]
}

const BW = 272
const HALF = BW / 2
const BH = 168
const rimAt = u => BH + 5 * Math.cos((u / HALF) * Math.PI * 4) // eight lappets
const hollowAt = u => BH - 48 * (1 - (u / HALF) ** 2) // the cavity under the dome

// Three magenta gonads, seen through the dome.
const LOOPS = [
  [-58, 100, 32, 20],
  [0, 88, 38, 23],
  [58, 100, 32, 20],
]
const gonad = (u, v) => {
  let best = -1
  for (const [cu, cv, a, b] of LOOPS) {
    const q = ((u - cu) / a) ** 2 + ((v - cv) / b) ** 2
    if (q < 1) {
      best = Math.max(best, 1 - q)
    }
  }
  return best
}

// What one point of the bell looks like: a brightness and a color, or nothing.
function bellAt(u, v) {
  if (v < 0 || Math.abs(u) > HALF + 1) {
    return null
  }
  if (v > rimAt(u)) {
    return null
  }
  const vv = Math.min(v, BH)
  // A superellipse: a rounder, fuller dome than an ellipse.
  const rho = ((Math.abs(u) / HALF) ** 2.6 + ((BH - vv) / BH) ** 2.6) ** (1 / 2.6)
  if (rho > 1) {
    return null
  }
  const g = gonad(u, v)
  if (g >= 0) {
    return { b: 0.5 + 0.45 * g, c: g > 0.18 ? 'm' : 'q' }
  }
  const hollow = hollowAt(u)
  const shell = smooth(0.8, 1, rho)
  const rimGlow = Math.exp(-(((v - BH) / 12) ** 2))
  const cavityEdge = 0.4 * Math.exp(-(((v - hollow) / 5) ** 2))
  const core = Math.exp(-((u / 80) ** 2 + ((v - 70) / 45) ** 2))
  let b = 0.1 + 0.16 * rand() + 0.5 * shell + 0.95 * rimGlow + cavityEdge + 0.3 * (v / BH)
  if (v > hollow) {
    b *= 0.75
  }
  b = clamp(b)
  // The translucent middle of the dome shows the dark water through it.
  if (b < 0.24 && rho < 0.8 && rand() < 0.55) {
    return { b: 0, c: 'b', empty: true }
  }
  let c
  if (vv < BH * 0.34 && rho > 0.84) {
    c = 'p'
  } else if (core > 0.45 && rand() < core * 0.55) {
    c = 'q'
  } else if (rimGlow > 0.55 || b > 0.82) {
    c = v < BH * 0.45 ? 'a' : 'w'
  } else if (b > 0.52) {
    c = 'a'
  } else if (b > 0.26) {
    c = 'c'
  } else {
    c = 'b'
  }
  return { b, c }
}

// Frilled oral arms hanging from under the bell.
const ARMS = [
  { u0: -24, L: 250, ph: 0.3 },
  { u0: 2, L: 290, ph: 1.7 },
  { u0: 26, L: 232, ph: 3.1 },
]
function armAt(u, v) {
  let best = null
  for (const { u0, L, ph } of ARMS) {
    const s = v - (BH - 12)
    if (s < 0 || s > L) {
      continue
    }
    const t = s / L
    const cu = u0 * (1 + 0.7 * t) + 10 * Math.sin(s / 26 + ph) - 0.1 * s
    const w = (11 * (1 - t) ** 0.7 + 2.5) * (0.72 + 0.38 * Math.sin(s / 6.5 + ph * 2))
    const d = Math.abs(u - cu)
    if (d < w) {
      const b = clamp((1 - d / w) * 0.55 + 0.42 * (1 - t))
      if (best === null || b > best.b) {
        best = { b, c: t < 0.4 ? 'm' : t < 0.75 ? 'q' : 'p' }
      }
    }
  }
  return best
}

// ---------------------------------------------------------------------------
// Rasterize the bell and arms onto the screen grid. Each cell is sampled at its
// middle; a cell's text sits on its baseline.

const cellX = gx => gx * CW
const baseY = gy => gy * LH - 2
const midX = gx => gx * CW + CW / 2
const midY = gy => gy * LH - LH / 2

const bellCells = new Map() // "gx,gy" -> { ch, c }
const armCells = new Map()

{
  const corners = [
    toScreen(-HALF - 10, -10),
    toScreen(HALF + 10, -10),
    toScreen(-HALF - 120, BH + 320),
    toScreen(HALF + 60, BH + 320),
  ]
  const xs = corners.map(p => p[0])
  const ys = corners.map(p => p[1])
  const gx0 = Math.floor(Math.min(...xs) / CW)
  const gx1 = Math.ceil(Math.max(...xs) / CW)
  const gy0 = Math.floor(Math.min(...ys) / LH)
  const gy1 = Math.ceil(Math.max(...ys) / LH) + 1

  for (let gy = gy0; gy <= gy1; gy++) {
    for (let gx = gx0; gx <= gx1; gx++) {
      const [u, v] = toBody(midX(gx), midY(gy))
      const bell = bellAt(u, v)
      if (bell !== null) {
        bellCells.set(`${gx},${gy}`, { ch: bell.empty ? null : glyph(bell.b), c: bell.c })
        continue
      }
      const arm = armAt(u, v)
      if (arm !== null && arm.b > 0.12) {
        armCells.set(`${gx},${gy}`, { ch: glyph(arm.b), c: arm.c })
      }
    }
  }
}

// One <text> per row, a <tspan> per run of one color, spaces between runs.
function rows(cells, ox, oy) {
  const byRow = new Map()
  for (const [key, cell] of cells) {
    if (cell.ch === null) {
      continue
    }
    const [gx, gy] = key.split(',').map(Number)
    if (!byRow.has(gy)) {
      byRow.set(gy, [])
    }
    byRow.get(gy).push([gx, cell])
  }
  let out = ''
  for (const [gy, list] of [...byRow].sort((a, b) => a[0] - b[0])) {
    list.sort((a, b) => a[0] - b[0])
    const first = list[0][0]
    const last = list[list.length - 1][0]
    let body = ''
    let run = ''
    let runClass = null
    let gx = first
    const flush = () => {
      if (run !== '') {
        body += runClass === null ? run : `<tspan class="${runClass}">${esc(run)}</tspan>`
      }
      run = ''
    }
    for (const [cx, cell] of list) {
      while (gx < cx) {
        if (runClass !== null) {
          flush()
          runClass = null
        }
        run += ' '
        gx++
      }
      if (runClass !== cell.c) {
        flush()
        runClass = cell.c
      }
      run += cell.ch
      gx++
    }
    flush()
    const len = last - first + 1
    out += `<text x="${n(cellX(first) - ox)}" y="${n(baseY(gy) - oy)}" textLength="${n(len * CW)}" lengthAdjust="spacing">${body}</text>`
  }
  return out
}

const bell = rows(bellCells, AX, AY)
const arms = rows(armCells, AX, AY)

// ---------------------------------------------------------------------------
// Tentacles: each one a single <text> with a position per glyph, drawn in its
// own frame from its root on the rim, so it can sway about that root.

// A tentacle is a thin streak, one glyph a row: slender characters near the
// rim, thinning to specks at the tip.
const STREAK = ['lI1|!ijtfJY', '|!il1:;', ":;!|'", ".'`,:"]
const streak = p => {
  const set = STREAK[p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3]
  return set[Math.floor(rand() * set.length)]
}

const tentacles = []
{
  const N = 24
  for (let k = 0; k < N; k++) {
    const f = k / (N - 1)
    const u0 = -HALF * 0.92 + f * HALF * 1.84 + (rand() - 0.5) * 6
    const v0 = rimAt(u0) - 3
    const L = 280 + 360 * (1 - Math.abs(2 * f - 1)) * (0.6 + 0.4 * rand()) + 90 * rand()
    const amp = 4 + rand() * 8
    const freq = 1 / (45 + rand() * 40)
    const ph = rand() * Math.PI * 2
    tentacles.push({ u0, v0, L, amp, freq, ph, faint: false })
  }
  // Long faint filaments behind them.
  for (let k = 0; k < 7; k++) {
    const u0 = -HALF * 0.75 + (k / 6) * HALF * 1.5 + (rand() - 0.5) * 10
    tentacles.push({
      u0,
      v0: rimAt(u0) - 3,
      L: 620 + rand() * 220,
      amp: 10 + rand() * 12,
      freq: 1 / (55 + rand() * 30),
      ph: rand() * Math.PI * 2,
      faint: true,
    })
  }
}

const tentacleSvg = tentacles
  .map((t, i) => {
    const [rx, ry] = toScreen(t.u0, t.v0)
    const rowsSeen = new Set()
    const xs = []
    const ys = []
    let chars = ''
    const step = t.faint ? LH * 1.9 : 2
    for (let s = 0; s <= t.L; s += step) {
      const p = s / t.L
      const u = t.u0 * (1 + 0.32 * p) + t.amp * Math.sin(s * t.freq + t.ph) * p ** 0.6 - 0.08 * s
      const [x, y] = toScreen(u, t.v0 + s)
      const gx = Math.floor(x / CW)
      const gy = Math.floor(y / LH) + 1
      if (rowsSeen.has(gy) || bellCells.has(`${gx},${gy}`)) {
        continue
      }
      rowsSeen.add(gy)
      xs.push(n(cellX(gx) - rx))
      ys.push(n(baseY(gy) - ry))
      chars += t.faint ? ".:'`,;"[Math.floor(rand() * 6)] : streak(p)
    }
    return (
      `<g transform="translate(${n(rx - AX)},${n(ry - AY)})"><g class="sw s${i % 6}">` +
      `<text class="${t.faint ? 'tf' : 'tt'}" x="${xs.join(' ')}" y="${ys.join(' ')}">${esc(chars)}</text>` +
      `</g></g>`
    )
  })
  .join('')

// ---------------------------------------------------------------------------
// Instrument readouts.

const HCW = 6.2 // a readout character's advance at 10px, pinned with textLength
const piece = (x, y, str, cls = 'hud') =>
  `<text class="${cls}" x="${n(x)}" y="${n(y)}" textLength="${n(str.length * HCW)}" lengthAdjust="spacing">${esc(str)}</text>`

// Beside the specimen, in the body's own frame of drift.
function labels(busy) {
  const [ax, ay] = toScreen(HALF * 0.52, BH * 0.1)
  const [bx, by] = toScreen(HALF + 2, BH - 2)
  const lx = ax - AX
  const ly = ay - AY
  const mx = lx + 64
  const my = ly - 46
  const rx = bx - AX
  const ry = by - AY
  return (
    `<path class="lead" d="M${n(lx)} ${n(ly)}L${n(mx)} ${n(my)}H${n(mx + 16)}"/>` +
    `<circle class="tick" cx="${n(lx)}" cy="${n(ly)}" r="1.8"/>` +
    piece(mx + 22, my - 2, busy ? 'PULSE 0.80 Hz' : 'PULSE 0.42 Hz') +
    piece(mx + 22, my + 11, 'BELL Ø 41.2 cm') +
    `<path class="lead" d="M${n(rx)} ${n(ry)}H${n(rx + 46)}"/>` +
    `<circle class="tick" cx="${n(rx)}" cy="${n(ry)}" r="1.8"/>` +
    piece(rx + 54, ry + 3, '#07  0.62/1.00') +
    piece(rx + 54, ry + 16, `θ ${TILT_DEG.toFixed(1)}°`)
  )
}

// The left-hand block: depth with a ticking last digit, the field's name, a
// status meter and a heartbeat trace.
const HUD_X = 60
const HUD_Y = 92
const DEPTH = 'DEPTH  1 24'
const ODO_X = HUD_X + DEPTH.length * HCW
// The status meter: ten cells after STATUS. abyss.ts lights them.
const METER_X = 112
const METER_Y = 115
const METER_N = 10
const METER_STEP = 7

function hudBlock() {
  const x = HUD_X
  const y = HUD_Y
  const digits = [...'9876543210'].map((d, i) => piece(ODO_X, y + i * 13, d)).join('')
  let meter = ''
  for (let i = 0; i < METER_N; i++) {
    meter += `<rect class="cell m${i}" x="${METER_X + i * METER_STEP}" y="${METER_Y}" width="5" height="7"/>`
  }
  // A heartbeat trace: flat, then one beat, every 80 units, drawn twice as wide
  // as it shows so it can scroll without a seam.
  const ty = y + 52
  let wave = `M${x} ${ty}`
  for (let b = 0; b < 4; b++) {
    const o = x + b * 80
    wave += `H${o + 48}L${o + 53} ${ty - 9}L${o + 58} ${ty + 5}L${o + 62} ${ty}H${o + 80}`
  }
  return (
    `<g class="hudl">` +
    piece(x, y, DEPTH) +
    `<g clip-path="url(#odo)"><g class="odo">${digits}</g></g>` +
    piece(ODO_X + HCW * 2, y, 'm') +
    piece(x, y + 15, 'MEDUSA  /  GLYPH FIELD') +
    piece(x, y + 30, 'STATUS') +
    meter +
    `<g clip-path="url(#scope)"><g class="beat"><path class="trace" d="${wave}"/></g></g>` +
    `</g>`
  )
}

// ---------------------------------------------------------------------------
// Marine snow: specks, each drawn twice a screen apart, so falling by one
// screen loops without a seam.

function snow(count, chars) {
  const xs = []
  const ys = []
  let text = ''
  for (let i = 0; i < count; i++) {
    const x = rand() * W
    const y = rand() * H
    const ch = chars[Math.floor(rand() * chars.length)]
    for (const off of [0, -H]) {
      xs.push(n(x))
      ys.push(n(y + off))
      text += ch
    }
  }
  return `<text x="${xs.join(' ')}" y="${ys.join(' ')}">${esc(text)}</text>`
}
const snowFar = snow(110, "..'`,")
const snowNear = snow(40, '.·:+*')

// ---------------------------------------------------------------------------
// Motion, for the form that moves by itself. Each animation is given a negative
// delay from the scene's clock, so a redraw carries on where it was. Dense
// glyphs never move faster than a few units a second.

const PULSE_IDLE = 2.4
const PULSE_BUSY = 1.25
const anim = (name, dur, t, shift = 0, timing = 'ease-in-out') => {
  const phase = (((t + shift) % dur) + dur) % dur
  return `animation:${name} ${dur}s ${timing} -${phase.toFixed(2)}s infinite`
}

const BASE = `
text{font-family:ui-monospace,'Cascadia Mono','SF Mono',Menlo,Consolas,'DejaVu Sans Mono',monospace;font-size:${FONT}px;white-space:pre}
.p{fill:#b36ce0}.m{fill:#f064bd}.q{fill:#9a4596}.b{fill:#386e9d}.c{fill:#5fc4e8}.a{fill:#b2e8f7}.w{fill:#f2fbff}
.tt{fill:url(#tg)}.tf{fill:#6fa6c8;fill-opacity:.42}
.snowfar{fill:#6c8ea6;fill-opacity:.38}.snownear{fill:#a9cadb;fill-opacity:.5}
.hud{fill:#d3e7f0;fill-opacity:.82;font-size:10px}
.lead{fill:none;stroke:#cfe6f0;stroke-width:.8;stroke-opacity:.6}
.tick{fill:#cfe6f0;fill-opacity:.85}
.cell{fill:#1d4a5e}
.trace{fill:none;stroke:#5fb3d3;stroke-width:1.1;stroke-opacity:.85}
.glow{opacity:.75}
g{transform-box:view-box;transform-origin:0 0}
`

function motion({ busy, t }) {
  const pulse = busy ? PULSE_BUSY : PULSE_IDLE
  // A smaller squeeze when the beat is quick, so the bell moves no faster.
  const sx = busy ? 1.009 : 1.018
  const sy = busy ? 0.99 : 0.978
  const lift = (1 - sy) * BH
  const fx = n(lift * Math.sin(TILT))
  const fy = n(-lift * Math.cos(TILT))
  const sways = [11.2, 12.6, 10.4, 13.8, 11.9, 14.6]
    .map((d, i) => `.s${i}{${anim(i % 2 ? 'swayB' : 'swayA', d * (busy ? 0.8 : 1), t, i * 1.7)}}`)
    .join('')
  const meter = Array.from(
    { length: METER_N },
    (_, i) => `.m${i}{${anim('lit', busy ? 1 : 3, t, -(i / METER_N) * (busy ? 1 : 3), 'linear')}}`,
  ).join('')
  return `
@keyframes pulse{0%,100%{transform:none}40%{transform:rotate(${TILT_DEG}deg) scale(${sx},${sy}) rotate(-${TILT_DEG}deg)}}
@keyframes follow{0%,100%{transform:none}40%{transform:translate(${fx}px,${fy}px)}}
@keyframes glow{0%,100%{opacity:.6}40%{opacity:${busy ? '1' : '.9'}}}
@keyframes swayA{0%,100%{transform:skewX(-1.5deg)}50%{transform:skewX(1.8deg)}}
@keyframes swayB{0%,100%{transform:skewX(1.6deg)}50%{transform:skewX(-1.4deg)}}
@keyframes drift{0%,100%{transform:none}50%{transform:translate(-12px,-18px)}}
@keyframes fall{from{transform:none}to{transform:translateY(${H}px)}}
@keyframes odo{from{transform:none}to{transform:translateY(-130px)}}
@keyframes beat{from{transform:none}to{transform:translateX(-80px)}}
@keyframes lit{0%,100%{fill:#1d4a5e}8%{fill:#8fe0f7}30%{fill:#1d4a5e}}
.bell{${anim('pulse', pulse, t)}}
.follow{${anim('follow', pulse, t)}}
.glow{${anim('glow', pulse, t)}}
.armsw{${anim('swayA', 12, t, 2)}}
.drift{${anim('drift', 30, t)}}
.fallfar{${anim('fall', 260, t, 0, 'linear')}}
.fallnear{${anim('fall', 170, t, 0, 'linear')}}
.odo{${anim('odo', 40, t, 0, 'steps(10)')}}
.beat{${anim('beat', pulse, t, 0, 'linear')}}
${sways}${meter}
`
}

const MEDIA = `
@media (max-aspect-ratio:3/2){.place{transform:translate(-70px,0)}.hudl{transform:translate(70px,0)}}
@media (max-aspect-ratio:13/10){.place{transform:translate(-170px,0)}.hudl{transform:translate(170px,0)}}
@media (max-aspect-ratio:1/1){.place{transform:translate(-260px,200px) scale(.82)}.hudl{transform:translate(530px,40px)}.far{display:none}}
`

// ---------------------------------------------------------------------------

const [hx, hy] = toScreen(0, BH * 0.55)
const [px, py] = toScreen(0, 92)

const DEFS =
  `<defs>` +
  `<linearGradient id="sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b11"/><stop offset=".55" stop-color="#020508"/><stop offset="1" stop-color="#000102"/></linearGradient>` +
  `<radialGradient id="halo"><stop offset="0" stop-color="#2389b5" stop-opacity=".42"/><stop offset=".45" stop-color="#15506f" stop-opacity=".16"/><stop offset="1" stop-color="#0a2233" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="pink"><stop offset="0" stop-color="#e0479f" stop-opacity=".42"/><stop offset=".55" stop-color="#7a2a6a" stop-opacity=".14"/><stop offset="1" stop-color="#3a1240" stop-opacity="0"/></radialGradient>` +
  `<radialGradient id="deep" cx=".78" cy=".22" r=".7"><stop offset="0" stop-color="#0b2233" stop-opacity=".55"/><stop offset="1" stop-color="#000000" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${n(dX * 600)}" y2="${n(dY * 600)}">` +
  `<stop offset="0" stop-color="#f2fbff"/><stop offset=".12" stop-color="#b8eaf8"/><stop offset=".36" stop-color="#61b9de"/>` +
  `<stop offset=".64" stop-color="#2f6b99" stop-opacity=".85"/><stop offset="1" stop-color="#1b3352" stop-opacity=".15"/></linearGradient>` +
  `<clipPath id="odo"><rect x="${n(ODO_X - 1)}" y="${HUD_Y - 10}" width="${n(HCW + 2)}" height="13"/></clipPath>` +
  `<clipPath id="scope"><rect x="${HUD_X}" y="${HUD_Y + 38}" width="160" height="22"/></clipPath>` +
  `</defs>`

const MEDUSA =
  `<g id="medusa">` +
  `<ellipse class="glow" cx="${n(hx - AX)}" cy="${n(hy - AY)}" rx="280" ry="250" fill="url(#halo)"/>` +
  `<g class="follow">${tentacleSvg}<g class="arms"><g class="armsw">${arms}</g></g></g>` +
  `<g class="bell">` +
  `<ellipse class="glow" cx="${n(px - AX)}" cy="${n(py - AY)}" rx="120" ry="80" fill="url(#pink)" transform="rotate(${TILT_DEG} ${n(px - AX)} ${n(py - AY)})"/>` +
  bell +
  `</g>` +
  `</g>`

// The distant medusa is a copy of the near one, so it is drawn only in the
// still form: in the moving form it would double the work of every frame.
const FAR =
  `<g class="far" transform="translate(-60,330) scale(.3)" opacity=".2">` +
  `<use href="#medusa" transform="translate(${AX},${AY})"/>` +
  `</g>`

function body(busy, still) {
  return (
    DEFS +
    `<rect width="${W}" height="${H}" fill="url(#sea)"/>` +
    `<rect width="${W}" height="${H}" fill="url(#deep)"/>` +
    `<g class="fallfar snowfar">${snowFar}</g>` +
    `<g class="place">` +
    (still ? FAR : '') +
    `<g transform="translate(${AX},${AY})"><g class="drift">` +
    MEDUSA +
    labels(busy) +
    `</g></g>` +
    `</g>` +
    `<g class="fallnear snownear">${snowNear}</g>` +
    hudBlock() +
    `</svg>`
  )
}

const OPEN = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" xml:space="preserve">`
const STILL = `${OPEN}<style>${BASE}${MEDIA}</style>${body(false, true)}`
const MOVING = { idle: body(false, false), busy: body(true, false) }

/**
 * The whole scene. `still` is the finished picture with nothing moving. In the
 * moving form, `busy` quickens the pulse while Claude works, and `t` is seconds
 * since the scene began, so every motion picks up where it was.
 */
export function buildScene({ busy = false, t = 0, still = false } = {}) {
  if (still) {
    return STILL
  }
  return `${OPEN}<style>${BASE}${motion({ busy, t })}${MEDIA}</style>${busy ? MOVING.busy : MOVING.idle}`
}
