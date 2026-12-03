// The scene as a Client: it runs on the drawing thread and plays the swing
// with its own frame clock, so no beat waits on a hook or a state write.
// The hooks module only hands it `count`, which goes up on each prompt.

import type { ClientModule } from 'claude-code'

import { T_DONE, halfBlocks, scene } from './art'

type Props = { width: number; rows: number; mode: 'desktop' | 'terminal'; count: number }
type State = { seen: number; t: number } // t: ms into the swing, -1 at rest

const TICK = 16

const Scene: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    // First draw: rest, and start the clock once.
    surface.setState({ seen: props.count, t: -1 })
    surface.every(TICK, () => {
      const st = surface.state
      if (!st || st.t < 0) return
      const t = st.t + TICK
      surface.setState({ seen: st.seen, t: t >= T_DONE ? -1 : t })
    })
  } else if (props.count !== surface.state.seen) {
    // A new prompt: swing from the top.
    surface.setState({ seen: props.count, t: 0 })
  }

  const t = surface.isMotionReduced ? -1 : (surface.state?.t ?? -1)
  const s = scene(t, props.width, props.rows, props.mode)
  const isDesktop = props.mode === 'desktop'

  // Rectangles come in columns and rows, parts of a cell included.
  const drawn = isDesktop
    ? s.rects.map(r => (
        <Box position="absolute" left={r.x} top={r.y} width={r.w} height={r.h} backgroundColor={r.color} />
      ))
    : [
        ...s.ink.map(r => (
          <Box position="absolute" left={r.x} top={r.y}>
            <Text color={r.color}>{r.text}</Text>
          </Box>
        )),
        ...halfBlocks(s.pixels).map(r => (
          <Box position="absolute" left={r.x} top={r.y}>
            <Text color={r.color} backgroundColor={r.backgroundColor}>
              {r.text}
            </Text>
          </Box>
        )),
      ]

  const sparks = s.sparks.map(p => (
    <Box position="absolute" left={p.x} top={p.y}>
      <Text color={p.color} bold>
        {p.text}
      </Text>
    </Box>
  ))

  const bubble = s.bubble
    ? [
        <Box position="absolute" left={s.bubble.x} top={s.bubble.y} backgroundColor="#f4f4f4" paddingX={1}>
          <Text color="#1b1b1b" bold>
            {s.bubble.text}
          </Text>
        </Box>,
        <Box position="absolute" left={s.bubble.tailX} top={s.bubble.tailY}>
          <Text color="#f4f4f4">▼</Text>
        </Box>,
      ]
    : null

  return (
    <Box width={s.width} height={s.height}>
      {drawn}
      {sparks}
      {bubble}
    </Box>
  )
}

export default Scene
