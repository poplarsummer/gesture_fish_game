import './style.css'
import { version } from '../package.json'
import { createHandInput } from './hand-input'
import { activateLight, biteDuration, createGame, currentBands, exitOpen, fishBodyDepth, glowGoal, goal, growthStage, height, initialSize, kelpRoots, levelGates, levelNames, nextLevel, routeGoal, sightRadius, step, viewWidth, width, wreckHull, type Fish, type Point } from './game'

document.querySelector('#version')!.textContent = `v${version}`
const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const size = document.querySelector('#size')!
const progress = document.querySelector('progress')!
const objective = document.querySelector('#objective')!
const result = document.querySelector<HTMLDivElement>('#result')!
const heading = document.querySelector('h1')!
const light = document.querySelector<HTMLButtonElement>('#light')!
const replay = result.querySelector('button')!
const hand = createHandInput(document.querySelector<HTMLButtonElement>('#hand-toggle')!, document.querySelector('#hand-status')!, document.querySelector<HTMLDetailsElement>('#hand-preview')!)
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
  if (event.pointerType !== 'mouse') {
    if (pointer !== null) return
    pointer = event.pointerId
    canvas.setPointerCapture(pointer)
  }
  aim(event)
})
canvas.addEventListener('pointermove', event => {
  if ((event.pointerType === 'mouse' && pointer === null) || event.pointerId === pointer) aim(event)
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
  document.querySelector('header p')!.textContent = game.level === 2
    ? '捏合食指与拇指，或点击探照'
    : game.level === 0 ? '看鱼身大小，吃小鱼、躲大鱼' : '移动鼠标、拖动手指或用食指指向目标'
  size.textContent = `${growthStage(game.player.r)} · 体型 ${game.player.r}`
  const targetSize = game.level === 0 ? goal : routeGoal
  progress.hidden = game.level === 2 || exitOpen(game)
  progress.max = targetSize
  progress.value = game.player.r
  const growToExit = `成长到 ${targetSize} 后开启出口`
  objective.textContent = [
    exitOpen(game) ? '选择海藻林或外海洋流' : growToExit,
    exitOpen(game) ? '游向微光带 · 长大后绕过窄道' : growToExit,
    exitOpen(game) ? '出口已开启 · 游向光环' : `发光猎物 ${game.glowCaught} / ${glowGoal}`,
    game.rareCaught ? (exitOpen(game) ? '已捕获稀有鱼 · 前往微光带' : `已捕获稀有鱼 · ${growToExit}`)
      : exitOpen(game) ? '前往微光带 · 下方沉船可探索' : growToExit,
  ][game.level]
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
  const fromResult = !result.hidden
  game = createGame(level, entrySize)
  cameraX = 0
  target = null
  pointer = null
  result.hidden = true
  updateHud()
  if (fromResult) document.querySelector<HTMLButtonElement>('#restart')!.focus()
}
document.querySelector('#restart')!.addEventListener('click', () => restart(0, initialSize))
replay.addEventListener('click', () => game.status === 'lost' ? restart() : restart(0, initialSize))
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
    ['#238eaa', '#12627c', '#082b3b'],
    ['#387b64', '#164e48', '#092f37'],
    ['#163753', '#10223e', '#080e23'],
    ['#327ba4', '#16577a', '#10314c'],
  ][game.level]
  water.addColorStop(0, colors[0])
  water.addColorStop(0.45, colors[1])
  water.addColorStop(1, colors[2])
  const horizontal = viewport.x / viewport.scale
  const vertical = viewport.y / viewport.scale
  ctx.fillStyle = water
  ctx.fillRect(-horizontal - 1, -vertical - 1, width + horizontal * 2 + 2, height + vertical * 2 + 2)
  for (let i = 0; game.level === 0 && i < 12; i++) {
    const x = i * 145 + 18 * Math.sin(time * .4 + i)
    shape([[x, 0], [x + 48, 0], [x + 264, 560], [x + 120, 560]], '#b5fff210')
  }
  for (let i = 0; i < 44; i++) {
    const x = (i * 137) % width
    const y = (height + (i * 71 - time * (8 + i % 5)) % height) % height
    ellipse(x + 9 * Math.sin(time + i), y, 1 + i % 3, 1 + i % 3, '#abefe761')
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 82 - 28
    const y = 621 - (i * 29) % 62
    ellipse(x, y + 38, 87, 58, i % 2 ? '#174755' : '#21515b')
    ctx.lineCap = 'round'
    for (let j = -1; j <= 1; j++) {
      ctx.beginPath()
      ctx.moveTo(x, y + 19)
      ctx.quadraticCurveTo(x + j * 21, y - 12, x + j * 30 + 6 * Math.sin(time + i), y - 35 - (i * 13 + j * 7) % 33)
      ctx.lineWidth = 5 + i % 4
      ctx.strokeStyle = ['#a76172', '#3d927d', '#b58165'][i % 3]
      ctx.stroke()
    }
  }
}

function drawFish(fish: Fish, player = false, windingUp = false) {
  const r = fish.r
  ctx.save()
  ctx.translate(fish.x, fish.y)
  ctx.rotate(fish.angle)
  if (player) ellipse(0, 0, r + 2, r * fishBodyDepth + 2, '#fff2ae')
  const wag = Math.sin(game.elapsed * (windingUp ? 37 : 12) + fish.r) * r * (windingUp ? .38 : .16)
  shape([[-r * .66, 0], [-r * 1.52 + wag, -r * .56], [-r * 1.52 + wag, r * .56]], fish.color)
  shape([[-r * .49, -r * .45], [-r * .17, -r * .91], [r * .35, -r * .48]], fish.color)
  ellipse(0, 0, r, r * fishBodyDepth, fish.color)
  ellipse(-r * .08, r * .23, r * .59, r * .19, '#ffffff36')
  ellipse(r * .54, -r * .16, r * .16, r * .16, '#fff9e2')
  ellipse(r * .59, -r * .16, r * .09, r * .09, '#092b39')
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
  for (const fish of game.fish) {
    if (fish.glow) {
      ellipse(fish.x, fish.y, 18, 18, '#98e5ff29')
      ellipse(fish.x, fish.y, 5, 5, '#baf5ff')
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
      const slope = band.push.y / band.push.x * 35
      shape([[x, y], [x + 31, y + slope - 2], [x + 43, y + slope], [x + 31, y + slope + 3]], '#b7f5ff71')
    }
  }
  ctx.fillStyle = '#433c355c'
  ctx.fillRect(365, 426, 292, height - 426)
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
  ctx.fillText('沉船舷窗', 499, 411)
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
  reef()
  if (game.level === 3) drawOcean()
  for (const gate of levelGates(game.level)) drawGate(gate, exitOpen(game))
  for (const fish of game.fish) {
    if (fish.rare) ellipse(fish.x, fish.y, fish.r + 9, fish.r + 9, '#ffd98b48')
    drawFish(fish, false, game.elapsed < fish.windupUntil)
  }
  drawBites()
  if (game.level === 1) drawKelp()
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
function frame(now: number) {
  const before = game.player.r
  const caught = game.glowCaught
  const rare = game.rareCaught
  const handTarget = hand.sample(now)
  if (hand.takePinch()) activateLight(game)
  const steeringByHand = hand.isTrackingMode() && pointer === null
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
  if (game.status !== 'playing' && result.hidden) {
    const won = game.status === 'won'
    result.querySelector('h2')!.textContent = won ? '三关通关' : '被大鱼吃掉了'
    result.querySelector('p')!.textContent = won ? '你找齐了发光猎物，游出了微光带。' : '留意对方鱼身的大小，以及冲刺前快速摆动的尾巴。'
    replay.textContent = won ? '再玩一次' : '重试本关'
    result.hidden = false
    replay.focus()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
