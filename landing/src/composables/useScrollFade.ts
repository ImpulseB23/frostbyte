import { onMounted, onBeforeUnmount } from 'vue'

/**
 * Adds an `is-visible` class to every element matching `selector` once it
 * intersects the viewport. Used to fade in sections on scroll.
 *
 * Falls back gracefully when IntersectionObserver isn't available: every
 * matching element gets the visible class immediately.
 */
export function useScrollFade(selector: string = '.fade-in') {
  let observer: IntersectionObserver | null = null

  onMounted(() => {
    const elements = document.querySelectorAll<HTMLElement>(selector)

    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((el) => el.classList.add('is-visible'))
      return
    }

    observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer?.unobserve(entry.target)
          }
        })
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
    )

    elements.forEach((el) => observer?.observe(el))
  })

  onBeforeUnmount(() => {
    observer?.disconnect()
    observer = null
  })
}
