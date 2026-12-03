// Drawings for the whip-crack mod, as in the reference photo: a small pixel
// man stands on the right end of the message box, Claude (the host) stands on
// the left end, and the whip sweeps over the chat as a fan of thin white lashes.
//
// The scene is a function of time: `scene(t)` with t in ms since the prompt,
// -1 at rest. The whip's angle and length move continuously, and its body
// bends with its speed, the tip lagging the handle, so it reads as a real lash.
//
// Sprites sit on a grid of "dots", half a column by a quarter of a row. Lashes
// sit on a grid `fine` times finer: on the desktop (which draws parts of a
// cell) twice as fine, about 2px; on the terminal the braille dot grid.

export const PALETTE: Record<string, string> = {
  // the man
  h: '#c0482a', // hair / cap
  H: '#7e2c18', // cap shade
  w: '#f6f1e8', // face, hands
  k: '#1b1b1b', // eyes, mouth
  o: '#ee7a1e', // robe
  O: '#b5521a', // robe shade
  b: '#5a2a14', // boots
  // Claude
  c: '#d97757',
  C: '#b25e40',
  e: '#1d1410',
}

export const MAN = [
  '..hhhh..',
  '.hhhhhhH',
  '.wwwwwwH',
  '.wkwwkw.',
  '.wwwwww.',
  '.wwkkww.',
  'woooooOw',
  '.ooooooO',
  '.oooooOO',
  '.bb..bb.',
]

export const HOST = [
  '..ccccccc..',
  '..cecccec..',
  '..cecccec..',
  'ccccccccccc',
  'ccccccccccc',
  '..ccccccc..',
  '..C.C.C.C..',
  '..C.C.C.C..',
]

export const HOST_HIT = [
  '..ccccccc..',
  '..ccccccc..',
  '..eecccee..',
  'ccccccccccc',
  'ccccccccccc',
  '..ccccccc..',
  '..C.C.C.C..',
  '...........',
]

/** A rectangle in columns and rows (fractions allowed). */
export type CellRect = { x: number; y: number; w: number; h: number; color: string }

/** Sprite pixels for the terminal: `x` in columns, `py` in half rows. */
export type PixelRun = { x: number; py: number; len: number; color: string }

/** A run of braille cells of one color on one cell row (terminal lashes). */
export type InkRun = { x: number; y: number; text: string; color: string }

export type Mode = 'desktop' | 'terminal'

export type Scene = {
  width: number
  height: number
  /** Desktop: sprites and lashes as rectangles. */
  rects: CellRect[]
  /** Terminal: sprites as pixel runs and lashes as braille. */
  pixels: PixelRun[]
  ink: InkRun[]
  /** The speech bubble, and its tail (a ▼ just above the man's head). */
  bubble?: { x: number; y: number; text: string; tailX: number; tailY: number }
  sparks: { x: number; y: number; text: string; color: string }[]
}

export const SPEECH = 'Làm nhanh lên!'

// The swing's timeline, in ms from the prompt.
export const T_RAISE = 110 // back over the head
export const T_HIT = 250 // the tip reaches Claude
export const T_RECOIL = 380 // the lash bounces and settles
export const T_END = 680 // back at rest
export const T_SAY = 2200 // the speech bubble goes
/** How long the Client keeps its clock running after a prompt. */
export const T_DONE = Math.max(T_END, T_SAY)
// How high the lash may reach, as a share of the box from the bottom.
const REACH = 0.6

// Newest lash white; older ones fade to the dark grey of the chat.
const SHADES = ['#3a3a3a', '#555555', '#777777', '#9d9d9d', '#c9c9c9', '#ffffff']

type Pt = [number, number]
const DEG = Math.PI / 180
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const easeOut = (t: number) => 1 - (1 - t) * (1 - t)
const easeInOut = (t: number) => t * t * (3 - 2 * t)

type Geo = { hand: Pt; target: Pt; DH: number; ceiling: number }

/** The lash at time t: angle (math, y up), length and bend, in dots. */
function lashAt(t: number, g: Geo): { theta: number; len: number } {
  const [hx, hy] = g.hand
  const thetaT = Math.atan2(-(g.target[1] - hy), g.target[0] - hx)
  const lenT = Math.hypot(g.target[0] - hx, g.target[1] - hy)
  const lenUp = hy - g.ceiling
  const restTheta = 215 * DEG
  const restLen = Math.min(18, lenT * 0.3)
  const backTheta = 75 * DEG
  if (t < T_RAISE) {
    // Up and back over the head, slowing as it gets there.
    const e = easeOut(clamp(t / T_RAISE, 0, 1))
    return { theta: lerp(restTheta, backTheta, e), len: lerp(restLen, lenUp, e) }
  }
  if (t < T_HIT) {
    // Forward, gathering speed all the way to the snap.
    const u = (t - T_RAISE) / (T_HIT - T_RAISE)
    const e = u * u * (1.6 - 0.6 * u)
    return { theta: lerp(backTheta, thetaT, e), len: lerp(lenUp, lenT, Math.sqrt(u)) }
  }
  if (t < T_RECOIL) {
    // Past the head a little, then back, ringing down.
    const u = (t - T_HIT) / (T_RECOIL - T_HIT)
    const ring = Math.sin(u * Math.PI * 2.2) * (1 - u) * (1 - u)
    return { theta: thetaT + 5 * DEG * ring, len: lenT * (1 + 0.04 * ring) }
  }
  // Drawn back in to rest.
  const u = easeInOut(clamp((t - T_RECOIL) / (T_END - T_RECOIL), 0, 1))
  return { theta: lerp(thetaT, restTheta, u), len: lerp(lenT, restLen, u) }
}

/** The whole scene at time t, in a box `width` columns by `height` rows. */
export function scene(t: number, width: number, height: number, mode: Mode): Scene {
  const W = Math.max(24, Math.floor(width))
  const H = Math.max(4, Math.floor(height))
  const DW = W * 2
  const DH = H * 4
  // Dots per sprite pixel: half size on the desktop, as large as a half
  // block allows on the terminal. Lash dots per sprite dot: finer on desktop.
  const s = mode === 'desktop' ? 1 : 2
  const fine = mode === 'desktop' ? 2 : 1
  const isRest = t < 0 || t >= T_END

  const isHit = !isRest && t >= T_HIT && t < T_END - 120
  const isJump = !isRest && t >= T_HIT && t < T_RECOIL
  const manW = MAN[0]!.length * s
  // In from the right edge as far as Claude sits in from the left, so the
  // two stand evenly at the ends of the message box.
  const manX = DW - manW - 8
  const manY = DH - MAN.length * s
  const hostX = 2
  const hostY = DH - HOST.length * s - (isJump ? 2 * s : 0)

  const rects: CellRect[] = []
  const pixels: PixelRun[] = []
  const sprites: CellRect[] = []
  const sprite = (rows: string[], x0: number, y0: number) => {
    rows.forEach((row, r) => {
      let i = 0
      while (i < row.length) {
        const ch = row[i] ?? '.'
        const color = PALETTE[ch]
        if (!color) {
          i++
          continue
        }
        let j = i + 1
        while (j < row.length && row[j] === ch) j++
        sprites.push({ x: (x0 + i * s) / 2, y: (y0 + r * s) / 4, w: ((j - i) * s) / 2, h: s / 4, color })
        pixels.push({ x: x0 / 2 + i, py: y0 / 2 + r, len: j - i, color })
        i = j
      }
    })
  }
  sprite(MAN, manX, manY)
  sprite(isHit ? HOST_HIT : HOST, hostX, hostY)

  // Lashes, on the fine grid: the brightest shade wins a dot.
  const FW = DW * fine
  const FH = DH * fine
  const level: number[][] = Array.from({ length: FH }, () => Array<number>(FW).fill(-1))
  const dot = (x: number, y: number, lv: number) => {
    const ix = Math.round(x * fine)
    const iy = Math.min(FH - 1, Math.round(y * fine))
    const row = level[iy]
    if (row && ix >= 0 && ix < FW && (row[ix] ?? -1) < lv) row[ix] = lv
  }
  const bezier = (a: Pt, c: Pt, b: Pt, lv: number) => {
    const n = Math.ceil((Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1])) * 1.5 * fine) + 4
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const v = 1 - u
      dot(v * v * a[0] + 2 * v * u * c[0] + u * u * b[0], v * v * a[1] + 2 * v * u * c[1] + u * u * b[1], lv)
    }
  }

  const hand: Pt = [manX - 1, manY + 6 * s + s / 2]
  const target: Pt = [hostX + 9 * s, hostY + s]
  const ceiling = DH * (1 - REACH)
  const geo: Geo = { hand, target: [hostX + 9 * s, DH - HOST.length * s + s], DH, ceiling }
  const [hx, hy] = hand

  const top = SHADES.length - 1
  if (isRest) {
    // The whip hangs from the hand and coils on the ground.
    bezier(hand, [hx - 3, hy + 1], [hx - 5, DH - 0.5], 2)
    bezier([hx - 5, DH - 0.5], [hx - 9, DH + 1], [hx - 12, DH - 0.5], 2)
  } else {
    // The trail: where the lash was a moment ago, fading. Strongest while it
    // sweeps, as in the photo; gone once it is drawn back in.
    const trail = t < T_RECOIL + 60 ? 5 : 0
    for (let i = trail; i >= 1; i--) {
      const at = t - i * 22
      if (at < T_RAISE * 0.5) continue
      bezier(hand, ...lashCurve(at), top - i)
    }
    bezier(hand, ...lashCurve(t), top)
  }
  function lashCurve(time: number): [Pt, Pt] {
    const { theta, len } = lashAt(time, geo)
    const prev = lashAt(time - 6, geo).theta
    const omega = (theta - prev) / 6 / DEG
    const k = clamp(0.03 + omega * 0.05, -0.28, 0.28)
    const curve = (l: number): [Pt, Pt] => {
      const dx = Math.cos(theta) * l
      const dy = -Math.sin(theta) * l
      return [
        [hx + dx / 2 - dy * k, hy + dy / 2 + dx * k],
        [hx + dx, Math.min(hy + dy, DH - 0.5)],
      ]
    }
    // The highest point of the curve (a quadratic's extreme on y); if it
    // would leave the top of the box, shorten the whole lash to fit.
    let [c, e] = curve(len)
    const highest = (cy: number, ey: number) => {
      const den = hy - 2 * cy + ey
      const u = den !== 0 ? clamp((hy - cy) / den, 0, 1) : 1
      return (1 - u) * (1 - u) * hy + 2 * (1 - u) * u * cy + u * u * ey
    }
    const top = highest(c[1], e[1])
    if (top < ceiling) {
      ;[c, e] = curve(len * ((hy - ceiling) / (hy - top)))
    }
    return [c, e]
  }

  const ink: InkRun[] = []
  if (mode === 'desktop') {
    // Horizontal runs, then stack runs that sit on top of each other.
    const open = new Map<string, CellRect>()
    const lashes: CellRect[] = []
    for (let y = 0; y < FH; y++) {
      const row = level[y]!
      let x = 0
      while (x < FW) {
        const lv = row[x] ?? -1
        if (lv < 0) {
          x++
          continue
        }
        let j = x + 1
        while (j < FW && row[j] === lv) j++
        const key = `${x},${j},${lv}`
        const above = open.get(`${key},${y}`)
        if (above) {
          open.delete(`${key},${y}`)
          above.h += 1
          open.set(`${key},${y + 1}`, above)
        } else {
          const r: CellRect = { x, y, w: j - x, h: 1, color: SHADES[lv]! }
          lashes.push(r)
          open.set(`${key},${y + 1}`, r)
        }
        x = j
      }
    }
    // Fine dots to cells: a fine dot is 1/(2·fine) column by 1/(4·fine) row.
    for (const r of lashes) {
      rects.push({ x: r.x / (2 * fine), y: r.y / (4 * fine), w: r.w / (2 * fine), h: r.h / (4 * fine), color: r.color })
    }
    rects.push(...sprites)
  } else {
    const BIT: number[][] = [
      [0x01, 0x08],
      [0x02, 0x10],
      [0x04, 0x20],
      [0x40, 0x80],
    ]
    for (let y = 0; y < H; y++) {
      let run: InkRun | undefined
      for (let x = 0; x < W; x++) {
        let bits = 0
        let lv = -1
        for (let dy = 0; dy < 4; dy++) {
          for (let dx = 0; dx < 2; dx++) {
            const v = level[y * 4 + dy]?.[x * 2 + dx] ?? -1
            if (v >= 0) {
              bits |= BIT[dy]?.[dx] ?? 0
              lv = Math.max(lv, v)
            }
          }
        }
        if (bits === 0) {
          run = undefined
          continue
        }
        const ch = String.fromCharCode(0x2800 + bits)
        const color = SHADES[lv] ?? '#ffffff'
        if (run && run.color === color && run.x + run.text.length === x) {
          run.text += ch
        } else {
          run = { x, y, text: ch, color }
          ink.push(run)
        }
      }
    }
  }

  const sparks: Scene['sparks'] = []
  if (!isRest && t >= T_HIT && t < T_RECOIL) {
    const sx = Math.round(target[0] / 2)
    const sy = Math.floor(target[1] / 4)
    const big = t < T_HIT + 70
    sparks.push(
      { x: sx + 1, y: sy - 1, text: big ? '✦' : '·', color: '#ffffff' },
      { x: sx + 2, y: sy, text: '·', color: '#ffe14d' },
      { x: sx - 1, y: sy - 1, text: big ? '·' : ' ', color: '#ffe14d' },
    )
  }

  // Right above the man's head, flush with the right edge, its tail
  // pointing down at him: he is the one talking.
  const bubbleW = SPEECH.length + 2
  const headX = manX / 2 + manW / 4
  const tailY = manY / 4 - 1
  const bubble =
    t >= T_HIT - 40 && t < T_SAY
      ? {
          x: Math.max(0, W - bubbleW),
          y: Math.max(0, tailY - 1),
          text: SPEECH,
          tailX: Math.round(headX - 0.5),
          tailY,
        }
      : undefined

  return { width: W, height: H, rects, pixels, ink, bubble, sparks }
}

/** Sprite pixels as half-block runs, for the terminal's whole cells. */
export type HalfRun = { x: number; y: number; text: string; color?: string; backgroundColor?: string }

export function halfBlocks(pixels: PixelRun[]): HalfRun[] {
  const cells = new Map<string, { top?: string; bottom?: string }>()
  for (const p of pixels) {
    for (let i = 0; i < p.len; i++) {
      const k = `${p.x + i},${p.py >> 1}`
      const c = cells.get(k) ?? {}
      if (p.py % 2 === 0) c.top = p.color
      else c.bottom = p.color
      cells.set(k, c)
    }
  }
  const out: HalfRun[] = []
  const keys = [...cells.keys()]
    .map(k => k.split(',').map(Number) as [number, number])
    .sort((a, b) => a[1] - b[1] || a[0] - b[0])
  let run: HalfRun | undefined
  for (const [x, y] of keys) {
    const c = cells.get(`${x},${y}`) ?? {}
    let cell: Omit<HalfRun, 'x' | 'y'>
    if (c.top && c.bottom) cell = { text: '▀', color: c.top, backgroundColor: c.bottom }
    else if (c.top) cell = { text: '▀', color: c.top }
    else cell = { text: '▄', color: c.bottom }
    if (
      run &&
      run.y === y &&
      run.x + run.text.length === x &&
      run.color === cell.color &&
      run.backgroundColor === cell.backgroundColor
    ) {
      run.text += cell.text
    } else {
      run = { x, y, ...cell }
      out.push(run)
    }
  }
  return out
}
