import type { Point } from './game'

export function createPinch() {
  let closed = false
  let triggered = false

  return {
    sample(points: Point[], aspect: number) {
      const distance = (a: Point, b: Point) => Math.hypot((a.x - b.x) * aspect, a.y - b.y)
      const palm = distance(points[0], points[9])
      if (palm < 0.02) return
      const ratio = distance(points[4], points[8]) / palm
      if (ratio < 0.32 && !closed) {
        closed = true
        triggered = true
      } else if (ratio > 0.53) {
        closed = false
      }
    },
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
