// Plays the home page's cards through as a dry run does in the app: three rounds of qualifying, then
// MultiGP's 16-pilot bracket, whose final is flown up to three times. That makes 25 races.
// Times are in seconds, and cards are numbered in the order they stand on the page.
const PILOTS = 0, DRAW = 1, QUALIFYING = 2, BRACKET = 3, RESULT = 4

type Race = { name: string; at: number; card: number }
const heats: Race[] = Array.from({ length: 9 }, (_, i) => ({ name: `Heat ${(i % 3) + 1}`, at: 0.8 + i * 0.17, card: QUALIFYING }))
const bracket: Race[] = Array.from({ length: 13 }, (_, i) => ({ name: `R${i + 1}`, at: 2.6 + i * 0.1, card: BRACKET }))
// Slower, so the winner is worth waiting for.
const finals: Race[] = [4.15, 4.5, 4.9].map((at, i) => ({ name: `F${i + 1}`, at, card: BRACKET }))
const races = [...heats, ...bracket, ...finals]
const WON = 5.15

// While each card has the floor.
const TURNS = [[0, 0.45], [0.35, 0.8], [0.75, 2.4], [2.5, 5.05], [WON - 0.1, 6.5]]
const RING_SECONDS = 1.2
const rings = [
  { at: 0, card: PILOTS }, { at: 0.35, card: DRAW }, ...races, { at: WON, card: RESULT },
]
export const DRY_RUN_SECONDS = 7

const part = (t: number, from: number, to: number) => Math.min(1, Math.max(0, (t - from) / (to - from)))

export function dryRun(track: HTMLElement) {
  const $ = (q: string) => track.querySelector<HTMLElement>(q)!
  const raced = $('[data-raced]'), played = $('[data-played]'), latest = $('[data-last]')
  const line = [...track.querySelectorAll<HTMLElement>('.heat')]
  const boxes = [...track.querySelectorAll<SVGElement>('[data-race]')]
  const places = [...track.querySelectorAll<HTMLElement>('.board li')]
  let shown = ''

  return {
    // Without a time, the cards are as they were before the run.
    show(t?: number) {
      const done = t === undefined ? [] : races.filter((race) => race.at <= t)
      const qualified = done.filter((race) => race.card === QUALIFYING).length
      // Places settle from the last upwards, as pilots go out. Nobody has won until the last race.
      const placed = t === undefined || t >= WON ? places.length : Math.floor(part(t, 3, finals[2].at) * (places.length - 1))
      const state = `${t === undefined} ${done.length} ${placed}`
      if (state === shown) return
      shown = state

      raced.textContent = `${t === undefined ? heats.length : qualified} of ${heats.length} raced`
      played.textContent = `${done.length} ${done.length === 1 ? 'race' : 'races'} played`
      latest.textContent = done.length ? `Last: ${done.at(-1)!.name}` : ''
      line.forEach((heat, i) => heat.style.setProperty('--raced', String(Math.floor((qualified + 2 - i) / 3) / 3)))
      boxes.forEach((box) => {
        const last = box.dataset.race === 'F' ? 'F3' : box.dataset.race
        box.classList.toggle('played', done.some((race) => race.name === last))
      })
      places.forEach((place, i) => place.classList.toggle('unplaced', places.length - i > placed))
    },
    hasTurn: (t: number, card: number) => t > 0 && t >= TURNS[card][0] && t < TURNS[card][1],
    // Each race sends a ring out from behind its card, and the win a larger one. `age` runs from 0 to 1.
    rings: (t: number) => rings
      .map(({ at, card }) => ({ card, win: card === RESULT, age: (t - at) / (card === RESULT ? RING_SECONDS * 1.4 : RING_SECONDS) }))
      .filter(({ age }) => age > 0 && age < 1),
  }
}
