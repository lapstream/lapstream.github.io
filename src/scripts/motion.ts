import { startDayToNight } from './dayToNight'
import { startOneLine } from './oneLine'

// Starts the home page's animation, unless the visitor's system asks for less motion, and lets them
// change that here. The page's inline script has already decided, and left `moves` on <html>.
const root = document.documentElement
const track = document.querySelector<HTMLElement>('[data-one-line]')!
const course = document.querySelector<HTMLElement>('[data-course]')!
const play = document.querySelector<HTMLButtonElement>('[data-play]')!
const toggle = document.querySelector<HTMLButtonElement>('[data-motion-switch]')!

const remember = (choice: 'on' | 'off') => {
  try { localStorage.setItem('animation', choice) } catch { /* Storage can be blocked; the choice then lasts for this visit. */ }
}

function show() {
  const moving = root.classList.contains('moves')
  play.hidden = moving
  toggle.hidden = false
  toggle.textContent = moving ? 'Turn the animation off' : 'Turn the animation on'
  if (!moving) return
  startOneLine(track)
  startDayToNight(course)
}

function turnOn() {
  remember('on')
  root.classList.add('moves')
  scrollTo(0, 0)
  document.getElementById('main')!.focus({ preventScroll: true })
  show()
}

play.addEventListener('click', turnOn)
toggle.addEventListener('click', () => {
  if (!root.classList.contains('moves')) return turnOn()
  remember('off')
  // The script moves much of the page about, so a fresh copy is the simplest way back.
  scrollTo(0, 0)
  location.reload()
})
show()
