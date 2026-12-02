import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { createPinch } from './pinch'
import { height, viewWidth, type Point } from './game'

const assets = import.meta.env.BASE_URL
const sampleInterval = 1000 / 30
const trackingTimeout = 180
const insetX = 0.13
const insetY = 0.12
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const mapAxis = (value: number, inset: number) => clamp((value - inset) / (1 - 2 * inset))

export function createHandInput(button: HTMLButtonElement, status: HTMLElement, preview: HTMLDetailsElement) {
  const feed = preview.querySelector('video')!
  const marker = preview.querySelector<HTMLElement>('.hand-tip')!
  const pinch = createPinch()
  let session: AbortController | null = null
  let stream: MediaStream | null = null
  let detector: HandLandmarker | null = null
  let video: HTMLVideoElement | null = null
  let target: Point | null = null
  let lastSeen = -Infinity
  let lastSample = -Infinity
  let lastVideoTime = -1

  function report(message: string) {
    if (status.textContent !== message) status.textContent = message
  }

  function stop(message = '摄像头已关闭') {
    pinch.reset()
    session?.abort()
    session = null
    stream?.getTracks().forEach(track => track.stop())
    stream = null
    feed.srcObject = null
    preview.hidden = true
    preview.open = false
    marker.hidden = true
    video = null
    detector?.close()
    detector = null
    target = null
    lastSeen = lastSample = -Infinity
    lastVideoTime = -1
    button.textContent = '开启手势'
    button.setAttribute('aria-pressed', 'false')
    report(message)
  }

  async function start() {
    if (session) return
    const current = new AbortController()
    session = current
    button.textContent = '关闭手势'
    button.setAttribute('aria-pressed', 'true')
    report('等待摄像头授权…')
    let failure = '摄像头不可用，可重试摄像头'
    try {
      const input = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      if (current.signal.aborted) {
        input.getTracks().forEach(track => track.stop())
        return
      }
      stream = input
      input.getVideoTracks().forEach(track => {
        track.addEventListener('ended', () => {
          if (!current.signal.aborted) stop('摄像头已断开，可重试摄像头')
        })
      })
      feed.srcObject = input
      video = feed
      preview.hidden = false
      preview.open = !window.matchMedia('(max-width: 560px)').matches
      await feed.play()
      if (current.signal.aborted) return
      failure = '手势模型加载失败，可重试摄像头'
      report('正在加载手势模型…')
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const files = await FilesetResolver.forVisionTasks(assets + 'wasm')
      if (current.signal.aborted) return
      const model = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: assets + 'models/hand_landmarker.task' },
        runningMode: 'VIDEO',
        minTrackingConfidence: 0.4,
        numHands: 1,
      })
      if (current.signal.aborted) {
        model.close()
        return
      }
      detector = model
      report('将一只手放进摄像头画面')
    } catch {
      if (!current.signal.aborted) stop(failure)
    }
  }

  function sample(now: number) {
    if (!detector || !video) return null
    if (video.readyState >= 2 && now - lastSample >= sampleInterval - 2 && video.currentTime !== lastVideoTime) {
      lastSample = now
      lastVideoTime = video.currentTime
      try {
        const landmarks = detector.detectForVideo(video, now).landmarks[0]
        const tip = landmarks?.[8]
        if (tip && landmarks) {
          const aspect = video.videoWidth / video.videoHeight
          pinch.sample(landmarks, aspect)
          const rawX = clamp(1 - tip.x)
          const rawY = clamp(tip.y)
          const x = mapAxis(rawX, insetX) * viewWidth
          const y = mapAxis(rawY, insetY) * height
          if (target && now - lastSeen <= trackingTimeout) {
            const distance = Math.hypot((x - target.x) / viewWidth, (y - target.y) / height)
            const timeConstant = 58 - 43 * clamp(distance / 0.10)
            const blend = 1 - Math.exp(-(now - lastSeen) / timeConstant)
            target = { x: target.x + (x - target.x) * blend, y: target.y + (y - target.y) * blend }
          } else {
            target = { x, y }
          }
          marker.style.left = `${rawX * 100}%`
          marker.style.top = `${rawY * 100}%`
          lastSeen = now
        }
      } catch {
        stop('手势识别中断，可重试摄像头')
        return null
      }
    }
    const tracked = now - lastSeen <= trackingTimeout
    marker.hidden = !tracked
    marker.classList.toggle('pinched', tracked && pinch.isClosed())
    report(tracked ? '正在追踪食指' : '将一只手放进摄像头画面')
    return tracked ? target : null
  }

  button.addEventListener('click', () => session ? stop() : void start())
  window.addEventListener('pagehide', () => stop())
  return { start, stop, sample, takePinch: pinch.take, isTrackingMode: () => detector !== null }
}
