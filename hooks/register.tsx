import type { Register, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { buildScene } from './scene.js'

// Glyph Medusa: the abyss after dark. Near-black water tinted toward deep blue,
// bioluminescent cyan for the accent, jellyfish magenta for literals, with
// danger, success and warning kept a red, a green and an amber.
const { theme, problems } = makeColors({
  label: 'Glyph Medusa',
  only: 'dark',
  roles: { accent: '#4cc3e6', danger: '#f0545e', success: '#43d6a0', warning: '#e8b04a', pro: '#d65bb0' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#030609',
        'surface-1': '#070d13',
        'surface-2': '#0b131b',
        'surface-3': '#0f1922',
        'text-primary': '#e4f1f7',
        'text-secondary': '#a8c3d2',
        'text-muted': '#7593a7',
      },
    },
  },
})

const colors = {
  ...theme,
  inputs: {
    dark: {
      ...theme.inputs.dark,
      'bg-user-message': '#08121a',
      'text-user-message': '#e4f1f7',
      'bg-assistant-message': '#050a0f',
      'text-assistant-message': '#e2eef5',
    },
  },
} as const

// Messages read as instrument panels: monospace type, square corners. The
// person's message sits in a frame with corner brackets; a reply carries a thin
// magenta rule down its left edge. Every ornament stays dim enough that the
// words keep well over 3:1 on it.
const PANEL = '#08121a'
const REPLY = '#050a0f'
const STYLE: ThemeStyle = {
  Text: { fontFamily: ['mono'], fontSize: 14, lineHeight: 22 },
  Heading: { fontFamily: ['mono'], color: '#8fdcf2', fontWeight: 'semibold', letterSpacing: 1 },
  UserMessage: {
    color: 'text-user-message',
    backgroundColor: PANEL,
    paddingX: 16,
    paddingY: 12,
    fill: {
      vector: {
        viewBox: 32,
        slice: 8,
        paths: [
          { d: 'M0 0H32V32H0Z', color: PANEL },
          { d: 'M0.5 0.5H31.5V31.5H0.5Z', strokeWidth: 1, color: '#16303f' },
          { d: 'M1 7V1H7', strokeWidth: 1.5, color: '#2b6f8a' },
          { d: 'M25 1H31V7', strokeWidth: 1.5, color: '#2b6f8a' },
          { d: 'M31 25V31H25', strokeWidth: 1.5, color: '#2b6f8a' },
          { d: 'M7 31H1V25', strokeWidth: 1.5, color: '#2b6f8a' },
        ],
      },
    },
  },
  AssistantMessage: {
    color: 'text-assistant-message',
    backgroundColor: REPLY,
    paddingLeft: 18,
    paddingRight: 14,
    paddingY: 10,
    fill: {
      vector: {
        viewBox: 32,
        slice: 8,
        paths: [
          { d: 'M0 0H32V32H0Z', color: REPLY },
          { d: 'M1 3V29', strokeWidth: 1, color: '#6b3a66' },
          { d: 'M0 0H3V1.5H0Z', color: '#2b6f8a' },
        ],
      },
    },
  },
  ToolUse: {
    color: '#8fb3c6',
    fontFamily: ['mono'],
    backgroundColor: '#060c12',
    borderColor: '#173140',
    borderWidth: 1,
    radius: 0,
    paddingX: 10,
  },
}

// Deep water: a low pressure hum, a slow far tone, a distant ping now and then,
// and the odd bubble rising.
const SOUND: ThemeSound = {
  ambience: {
    layers: [
      { wave: 'brown', drone: true, gain: 0.24, filter: { type: 'lowpass', hz: 160, to: 320 } },
      { wave: 'sine', drone: true, notes: ['A1', 'E2'], gain: 0.06, tremolo: { hz: 0.08, depth: 0.5 } },
      { wave: 'bell', notes: ['E5', 'B5'], scatter: 0.03, attack: 0.01, release: 3, gain: 0.045, filter: { type: 'lowpass', hz: 2400 } },
      { wave: 'sine', notes: ['C6', 'D6', 'E6', 'G6'], scatter: 0.12, glide: 7, attack: 0.003, release: 0.12, gain: 0.03 },
    ],
    reverb: 0.55,
  },
  cues: {
    send: { layers: [{ wave: 'sine', notes: ['E5'], glide: 7, release: 0.22, gain: 0.2 }], reverb: 0.35 },
    tool: { layers: [{ wave: 'sine', notes: ['A6'], release: 0.06, gain: 0.06 }] },
    done: { layers: [{ wave: 'bell', notes: ['A4', 'E5'], step: 0.22, release: 2.2, gain: 0.2 }], reverb: 0.5 },
    ask: { layers: [{ wave: 'bell', notes: ['C#5', 'A5'], step: 0.16, release: 1.2, gain: 0.2 }], reverb: 0.4 },
    error: { layers: [{ wave: 'triangle', notes: ['D3', 'A2'], step: 0.18, release: 0.6, gain: 0.18 }] },
    click: {
      layers: [{ wave: 'sine', notes: ['A4', 'C5', 'E5', 'G5', 'A5', 'C6'], glide: 5, release: 0.3, gain: 0.2 }],
      reverb: 0.45,
    },
  },
}

// Panels are tinted, not blurred: a blur would be redone on every frame of the
// moving scene.
const BACKDROP = { scene: 'glyph-medusa', glass: { blur: 0, tint: '#03070b', opacity: 0.8 } } as const

const LOOK: ThemeSetArgs = {
  colors,
  backdrop: BACKDROP,
  overrideColorScheme: 'dark',
  sound: SOUND,
  style: STYLE,
}

const ALT =
  'A jellyfish drawn in glowing monospace characters drifts up through black water, magenta at its core and cyan at its bell, trailing long tentacles, with small instrument readouts beside it'

// The scene quickens while Claude works: the bell beats faster and light runs
// down the tentacles more often. `startedAt` lets a redraw of the moving Svg
// carry every motion on from where it was instead of starting over.
let busy = false
let startedAt: number | undefined

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    startedAt = await $.clock.now()

    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }

    // A build that doesn't take `sound` or `style` refuses the whole set, so
    // step down to fewer parts rather than drawing nothing.
    const attempts: ThemeSetArgs[] = [
      LOOK,
      { colors, backdrop: BACKDROP, overrideColorScheme: 'dark', style: STYLE },
      { colors, backdrop: BACKDROP, overrideColorScheme: 'dark' },
    ]
    for (const look of attempts) {
      try {
        const set = await $.theme.set(look)
        if (!set.isDrawn) {
          $.ui.status(set.reason)
        }
        break
      } catch (error) {
        $.ui.log(`glyph-medusa: ${String(error)}`)
      }
    }

    return next(e)
  })

  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined && !busy) {
      busy = true
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined && busy) {
      busy = false
      $.ui.invalidate('ui.render')
    }
    return next(e)
  })

  // On the desktop the medusa plays on the GPU (abyss.ts) over the still
  // picture, which is also what Reduce Motion, a failing shader or a slow GPU
  // shows. Phones play the lighter CSS motion in the Svg itself.
  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== BACKDROP.scene) {
      return next(e)
    }

    const { Shader, Svg } = $.ui.resolve(e)

    if (e.surface === 'desktop') {
      return (
        <Shader module="./abyss.ts" values={{ busy: busy ? 1 : 0 }}>
          <Svg source={buildScene({ still: true })} alt={ALT} isInteractive />
        </Shader>
      )
    }

    const now = await $.clock.now()
    startedAt ??= now
    const t = (now - startedAt) / 1000

    return <Svg source={buildScene({ busy, t })} alt={ALT} isInteractive />
  })
}
