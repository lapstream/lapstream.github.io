import { raceAt } from './demoRace'

export type Theme = 'navy' | 'green' | 'light'

// Drives BroadcastScene.astro: how much of its keyline is drawn, the race's clock, and its theme.
export function broadcastScene(box: HTMLElement) {
  const all = <T extends Element = HTMLElement>(q: string) => [...box.querySelectorAll<T>(q)]
  const one = (q: string) => box.querySelector<HTMLElement>(q)!
  const view = one('.view')
  const rect = box.querySelector<SVGRectElement>('.keyline rect')!
  const dot = box.querySelector<SVGCircleElement>('.keyline circle')!
  const markers = all('[data-marker]'), dots = all<SVGGElement>('[data-dot]'), cards = all('[data-pace]')
  const set = (el: HTMLElement, text: string) => { if (el.textContent !== text) el.textContent = text }

  return {
    // The keyline runs clockwise from the top left, where the page's line joins it.
    frame(drawn: number) {
      const w = box.offsetWidth - 4, h = box.offsetHeight - 4
      let at = drawn * 2 * (w + h), x = 0, y = 0
      if (at <= w) x = at
      else if ((at -= w) <= h) { x = w; y = at } else if ((at -= h) <= w) { x = w - at; y = h } else y = h - (at - w)
      rect.style.strokeDashoffset = String(1 - drawn)
      dot.style.display = drawn > 0 && drawn < 1 ? 'block' : 'none'
      dot.setAttribute('cx', String(x + 2))
      dot.setAttribute('cy', String(y + 2))
      view.style.opacity = String(Math.max(0, Math.min(1, (drawn - 0.45) / 0.45)))
      box.toggleAttribute('data-on', drawn > 0.9)
    },
    race(seconds: number) {
      const race = raceAt(seconds)
      race.racers.forEach((r, i) => {
        markers[i].style.left = `${r.along * 100}%`
        dots[i].setAttribute('transform', `translate(${r.x.toFixed(1)} ${r.y.toFixed(1)})`)
        dots[i].style.display = r.home ? 'none' : ''
        const card = cards[i], best = card.querySelector<HTMLElement>('[data-to-best]')!
        card.style.setProperty('--place', String(r.place))
        card.style.setProperty('--column', String(r.place % 2))
        card.style.setProperty('--row', String(Math.floor(r.place / 2)))
        set(card.querySelector<HTMLElement>('[data-place]')!, String(r.place + 1))
        set(card.querySelector<HTMLElement>('[data-last]')!, r.lastLap)
        set(best, r.toBest)
        best.classList.toggle('faster', r.faster)
      })
      set(one('[data-status]'), race.status)
      set(one('[data-clock]'), race.clock)
      set(one('[data-battle-place]'), String(race.battle.place))
      set(one('[data-battle-ahead]'), race.battle.ahead)
      set(one('[data-battle-behind]'), race.battle.behind)
      set(one('[data-battle-gap]'), race.battle.text)
      one('[data-battle-bar]').style.transform = `scaleX(${race.battle.close})`
    },
    theme(name: Theme) { box.dataset.theme = name },
  }
}
