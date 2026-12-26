import { broadcastScene } from './broadcastScene'
import { RACE_SECONDS } from './demoRace'
import { DRY_RUN_SECONDS, dryRun } from './dryRun'

// The home page's engine. One line runs through one flat world, x along it and y down: in from
// the right, round the logo, over the laps, on as the wires between the format's cards, and into the
// edge of a broadcast. `u` is a distance along that line, and scrolling moves its head. A camera
// drives both the CSS 3D cards and the canvas line, so `project` must stay in step with the
// transform `render` puts on the scenes.

const PERSPECTIVE = 1400
const THICKNESS = 22
const RAISED = 150 // How far a card lifts for its turn in the dry run.
const INK = [14, 17, 22]
const PAPER = [242, 244, 247]
const AMBER = [255, 181, 71]
const PINK = [255, 92, 168]
const RASPBERRY = [196, 36, 111]
const CYAN = [53, 208, 229]
const TEAL = [9, 112, 130]

// The logo's strokes, in the 64-unit box of brand/build.js, and that box's place in the logo file.
const CLIMB = [[8, 50], [18, 50], [34, 38], [41, 24]]
const LOOP = [[[41, 24], [45.5, 15], [44, 6], [37, 6]], [[37, 6], [30, 6], [26, 16], [25, 26]], [[25, 26], [24, 36], [25, 46], [30, 52]]]
const EXIT = [[30, 52], [35, 58], [44, 57], [54, 49]]
const TIP = [59.5, 44.7]
const LOGO_WIDTH = 261
const LOGO_START = [8.6, 50]

const NODE_Y = [0, -30, 20, -70, 10]
const GAP = 230
// When the drone first passes, and the race's lap times: they set the time marks.
const FIRST_PASS = 4.2
const INTRO_SECONDS = 4
// How much of the overview's scrolling plays the dry run. The rest holds on the winner.
const DRY_RUN_SCROLL = 0.75

type Colour = number[]
type Point = { x: number; y: number }
type Camera = { cx: number; cy: number; f: number; rx: number; rz: number; ox: number; oy: number }
// A place the camera stops: how far the line has come, and the scrolling it takes to get there and leave.
type Stop = { camera: Camera; u: number; travel: number; dwell: number; at: number }
type Mark = Point & { u: number; colour: Colour; erase: boolean }

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => { const c = clamp(t); return c * c * (3 - 2 * c) }
const blend = (a: Colour, b: Colour, t: number) => a.map((v, i) => mix(v, b[i], t))
const rgba = (c: Colour, alpha = 1) => `rgba(${c.map(Math.round).join(',')},${alpha})`
const mixCamera = (a: Camera, b: Camera, t: number) =>
  Object.fromEntries((Object.keys(a) as (keyof Camera)[]).map((k) => [k, mix(a[k], b[k], t)])) as Camera

function bezier([a, b, c, d]: number[][], t: number) {
  const s = 1 - t
  return [0, 1].map((i) => s ** 3 * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t ** 3 * d[i])
}

export function startOneLine(track: HTMLElement) {
  const $ = <T extends HTMLElement>(q: string) => track.querySelector<T>(q)!
  const $$ = (q: string) => [...track.querySelectorAll<HTMLElement>(q)]
  const stage = $('.stage')
  const ground = $<HTMLCanvasElement>('.ground')
  const line = $<HTMLCanvasElement>('.line')
  const g = ground.getContext('2d')!
  const l = line.getContext('2d')!
  const hero = $('[data-hero]')
  const logo = $('[data-logo]')
  const scenes = $$('[data-scene]')
  const notes = $$('[data-note]')
  const lapList = $('.laps')
  const laps = $$('[data-lap]').map((el) => ({
    el,
    seconds: Number(el.dataset.lap),
    digits: el.querySelector<HTMLElement>('.digits')!,
    cells: [...el.querySelectorAll<HTMLElement>('.digits span')],
  }))
  const flags = $$('[data-flag]').map((el) => ({ el, landed: 0, speed: 0 }))
  const nodes = $$('[data-node]').map((el, i) => ({
    el, x: 0, y: NODE_Y[i], w: 0, h: 0, ports: [] as number[], landed: 0, speed: 0, raised: { landed: 0, speed: 0 }, dim: 0,
  }))
  const screen = { el: $('[data-screen]'), x: 0, w: 0, h: 0 }
  const broadcast = broadcastScene($('[data-broadcast]'))
  const dry = dryRun(track)
  // The stop each note belongs to: the first is the laps', and the finishing pass has none.
  const NOTE_STOPS = [-1, 0, 1, 2, 3, 4, 5, 7, 8]
  const OVERVIEW = 5, FINISH = 6, SCREEN = 7, THEMES = 8
  scenes[0].append(lapList, ...flags.map((f) => f.el))
  scenes[1].append(...nodes.map((n) => n.el), screen.el)
  track.classList.add('live')

  // H is the height that is always in view; FULL is the stage's, which a phone's address bar may cover.
  let W = 0, H = 0, FULL = 0, narrow = false
  let lap = 0, peakH = 0, introH = 0, peakW = 0, thin = 0, digit = 0
  let k = 0, lineStart = 0, markX = 0, uMark = 0, uRest = 0, uTip = 0, tip: Point = { x: 0, y: 0 }
  let mark: Mark[] = []
  let passes: number[] = []
  let route: Point[] = []
  let rest: Camera, stops: Stop[] = [], finish = 0
  let lapScroll = 0, travel = 0, total = 0, uLaps = 0
  let scroll = 0, intro = 0, dryTime = 0, last = 0, running = false

  const peak = (d: number, h = peakH, w = peakW) =>
    h * (0.9 * Math.exp(-((d / w) ** 2)) + 0.1 * Math.exp(-((d / (w * 3)) ** 2)))

  function measure() {
    W = innerWidth
    H = hero.clientHeight
    FULL = stage.clientHeight
    narrow = W <= 800
    thin = narrow ? 4 : 5
    lap = Math.max(W * 0.72, Math.min(W * 0.98, 520))
    peakH = H * 0.43
    peakW = Math.max(W * 0.014, 11)
    digit = Math.min(H * 0.44, lap * 0.37)

    // The mark goes exactly where the page lays the logo out.
    hero.style.transform = ''
    const box = logo.getBoundingClientRect(), frame = stage.getBoundingClientRect()
    const scale = box.width / LOGO_WIDTH
    k = scale * 0.9
    lineStart = -W * 0.9
    markX = W * 0.62
    uMark = markX
    const place = (p: number[]) => ({ x: markX + (p[0] - 8) * k, y: (p[1] - 50) * k })
    mark = []
    let u = uMark
    const add = (p: number[], colour: Colour, erase = false) => {
      const at = place(p), before = mark.at(-1)
      if (before) u += Math.hypot(at.x - before.x, at.y - before.y)
      mark.push({ ...at, u, colour, erase })
    }
    for (let i = 0; i <= 40; i++) add(bezier(CLIMB, i / 40), AMBER)
    LOOP.forEach((curve, part) => {
      for (let i = 1; i <= 30; i++) { const p = bezier(curve, i / 30); add(p, PINK, part === 2 && p[1] > 32) }
    })
    for (let i = 1; i <= 30; i++) add(bezier(EXIT, i / 30), CYAN)
    uRest = u
    add(TIP, CYAN)
    uTip = u
    tip = place(TIP)
    rest = {
      cx: markX - (box.left - frame.left + LOGO_START[0] * scale - W / 2),
      cy: -(box.top - frame.top + LOGO_START[1] * scale - H / 2),
      f: 1, rx: 0, rz: 0, ox: 0, oy: 0,
    }

    introH = Math.min(peakH, (H / 2 - rest.cy) * 0.78)

    const first = tip.x + W * 0.95
    passes = [first, ...laps.map((_, i) => first + (i + 1) * lap)]
    let x = passes.at(-1)! + Math.max(W * 0.95, 720)
    route = []
    nodes.forEach((n) => {
      n.w = n.el.offsetWidth
      n.h = n.el.offsetHeight
      n.x = x
      n.ports = [...n.el.querySelectorAll<HTMLElement>('[data-port]')].map((p) => n.y - n.h / 2 + p.offsetTop + p.offsetHeight / 2)
      route.push({ x, y: n.y }, { x: x + n.w, y: n.y })
      x += n.w + GAP
    })
    route[3].y = nodes[1].ports[1]
    route[4].y = nodes[2].ports[1]

    laps.forEach((entry, i) => {
      entry.el.style.fontSize = `${digit}px`
      // Anton's baseline is 0.924em down a line-height of 1, so the digits stand on the line.
      entry.el.style.transform = `translate(${passes[i] + lap / 2 - digit * 1.125}px, ${-digit * 0.924 - thin}px)`
    })

    // Shrinks and moves a camera so these cards stay clear of the words under them, which wrap to
    // more lines on some phones than others. Stops above where `mask` starts to fade the cards.
    const fitAbove = (words: number[], camera: Camera, corners: (Point & { z: number })[]) => {
      if (!narrow) return camera
      const top = H * 0.1, bottom = Math.min(H * 0.61, ...words.map((i) => notes[i].offsetTop - Math.max(32, H * 0.055)))
      const fitted = { ...camera }
      // Perspective makes the size on screen not quite proportional to `f`, so it takes a few goes.
      for (let i = 0; i < 5; i++) {
        const ys = corners.map((p) => project(p, p.z, fitted).y)
        const low = Math.min(...ys), high = Math.max(...ys)
        fitted.f *= Math.min(1, (bottom - top) / (high - low))
        fitted.oy += (top + bottom - low - high) / 2
      }
      return fitted
    }
    const cornersOf = (x: number, y: number, w: number, h: number, z = THICKNESS, scale = 1) =>
      [-1, 1].flatMap((i) => [-1, 1].map((j) => ({ x: x + w / 2 + (i * w * scale) / 2, y: y + (j * h * scale) / 2, z })))

    const rad = Math.PI / 180
    travel = H * 0.85
    stops = []
    const stop = (camera: Camera, u: number, go = travel, dwell = H * 0.75) => {
      const before = stops.at(-1)
      stops.push({ camera, u, travel: go, dwell, at: before ? before.at + before.travel + before.dwell : lapScroll })
    }
    uLaps = xToU(passes.at(-1)! + W * 0.5)
    lapScroll = (uLaps - uRest) / 1.7
    nodes.forEach((n, i) => {
      const f = narrow ? Math.min((W * 0.74) / n.w, (H * 0.44) / n.h) : Math.min((W * 0.4) / n.w, (H * 0.72) / n.h)
      stop(fitAbove([i + 1], {
        cx: n.x + n.w / 2, cy: n.y, f, rx: (narrow ? 26 : 30) * rad, rz: (narrow ? -9 : -13) * rad,
        ox: narrow ? 0 : W * 0.2, oy: narrow ? -H * 0.17 : 0,
      }, cornersOf(n.x, n.y, n.w, n.h)), xToU(n.x + n.w + (i === nodes.length - 1 ? 0 : 60)))
    })
    const lastNode = nodes[nodes.length - 1], span = lastNode.x + lastNode.w - nodes[0].x
    // Room for each card as it's raised for its turn, and enough scrolling to watch the whole run.
    stop(fitAbove([NOTE_STOPS.indexOf(OVERVIEW)], {
      cx: nodes[0].x + span / 2, cy: 0, f: narrow ? (H * 0.52) / span : (W * 0.84) / span,
      rx: (narrow ? 14 : 30) * rad, rz: (narrow ? -68 : -9) * rad, ox: 0, oy: narrow ? -H * 0.155 : -H * 0.07,
    }, nodes.flatMap((n) => cornersOf(n.x, n.y, n.w, n.h, THICKNESS + RAISED, 1 + raisedScale()))), xToU(lastNode.x + lastNode.w), travel, H * 2.6)

    finish = lastNode.x + lastNode.w + Math.max(W * 1.1, 760)
    stop(follow(finish + W * 0.35), xToU(finish + W * 0.35), H * 0.7, 0)

    // The line runs in level with the screen's top edge and becomes its keyline.
    screen.x = finish + W
    screen.w = screen.el.offsetWidth
    screen.h = screen.el.offsetHeight
    screen.el.style.transform = `translate(${screen.x}px, -2px)`
    const watch = fitAbove([NOTE_STOPS.indexOf(SCREEN), NOTE_STOPS.indexOf(THEMES)], {
      cx: screen.x + screen.w / 2, cy: screen.h / 2,
      f: narrow ? Math.min((W * 0.9) / screen.w, (H * 0.53) / screen.h) : Math.min((W * 0.53) / screen.w, (H * 0.74) / screen.h),
      rx: 9 * rad, rz: (narrow ? -1.5 : -3) * rad, ox: narrow ? 0 : W * 0.205, oy: narrow ? -H * 0.14 : 0,
    }, cornersOf(screen.x, screen.h / 2, screen.w, screen.h))
    stop(watch, xToU(screen.x), H * 0.65, H * 2.4)
    stop({ ...watch, rx: 6 * rad, rz: (narrow ? 1 : 2) * rad }, xToU(screen.x), H * 0.5, H * 1.9)
    const end = stops[THEMES]
    total = end.at + end.travel + end.dwell
    track.style.height = `${total + FULL}px`

    const dpr = Math.min(devicePixelRatio, 2)
    ;[ground, line].forEach((c) => { c.width = W * dpr; c.height = FULL * dpr })
    ;[g, l].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0))
  }

  const raisedScale = () => (narrow ? 0.35 : 0.2)

  const follow = (x: number, lead = narrow ? 0.44 : 0.38): Camera => ({ cx: x - W * lead, cy: H * -0.12, f: 1, rx: 0, rz: 0, ox: 0, oy: 0 })

  const xToU = (x: number) => uTip + x - tip.x

  function wireY(points: Point[], x: number) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      if (x <= b.x) return mix(a.y, b.y, smooth((x - a.x) / (b.x - a.x)))
    }
    return points[points.length - 1].y
  }

  function trace(x: number, shift = 0, part = 1) {
    let y = 0
    for (const p of [0, ...passes]) if (Math.abs(x - p - shift) < peakW * 8) y -= peak(x - p - shift, (p ? peakH : introH) * part)
    return y
  }

  function pointAt(u: number): Point {
    if (u <= uMark) return { x: u, y: trace(u) }
    if (u < uTip) {
      const i = mark.findIndex((m) => m.u >= u), b = mark[i], a = mark[Math.max(0, i - 1)]
      const t = b.u === a.u ? 0 : (u - a.u) / (b.u - a.u)
      return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) }
    }
    const x = tip.x + u - uTip
    const last = route[route.length - 1]
    if (x > last.x) return { x, y: mix(last.y, 0, smooth((x - last.x) / 300)) - peak(x - finish) }
    if (x >= route[0].x) return { x, y: wireY(route, x) }
    // Leaves the logo the way the dot was heading, then settles onto the laps' level.
    const run = 90 * k, t = clamp((x - tip.x) / run)
    const settle = tip.y * (2 * t ** 3 - 3 * t * t + 1) - 0.78 * run * (t ** 3 - 2 * t * t + t)
    return { x, y: settle + trace(x) }
  }

  function project(p: Point, z: number, c: Camera) {
    const x0 = p.x - c.cx, y0 = p.y - c.cy
    const x1 = x0 * Math.cos(c.rz) - y0 * Math.sin(c.rz)
    const y1 = x0 * Math.sin(c.rz) + y0 * Math.cos(c.rz)
    const y2 = y1 * Math.cos(c.rx) - z * Math.sin(c.rx)
    const z2 = y1 * Math.sin(c.rx) + z * Math.cos(c.rx) + PERSPECTIVE - PERSPECTIVE / c.f
    const scale = PERSPECTIVE / Math.max(PERSPECTIVE - z2, 80)
    return { x: W / 2 + c.ox + x1 * scale, y: H / 2 + c.oy + y2 * scale, scale }
  }

  // Short segments of their own width, so the line thins with distance; one stroke can't.
  function strokeLine(from: number, to: number, at: (u: number) => Point, z: number, c: Camera, width: (u: number) => number, colour: (u: number) => string) {
    l.lineCap = 'round'
    let prev = project(at(from), z, c)
    for (let u = from; u < to;) {
      const x = at(u).x
      const steep = (u > uMark - 20 && u < uTip + 90 * k) || [0, ...passes, finish].some((p) => Math.abs(x - p) < peakW * 4)
      u = Math.min(to, u + (steep ? 2 : 9))
      const p = project(at(u), z, c)
      if (Math.max(p.x, prev.x) > -40 && Math.min(p.x, prev.x) < W + 40) {
        l.strokeStyle = colour(u)
        l.lineWidth = Math.max(1, width(u) * p.scale)
        l.beginPath()
        l.moveTo(prev.x, prev.y)
        l.lineTo(p.x, p.y)
        l.stroke()
      }
      prev = p
    }
    return prev
  }

  function fillPeak(at: number, upTo: number, h: number, w: number, base: number, c: Camera, style: string | CanvasGradient) {
    const reach = Math.min(w * 5, W * 1.6), right = Math.min(at + reach, upTo)
    if (right <= at - reach) return
    g.fillStyle = style
    g.beginPath()
    for (let x = at - reach; ; x = Math.min(right, x + Math.max(1.5, w / 20))) {
      const p = project({ x, y: base - peak(x - at, h, w) }, 0, c)
      g.lineTo(p.x, p.y)
      if (x === right) break
    }
    ;[right, at - reach].forEach((x) => { const p = project({ x, y: base }, 0, c); g.lineTo(p.x, p.y) })
    g.fill()
  }

  // Drops a card or flag into place once `goal` is 1, and lifts it off at 0. Says if it is moving.
  function spring(s: { landed: number; speed: number }, goal: number, dt: number) {
    s.speed += ((goal - s.landed) * 170 - s.speed * 22) * dt
    s.landed += s.speed * dt
    if (Math.abs(goal - s.landed) >= 0.001 || Math.abs(s.speed) >= 0.01) return true
    s.landed = goal
    s.speed = 0
    return false
  }

  function drawGround(camera: Camera, headX: number, floods: number[], colour: Colour, echo: number, flat: number) {
    // Each ground is lit from the top left, so a flood arrives with its own light.
    const grounds = [[INK, [0, 0, 0]], [AMBER, [244, 110, 40]], [RASPBERRY, [90, 0, 80]], [TEAL, [0, 50, 85]]].map(([base, shade]) => {
      const fill = g.createLinearGradient(0, 0, W * 0.6, H)
      fill.addColorStop(0, rgba(blend(base, [255, 255, 255], 0.03)))
      fill.addColorStop(1, rgba(blend(base, shade, 0.3)))
      return fill
    })
    const done = floods.filter((f) => f === 1).length
    g.fillStyle = grounds[done]
    g.fillRect(0, 0, W, FULL)

    const top = project({ x: 0, y: headX < tip.x ? -introH : -peakH }, 0, camera).y, foot = project({ x: 0, y: 0 }, 0, camera).y
    if (flat > 0 && done < 2) {
      ;[0, ...passes].forEach((p, i) => {
        const fade = g.createLinearGradient(0, top, 0, foot)
        const tint = i < 2 ? AMBER : RASPBERRY
        fade.addColorStop(0, rgba(tint, 0.95))
        fade.addColorStop(1, rgba(tint, 0.05))
        if (i > 0 || intro < 1) fillPeak(p, headX, p ? peakH : introH, peakW, 0, camera, fade)
      })
    }
    floods.forEach((f, i) => {
      if (f <= 0 || f >= 1 || i < done) return
      const at = [passes[0], passes.at(-1)!, finish][i]
      fillPeak(at, Infinity, peakH * (1 + f * f * 9), peakW * (1 + f * f * 130), f * H * 1.4, camera, grounds[i + 1])
    })

    if (done === 2 && headX > finish - W) {
      const fade = g.createLinearGradient(0, top, 0, foot)
      fade.addColorStop(0, rgba(TEAL, 0.95))
      fade.addColorStop(1, rgba(TEAL, 0.05))
      fillPeak(finish, headX, peakH, peakW, 0, camera, fade)
    }
    if (flat <= 0) return

    // Time marks, every five seconds of the race.
    if (floods[0] > 0) {
      const ends = [FIRST_PASS]
      laps.forEach((entry) => ends.push(ends.at(-1)! + entry.seconds))
      g.font = "500 15px 'Barlow Semi Condensed', sans-serif"
      g.lineWidth = 1
      const strength = floods[0] * flat
      for (let t = 0; t <= ends.at(-1)!; t += 5) {
        const i = clamp(ends.findIndex((e) => e >= t), 1, laps.length)
        const x = passes[i] - ((ends[i] - t) / laps[i - 1].seconds) * lap
        const at = project({ x, y: 0 }, 0, camera).x
        if (at < -60 || at > W + 10 || x > headX) continue
        g.strokeStyle = rgba(colour, (t % 10 ? 0.1 : 0.24) * strength)
        g.beginPath()
        g.moveTo(at, 0)
        g.lineTo(at, foot)
        g.stroke()
        if (t % 10) continue
        g.fillStyle = rgba(colour, 0.75 * strength)
        g.fillText(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`, at + 7, foot + 24)
      }
    }

    // The rest of the field: fainter signals behind, each a little ahead or behind.
    if (echo <= 0) return
    const left = camera.cx - W / 2, right = Math.min(headX, camera.cx + W / 2)
    ;[0.09, -0.07, 0.16, 0.05, -0.13, 0.2].forEach((shift, i) => {
      const rise = (i + 1) * H * 0.042, part = 0.8 - i * 0.09
      g.strokeStyle = rgba(colour, (0.42 - i * 0.05) * echo * flat)
      g.lineWidth = 1.3
      g.beginPath()
      for (let x = Math.max(left, lineStart + i * 40); x <= right; x += 3) {
        const p = project({ x, y: trace(x, shift * lap, part) - rise }, 0, camera)
        g.lineTo(p.x, p.y)
      }
      g.stroke()
    })
  }

  function render(now: number) {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    const target = clamp(scrollY - track.offsetTop, 0, total)
    if (intro < 1) intro = target > 4 ? 1 : Math.min(1, intro + dt / INTRO_SECONDS)
    scroll = mix(target, clamp(scroll, target - H * 2, target + H * 2), Math.exp(-dt * 10))
    if (Math.abs(target - scroll) < 0.3) scroll = target
    let moving = scroll !== target || intro < 1

    // Where the head is, and the camera: the opening, then the laps, then card by card.
    const flown = 1 - (1 - clamp((intro - 0.08) / 0.84)) ** 1.5
    let head = mix(lineStart, uRest, flown)
    let camera: Camera
    let past = -1
    if (scroll <= lapScroll) {
      if (scroll > 0) head = mix(uRest, uLaps, scroll / lapScroll)
      const x = pointAt(head).x
      if (intro < 1) {
        const lead = mix(0.54, 0.38, smooth((head - lineStart) / W))
        camera = mixCamera({ ...follow(x, lead), cy: rest.cy }, rest, smooth((intro - 0.42) / 0.44))
      } else camera = mixCamera(rest, follow(x), smooth((head - uRest) / (W * 0.8)))
    } else {
      const i = stops.findLastIndex((s) => scroll > s.at), to = stops[i], from = stops[i - 1]
      const t = clamp((scroll - to.at) / to.travel)
      past = i
      // Into and out of the finishing pass the line keeps running, rather than easing at each end.
      head = mix(from ? from.u : uLaps, to.u, i === FINISH ? t * t * (2 - t) : i === SCREEN ? 1 - (1 - t) ** 1.6 : smooth(t * 1.2))
      camera = mixCamera(from ? from.camera : follow(pointAt(uLaps).x), to.camera, smooth(i === FINISH ? t * 1.5 : t))
      if (i > 0 && i < OVERVIEW) camera.f *= 1 - 0.28 * Math.sin(Math.PI * smooth(t))
    }
    const headAt = pointAt(head)
    const flat = 1 - clamp((scroll - lapScroll) / (travel * 0.35))
    const floods = [passes[0], passes.at(-1)!, finish].map((p, i) => clamp((headAt.x - p) / (W * [0.55, 0.72, 0.6][i])))
    if (scroll > lapScroll + travel * 0.5) floods[1] = 1
    // The line changes colour once the flood is behind most of it.
    const turned = floods.map((f) => smooth((f - 0.3) / 0.35))
    const lineColour = blend(blend(PAPER, INK, turned[0]), PAPER, turned[1])

    const arrived = intro > 0.9
    track.classList.toggle('arrived', arrived)
    track.classList.toggle('past-hero', headAt.x > passes[0])
    track.classList.toggle('past-end', scrollY - track.offsetTop > total + 4)
    track.classList.toggle('on-amber', floods[0] > 0.6 && floods[1] < 0.4)

    const css = `translateZ(${PERSPECTIVE - PERSPECTIVE / camera.f}px) rotateX(${camera.rx}rad) rotateZ(${camera.rz}rad) translate3d(${-camera.cx}px, ${-camera.cy}px, 0)`
    scenes.forEach((s) => {
      s.style.transform = css
      s.style.left = `${W / 2 + camera.ox}px`
      s.style.top = `${H / 2 + camera.oy}px`
      s.parentElement!.style.perspectiveOrigin = `${W / 2 + camera.ox}px ${H / 2 + camera.oy}px`
    })
    hero.style.transform = `translate(${rest.cx - camera.cx}px, ${rest.cy - camera.cy}px)`
    hero.style.visibility = scroll > lapScroll * 0.6 ? 'hidden' : ''

    const echo = scroll > 0 ? smooth((headAt.x - passes[0]) / (W * 0.3)) : 1 - smooth((intro - 0.5) / 0.25)
    drawGround(camera, headAt.x, floods, lineColour, echo, flat)

    laps.forEach((entry, i) => {
      const done = clamp((headAt.x - passes[i]) / lap)
      const text = (entry.seconds * done).toFixed(2).padStart(5, '0')
      entry.cells.forEach((cell, j) => { if (cell.textContent !== text[j]) cell.textContent = text[j] })
      entry.digits.style.transform = `translateY(${(1 - smooth(((headAt.x - passes[i]) / lap - (i ? 0 : 0.42)) * 5)) * 100}%)`
    })
    lapList.style.opacity = String(flat)

    flags.forEach((f, i) => {
      const at = passes[i + 1]
      if (spring(f, headAt.x > at + peakW ? 1 : 0, dt)) moving = true
      f.el.style.opacity = String(clamp(f.landed * 3) * flat)
      f.el.style.transform = `translate(${at}px, ${-peakH - 12 - (1 - f.landed) * 40}px) translate(-50%, -100%)`
    })

    // The cards empty as the view draws back from them. Once it has settled, the dry run plays by
    // itself, and scrolling hurries it on, so nobody scrolls past before the winner.
    const overview = stops[OVERVIEW]
    const back = (scroll - overview.at) / overview.travel
    const hurried = clamp((scroll - overview.at - overview.travel) / (overview.dwell * DRY_RUN_SCROLL)) * DRY_RUN_SECONDS
    if (back < 0.95) dryTime = 0
    else dryTime = Math.min(DRY_RUN_SECONDS, Math.max(dryTime + dt, hurried))
    const playing = dryTime > 0 && dryTime < DRY_RUN_SECONDS
    if (playing) moving = true
    dry.show(back < 0.3 ? undefined : dryTime)

    const anyTurn = nodes.some((_, i) => dry.hasTurn(dryTime, i))
    nodes.forEach((n, i) => {
      if (spring(n, headAt.x > n.x - 80 ? 1 : 0, dt)) moving = true
      const turn = playing && dry.hasTurn(dryTime, i)
      if (spring(n.raised, turn ? 1 : 0, dt)) moving = true
      const dim = anyTurn && playing && !turn ? 0.5 : 0
      n.dim = Math.abs(dim - n.dim) < 0.005 ? dim : mix(dim, n.dim, Math.exp(-dt * 9))
      if (n.dim !== dim) moving = true
      n.el.style.setProperty('--dim', String(n.dim))
      n.el.style.setProperty('--raised', `${n.raised.landed * RAISED}px`)
      const up = 1 - n.landed
      n.el.style.opacity = String(clamp(n.landed * 2.5))
      n.el.style.transform = `translate3d(${n.x}px, ${n.y - n.h / 2}px, ${up * 260 + n.raised.landed * RAISED}px) rotateX(${up * 30}deg) rotateY(${up * -18}deg) scale(${1 + n.raised.landed * raisedScale()})`
    })
    let covered = 0, noted = -1
    notes.forEach((note, i) => {
      const own = stops[NOTE_STOPS[i]]
      const from = own ? own.at + own.travel * 0.72 : lapScroll * 0.42
      const to = own ? own.at + own.travel + own.dwell : lapScroll * 0.85
      const end = i === notes.length - 1 ? 0 : smooth((scroll - to) / (travel * 0.22))
      const shown = smooth((scroll - from) / (travel * 0.28)) * (1 - end)
      note.style.opacity = String(shown)
      note.style.pointerEvents = shown > 0.5 ? 'auto' : ''
      const beside = i > 0 && NOTE_STOPS[i] !== OVERVIEW
      if ((beside || (narrow && i)) && shown > covered) { covered = shown; noted = NOTE_STOPS[i] }
      const lift = beside && !narrow ? -50 : 0
      note.style.transform = `translateY(calc(${lift}% + ${(1 - shown) * (end ? -30 : 30)}px))`
    })

    // The line would cross the words as one of the broadcast's notes gives way to the other.
    if (past >= THEMES) covered = 1
    // On the way to the overview every card is wanted again.
    nodes.forEach((n, i) => { if (noted < OVERVIEW && i < noted) n.el.style.opacity = String(1 - clamp(covered * 3)) })

    // The line draws the screen's keyline, and the race runs on while the scene changes its theme.
    const onAir = stops[SCREEN], styled = stops[THEMES]
    const aired = scroll - onAir.at - onAir.travel * 0.96
    const drawn = clamp(aired / (H * 0.58))
    const start = H * 0.7, flag = styled.at + styled.travel + styled.dwell * 0.9 - onAir.at - onAir.travel * 0.96
    screen.el.style.visibility = past >= SCREEN ? 'visible' : 'hidden'
    screen.el.style.setProperty('--solid', String(smooth((drawn - 0.4) / 0.6)))
    if (past >= SCREEN) {
      broadcast.frame(drawn)
      broadcast.race(mix(-3, RACE_SECONDS, clamp((aired - start) / (flag - start))))
      const look = (scroll - styled.at) / (styled.travel + styled.dwell)
      broadcast.theme(look < 0.12 ? 'navy' : look < 0.55 ? 'green' : 'light')
    }

    // The line fades out where a note's words are, and so does a card on its way past.
    const clearing = `rgba(0,0,0,${1 - covered})`
    const mask = !covered ? 'none' : narrow
      ? `linear-gradient(#000 ${H * 0.62}px, ${clearing} ${H * 0.68}px)`
      : `linear-gradient(to right, ${clearing} 37%, #000 43%)`
    ;[line, scenes[1].parentElement!].forEach((el) => { el.style.maskImage = mask })

    l.clearRect(0, 0, W, FULL)
    const z = (1 - flat) * (THICKNESS / 2)
    const swell = smooth((intro - 0.66) / 0.24)
    const markWidth = mix(thin, 7 * k, swell)
    const tail = Math.max(mix(lineStart, uMark, smooth((intro - 0.66) / 0.26)), head - Math.max(W * 4, 0) - (scroll > lapScroll ? 6000 : 0))
    const width = (u: number) => {
      if (u < uMark) return mix(thin, markWidth, smooth((u - uMark + 40 * k) / (40 * k)))
      return u < uTip ? markWidth : mix(markWidth, thin, smooth((u - uTip) / (30 * k)))
    }
    const colour = (u: number) => {
      if (u < uMark) return rgba(AMBER)
      if (u < uTip) return rgba(mark.find((m) => m.u >= u)!.colour)
      const joining = smooth((tip.x + u - uTip - screen.x + 420) / 400)
      return rgba(blend(blend(blend(CYAN, INK, turned[0]), PAPER, turned[1]), AMBER, joining))
    }
    if (playing) dry.rings(dryTime).forEach(({ card, win, age }) => {
      const n = nodes[card], radius = n.w * 0.45 + age * (win ? 1500 : 520)
      l.beginPath()
      for (let i = 0; i <= 72; i++) {
        const turn = (i / 72) * Math.PI * 2
        const p = project({ x: n.x + n.w / 2 + Math.cos(turn) * radius, y: n.y + Math.sin(turn) * radius }, 0, camera)
        l.lineTo(p.x, p.y)
      }
      l.strokeStyle = rgba(win ? AMBER : PAPER, (win ? 1 : 0.75) * (1 - age))
      l.lineWidth = win ? 6 : 2.5
      l.stroke()
    })
    const main = (from: number, to: number) => strokeLine(from, to, pointAt, z, camera, width, colour)
    const uLoop = mark[40].u
    let end = main(tail, Math.min(head, uLoop))
    if (head > uLoop) {
      if (tail < uTip) {
        // The logo's loop passes over its climb, which is cut there as in brand/build.js.
        l.globalCompositeOperation = 'destination-out'
        l.lineCap = 'butt'
        l.lineWidth = markWidth * (12 / 7)
        l.beginPath()
        mark.filter((m) => m.erase && m.u <= head).forEach((m) => { const p = project(m, z, camera); l.lineTo(p.x, p.y) })
        l.stroke()
        l.globalCompositeOperation = 'source-over'
      }
      end = main(Math.max(tail, uLoop), head)
    }
    const a = nodes[1], b = nodes[2]
    ;[0, 2].forEach((i) => {
      const from = xToU(a.x + a.w)
      if (head <= from) return
      const wire = [{ x: a.x + a.w, y: a.ports[i] }, { x: b.x, y: b.ports[i] }]
      strokeLine(from, Math.min(head, xToU(b.x)), (u) => { const x = tip.x + u - uTip; return { x, y: wireY(wire, x) } }, z, camera, width, colour)
    })

    // At rest the dot stands clear of the logo's last stroke; it closes up as the line moves on.
    const clear = smooth((head - uRest + 16 * k) / (16 * k)) * (1 - smooth((head - uRest) / (30 * k)))
    const gap = uTip - uRest
    const dot = clear > 0 ? project(pointAt(Math.max(head, head + gap * clear)), z, camera) : end
    const size = mix(thin * 1.7, 4.6 * k, swell * (1 - smooth((head - uTip) / (40 * k))))
    l.fillStyle = rgba(blend(PAPER, AMBER, floods[1]))
    l.beginPath()
    l.arc(dot.x, dot.y, size * dot.scale, 0, Math.PI * 2)
    if (!drawn) l.fill()

    if (moving) requestAnimationFrame(render)
    else running = false
  }

  function wake() {
    if (running) return
    running = true
    last = performance.now()
    requestAnimationFrame(render)
  }

  // Its words would jump as the fonts arrive, so they wait; a slow font can only hold things up so long.
  hero.style.visibility = 'hidden'
  Promise.race([document.fonts.ready, new Promise((go) => setTimeout(go, 2500))]).then(() => {
    measure()
    wake()
    addEventListener('scroll', wake, { passive: true })
    addEventListener('resize', () => {
      // A phone's address bar sliding away is a resize too, and changes nothing here.
      if (innerWidth === W && hero.clientHeight === H && stage.clientHeight === FULL) return
      measure()
      wake()
    })
    document.fonts.ready.then(() => { measure(); wake() })
    // Tabbing to a link in a note that isn't showing goes to that note.
    notes.forEach((note, i) => note.addEventListener('focusin', () => {
      if (Number(note.style.opacity) > 0.9) return
      const own = stops[NOTE_STOPS[i]]
      scrollTo(0, track.offsetTop + (own ? own.at + own.travel + own.dwell * 0.2 : lapScroll * 0.65))
    }))
  })
}
