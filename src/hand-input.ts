import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { height, width, type Point } from './game'

const assets = import.meta.env.BASE_URL
const sampleInterval = 1000 / 20
const trackingTimeout = 160

export function createHandInput(button: HTMLButtonElement, status: HTMLElement) {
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

  function stop(message = '可用鼠标或触屏操作') {
    session?.abort()
    session = null
    stream?.getTracks().forEach(track => track.stop())
    stream = null
    if (video) video.srcObject = null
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
    const current = new AbortController()
    session = current
    button.textContent = '关闭手势'
    button.setAttribute('aria-pressed', 'true')
    report('等待摄像头授权…')
    let failure = '摄像头不可用，仍可用鼠标或触屏'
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
          if (!current.signal.aborted) stop('摄像头已断开，仍可用鼠标或触屏')
        })
      })
      const feed = document.createElement('video')
      feed.muted = true
      feed.playsInline = true
      feed.srcObject = input
      video = feed
      await feed.play()
      if (current.signal.aborted) return
      failure = '手势模型加载失败，仍可用鼠标或触屏'
      report('正在加载手势模型…')
      const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision')
      const files = await FilesetResolver.forVisionTasks(assets + 'wasm')
      if (current.signal.aborted) return
      const model = await HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: assets + 'models/hand_landmarker.task' },
        runningMode: 'VIDEO',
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
    if (video.readyState >= 2 && now - lastSample >= sampleInterval && video.currentTime !== lastVideoTime) {
      lastSample = now
      lastVideoTime = video.currentTime
      try {
        const tip = detector.detectForVideo(video, now).landmarks[0]?.[8]
        if (tip) {
          const x = Math.max(0, Math.min(1, 1 - tip.x)) * width
          const y = Math.max(0, Math.min(1, tip.y)) * height
          target = target && now - lastSeen <= trackingTimeout
            ? { x: target.x + (x - target.x) * 0.42, y: target.y + (y - target.y) * 0.42 }
            : { x, y }
          lastSeen = now
        }
      } catch {
        stop('手势识别中断，仍可用鼠标或触屏')
        return null
      }
    }
    const tracked = now - lastSeen <= trackingTimeout
    report(tracked ? '正在追踪食指' : '将一只手放进摄像头画面')
    return tracked ? target : null
  }

  button.addEventListener('click', () => session ? stop() : void start())
  window.addEventListener('pagehide', () => stop())
  return { sample }
}
