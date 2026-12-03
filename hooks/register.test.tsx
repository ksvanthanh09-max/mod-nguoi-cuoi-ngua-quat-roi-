import { expect, test } from 'claude-code/testing'

const CELL = {
  plugin: 'whip-crack',
  component: 'BesidePrompt',
  props: { maxColumns: 10, floatRows: 20, floatColumns: 100, isWorking: false, view: {} },
} as const

test('the scene floats beside the prompt on the terminal and the desktop', async ($, on) => {
  on('command.register', () => ({ value: { command: 'roi' } }))
  on('ui.close', () => ({ value: undefined }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'terminal', isInteractive: true })

  const term = await $.ui.mount({ ...CELL, surface: 'terminal' })
  expect(await term.find({ type: 'Client' })).toBeTruthy()
  await term.unmount()

  const desk = await $.ui.mount({ ...CELL, surface: 'desktop' })
  expect(await desk.find({ type: 'Client' })).toBeTruthy()
  await desk.unmount()
})
