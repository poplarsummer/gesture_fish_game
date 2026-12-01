import type { Point } from './game'

export function createPinch() {
  let closed = false
  let triggered = false

  return {
    sample(points: Point[], aspect: number) {
      const distance = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
      const palm = Math.max(distance(points[0], points[9]), distance(points[5], points[17]))
      if (palm < 0.02) return
      const ratio = distance(points[4], points[8]) / palm
      if (ratio <= 0.43 && !closed) {
        closed = true
        triggered = true
      } else if (ratio >= 0.56) {
        closed = false
      }
    },
    isClosed: () => closed,
    take() {
      const pending = triggered
      triggered = false
      return pending
    },
    reset() {
      closed = false
      triggered = false
    },
  }
}
