// A made-up four-pilot final, and what the overlays would say about it at any moment. The scene is
// drawn from this both when the page is built and as it scrolls.

const LAPS = 3
// How far apart two pilots are when the app's battle bar reads empty.
const BATTLE_SECONDS = 1

export const PILOTS = [
  { name: 'Havoc', code: 'HAV', colour: '#3987e5', holeshot: 4.1, laps: [33.204, 31.048, 30.418], best: 95.112 },
  { name: 'Bandit', code: 'BAN', colour: '#e8703a', holeshot: 3.9, laps: [32.601, 31.702, 31.357], best: 95.48 },
  { name: 'Kestrel', code: 'KES', colour: '#22a878', holeshot: 5.2, laps: [34.112, 32.287, 32.201], best: 98.15 },
  { name: 'Ember', code: 'EMB', colour: '#e0608f', holeshot: 4.9, laps: [33.334, 35.091, 33.975], best: 102.05 },
]

// When each pilot crosses the line: the holeshot, then each lap.
const CROSSINGS = PILOTS.map((p) => p.laps.reduce((times, lap) => [...times, times[times.length - 1] + lap], [p.holeshot]))
export const RACE_SECONDS = Math.max(...CROSSINGS.map((c) => c[LAPS]))

const TRACK = [
  [250, 268], [330, 276], [400, 262], [440, 232], [486, 196], [500, 150], [462, 138], [420, 126], [396, 176], [340, 166],
  [300, 158], [296, 128], [320, 100], [344, 72], [330, 40], [280, 34], [230, 28], [190, 36], [164, 66], [140, 92], [90, 88],
  [56, 120], [20, 156], [18, 214], [62, 242], [110, 268], [190, 262], [250, 268],
]
export const TRACK_PATH = `M${TRACK[0].join(' ')}` + TRACK.slice(1).map((p, i) => `${i % 3 ? ' ' : 'C'}${p.join(' ')}`).join('') + 'Z'

const trackPoints: { x: number; y: number; at: number }[] = []
for (let i = 0; i + 3 < TRACK.length; i += 3) {
  for (let n = i ? 1 : 0; n <= 24; n++) {
    const t = n / 24, s = 1 - t
    const [x, y] = [0, 1].map((k) => s ** 3 * TRACK[i][k] + 3 * s * s * t * TRACK[i + 1][k] + 3 * s * t * t * TRACK[i + 2][k] + t ** 3 * TRACK[i + 3][k])
    const before = trackPoints[trackPoints.length - 1]
    trackPoints.push({ x, y, at: before ? before.at + Math.hypot(x - before.x, y - before.y) : 0 })
  }
}

// The point a share of the way round the track; past 1 is the next lap, and under 0 behind the line.
function onTrack(share: number) {
  const at = (((share % 1) + 1) % 1) * trackPoints[trackPoints.length - 1].at
  const i = Math.max(1, trackPoints.findIndex((p) => p.at >= at))
  const a = trackPoints[i - 1], b = trackPoints[i], t = (at - a.at) / (b.at - a.at)
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
}

// The line as the app's map colours it: pale blue at the start, round to white at the finish.
const PIECE = 4
export const TRACK_PIECES = Array.from({ length: (trackPoints.length - 1) / PIECE }, (_, i) => {
  const share = (i * PIECE) / (trackPoints.length - 1 - PIECE)
  const points = trackPoints.slice(i * PIECE, (i + 1) * PIECE + 1)
  const colour = [163, 184, 208].map((v) => Math.round(v + (255 - v) * share))
  return { d: `M${points.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('L')}`, colour: `rgb(${colour.join(' ')})` }
})

// Where the arrows sit, and which way the track runs there.
export const TRACK_ARROWS = [0.12, 0.37, 0.62, 0.87].map((share) => {
  const at = onTrack(share), next = onTrack(share + 0.004)
  return { ...at, turn: (Math.atan2(next.y - at.y, next.x - at.x) * 180) / Math.PI }
})

const signed = (v: number) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(3)}`

export function raceAt(seconds: number) {
  const flown = PILOTS.map((pilot, i) => {
    const crossed = CROSSINGS[i].filter((c) => c <= seconds).length
    const laps = Math.max(0, crossed - 1)
    const part = crossed && laps < LAPS ? (seconds - CROSSINGS[i][laps]) / pilot.laps[laps] : 0
    return { pilot, i, laps, crossed, progress: laps + part }
  })
  // Level on progress happens before the start, on the grid, and after the finish, by finishing time.
  const order = [...flown].sort((a, b) => b.progress - a.progress || (a.laps === LAPS ? CROSSINGS[a.i][LAPS] - CROSSINGS[b.i][LAPS] : a.i - b.i))

  const racers = flown.map((f) => {
    const place = order.indexOf(f)
    const total = f.pilot.laps.reduce((sum, lap) => sum + lap, 0)
    const grid = f.crossed ? 0 : -0.045 * f.i * (1 - Math.max(0, seconds) / f.pilot.holeshot)
    return {
      ...f.pilot,
      place,
      along: f.progress / LAPS,
      ...onTrack(f.progress + grid),
      home: f.laps === LAPS,
      lastLap: f.laps ? f.pilot.laps[f.laps - 1].toFixed(3) : '–',
      bestThree: f.pilot.best.toFixed(3),
      toBest: f.laps === LAPS ? signed(total - f.pilot.best) : '–',
      faster: f.laps === LAPS && total < f.pilot.best,
    }
  })

  const pairs = order.slice(1).map((behind, n) => {
    const ahead = order[n], line = Math.min(behind.crossed, ahead.crossed) - 1
    return { place: n + 1, ahead: ahead.pilot.name, behind: behind.pilot.name, gap: line < 0 ? Infinity : Math.abs(CROSSINGS[behind.i][line] - CROSSINGS[ahead.i][line]) }
  })
  const battle = pairs.reduce((a, b) => (b.gap < a.gap ? b : a))
  const over = seconds >= RACE_SECONDS
  const clock = Math.floor(Math.min(Math.max(0, seconds), RACE_SECONDS))
  return {
    racers,
    battle: {
      ...battle,
      close: battle.gap === Infinity ? 0 : Math.max(0.06, 1 - battle.gap / BATTLE_SECONDS),
      text: battle.gap === Infinity ? '–' : signed(battle.gap),
    },
    status: seconds < 0 ? 'Staging' : over ? 'Finished' : 'Racing',
    clock: `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, '0')}`,
  }
}
