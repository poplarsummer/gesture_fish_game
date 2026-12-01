export const goal = 36
export const width = 1000
export const height = 640
export const exit = { x: 938, y: 322, r: 47 }

type Level = 0 | 1 | 2 | 3
export const levelNames = ['浅水礁区', '海藻林', '微光带', '外海洋流'] as const
export const oceanGate = { x: 938, y: 136, r: 47 }
export const currentBands = [
  { top: 101, bottom: 246, push: { x: 116, y: 32 } },
  { top: 267, bottom: 387, push: { x: 92, y: -24 } },
]
export const wreckHull = [
  { x: 365, y: 426, w: 92, h: 28 },
  { x: 541, y: 426, w: 116, h: 28 },
  { x: 365, y: 454, w: 25, h: 186 },
  { x: 632, y: 454, w: 25, h: 76 },
]
export const kelpRoots = [
  { x: 414, y: 110, w: 62, h: 168 },
  { x: 414, y: 362, w: 62, h: 166 },
]
export const glowGoal = 3
export const lightDuration = 3
export const lightCooldown = 6

export type Point = { x: number; y: number }
export type Fish = Point & { r: number; angle: number; color: string }
type WildFish = Fish & { home: Point; phase: number; range: number; glow?: boolean; rare?: boolean }
export type Status = 'playing' | 'lost' | 'cleared' | 'won'

export function createGame(level: Level = 0, entrySize = 18) {
  const wild = (x: number, y: number, r: number, phase: number, range: number, color: string): WildFish =>
    ({ x, y, home: { x, y }, r, phase, range, color, angle: 0 })
  const reef = [
    ...[[250, 253], [321, 380], [435, 252], [495, 353], [603, 280], [677, 396], [790, 339], [418, 454], [284, 472]]
        .map(([x, y], i) => wild(x, y, 10 + i % 3, i * 1.7, 35, i % 2 ? '#86edef' : '#ed9aab')),
    wild(570, 463, 22, 1.2, 57, '#c2a3ee'),
    wild(765, 227, 25, 3, 64, '#c2a3ee'),
    wild(595, 161, 46, 2, 195, '#e58055'),
    wild(790, 489, 49, 0.4, 126, '#ed8b73'),
  ]
  const forest = [
    wild(238, 211, 15, 0, 34, '#bde59c'),
    wild(270, 406, 18, 1, 28, '#95d7b6'),
    wild(316, 161, 13, 2, 20, '#a4d497'),
    wild(610, 411, 16, 2, 35, '#bde59c'),
    wild(715, 227, 62, 2, 128, '#dc866c'),
    wild(654, 450, 58, 4, 114, '#e0a277'),
  ]
  const trench = [
    ...[[285, 230], [498, 391], [755, 276]].map(([x, y], i) =>
      ({ ...wild(x, y, 12, i * 2, 24, '#baf5ff'), glow: true })),
    wild(438, 128, 63, 1, 100, '#9d68ab'),
    wild(760, 502, 67, 2, 103, '#a36896'),
  ]
  const ocean = [
    ...[[250, 179], [329, 203], [392, 156], [542, 334], [613, 317], [690, 345]]
      .map(([x, y], i) => wild(x, y, 12 + i % 3, i * .45, 40, '#a4e1ed')),
    wild(685, 169, 61, 1, 111, '#e29b71'),
    wild(796, 406, 63, 4, 80, '#e6947c'),
    { ...wild(499, 524, 16, 1, 22, '#ffd98b'), rare: true },
  ]
  return {
    level,
    destination: null as Level | null,
    rareCaught: false,
    entrySize,
    player: { x: 138, y: 320, r: entrySize, angle: 0, color: '#ffd476' } satisfies Fish,
    fish: [reef, forest, trench, ocean][level],
    glowCaught: 0,
    lightReadyAt: 0,
    lightUntil: 0,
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

type Game = ReturnType<typeof createGame>

export function exitOpen(game: Game) {
  if (game.level === 0) return game.player.r >= goal
  return game.level !== 2 || game.glowCaught >= glowGoal
}

export function levelGates(level: Level) {
  return level === 0
    ? [{ ...exit, label: '海藻林', destination: 1 as const }, { ...oceanGate, label: '外海洋流', destination: 3 as const }]
    : [{ ...exit, label: level === 2 ? '出口' : '微光带', destination: 2 as const }]
}

export function nextLevel(game: Game) {
  if (game.status !== 'cleared' || game.destination === null) return game
  return createGame(game.destination, game.player.r)
}

export function activateLight(game: Game) {
  if (game.level !== 2 || game.status !== 'playing' || game.elapsed < game.lightReadyAt) return
  game.lightUntil = game.elapsed + lightDuration
  game.lightReadyAt = game.elapsed + lightCooldown
}

export function sightRadius(game: Game) {
  return game.elapsed < game.lightUntil ? 289 : 116
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))

export function canSwim(game: Game, x: number, y: number) {
  if (game.level !== 1 && game.level !== 3) return true
  const obstacles = game.level === 1 ? kelpRoots : wreckHull
  return obstacles.every(root => {
    const dx = x - clamp(x, root.x, root.x + root.w)
    const dy = y - clamp(y, root.y, root.y + root.h)
    return Math.hypot(dx, dy) >= game.player.r
  })
}

export function step(game: Game, target: Point | null, dt: number, steeringByHand = false) {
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
      const drift = game.level === 3 ? currentBands.find(band => player.y > band.top && player.y < band.bottom)?.push : undefined
      const drive = Math.min(1, speed / 100)
      const vx = Math.cos(player.angle) * speed + (drift?.x ?? 0) * drive
      const vy = Math.sin(player.angle) * speed + (drift?.y ?? 0) * drive
      const nextX = clamp(player.x + vx * dt, player.r, width - player.r)
      const nextY = clamp(player.y + vy * dt, player.r, height - player.r)
      if (canSwim(game, nextX, player.y)) player.x = nextX
      if (canSwim(game, player.x, nextY)) player.y = nextY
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
    game.glowCaught += eaten.filter(fish => fish.glow).length
    if (eaten.some(fish => fish.rare)) game.rareCaught = true
    player.r = Math.min(game.level === 0 ? goal : 48, player.r + eaten.length * 3)
    game.flash = 0.36
  }
  if (exitOpen(game)) {
    const gate = levelGates(game.level).find(gate => Math.hypot(player.x - gate.x, player.y - gate.y) < gate.r)
    if (gate) {
      game.destination = gate.destination
      game.status = game.level === 2 ? 'won' : 'cleared'
    }
  }
}
