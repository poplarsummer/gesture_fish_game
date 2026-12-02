import './style.css'
import { version } from '../package.json'
import { createHandInput } from './hand-input'
import { activateLight, biteDuration, createGame, currentBands, exitOpen, fishBodyDepth, glowGoal, goal, height, initialSize, kelpRoots, levelGates, levelNames, nextLevel, routeGoal, sightRadius, speciesDepth, step, viewWidth, width, wreckHull, type Fish, type Point, type Species } from './game'

document.querySelector('#version')!.textContent = `v${version}`
const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const size = document.querySelector('#size')!
const deepSize = document.querySelector<HTMLElement>('#deep-size')!
const progress = document.querySelector('progress')!
const objective = document.querySelector('#objective')!
const result = document.querySelector<HTMLDialogElement>('#result')!
const map = document.querySelector<HTMLDialogElement>('#route-map')!
const mapObjective = document.querySelector('#map-objective')!
const nodes = [...map.querySelectorAll<HTMLElement>('[data-region]')]
document.querySelector('#map-open')!.addEventListener('click', () => map.showModal())
map.addEventListener('close', () => { target = null })
const heading = document.querySelector('h1')!
const light = document.querySelector<HTMLButtonElement>('#light')!
const replay = result.querySelector('button')!
const handButton = document.querySelector<HTMLButtonElement>('#hand-toggle')!
const picker = document.querySelector<HTMLDialogElement>('#mode-picker')!
type Mode = 'hand' | 'mouse' | 'touch'
let mode: Mode | null = null
const countdown = document.querySelector<HTMLElement>('#countdown')!
let countdownRemaining = 3000
const hand = createHandInput(handButton, document.querySelector('#hand-status')!, document.querySelector<HTMLDetailsElement>('#hand-preview')!)
let game = createGame()
let target: Point | null = null
let pointer: number | null = null
let cameraX = 0
let viewport = { x: 0, y: 0, scale: 1 }

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
  const scale = Math.min(canvas.clientWidth / viewWidth, canvas.clientHeight / height)
  viewport = { x: (canvas.clientWidth - viewWidth * scale) / 2, y: (canvas.clientHeight - height * scale) / 2, scale }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.translate(viewport.x, viewport.y)
  ctx.scale(scale, scale)
}
new ResizeObserver(resize).observe(canvas)
resize()

function aim(event: PointerEvent) {
  const bounds = canvas.getBoundingClientRect()
  target = {
    x: Math.max(0, Math.min(viewWidth, (event.clientX - bounds.left - viewport.x) / viewport.scale)),
    y: Math.max(0, Math.min(height, (event.clientY - bounds.top - viewport.y) / viewport.scale)),
  }
}
canvas.addEventListener('pointerdown', event => {
  if (event.pointerType !== mode) return
  if (mode === 'touch') {
    if (pointer !== null) return
    pointer = event.pointerId
    canvas.setPointerCapture(pointer)
  }
  aim(event)
})
canvas.addEventListener('pointermove', event => {
  if (event.pointerType === mode && (mode === 'mouse' || event.pointerId === pointer)) aim(event)
})
canvas.addEventListener('pointerleave', event => {
  if (event.pointerType === 'mouse' && pointer === null) target = null
})
function endTouch(event: PointerEvent) {
  if (event.pointerId !== pointer) return
  pointer = null
  target = null
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
  canvas.addEventListener(event, endTouch)
}

function updateHud() {
  heading.textContent = levelNames[game.level]
  const isDeep = game.level === 2
  const isWreck = game.level === 4
  const targetSize = game.level === 0 ? goal : routeGoal
  const open = exitOpen(game)
  size.textContent = isDeep ? `发光猎物 ${game.glowCaught} / ${glowGoal}` : isWreck ? `稀有鱼 ${Number(game.rareCaught)} / 1` : `体型 ${game.player.r} / ${targetSize}`
  deepSize.hidden = !isDeep && !isWreck
  deepSize.textContent = `体型 ${game.player.r}`
  progress.max = isDeep ? glowGoal : isWreck ? 1 : targetSize
  progress.value = isDeep ? game.glowCaught : isWreck ? Number(game.rareCaught) : game.player.r
  const locked = isDeep ? '寻找 3 条发光猎物，可捏合或点击探照'
    : game.level === 0 ? '体型达到 28 后，可前往海藻林或外海洋流'
    : isWreck ? '捕获船舱里的稀有鱼后开启出口' : game.level === 3 ? '体型达到 40 后可下潜 · 接触下方船体进入沉船' : '体型达到 40 后，可前往微光带'
  const direction = game.level === 0 ? '向右游 · 右上外海洋流，右侧中部海藻林'
    : isDeep ? '向右游 · 前往最终出口' : game.level === 3 ? '向右下潜，或接触下方船体进入沉船' : '向右游 · 前往微光带'
  objective.textContent = open ? direction : locked
  mapObjective.textContent = objective.textContent
  const available = open ? levelGates(game.level).map(gate => String(gate.destination)) : []
  for (const node of nodes) {
    const region = node.dataset.region!
    const visited = game.completed.some(level => String(level) === region)
    const current = region === String(game.level)
    const unlocked = region === 'end' ? isDeep && open : (game.level === 3 && region === '4') || (!isDeep && available.includes(region))
    node.dataset.state = current ? 'current' : visited ? 'visited' : unlocked ? 'available' : 'locked'
    if (current) node.setAttribute('aria-current', 'step')
    else node.removeAttribute('aria-current')
    node.querySelector('small')!.textContent = current ? '当前位置' : visited ? '已走过' : unlocked ? '可前往' : ''
  }
  light.hidden = game.level !== 2
}

function updateLight() {
  if (light.hidden) return
  const activeSeconds = Math.ceil(game.lightUntil - game.elapsed)
  const cooldownSeconds = Math.ceil(game.lightReadyAt - game.elapsed)
  const label = activeSeconds > 0 ? `探照 ${activeSeconds} 秒`
    : cooldownSeconds > 0 ? `冷却 ${cooldownSeconds} 秒` : '探照'
  if (light.textContent !== label) light.textContent = label
  light.disabled = cooldownSeconds > 0
}
light.addEventListener('click', () => activateLight(game))

function restart(level = game.level, entrySize = game.entrySize) {
  const fromResult = result.open
  countdownRemaining = 3000
  countdown.hidden = true
  const completed = level === 0 ? [] : game.completed
  game = createGame(level, entrySize)
  game.completed = completed
  cameraX = 0
  target = null
  pointer = null
  if (fromResult) result.close()
  updateHud()
  if (fromResult) document.querySelector<HTMLButtonElement>('#restart')!.focus()
}
document.querySelector('#restart')!.addEventListener('click', () => {
  game.status = 'lost'
  showResult('本轮已结束', '可以重新开始或更换操作模式。', '重新开始')
})
picker.addEventListener('cancel', event => event.preventDefault())
result.addEventListener('cancel', event => event.preventDefault())
for (const button of picker.querySelectorAll<HTMLButtonElement>('[data-mode]')) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode as Mode
    handButton.hidden = mode !== 'hand'
    document.querySelector('#hand-status')!.textContent = { hand: '正在开启摄像头', mouse: '鼠标模式', touch: '触屏模式' }[mode]
    picker.close()
    if (mode === 'hand') hand.start()
  })
}
document.querySelector('#change-mode')!.addEventListener('click', () => {
  hand.stop()
  mode = null
  restart(0, initialSize)
  picker.showModal()
})
replay.addEventListener('click', () => {
  const retry = replay.textContent === '重试本关'
  if (retry) restart()
  else restart(0, initialSize)
})
updateHud()

function ellipse(x: number, y: number, rx: number, ry: number, color: string) {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
  ctx.fillStyle = color
  ctx.fill()
}
function shape(points: number[][], color: string) {
  ctx.beginPath()
  points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

function reef() {
  const time = game.elapsed
  const water = ctx.createLinearGradient(0, 0, 0, height)
  const colors = [
    ['#55bbd0', '#207892', '#15596a'],
    ['#477b64', '#1c5e52', '#0c3942'],
    ['#163753', '#10223e', '#080e23'],
    ['#327ba4', '#16577a', '#10314c'],
    ['#285365', '#1c3d4d', '#172633'],
  ][game.level]
  water.addColorStop(0, colors[0])
  water.addColorStop(0.45, colors[1])
  water.addColorStop(1, colors[2])
  const horizontal = viewport.x / viewport.scale
  const vertical = viewport.y / viewport.scale
  ctx.fillStyle = water
  ctx.fillRect(-horizontal - 1, -vertical - 1, width + horizontal * 2 + 2, height + vertical * 2 + 2)
  ctx.save()
  ctx.translate(cameraX * .32, 0)
  for (let i = 0; i < 9; i++) {
    const x = i * 213 - 120
    ellipse(x, 620 - (i * 17) % 65, 166, 92, ['#17667a57', '#43867042', '#365c8b38', '#68a6bd32', '#b08a7230'][game.level])
  }
  for (let i = 0; game.level < 2 && i < 12; i++) {
    const x = i * 145 + 18 * Math.sin(time * .4 + i)
    shape([[x, 0], [x + 48, 0], [x + 264, 560], [x + 120, 560]], game.level === 1 ? '#d5ffb811' : '#d5ffff23')
  }
  for (let i = 0; i < 44; i++) {
    const x = (i * 137) % width
    const y = (height + (i * 71 - time * (8 + i % 5)) % height) % height
    ellipse(x + 9 * Math.sin(time + i), y, 1 + i % 3, 1 + i % 3, '#abefe761')
  }
  ctx.restore()
  if (game.level === 0) {
    ellipse(width / 2, 655, width * .65, 94, '#c8b88787')
    for (let i = 0; i < 33; i++) {
      const x = i * 49
      ellipse(x, 589 + (i * 31) % 52, 19 + i % 11, 1.4, '#f5e7b14e')
    }
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 82 - 28
    const y = 621 - (i * 29) % 62
    ellipse(x, y + 38, 87, 58, game.level === 0 ? '#b7a9846b' : i % 2 ? '#174755' : '#21515b')
    ctx.lineCap = 'round'
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath()
      ctx.moveTo(x, y + 19)
      ctx.quadraticCurveTo(x + j * 21, y - 12, x + j * 30 + 6 * Math.sin(time + i), y - 35 - (i * 13 + j * 7) % 33)
      ctx.lineWidth = 5 + i % 4
      ctx.strokeStyle = (game.level === 0 ? ['#e298947d', '#86b69b7d', '#e4b27e7d'] : ['#5678765f', '#54876b5f', '#64889353'])[i % 3]
      ctx.stroke()
    }
  }
}

const silhouettes = {
  silver: { tail: .55, rate: 21, ink: '#e8ffff', pattern: 'stripe' },
  reef: { tail: .53, rate: 11, ink: '#784f8e', pattern: 'bars' },
  ribbon: { tail: .42, rate: 8, ink: '#d3ffd0', pattern: 'stripe' },
  torpedo: { tail: .76, rate: 15, ink: '#d2f4ff', pattern: 'stripe' },
  lantern: { tail: .36, rate: 10, ink: '#c7ffef', pattern: 'spots' },
  jewel: { tail: .66, rate: 13, ink: '#9f5944', pattern: 'spots' },
  turtle: { tail: .2, rate: 6, ink: '#c6e0a0', pattern: 'spots' },
  seahorse: { tail: .3, rate: 8, ink: '#e9cc85', pattern: 'bars' },
  jelly: { tail: .3, rate: 7, ink: '#d7c7ff', pattern: 'spots' },
  octopus: { tail: .4, rate: 8, ink: '#ffbaa8', pattern: 'spots' },
  shark: { tail: .74, rate: 9, ink: '#e1f3ff', pattern: 'stripe' },
} satisfies Record<Species, { tail: number; rate: number; ink: string; pattern: string }>

function drawCreature(fish: Fish, phase: number) {
  const r = fish.r
  const species = fish.species
  if (species === 'turtle') {
    ctx.rotate(fish.angle)
    for (const x of [-.41, .42]) {
      for (const side of [-1, 1]) {
        ellipse(r * x, r * side * (.56 + .08 * Math.sin(phase)), r * .31, r * .18, '#a3d6ac')
      }
    }
    ellipse(r * .76, 0, r * .29, r * .22, '#a3d6ac')
    ellipse(-r * .09, 0, r * .83, r * .63, '#367e6d')
    for (const x of [-.48, -.12, .24]) ellipse(x * r, 0, r * .14, r * .38, '#95ba79')
  } else if (species === 'seahorse') {
    ctx.scale(Math.cos(fish.angle) < 0 ? -1 : 1, 1)
    ctx.beginPath()
    ctx.moveTo(-r * .22, -r * .55)
    ctx.bezierCurveTo(-r * .6, r * .11, r * .42, r * .92, r * .3, r * .34)
    ctx.strokeStyle = '#e4b675'
    ctx.lineWidth = r * .3
    ctx.lineCap = 'round'
    ctx.stroke()
    ellipse(0, -r * .45, r * .41, r * .25, '#e4b675')
    ellipse(r * .36, -r * .37, r * .27, r * .11, '#e4b675')
    ellipse(r * .11, -r * .48, r * .075, r * .075, '#192739')
  } else if (species === 'jelly' || species === 'octopus') {
    const jelly = species === 'jelly'
    for (let i = -3; i <= 3; i++) {
      const x = i * r * .21
      ctx.beginPath()
      ctx.moveTo(x * .6, r * .13)
      ctx.quadraticCurveTo(x + Math.sin(phase + i) * r * .28, r * .83, x * 1.31, r * (jelly ? .92 : .79))
      ctx.strokeStyle = jelly ? '#dbcfff97' : '#ca7988'
      ctx.lineWidth = r * (jelly ? .065 : .17)
      ctx.lineCap = 'round'
      ctx.stroke()
    }
    ellipse(0, -r * .15, r * (jelly ? .82 : .64), r * .53, jelly ? '#b9a8f3b7' : fish.color)
    if (!jelly) for (const side of [-1, 1]) ellipse(side * r * .21, -r * .13, r * .09, r * .09, '#fff5d1')
  } else {
    return false
  }
  return true
}

function drawFish(fish: Fish, player = false, windingUp = false, tailOnly = false) {
  const r = fish.r
  const style = silhouettes[fish.species ?? 'reef']
  const depth = fish.species ? speciesDepth[fish.species] : fishBodyDepth
  ctx.save()
  ctx.translate(fish.x, fish.y)
  if (!player && !tailOnly && drawCreature(fish, game.elapsed * style.rate + fish.r)) {
    ctx.restore()
    return
  }
  ctx.rotate(fish.angle)
  if (player) ellipse(0, 0, r + 2, r * depth + 2, '#fff2ae')
  const wag = Math.sin(game.elapsed * (windingUp ? 42 : style.rate) + fish.r) * r * (windingUp ? .48 : .14)
  const tailX = -r * (fish.species === 'ribbon' ? 1.78 : 1.53)
  const tail = [[-r * .64, 0], [tailX + wag, -r * style.tail], [tailX + r * .29 + wag, 0], [tailX + wag, r * style.tail]]
  if (windingUp) {
    ctx.shadowColor = '#ffdc91'
    ctx.shadowBlur = 12
  }
  shape(tail, windingUp ? '#fff0b3' : fish.color)
  ctx.shadowBlur = 0
  if (tailOnly) {
    ctx.restore()
    return
  }
  if (fish.species !== 'silver') {
    shape([[-r * .57, -r * depth * .6], [-r * .22, -r * (depth + (fish.species === 'shark' ? .72 : .28))], [r * .33, -r * depth * .8]], fish.color)
  }
  ellipse(0, 0, r, r * depth, fish.color)
  if (!player) {
    if (style.pattern === 'stripe') {
      ellipse(-r * .11, r * .07, r * .71, r * .075, style.ink)
    } else if (style.pattern === 'bars') {
      for (const x of [-.51, -.19, .13]) ellipse(x * r, 0, r * .068, r * depth * .73, style.ink + '82')
    } else {
      for (const x of [-.49, -.17, .15]) ellipse(x * r, r * .16, r * .10, r * .09, style.ink)
    }
  }
  ellipse(r * .54, -r * .14, r * .16, r * .16, '#fff9e2')
  ellipse(r * .59, -r * .14, r * .09, r * .09, '#092b39')
  ctx.restore()
}

function drawBites() {
  for (const bite of game.bites) {
    const phase = bite.age / biteDuration
    const { fish } = bite
    const x = fish.x + (game.player.x - fish.x) * phase
    const y = fish.y + (game.player.y - fish.y) * phase
    ctx.save()
    ctx.globalAlpha = (1 - phase) * .75
    drawFish({ ...fish, x, y, r: Math.max(1, fish.r * (1 - phase)) })
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + fish.angle
      const distance = fish.r * .4 + phase * (fish.r + 22)
      ellipse(fish.x + Math.cos(angle) * distance, fish.y + Math.sin(angle) * distance - phase * 12,
        2 + i % 2, 2 + i % 2, '#d9fff4')
    }
    ctx.restore()
  }
}

function drawKelp() {
  for (const root of kelpRoots) {
    ctx.fillStyle = '#214f3f'
    ctx.fillRect(root.x, root.y, root.w, root.h)
    ctx.strokeStyle = '#98cb8f'
    ctx.lineWidth = 2
    ctx.strokeRect(root.x, root.y, root.w, root.h)
    for (let i = 0; i < 6; i++) {
      const x = root.x + i * 13
      const y = root.y + root.h
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x - 38, y - 48, x + 36, root.y + 44, x + Math.sin(game.elapsed * 1.6 + i) * 13, root.y)
      ctx.lineWidth = 12
      ctx.strokeStyle = i % 2 ? '#4b9366' : '#367953'
      ctx.stroke()
    }
  }
  for (const x of [560, 620, 680, 745, 810]) {
    for (const y of [222, 491]) {
      const covered = Math.hypot(game.player.x - x, game.player.y - y) > 103
      ellipse(x, y, 42, 47, covered ? '#164e48ee' : '#31785565')
      ellipse(x + 13, y - 20, 10, 34, '#4e8a6277')
    }
  }
}

function drawDarkness() {
  const { x, y } = game.player
  const radius = sightRadius(game)
  const lightFalloff = ctx.createRadialGradient(x, y, radius * .45, x, y, radius)
  lightFalloff.addColorStop(0, '#05091600')
  lightFalloff.addColorStop(1, '#050916f5')
  const horizontal = viewport.x / viewport.scale
  const vertical = viewport.y / viewport.scale
  ctx.fillStyle = lightFalloff
  ctx.fillRect(-horizontal, -vertical, width + horizontal * 2, height + vertical * 2)
  for (let i = 0; i < 11; i++) {
    const x = (i * 191 + 73 * Math.sin(game.elapsed * .13 + i)) % width
    const y = (i * 117 + 55) % height
    ellipse(x, y, 1.5, 1.3, '#c7a4fa54')
  }
  for (const fish of game.fish) {
    if (fish.glow) {
      ellipse(fish.x, fish.y, 20, 18, '#98e5ff29')
      ctx.save()
      ctx.globalAlpha = .86
      drawFish(fish)
      ctx.restore()
      ellipse(fish.x + Math.cos(fish.angle) * 7, fish.y + Math.sin(fish.angle) * 7, 3, 3, '#e3fff9')
    }
  }
}

function drawOcean() {
  for (const band of currentBands) {
    ctx.fillStyle = '#96e8ff19'
    ctx.fillRect(0, band.top, width, band.bottom - band.top)
    for (let i = 0; i < 17; i++) {
      const x = (i * 149 + game.elapsed * band.push.x) % (width + 70) - 55
      const y = band.top + 20 + (i * 37) % (band.bottom - band.top - 40)
      ellipse(x + 12, y - 13, 2 + i % 2, 2, '#d2f7ff77')
      const slope = band.push.y / band.push.x * 35
      shape([[x, y], [x + 31, y + slope - 2], [x + 43, y + slope], [x + 31, y + slope + 3]], '#b7f5ff71')
    }
  }
}

function drawWreck() {
  ctx.save()
  ctx.globalAlpha = .68
  const hull = ctx.createLinearGradient(0, 420, 0, 640)
  hull.addColorStop(0, '#775951')
  hull.addColorStop(1, '#252e37')
  ctx.beginPath()
  ctx.moveTo(344, 463)
  ctx.lineTo(375, 426)
  ctx.lineTo(658, 426)
  ctx.quadraticCurveTo(695, 466, 678, 518)
  ctx.quadraticCurveTo(648, 622, 559, 632)
  ctx.lineTo(422, 632)
  ctx.quadraticCurveTo(360, 604, 344, 463)
  ctx.fillStyle = hull
  ctx.fill()
  ctx.strokeStyle = '#a18470'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.restore()
  shape([[404, 427], [414, 367], [469, 367], [476, 392], [456, 426]], '#496064')
  shape([[583, 426], [586, 365], [590, 365], [593, 426]], '#856c5b')
  shape([[591, 368], [629, 383], [605, 389], [591, 386]], '#7f6867')
  for (const x of [410, 447, 553, 594, 640]) {
    ellipse(x, 478, 13, 13, '#967861')
    ellipse(x, 478, 9, 9, '#192f3a')
  }
  ctx.strokeStyle = '#b18b76a6'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.ellipse(499, 442, 42, 16, 0, Math.PI, Math.PI * 2)
  ctx.stroke()
  for (const wall of wreckHull) {
    ctx.fillStyle = '#533e37'
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h)
    ctx.strokeStyle = '#aa856a'
    ctx.lineWidth = 2
    ctx.strokeRect(wall.x + 2, wall.y + 2, wall.w - 4, wall.h - 4)
  }
  ctx.fillStyle = '#ffe0a7'
  ctx.font = 'bold 16px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText(game.level === 3 ? '接触船体 · 进入沉船' : '船舱舷窗', 499, 411)
}

function drawWreckInterior() {
  const marginX = viewport.x / viewport.scale
  const marginY = viewport.y / viewport.scale
  ctx.fillStyle = '#101e28'
  ctx.fillRect(-marginX, -marginY, width + 2 * marginX, height + 2 * marginY)

  const wall = ctx.createLinearGradient(0, 0, 0, height)
  wall.addColorStop(0, '#182e38')
  wall.addColorStop(.45, '#314850')
  wall.addColorStop(1, '#222e35')
  ctx.fillStyle = wall
  ctx.fillRect(0, 0, width, height)

  ctx.save()
  ctx.translate(cameraX * .19, 0)
  for (let x = 90; x < width; x += 245) {
    const y = 186
    const glow = ctx.createRadialGradient(x, y, 10, x, y, 132)
    glow.addColorStop(0, '#609f9e55')
    glow.addColorStop(1, '#609f9e00')
    ctx.fillStyle = glow
    ctx.fillRect(x - 132, y - 132, 264, 264)
    ellipse(x, y, 40, 40, '#846d59')
    ellipse(x, y, 34, 34, '#1a313e')
    ellipse(x, y, 28, 28, '#377683')
    ellipse(x - 7, y - 8, 12, 4, '#84c6bd88')
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3
      ellipse(x + Math.cos(angle) * 37, y + Math.sin(angle) * 37, 2, 2, '#c4ac84')
    }
    shape([[x - 20, y + 14], [x + 20, y + 14], [x + 100, 540], [x - 33, 540]], '#86d3c516')
  }
  ctx.restore()

  ctx.fillStyle = '#554538'
  ctx.fillRect(0, 0, width, 38)
  ctx.fillRect(0, height - 18, width, 18)
  ctx.strokeStyle = '#81695375'
  ctx.lineWidth = 2
  for (let y = 62; y < height - 18; y += 44) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y)
    ctx.stroke()
  }
  for (let x = 35; x < width; x += 286) {
    ctx.beginPath()
    ctx.moveTo(x + 32, 38)
    ctx.quadraticCurveTo(x - 49, 311, x + 21, height - 18)
    ctx.lineWidth = 13
    ctx.strokeStyle = '#745b488c'
    ctx.stroke()
  }
  for (let i = 0; i < 34; i++) {
    const x = (i * 137 + game.elapsed * 5) % width
    const y = 56 + (i * 71) % 545
    ellipse(x, y, 1.3, 1.3, '#c3d4a94d')
  }

  // Draw solid partitions directly from the collision geometry.
  for (const { x, y, w, h } of wreckHull) {
    ctx.fillStyle = '#5e493d'
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = '#bc9672'
    ctx.lineWidth = 2
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2)
    const horizontal = w > h
    for (let offset = 9; offset < Math.max(w, h) - 4; offset += 19) {
      ellipse(x + (horizontal ? offset : w / 2), y + (horizontal ? h / 2 : offset), 2, 2, '#ddbd94')
    }
  }
  ctx.fillStyle = '#f1d9a5'
  ctx.font = 'bold 16px system-ui'
  ctx.textAlign = 'center'
  ctx.fillText('货舱入口', 499, 411)
}

function drawGate(gate: ReturnType<typeof levelGates>[number], open: boolean) {
  ctx.save()
  ctx.translate(gate.x, gate.y)
  ellipse(0, 0, gate.r, gate.r, open ? '#79ffd83d' : '#052c4266')
  ctx.beginPath()
  ctx.arc(0, 0, gate.r, 0, 2 * Math.PI)
  ctx.setLineDash(open ? [] : [6, 6])
  ctx.lineWidth = 3
  ctx.strokeStyle = open ? '#a0ffdc' : '#a2c7ce'
  ctx.stroke()
  ctx.font = 'bold 18px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(gate.label, 0, open ? 0 : -9)
  if (!open) {
    ctx.font = '14px system-ui'
    ctx.fillText('未开启', 0, 12)
  }
  ctx.restore()
}

function draw(handTarget: Point | null) {
  ctx.save()
  ctx.translate(-cameraX, 0)
  if (game.level === 4) {
    drawWreckInterior()
  } else {
    reef()
    if (game.level === 3) {
      drawOcean()
      drawWreck()
    }
  }
  for (const gate of levelGates(game.level)) drawGate(gate, exitOpen(game))
  for (const fish of game.fish) {
    if (fish.rare) ellipse(fish.x, fish.y, fish.r + 9, fish.r + 9, '#ffd98b48')
    drawFish(fish, false, game.elapsed < fish.windupUntil)
  }
  drawBites()
  if (game.level === 1) {
    drawKelp()
    for (const fish of game.fish) {
      if (game.elapsed < fish.windupUntil) drawFish(fish, false, true, true)
    }
  }
  if (game.level === 2) drawDarkness()
  if (handTarget && game.status === 'playing') {
    const x = Math.max(10, Math.min(width - 10, handTarget.x))
    const y = Math.max(10, Math.min(height - 10, handTarget.y))
    ellipse(x, y, 8, 8, '#082b3bcc')
    ellipse(x, y, 4, 4, '#d7fff3')
  }
  drawFish(game.player, true)
  ctx.restore()
}

let previous = performance.now()
function showResult(title: string, description: string, action: string) {
  result.querySelector('h2')!.textContent = title
  result.querySelector('p')!.textContent = description
  replay.textContent = action
  countdown.hidden = true
  result.showModal()
  target = null
  pointer = null
  replay.focus()
}

function frame(now: number) {
  if (map.open || !mode) {
    if (!mode) draw(null)
    previous = now
    requestAnimationFrame(frame)
    return
  }
  if (game.status === 'playing' && countdownRemaining > 0) {
    const ready = mode !== 'hand' || hand.isTrackingMode()
    const label = ready ? String(Math.ceil(countdownRemaining / 1000)) : '等待摄像头就绪'
    if (countdown.textContent !== label) countdown.textContent = label
    countdown.hidden = false
    if (ready) countdownRemaining = Math.max(0, countdownRemaining - (now - previous))
    previous = now
    draw(null)
    requestAnimationFrame(frame)
    return
  }
  countdown.hidden = true
  const before = game.player.r
  const caught = game.glowCaught
  const rare = game.rareCaught
  const handTarget = mode === 'hand' ? hand.sample(now) : null
  if (hand.takePinch()) activateLight(game)
  const steeringByHand = mode === 'hand'
  const localTarget = steeringByHand ? handTarget : target
  const worldTarget = localTarget && { x: localTarget.x + cameraX, y: localTarget.y }
  step(game, worldTarget, Math.min((now - previous) / 1000, 0.05), steeringByHand)
  previous = now
  if (game.status === 'cleared') {
    game = nextLevel(game)
    if (pointer === null) target = null
    updateHud()
  } else if (before !== game.player.r || caught !== game.glowCaught || rare !== game.rareCaught) {
    updateHud()
  }
  updateLight()
  cameraX = Math.max(0, Math.min(width - viewWidth, game.player.x - viewWidth / 2))
  draw(pointer === null && handTarget ? { x: handTarget.x + cameraX, y: handTarget.y } : null)
  if (game.status !== 'playing' && !result.open) {
    const won = game.status === 'won'
    showResult(won ? '三关通关' : '被大鱼吃掉了',
      won ? '你找齐了发光猎物，游出了微光带。' : '留意对方鱼身的大小，以及冲刺前快速摆动的尾巴。',
      won ? '再玩一次' : '重试本关')
  }
  requestAnimationFrame(frame)
}
picker.showModal()
requestAnimationFrame(frame)
