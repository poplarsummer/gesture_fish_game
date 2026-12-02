export const initialSize = 10
export const goal = 28
export const routeGoal = 40

export function growthStage(size: number) {
  if (size < 22) return '幼鱼'
  if (size < 38) return '小鱼'
  if (size < 52) return '中型鱼'
  return '大鱼'
}
export const viewWidth = 1000
export const width = 1500
export const height = 640
export const exit = { x: width - 62, y: 322, r: 47 }

type Level = 0 | 1 | 2 | 3 | 4
export const levelNames = ['浅水礁区', '海藻林', '微光带', '外海洋流', '沉船'] as const
export const oceanGate = { x: width - 62, y: 136, r: 47 }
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
export type Species = 'silver' | 'reef' | 'ribbon' | 'torpedo' | 'lantern' | 'jewel' | 'turtle' | 'seahorse' | 'jelly' | 'octopus' | 'shark'
export type Fish = Point & { r: number; angle: number; color: string; species?: Species }
type Behavior = 'patrol' | 'school' | 'hunter' | 'rare'
type WildFish = Fish & {
  home: Point
  laneX: number
  cruisingSpeed: number
  phase: number
  range: number
  behavior: Behavior
  offset: Point
  rush: Point
  windupUntil: number
  dashUntil: number
  retryAt: number
  glow?: boolean
  rare?: boolean
}
export const fishBodyDepth = 0.61
export const speciesDepth: Record<Species, number> = { silver: .43, reef: .67, ribbon: .37, torpedo: .48, lantern: .56, jewel: .69, turtle: .72, seahorse: .64, jelly: .75, octopus: .73, shark: .49 }
export const biteDuration = 0.32
export type Status = 'playing' | 'lost' | 'cleared' | 'won'

export function createGame(level: Level = 0, entrySize = initialSize) {
  const wild = (x: number, y: number, r: number, phase: number, range: number, color: string, behavior: Behavior = 'patrol', species: Species = 'reef'): WildFish =>
    ({
      x, y, home: { x, y }, r, phase, range, color, angle: 0, behavior, species, laneX: x,
      cruisingSpeed: (phase % 2 < 1 ? 1 : -1) * 1.8 * (34 + Math.random() * 26),
      offset: { x: 0, y: 0 }, rush: { x: 0, y: 0 }, windupUntil: 0, dashUntil: 0, retryAt: 0,
    })
  const reef = [
    ...[[218, 299], [277, 368], [325, 282], [373, 358], [438, 287], [481, 367], [560, 303], [628, 381], [720, 280], [880, 358], [1050, 250], [1200, 402]]
      .map(([x, y], i) => wild(x, y, 6 + i % 3, i * 1.7, 23, '#a5e8ed', i >= 3 ? 'school' : 'patrol', 'silver')),
    wild(408, 184, 17, 1.5, 79, '#efa76b', 'hunter'),
    wild(554, 462, 19, 1.2, 53, '#78c5a1', 'patrol', 'turtle'),
    wild(765, 227, 24, 3, 64, '#c2a3ee'),
    wild(595, 116, 41, 2, 140, '#e58055'),
    wild(790, 489, 49, 0.4, 126, '#ed8b73'),
  ]
  const forest = [
    ...[[190, 258], [340, 326], [745, 323], [950, 403]].map(([x, y], i) =>
      wild(x, y, 12 + i % 3, i * 1.4, 26, '#afe2c1', 'school', i % 2 ? 'seahorse' : 'silver')),
    wild(238, 211, 15, 0, 34, '#bde59c', 'school', 'silver'),
    wild(270, 406, 18, 1, 28, '#95d7b6', 'patrol', 'ribbon'),
    wild(316, 161, 13, 2, 20, '#a4d497', 'school', 'silver'),
    wild(610, 411, 16, 2, 35, '#bde59c', 'patrol', 'ribbon'),
    wild(596, 319, 23, 1.2, 29, '#e7bf84'),
    wild(810, 132, 32, 0.8, 43, '#d39d68'),
    wild(715, 227, 62, 2, 128, '#dc866c', 'hunter', 'ribbon'),
    wild(654, 450, 58, 4, 114, '#e0a277', 'patrol', 'octopus'),
  ]
  const trench = [
    ...[[285, 230], [498, 391], [755, 276], [985, 384], [1192, 289]].map(([x, y], i) =>
      ({ ...wild(x, y, 12, i * 2, 24, '#baf5ff', 'patrol', 'lantern'), glow: true })),
    wild(373, 325, 26, 1.4, 32, '#a5a2d9', 'patrol', 'jelly'),
    wild(686, 388, 33, 2.2, 25, '#8d97d9'),
    wild(438, 128, 63, 1, 100, '#9d68ab'),
    wild(760, 502, 67, 2, 103, '#a36896', 'patrol', 'octopus'),
  ]
  const ocean = [
    ...[[250, 179], [329, 203], [392, 156], [542, 334], [613, 317], [690, 345], [826, 178], [943, 350], [1130, 217], [1240, 333]]
      .map(([x, y], i) => wild(x, y, 12 + i % 3, i * .45, 40, '#a4e1ed', 'school', 'torpedo')),
    wild(588, 233, 23, 0, 33, '#75bdb1', 'patrol', 'turtle'),
    wild(824, 256, 30, 1.3, 38, '#d7bf93'),
    wild(685, 169, 61, 1, 111, '#9ab2cb', 'patrol', 'shark'),
    wild(796, 406, 63, 4, 80, '#93b8ce', 'patrol', 'shark'),
  ]
  const wreck = [
    ...[[233, 226], [304, 364], [605, 325], [752, 286], [886, 431], [1054, 275], [1230, 386]].map(([x, y], i) =>
      wild(x, y, 12 + i % 4, i * 1.2, 28, '#a6ced5', 'school', 'silver')),
    wild(802, 160, 55, 0, 70, '#b38372', 'hunter', 'torpedo'),
    wild(1150, 471, 59, 1.7, 70, '#a07785', 'patrol', 'octopus'),
    { ...wild(499, 524, 16, 1, 22, '#ffd98b', 'rare', 'jewel'), rare: true },
  ]
  const fish = [reef, forest, trench, ocean, wreck][level]
  const copyRoster = level === 3 ? fish.slice(0, 6) : level === 2 ? fish.filter(original => original.r !== 67) : fish
  const additional = copyRoster.map((original, i) => {
    const x = 235 + ((width - original.home.x + i * 157) % (width - 270))
    const y = 110 + (original.home.y + i * 49) % (height - 185)
    return original.rare
      ? wild(x, y, 14, i + .5, 30, '#a6ced5', 'school', 'silver')
      : { ...wild(x, y, original.r, original.phase + 1, original.range, original.color, original.behavior, original.species), glow: original.glow }
  })
  return {
    level,
    completed: [] as Level[],
    destination: null as Level | null,
    rareCaught: false,
    entrySize,
    player: { x: 138, y: 320, r: entrySize, angle: 0, color: '#ffd476' } satisfies Fish,
    fish: [...fish, ...additional],
    glowCaught: 0,
    lightReadyAt: 0,
    lightUntil: 0,
    status: 'playing' as Status,
    elapsed: 0,
    bites: [] as { fish: Fish; age: number }[],
  }
}

export function relation(player: Fish, fish: Fish) {
  if (fish.r <= player.r * 0.9) return 'prey'
  if (player.r <= fish.r * 0.9) return 'danger'
  return 'neutral'
}

type Game = ReturnType<typeof createGame>

export function exitOpen(game: Game) {
  if (game.level === 0) return game.player.r >= goal
  if (game.level === 2) return game.glowCaught >= glowGoal
  if (game.level === 4) return game.rareCaught
  return game.player.r >= routeGoal
}

export function levelGates(level: Level) {
  return level === 0
    ? [{ ...exit, label: '海藻林', destination: 1 as const }, { ...oceanGate, label: '外海洋流', destination: 3 as const }]
    : [{ ...exit, label: level === 2 ? '出口' : '微光带', destination: 2 as const }]
}

export function nextLevel(game: Game) {
  if (game.status !== 'cleared' || game.destination === null) return game
  const next = createGame(game.destination, game.player.r)
  next.completed = [...game.completed, game.level]
  return next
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
  if (game.level !== 1 && game.level !== 4) return true
  if (game.level === 4) return canSwimAtWreck(x, y, game.player.r)
  const obstacles = kelpRoots
  return obstacles.every(root => {
    const dx = x - clamp(x, root.x, root.x + root.w)
    const dy = y - clamp(y, root.y, root.y + root.h)
    return Math.hypot(dx, dy) >= game.player.r
  })
}

function canSwimAtWreck(x: number, y: number, radius: number) {
  return wreckHull.every(wall => Math.hypot(
    x - clamp(x, wall.x, wall.x + wall.w), y - clamp(y, wall.y, wall.y + wall.h),
  ) >= radius)
}

function bodyReach(fish: Fish, direction: number) {
  const angle = direction - fish.angle
  return fish.r / Math.hypot(Math.cos(angle), Math.sin(angle) / (fish.species ? speciesDepth[fish.species] : fishBodyDepth))
}

export function bodiesTouch(a: Fish, b: Fish) {
  const dx = a.x - b.x
  const dy = a.y - b.y
  const direction = Math.atan2(dy, dx)
  return Math.hypot(dx, dy) < bodyReach(a, direction) + bodyReach(b, direction)
}

function moveWild(fish: WildFish, game: Game, dt: number) {
  const time = game.elapsed * (fish.r > 40 ? 0.78 : 1.3) + fish.phase
  if (!fish.rare) {
    fish.laneX += fish.cruisingSpeed * dt
    if (fish.laneX < -165 || fish.laneX > width + 165) {
      fish.laneX = fish.cruisingSpeed > 0 ? -165 : width + 165
      fish.home.y = 106 + Math.random() * (height - 212)
      fish.offset = { x: 0, y: 0 }
    }
  }
  const x = fish.rare ? fish.home.x + Math.sin(time) * fish.range : fish.laneX
  const y = fish.home.y + Math.cos(time) * (fish.behavior === 'school' ? 13 : 23)
  const dx = game.player.x - fish.x
  const dy = game.player.y - fish.y
  const distance = Math.hypot(dx, dy)
  const state = relation(game.player, fish)
  const now = game.elapsed
  if (fish.behavior === 'hunter' && state === 'danger' && distance > 0 && distance < 115 && now >= fish.retryAt) {
    fish.rush = { x: dx / distance, y: dy / distance }
    fish.windupUntil = now + .42
    fish.dashUntil = fish.windupUntil + .34
    fish.retryAt = fish.dashUntil + 1.5
  }

  const windingUp = now < fish.windupUntil
  const dashing = !windingUp && now < fish.dashUntil
  const fleeing = (fish.behavior === 'school' || fish.behavior === 'rare') && state === 'prey' && distance > 0 && distance < 70
  if (windingUp) {
    fish.offset = { x: fish.x - x, y: fish.y - y }
  } else if (dashing) {
    fish.offset.x += fish.rush.x * 192 * dt
    fish.offset.y += fish.rush.y * 192 * dt
  } else if (fleeing) {
    const limit = fish.rare ? 28 : 36
    fish.offset.x = clamp(fish.offset.x - dx / distance * 110 * dt, -limit, limit)
    fish.offset.y = clamp(fish.offset.y - dy / distance * 110 * dt, -limit, limit)
  } else {
    const returnRate = Math.exp(-2.5 * dt)
    fish.offset.x *= returnRate
    fish.offset.y *= returnRate
  }

  const oldX = fish.x
  const oldY = fish.y
  if (!windingUp) {
    fish.x = x + fish.offset.x
    fish.y = clamp(y + fish.offset.y, fish.r, height - fish.r)
  }
  if (windingUp || dashing) {
    fish.angle = Math.atan2(fish.rush.y, fish.rush.x)
  } else if (Math.hypot(fish.x - oldX, fish.y - oldY) > 0.02) {
    fish.angle = Math.atan2(fish.y - oldY, fish.x - oldX)
  }
}

export function step(game: Game, target: Point | null, dt: number, steeringByHand = false) {
  if (game.status !== 'playing') return
  game.elapsed += dt
  for (const bite of game.bites) bite.age += dt
  game.bites = game.bites.filter(bite => bite.age < biteDuration)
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
      if (game.level === 3 && !canSwimAtWreck(nextX, nextY, player.r)) {
        game.destination = 4
        game.status = 'cleared'
        return
      }
      if (canSwim(game, nextX, player.y)) player.x = nextX
      if (canSwim(game, player.x, nextY)) player.y = nextY
    }
  }
  const touching: WildFish[] = []
  for (const fish of game.fish) {
    moveWild(fish, game, dt)
    if (bodiesTouch(player, fish)) touching.push(fish)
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
    const sizeLimit = [33, 51, 60, 51, 51][game.level]
    const growth = eaten.reduce((total, fish) => total + (fish.rare ? 5 : clamp(Math.round(fish.r / 4), 2, 7)), 0)
    player.r = Math.min(sizeLimit, player.r + growth)
    game.bites.push(...eaten.map(fish => ({ fish: { ...fish }, age: 0 })))
  }
  if (exitOpen(game)) {
    const gate = levelGates(game.level).find(gate => Math.hypot(player.x - gate.x, player.y - gate.y) < gate.r)
    if (gate) {
      game.destination = gate.destination
      game.status = game.level === 2 ? 'won' : 'cleared'
    }
  }
}
