export const goal = 36
export const width = 1000
export const height = 640
export const exit = { x: 938, y: 322, r: 47 }

export type Point = { x: number; y: number }
export type Fish = Point & { r: number; angle: number; color: string }
type WildFish = Fish & { home: Point; phase: number; range: number }
export type Status = 'playing' | 'lost' | 'won'

export function createGame() {
  const wild = (x: number, y: number, r: number, phase: number, range: number, color: string): WildFish =>
    ({ x, y, home: { x, y }, r, phase, range, color, angle: 0 })
  return {
    player: { x: 138, y: 320, r: 18, angle: 0, color: '#ffd476' } satisfies Fish,
    fish: [
      ...[[250, 253], [321, 380], [435, 252], [495, 353], [603, 280], [677, 396], [790, 339], [418, 454], [284, 472]]
        .map(([x, y], i) => wild(x, y, 10 + i % 3, i * 1.7, 35, i % 2 ? '#86edef' : '#ed9aab')),
      wild(570, 463, 22, 1.2, 57, '#c2a3ee'),
      wild(765, 227, 25, 3, 64, '#c2a3ee'),
      wild(595, 161, 46, 2, 195, '#e58055'),
      wild(790, 489, 49, 0.4, 126, '#ed8b73'),
    ],
    status: 'playing' as Status,
    elapsed: 0,
    flash: 0,
  }
}

export function relation(player: Fish, fish: Fish) {
  if (fish.r <= player.r * 0.8) return 'prey'
  if (player.r <= fish.r * 0.8) return 'danger'
  return 'neutral'
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function step(game: ReturnType<typeof createGame>, target: Point | null, dt: number, steeringByHand = false) {
  if (game.status !== 'playing') return
  game.elapsed += dt
  game.flash = Math.max(0, game.flash - dt)
  const { player } = game
  if (target) {
    const dx = target.x - player.x
    const dy = target.y - player.y
    const distance = Math.hypot(dx, dy)
    if (distance > 3) {
      const desired = Math.atan2(dy, dx)
      const delta = Math.atan2(Math.sin(desired - player.angle), Math.cos(desired - player.angle))
      const turnRate = steeringByHand ? 15 : 9
      const turn = clamp(delta, -turnRate * dt, turnRate * dt)
      player.angle += turn
      const maxSpeed = steeringByHand ? 380 : 250
      const approachRate = steeringByHand ? 9 : 6
      const headingError = steeringByHand ? delta - turn : delta
      const speed = Math.min(maxSpeed, distance * approachRate) * Math.max(0, Math.cos(headingError))
      player.x = clamp(player.x + Math.cos(player.angle) * speed * dt, player.r, width - player.r)
      player.y = clamp(player.y + Math.sin(player.angle) * speed * dt, player.r, height - player.r)
    }
  }
  const touching: WildFish[] = []
  for (const fish of game.fish) {
    const time = game.elapsed * (fish.r > 40 ? 0.78 : 1.3) + fish.phase
    fish.x = fish.home.x + Math.sin(time) * fish.range
    fish.y = fish.home.y + Math.cos(time) * 23
    fish.angle = Math.cos(time) >= 0 ? 0 : Math.PI
    if (Math.hypot(fish.x - player.x, fish.y - player.y) < (fish.r + player.r) * 0.86) touching.push(fish)
  }
  if (touching.some(fish => relation(player, fish) === 'danger')) {
    game.status = 'lost'
    return
  }
  const eaten = touching.filter(fish => relation(player, fish) === 'prey')
  if (eaten.length) {
    game.fish = game.fish.filter(fish => !eaten.includes(fish))
    player.r = Math.min(goal, player.r + eaten.length * 3)
    game.flash = 0.36
  }
  if (player.r >= goal && Math.hypot(player.x - exit.x, player.y - exit.y) < exit.r) game.status = 'won'
}
