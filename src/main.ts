import './style.css'
import { Game } from './game'
import { Renderer } from './render'
import { HUD } from './ui'

const canvas = document.getElementById('game')
if (!(canvas instanceof HTMLCanvasElement)) {
  throw new Error('No se encontró el canvas #game')
}

const game = new Game()
const renderer = new Renderer(canvas, game)
const hud = new HUD(game, renderer)

game.onToast = (text, kind) => hud.toast(text, kind)
game.onDecision = (record) => hud.showDecision(record)
game.onExerciseClose = (result) => hud.showExerciseClose(result)
game.onGameOver = (report) => hud.showGameOver(report)

if (import.meta.env.DEV) {
  const debugWindow = window as unknown as {
    __UPA__?: { game: Game; renderer: Renderer; hud: HUD }
  }
  debugWindow.__UPA__ = { game, renderer, hud }
}

const hasModal = (): boolean => {
  const root = document.getElementById('modal-root')
  return !!root && root.childElementCount > 0
}

window.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement) return
  if (event.code === 'Space') {
    event.preventDefault()
    if (!hasModal()) hud.togglePause()
    return
  }
  if (!game.started || game.over || hasModal()) return
  if (event.key === '1') game.setSpeed(1)
  else if (event.key === '2') game.setSpeed(2)
  else if (event.key === '4') game.setSpeed(4)
})

document.addEventListener('visibilitychange', () => {
  if (document.hidden && game.started && !game.paused && !game.over) game.setSpeed(0)
})

let last = performance.now()

function frame(now: number): void {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000))
  last = now

  game.update(dt)
  renderer.render(dt)
  hud.update(dt)

  window.requestAnimationFrame(frame)
}

window.requestAnimationFrame(frame)
