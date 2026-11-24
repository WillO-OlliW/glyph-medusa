# Glyph Medusa

A deep-sea theme for the Claude desktop app. A jellyfish drawn entirely in monospace glyphs drifts up through black water behind the conversation: a cyan bell with a white rim and a magenta core, frilled oral arms, and long tentacles that fall away as thin streaks of characters. Marine snow drifts past, a faint second medusa hangs in the distance, and small instrument readouts with leader lines label the specimen.

- **Alive on the GPU.** On the desktop a shader (`hooks/abyss.ts`) moves the drawing: the bell squeezes and lurches forward on each beat, waves run down the tentacles, the animal roams, light pulses down the tentacles after every beat, each glyph shimmers like a frame of ASCII video, a sonar line sweeps the body, motes drift through the water, and the status meter and heartbeat trace run. Every motion stays under the app's flashing limit.
- **Answers you.** Your pointer carries a soft light; a click sends out a ring and startles the medusa into a flash.
- **Moves with Claude.** The bell beats at 0.42 Hz while idle and 0.80 Hz while Claude works, and the light and meter quicken with it.
- **Phones** play a lighter CSS version of the motion in the scene itself.
- **Instrument-panel messages.** Monospace type throughout. Your messages sit in a frame with corner brackets; replies carry a thin magenta rule down the left edge.
- **Dark only.** It's the abyss, so the theme sets the app to dark mode.
- **Sound (optional).** Press the speaker in the session's title bar for a low deep-water hum, distant pings and the odd rising bubble, plus soft cues when you send, when Claude finishes and when it asks.
- **Reduced motion.** With reduced motion on, the scene rests: the bell relaxed and the snow still.

The scene is generated in `hooks/scene.js`, the GPU motion is in `hooks/abyss.ts`, and colors, message styling and sound are in `hooks/register.tsx`.

## Install

This repository is private: you need to be invited to it, and GitHub has to be set up on your computer (for example, signed in with `gh auth login`) so Claude Code can fetch it.

At the prompt of a Claude Code terminal session:

```
/plugin install glyph-medusa --marketplace WillO-OlliW/glyph-medusa
```

Answer `y` to add the marketplace, then pick a scope (just you, or this project).

Or from a shell:

```
claude plugin install glyph-medusa --marketplace WillO-OlliW/glyph-medusa
```

The look shows in the Claude desktop app; terminals and editors don't draw themes.
