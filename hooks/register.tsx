import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

const OLD_PANE = 'whip-crack'

const count = atom({ plugin: 'whip-crack', key: 'count' } as const, 0)
const isHidden = atom({ plugin: 'whip-crack', key: 'isHidden' } as const, false)
// How wide the band above the message box is: a fallback for its width.
const promptCols = atom({ plugin: 'whip-crack', key: 'promptCols' } as const, 0)

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'roi',
      description: 'Ẩn hoặc hiện người cầm roi và Claude cạnh ô nhập',
    })
    // An earlier version drew in a pane; take it down.
    await $.ui.close({ id: OLD_PANE }).catch(() => {})

    return next(e)
  })

  on('command.run', { command: 'roi' }, async $ => {
    const hidden = await update($, isHidden, v => !v)

    return { text: hidden ? 'Đã ẩn.' : 'Đã hiện.' }
  })

  // One write per prompt; the scene plays the whole swing on its own clock.
  on('prompt.submit', async ($, e, next) => {
    void update($, count, n => n + 1).catch(() => {})

    return next(e)
  })

  // The band draws nothing; it only tells how wide the message box is.
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const cols = e.props.bodyColumns
    if (cols > 0 && cols !== (await read($, promptCols))) {
      void update($, promptCols, () => cols).catch(() => {})
    }
    return next(e)
  })

  on('ui.render', { component: 'BesidePrompt' }, async ($, e, next) => {
    if (await read($, isHidden)) return next(e)
    if (e.surface !== 'desktop' && e.surface !== 'terminal') return next(e)
    const isDesktop = e.surface === 'desktop'
    const { floatRows, floatColumns } = e.props
    const rows = Math.min(16, floatRows)
    if (rows < (isDesktop ? 4 : 7) || floatColumns < 30) return next(e)

    // The cell's viewport is as wide as the message box, in the same cells.
    const known = e.viewport?.columns || (await read($, promptCols)) || floatColumns - 4
    const width = Math.max(24, Math.min(floatColumns, known))
    const n = await read($, count)
    const { Box, Client } = $.ui.resolve(e)

    // A cell of width 0 takes no room; the scene floats from the message
    // box's right edge, over the chat, clear of the prompt.
    return (
      <Box width={0}>
        <Box position="absolute" anchor="above" bottom={0} right={0} width={width} height={rows}>
          <Client
            key="scene"
            module="./scene.tsx"
            props={{ width, rows, mode: isDesktop ? 'desktop' : 'terminal', count: n }}
            width={width}
            height={rows}
          />
        </Box>
      </Box>
    )
  })
}
