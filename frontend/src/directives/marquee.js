// v-marquee: when the element's text is wider than the element, scroll it to
// reveal the end and back again; when it fits, leave it still. Styling lives in
// src/styles/marquee.css. Usage: <span v-marquee>long text</span>
import '@/styles/marquee.css'

// Scroll speed in pixels per second, plus a pause at each end of the cycle.
const SPEED_PX_PER_S = 28
const PAUSE_S = 1.6

function measure(el) {
  const inner = el.firstElementChild
  if (!inner) return
  const overflow = Math.ceil(inner.scrollWidth - el.clientWidth)
  if (overflow > 1) {
    el.classList.add('is-marquee')
    el.style.setProperty('--marquee-distance', `-${overflow}px`)
    el.style.setProperty('--marquee-duration', `${(2 * overflow) / SPEED_PX_PER_S + 2 * PAUSE_S}s`)
  } else {
    el.classList.remove('is-marquee')
    el.style.removeProperty('--marquee-distance')
    el.style.removeProperty('--marquee-duration')
  }
}

function wrap(el) {
  // Move the text into an inner span that can be translated.
  if (el.firstElementChild?.classList.contains('marquee-text')) return
  const inner = document.createElement('span')
  inner.className = 'marquee-text'
  while (el.firstChild) inner.appendChild(el.firstChild)
  el.appendChild(inner)
}

export const vMarquee = {
  mounted(el) {
    el.classList.add('marquee')
    wrap(el)
    el._marqueeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(() => measure(el)) : null
    el._marqueeObserver?.observe(el)
    measure(el)
  },
  updated(el) {
    wrap(el)
    measure(el)
  },
  unmounted(el) {
    el._marqueeObserver?.disconnect()
  },
}
