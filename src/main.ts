import './style.css'
import { createHandInput } from './hand-input'
import { createGame, exit, goal, height, relation, step, width, type Fish, type Point } from './game'

const canvas = document.querySelector('canvas')!
const ctx = canvas.getContext('2d')!
const size = document.querySelector('#size')!
const progress = document.querySelector('progress')!
const objective = document.querySelector('#objective')!
const result = document.querySelector<HTMLDivElement>('#result')!
const replay = result.querySelector('button')!
const hand = createHandInput(document.querySelector<HTMLButtonElement>('#hand-toggle')!, document.querySelector('#hand-status')!, document.querySelector<HTMLDetailsElement>('#hand-preview')!)
let game = createGame()
let target: Point | null = null
let pointer: number | null = null
let viewport = { x: 0, y: 0, scale: 1 }

function resize() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2)
  canvas.width = Math.round(canvas.clientWidth * ratio)
  canvas.height = Math.round(canvas.clientHeight * ratio)
  const scale = Math.min(canvas.clientWidth / width, canvas.clientHeight / height)
  viewport = { x: (canvas.clientWidth - width * scale) / 2, y: (canvas.clientHeight - height * scale) / 2, scale }
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.translate(viewport.x, viewport.y)
  ctx.scale(scale, scale)
}
new ResizeObserver(resize).observe(canvas)
resize()

function aim(event: PointerEvent) {
  const bounds = canvas.getBoundingClientRect()
  target = {
    x: Math.max(0, Math.min(width, (event.clientX - bounds.left - viewport.x) / viewport.scale)),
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
  size.textContent = `体型 ${game.player.r} / ${goal}`
  progress.value = game.player.r
  objective.textContent = game.player.r >= goal ? '出口已开启 · 游向光环' : '吞食小鱼，开启出口'
}

function restart() {
  const fromResult = !result.hidden
  game = createGame()
  target = null
  pointer = null
  result.hidden = true
  updateHud()
  if (fromResult) document.querySelector<HTMLButtonElement>('#restart')!.focus()
}
document.querySelector('#restart')!.addEventListener('click', restart)
replay.addEventListener('click', restart)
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
  water.addColorStop(0, '#238eaa')
  water.addColorStop(0.45, '#12627c')
  water.addColorStop(1, '#082b3b')
  const horizontal = viewport.x / viewport.scale
  const vertical = viewport.y / viewport.scale
  ctx.fillStyle = water
  ctx.fillRect(-horizontal - 1, -vertical - 1, width + horizontal * 2 + 2, height + vertical * 2 + 2)
  for (let i = 0; i < 8; i++) {
    const x = i * 145 + 18 * Math.sin(time * .4 + i)
    shape([[x, 0], [x + 48, 0], [x + 264, 560], [x + 120, 560]], '#b5fff210')
  }
  for (let i = 0; i < 44; i++) {
    const x = (i * 137) % width
    const y = (height + (i * 71 - time * (8 + i % 5)) % height) % height
    ellipse(x + 9 * Math.sin(time + i), y, 1 + i % 3, 1 + i % 3, '#abefe761')
  }
  for (let i = 0; i < 14; i++) {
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

function drawFish(fish: Fish, player = false) {
  const state = relation(game.player, fish)
  const r = fish.r
  ctx.save()
  ctx.translate(fish.x, fish.y)
  if (player || state !== 'neutral') {
    const color = player ? '#fff1a3' : state === 'prey' ? '#a0ffdc' : '#ffd3a4'
    const y = -r - 11
    shape(state === 'danger' && !player ? [[0, y - 7], [-7, y + 4], [7, y + 4]] :
      [[0, y - 6], [-6, y], [0, y + 6], [6, y]], color)
  }
  ctx.rotate(fish.angle)
  if (player && game.flash > 0) ellipse(0, 0, r + 12, r + 12, '#bbffe94d')
  const wag = Math.sin(game.elapsed * 12 + fish.r) * r * 0.16
  shape([[-r * .66, 0], [-r * 1.52 + wag, -r * .56], [-r * 1.52 + wag, r * .56]], fish.color)
  shape([[-r * .49, -r * .45], [-r * .17, -r * .91], [r * .35, -r * .48]], fish.color)
  ellipse(0, 0, r, r * .61, fish.color)
  ellipse(-r * .08, r * .23, r * .59, r * .19, '#ffffff36')
  ellipse(r * .54, -r * .16, r * .16, r * .16, '#fff9e2')
  ellipse(r * .59, -r * .16, r * .09, r * .09, '#092b39')
  ctx.restore()
}

function draw(handTarget: Point | null) {
  reef()
  const open = game.player.r >= goal
  ctx.save()
  ctx.translate(exit.x, exit.y)
  ellipse(0, 0, exit.r, exit.r, open ? '#79ffd83d' : '#052c4266')
  ctx.beginPath()
  ctx.arc(0, 0, exit.r, 0, 2 * Math.PI)
  ctx.setLineDash(open ? [] : [6, 6])
  ctx.lineWidth = 3
  ctx.strokeStyle = open ? '#a0ffdc' : '#a2c7ce'
  ctx.stroke()
  ctx.font = 'bold 18px system-ui'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#fff'
  ctx.fillText(open ? '出口' : '未开启', 0, 0)
  ctx.restore()
  for (const fish of game.fish) drawFish(fish)
  if (handTarget && game.status === 'playing') {
    const x = Math.max(10, Math.min(width - 10, handTarget.x))
    const y = Math.max(10, Math.min(height - 10, handTarget.y))
    ellipse(x, y, 8, 8, '#082b3bcc')
    ellipse(x, y, 4, 4, '#d7fff3')
  }
  drawFish(game.player, true)
}

let previous = performance.now()
function frame(now: number) {
  const before = game.player.r
  const handTarget = hand.sample(now)
  const steeringByHand = hand.isTrackingMode() && pointer === null
  step(game, steeringByHand ? handTarget : target, Math.min((now - previous) / 1000, 0.05), steeringByHand ? 12 : undefined)
  previous = now
  if (before !== game.player.r) updateHud()
  draw(pointer === null ? handTarget : null)
  if (game.status !== 'playing' && result.hidden) {
    const won = game.status === 'won'
    result.querySelector('h2')!.textContent = won ? '浅水礁区通关' : '被大鱼吃掉了'
    result.querySelector('p')!.textContent = won ? '你已长到目标体型，并游出礁区。' : '留意带三角标记的捕食者。'
    result.hidden = false
    replay.focus()
  }
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
