import { expect, test } from 'claude-code/testing'

const BACKDROP = {
  plugin: 'glyph-medusa',
  component: 'Backdrop',
  props: { scene: 'glyph-medusa', plugin: 'glyph-medusa', glass: { blur: 0, opacity: 0.8 } },
} as const

const START = { text: 'hello', turnId: 't1' }
const DONE = { answer: 'hi', durationMs: 1200, isAborted: false, turnId: 't1', reason: 'answer' } as const

type Mounted = { find: (q: { type: 'Svg' }) => Promise<{ props: { source?: unknown } } | undefined> }
const sourceOf = async (ui: Mounted) => String((await ui.find({ type: 'Svg' }))?.props.source ?? '')

// What a backdrop Svg may not hold, as the engine lists it.
const refused = (source: string) =>
  /<image|foreignObject|data:|@import|@font-face|CDATA|<!--/.test(source) ||
  /&(?!amp;|lt;|gt;|quot;|apos;)/.test(source) ||
  source.includes(String.fromCharCode(92)) ||
  (source.match(/url\([^)]*\)|href="[^"]*"/g) ?? []).some(ref => !/^(url\(#|href="#)/.test(ref))

test('the desktop plays the shader over the still picture', async ($, on) => {
  on('clock.now', () => ({ value: 5000 }))
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const shader = await ui.find({ type: 'Shader' })
  const source = await sourceOf(ui)

  expect(shader?.props.module).toBe('hooks/abyss.ts')
  expect(shader?.props.values).toEqual({ busy: 0 })
  expect(source.startsWith('<svg')).toBe(true)
  expect(source.length < 131072).toBe(true)
  expect(source.includes('@keyframes')).toBe(false)
  expect(refused(source)).toBe(false)
  await ui.unmount()
})

test('a phone gets the Svg that moves by itself, within the limits', async ($, on) => {
  on('clock.now', () => ({ value: 5000 }))
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'mobile' })
  const source = await sourceOf(ui)

  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  expect(source.includes('@keyframes pulse')).toBe(true)
  expect(source.length < 131072).toBe(true)
  expect(refused(source)).toBe(false)
  await ui.unmount()
})

test('the medusa quickens while Claude works, and only for the main turn', async ($, on) => {
  on('clock.now', () => ({ value: 5000 }))
  on('turn.start', (_$, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_$, e) => ({ text: e.answer }))

  const desk = await $.ui.mount({ ...BACKDROP, surface: 'desktop' })
  const phone = await $.ui.mount({ ...BACKDROP, surface: 'mobile' })
  const values = async () => (await desk.find({ type: 'Shader' }))?.props.values

  await $.turn.start({ ...START, turnId: 't2', agentId: 'helper' })
  expect(await values()).toEqual({ busy: 0 })
  await $.turn.complete({ ...DONE, turnId: 't2', agentId: 'helper' })

  await $.turn.start(START)
  expect(await values()).toEqual({ busy: 1 })
  expect((await sourceOf(phone)).includes('PULSE 0.80 Hz')).toBe(true)

  await $.turn.complete(DONE)
  expect(await values()).toEqual({ busy: 0 })
  expect((await sourceOf(phone)).includes('PULSE 0.42 Hz')).toBe(true)
  await desk.unmount()
  await phone.unmount()
})

test('another scene is left alone', async $ => {
  const ui = await $.ui.mount({ ...BACKDROP, surface: 'desktop', props: { ...BACKDROP.props, scene: 'other' } })

  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  expect(await ui.find({ type: 'Shader' })).toBeUndefined()
  await ui.unmount()
})
