// The motion test's engine. One line runs through one flat world, x along it and y down: in from
// the right, round the logo, over the laps, and on as the wires between the format's cards. `u` is
// a distance along that line, and scrolling moves its head. A camera drives both the CSS 3D cards
// and the canvas line, so `project` must stay in step with the transform `render` puts on the scenes.

const PERSPECTIVE = 1400
const THICKNESS = 22
const INK = [14, 17, 22]
const PAPER = [242, 244, 247]
const AMBER = [255, 181, 71]
const PINK = [255, 92, 168]
const RASPBERRY = [196, 36, 111]
const CYAN = [53, 208, 229]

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

type Colour = number[]
type Point = { x: number; y: number }
type Camera = { cx: number; cy: number; f: number; rx: number; rz: number; ox: number; oy: number }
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
    el, x: 0, y: NODE_Y[i], w: 0, h: 0, ports: [] as number[], landed: 0, speed: 0,
  }))
  scenes[0].append(lapList, ...flags.map((f) => f.el))
  scenes[1].append(...nodes.map((n) => n.el))
  track.classList.add('live')

  let W = 0, H = 0, narrow = false
  let lap = 0, peakH = 0, introH = 0, peakW = 0, thin = 0, digit = 0
  let k = 0, lineStart = 0, markX = 0, uMark = 0, uRest = 0, uTip = 0, tip: Point = { x: 0, y: 0 }
  let mark: Mark[] = []
  let passes: number[] = []
  let route: Point[] = []
  let rest: Camera, stops: Camera[] = [], stopU: number[] = []
  let lapScroll = 0, travel = 0, dwell = 0, total = 0, uLaps = 0
  let scroll = 0, intro = 0, last = 0, running = false

  const peak = (d: number, h = peakH, w = peakW) =>
    h * (0.9 * Math.exp(-((d / w) ** 2)) + 0.1 * Math.exp(-((d / (w * 3)) ** 2)))

  function measure() {
    W = innerWidth
    H = stage.clientHeight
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

    const rad = Math.PI / 180
    stops = nodes.map((n) => {
      const f = narrow ? Math.min((W * 0.74) / n.w, (H * 0.44) / n.h) : Math.min((W * 0.4) / n.w, (H * 0.72) / n.h)
      return {
        cx: n.x + n.w / 2, cy: n.y, f, rx: (narrow ? 26 : 30) * rad, rz: (narrow ? -9 : -13) * rad,
        ox: narrow ? 0 : W * 0.2, oy: narrow ? -H * 0.17 : 0,
      }
    })
    const lastNode = nodes[nodes.length - 1], span = lastNode.x + lastNode.w - nodes[0].x
    stops.push({
      cx: nodes[0].x + span / 2, cy: 0, f: narrow ? (H * 0.55) / span : (W * 0.84) / span,
      rx: (narrow ? 14 : 30) * rad, rz: (narrow ? -68 : -9) * rad, ox: 0, oy: narrow ? -H * 0.14 : -H * 0.07,
    })
    uLaps = xToU(passes.at(-1)! + W * 0.5)
    stopU = nodes.map((n, i) => xToU(n.x + n.w + (i === nodes.length - 1 ? 0 : 60)))
    stopU.push(xToU(lastNode.x + lastNode.w))

    lapScroll = (uLaps - uRest) / 1.7
    travel = H * 0.85
    dwell = H * 0.75
    total = lapScroll + stops.length * (travel + dwell)
    track.style.height = `${total + H}px`

    const dpr = Math.min(devicePixelRatio, 2)
    ;[ground, line].forEach((c) => { c.width = W * dpr; c.height = H * dpr })
    ;[g, l].forEach((c) => c.setTransform(dpr, 0, 0, dpr, 0, 0))
  }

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
      const steep = (u > uMark - 20 && u < uTip + 90 * k) || [0, ...passes].some((p) => Math.abs(x - p) < peakW * 4)
      u = Math.min(to, u + (steep ? 2 : 9))
      const p = project(at(u), z, c)
      l.strokeStyle = colour(u)
      l.lineWidth = Math.max(1, width(u) * p.scale)
      l.beginPath()
      l.moveTo(prev.x, prev.y)
      l.lineTo(p.x, p.y)
      l.stroke()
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
    const grounds = [[INK, [0, 0, 0]], [AMBER, [244, 110, 40]], [RASPBERRY, [90, 0, 80]]].map(([base, shade]) => {
      const fill = g.createLinearGradient(0, 0, W * 0.6, H)
      fill.addColorStop(0, rgba(blend(base, [255, 255, 255], 0.08)))
      fill.addColorStop(1, rgba(blend(base, shade, 0.3)))
      return fill
    })
    const done = floods.filter((f) => f === 1).length
    g.fillStyle = grounds[done]
    g.fillRect(0, 0, W, H)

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
      const at = i === 0 ? passes[0] : passes.at(-1)!
      fillPeak(at, Infinity, peakH * (1 + f * f * 9), peakW * (1 + f * f * 130), f * H * 1.4, camera, grounds[i + 1])
    })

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
    const follow = (x: number, lead: number): Camera => ({ cx: x - W * lead, cy: H * -0.12, f: 1, rx: 0, rz: 0, ox: 0, oy: 0 })
    if (scroll <= lapScroll) {
      if (scroll > 0) head = mix(uRest, uLaps, scroll / lapScroll)
      const x = pointAt(head).x
      if (intro < 1) {
        const lead = mix(0.54, 0.38, smooth((head - lineStart) / W))
        camera = mixCamera({ ...follow(x, lead), cy: rest.cy }, rest, smooth((intro - 0.42) / 0.44))
      } else camera = mixCamera(rest, follow(x, narrow ? 0.44 : 0.38), smooth((head - uRest) / (W * 0.8)))
    } else {
      const at = scroll - lapScroll
      const i = Math.min(stops.length - 1, Math.floor(at / (travel + dwell)))
      const t = clamp((at - i * (travel + dwell)) / travel)
      head = mix(i ? stopU[i - 1] : uLaps, stopU[i], smooth(t * 1.2))
      const from = i ? stops[i - 1] : follow(pointAt(uLaps).x, narrow ? 0.44 : 0.38)
      camera = mixCamera(from, stops[i], smooth(t))
      if (i > 0 && i < stops.length - 1) camera.f *= 1 - 0.28 * Math.sin(Math.PI * smooth(t))
    }
    const headAt = pointAt(head)
    const flat = 1 - clamp((scroll - lapScroll) / (travel * 0.35))
    const floods = [passes[0], passes.at(-1)!].map((p, i) => clamp((headAt.x - p) / (W * (i ? 0.72 : 0.55))))
    if (scroll > lapScroll + travel * 0.5) floods[1] = 1
    // The line changes colour once the flood is behind most of it.
    const turned = floods.map((f) => smooth((f - 0.3) / 0.35))
    const lineColour = blend(blend(PAPER, INK, turned[0]), PAPER, turned[1])

    const arrived = intro > 0.9
    track.classList.toggle('arrived', arrived)
    track.classList.toggle('past-hero', headAt.x > passes[0])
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
    nodes.forEach((n) => {
      if (spring(n, headAt.x > n.x - 80 ? 1 : 0, dt)) moving = true
      const up = 1 - n.landed
      n.el.style.opacity = String(clamp(n.landed * 2.5))
      n.el.style.transform = `translate3d(${n.x}px, ${n.y - n.h / 2}px, ${up * 260}px) rotateX(${up * 30}deg) rotateY(${up * -18}deg)`
    })
    let covered = 0
    notes.forEach((note, i) => {
      const from = i ? lapScroll + (i - 1) * (travel + dwell) + travel * 0.72 : lapScroll * 0.42
      const to = i ? lapScroll + i * (travel + dwell) : lapScroll * 0.85
      const end = i === notes.length - 1 ? 0 : smooth((scroll - to) / (travel * 0.22))
      const shown = smooth((scroll - from) / (travel * 0.28)) * (1 - end)
      note.style.opacity = String(shown)
      if (i > 0 && (narrow || i < notes.length - 1)) covered = Math.max(covered, shown)
      const lift = i > 0 && i < notes.length - 1 && !narrow ? -50 : 0
      note.style.transform = `translateY(calc(${lift}% + ${(1 - shown) * (end ? -30 : 30)}px))`
    })

    // The line and the card just passed fade out where a note's words are.
    const clearing = `rgba(0,0,0,${1 - covered})`
    const mask = !covered ? 'none' : narrow
      ? `linear-gradient(to top, ${clearing} 32%, #000 38%)`
      : `linear-gradient(to right, ${clearing} 40%, #000 48%)`
    ;[line, scenes[1].parentElement!].forEach((el) => { el.style.maskImage = mask })

    l.clearRect(0, 0, W, H)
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
      return rgba(blend(blend(CYAN, INK, turned[0]), PAPER, turned[1]))
    }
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
    l.fill()

    if (moving) requestAnimationFrame(render)
    else running = false
  }

  function wake() {
    if (running) return
    running = true
    last = performance.now()
    requestAnimationFrame(render)
  }

  document.fonts.ready.then(() => {
    measure()
    wake()
    addEventListener('scroll', wake, { passive: true })
    addEventListener('resize', () => { measure(); wake() })
  })
}
