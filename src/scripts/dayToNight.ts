const clamp = (v: number) => Math.min(1, Math.max(0, v))

// Turns the home page's course from day to night as it is scrolled past, `course` being Track.astro's outer element. The line
// is flown as the course comes in; the night follows the scrolling, so its edge moves with the page; then it stays a while.
export function startDayToNight(course: HTMLElement) {
  course.classList.add('live')
  const parts = [...course.querySelectorAll<HTMLElement>('[data-part]')]
  // In screens scrolled since the course filled the screen.
  const FLOWN_BY = 0.7, NIGHT_FROM = 0.95

  const draw = () => {
    const past = (scrollY - course.offsetTop) / innerHeight
    course.style.setProperty('--flown', String(clamp((past + 0.6) / (FLOWN_BY + 0.6))))
    course.style.setProperty('--night', String(clamp(past - NIGHT_FROM)))
  }
  let waiting = false
  const drawSoon = () => {
    if (waiting) return
    waiting = true
    requestAnimationFrame(() => { waiting = false; draw() })
  }
  addEventListener('scroll', drawSoon, { passive: true })
  addEventListener('resize', drawSoon)
  draw()

  // Tabbing to a link in the half that is covered goes to that half.
  parts.forEach((part, i) => part.addEventListener('focusin', () => {
    const night = Number(course.style.getPropertyValue('--night'))
    if (i ? night < 0.95 : night > 0.05) scrollTo(0, course.offsetTop + innerHeight * (i ? NIGHT_FROM + 1.1 : FLOWN_BY))
  }))
}
