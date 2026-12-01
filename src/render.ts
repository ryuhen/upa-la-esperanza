import { MAP_H, MAP_W, TILE } from './config'
import { clamp, hash2 } from './core'
import type { Game } from './game'
import { T, type Animal, type Worker } from './types'

const MAP_PX_W = MAP_W * TILE
const MAP_PX_H = MAP_H * TILE

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace('#', ''), 16)
  const r = clamp(((n >> 16) & 255) + amount, 0, 255)
  const g = clamp(((n >> 8) & 255) + amount, 0, 255)
  const b = clamp((n & 255) + amount, 0, 255)
  return `rgb(${r | 0},${g | 0},${b | 0})`
}

function mix(a: [number, number, number], b: [number, number, number], t: number): string {
  const x = clamp(t, 0, 1)
  return `rgb(${(a[0] + (b[0] - a[0]) * x) | 0},${(a[1] + (b[1] - a[1]) * x) | 0},${(a[2] + (b[2] - a[2]) * x) | 0})`
}

const DRY_GRASS: [number, number, number] = [163, 150, 92]
const LUSH_GRASS: [number, number, number] = [88, 148, 79]
const DIRT: [number, number, number] = [134, 106, 72]

export class Renderer {
  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private game: Game
  private terrain: HTMLCanvasElement
  private tctx: CanvasRenderingContext2D
  private statics: HTMLCanvasElement
  private sctx: CanvasRenderingContext2D

  camX = MAP_PX_W / 2
  camY = MAP_PX_H / 2
  zoom = 1
  private fitted = false
  private dpr = 1
  private cssW = 1
  private cssH = 1

  private dragging = false
  private downX = 0
  private downY = 0
  private lastX = 0
  private lastY = 0
  private moved = false
  private hover: { x: number; y: number } | null = null
  private keys = new Set<string>()
  private time = 0
  private flash = 0

  private rainX = new Float32Array(700)
  private rainY = new Float32Array(700)
  private rainL = new Float32Array(700)
  private rainS = new Float32Array(700)
  private dustX = new Float32Array(120)
  private dustY = new Float32Array(120)
  private dustS = new Float32Array(120)

  constructor(canvas: HTMLCanvasElement, game: Game) {
    this.canvas = canvas
    this.game = game
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No se pudo crear el contexto 2D')
    this.ctx = ctx

    this.terrain = document.createElement('canvas')
    this.terrain.width = MAP_PX_W
    this.terrain.height = MAP_PX_H
    this.tctx = this.terrain.getContext('2d')!
    this.statics = document.createElement('canvas')
    this.statics.width = MAP_PX_W
    this.statics.height = MAP_PX_H
    this.sctx = this.statics.getContext('2d')!

    for (let i = 0; i < 700; i++) {
      this.rainX[i] = Math.random() * 2000
      this.rainY[i] = Math.random() * 1200
      this.rainL[i] = 8 + Math.random() * 12
      this.rainS[i] = 620 + Math.random() * 520
    }
    for (let i = 0; i < 120; i++) {
      this.dustX[i] = Math.random() * 2000
      this.dustY[i] = Math.random() * 1200
      this.dustS[i] = 10 + Math.random() * 26
    }

    this.bakeTerrainAll()
    this.bakeStatic()
    game.map.consumeDirty(game.map.n)

    this.bindInput()
  }

  /* ------------------------------------------------------------------ */
  /* Entrada / cámara                                                    */
  /* ------------------------------------------------------------------ */

  private bindInput(): void {
    const c = this.canvas
    c.addEventListener('contextmenu', (e) => e.preventDefault())
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.button !== 2 && e.button !== 1) return
      this.dragging = true
      this.moved = false
      this.downX = e.offsetX
      this.downY = e.offsetY
      this.lastX = e.offsetX
      this.lastY = e.offsetY
      c.setPointerCapture(e.pointerId)
    })
    c.addEventListener('pointermove', (e) => {
      if (this.dragging) {
        const dx = e.offsetX - this.lastX
        const dy = e.offsetY - this.lastY
        if (Math.abs(e.offsetX - this.downX) + Math.abs(e.offsetY - this.downY) > 5) this.moved = true
        this.camX -= dx / this.zoom
        this.camY -= dy / this.zoom
        this.lastX = e.offsetX
        this.lastY = e.offsetY
        this.clampCamera()
      }
      this.hover = this.screenToTile(e.offsetX, e.offsetY)
    })
    const end = (e: PointerEvent): void => {
      if (!this.dragging) return
      this.dragging = false
      if (!this.moved) {
        const t = this.screenToTile(e.offsetX, e.offsetY)
        if (t && this.game.map.inside(t.x, t.y)) this.game.selected = t
      }
    }
    c.addEventListener('pointerup', end)
    c.addEventListener('pointercancel', () => {
      this.dragging = false
    })
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        const mx = e.offsetX - this.cssW / 2
        const my = e.offsetY - this.cssH / 2
        const wx = this.camX + mx / this.zoom
        const wy = this.camY + my / this.zoom
        const factor = e.deltaY < 0 ? 1.14 : 1 / 1.14
        this.zoom = clamp(this.zoom * factor, 0.55, 2.6)
        this.camX = wx - mx / this.zoom
        this.camY = wy - my / this.zoom
        this.clampCamera()
      },
      { passive: false },
    )
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
        this.keys.add(e.key.toLowerCase())
        if (e.key.startsWith('Arrow')) e.preventDefault()
      }
    })
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase())
    })
    window.addEventListener('blur', () => this.keys.clear())
  }

  private screenToTile(sx: number, sy: number): { x: number; y: number } | null {
    const wx = this.camX + (sx - this.cssW / 2) / this.zoom
    const wy = this.camY + (sy - this.cssH / 2) / this.zoom
    return { x: Math.floor(wx / TILE), y: Math.floor(wy / TILE) }
  }

  private viewRect(): { x0: number; y0: number; x1: number; y1: number } {
    const w = this.cssW / this.zoom
    const h = this.cssH / this.zoom
    return {
      x0: this.camX - w / 2 - TILE,
      y0: this.camY - h / 2 - TILE,
      x1: this.camX + w / 2 + TILE,
      y1: this.camY + h / 2 + TILE,
    }
  }

  private fitCamera(): void {
    const fit = Math.min(this.cssW / MAP_PX_W, this.cssH / MAP_PX_H) * 0.97
    this.zoom = clamp(fit, 0.55, 1.25)
    this.camX = MAP_PX_W / 2
    this.camY = MAP_PX_H / 2
    this.clampCamera()
  }

  private clampCamera(): void {
    const vw = this.cssW / this.zoom
    const vh = this.cssH / this.zoom
    if (vw >= MAP_PX_W) this.camX = MAP_PX_W / 2
    else this.camX = clamp(this.camX, vw / 2, MAP_PX_W - vw / 2)
    if (vh >= MAP_PX_H) this.camY = MAP_PX_H / 2
    else this.camY = clamp(this.camY, vh / 2, MAP_PX_H - vh / 2)
  }

  centerOn(x: number, y: number): void {
    this.camX = x * TILE + TILE / 2
    this.camY = y * TILE + TILE / 2
    this.zoom = Math.max(this.zoom, 1.15)
    this.clampCamera()
  }

  /* ------------------------------------------------------------------ */
  /* Capa de terreno                                                     */
  /* ------------------------------------------------------------------ */

  private bakeTerrainAll(): void {
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) this.drawTerrainTile(this.tctx, x, y)
    }
  }

  private drawTerrainTile(g: CanvasRenderingContext2D, x: number, y: number): void {
    const m = this.game.map
    const i = m.idx(x, y)
    const px = x * TILE
    const py = y * TILE
    const k = m.kind[i]
    const bio = m.biomass[i]
    const moist = m.moisture[i]
    const mud = m.mud[i]
    const weeds = m.weeds[i]

    if (k === T.Water) {
      g.fillStyle = '#3a7f9f'
      g.fillRect(px, py, TILE, TILE)
      g.fillStyle = 'rgba(140,210,230,0.16)'
      g.fillRect(px + 3, py + (hash2(x, y) * 12 + 4), TILE - 8, 2)
      g.fillStyle = 'rgba(20,60,85,0.18)'
      g.fillRect(px, py + TILE - 5, TILE, 5)
      return
    }

    if (k === T.Road || k === T.Dirt || k === T.Building) {
      const road = k === T.Road
      g.fillStyle = road ? '#a58a5d' : mix(DIRT, [150, 122, 84], hash2(x, y) * 0.35)
      g.fillRect(px, py, TILE, TILE)
      for (let s = 0; s < 3; s++) {
        const r = hash2(x + s * 7, y + s * 13)
        g.fillStyle = r > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(60,40,20,0.12)'
        const sx = px + 4 + r * (TILE - 10)
        const sy = py + 4 + hash2(x - s, y + 4) * (TILE - 10)
        g.fillRect(sx, sy, 2 + (r * 3) | 0, 2)
      }
      if (mud > 0.1) {
        g.fillStyle = `rgba(66,48,33,${clamp(mud * 0.55, 0, 0.6)})`
        g.fillRect(px, py, TILE, TILE)
        const p = hash2(x + 3, y + 9)
        g.fillStyle = `rgba(92,120,125,${clamp(mud * 0.25, 0, 0.35)})`
        g.beginPath()
        g.ellipse(px + 10 + p * 12, py + 14 + p * 8, 5, 2.4, 0, 0, Math.PI * 2)
        g.fill()
      }
      return
    }

    // Pasto, suelo desnudo, cerca, portón, árbol
    let base: string
    if (bio < 0.08) {
      base = mix(DIRT, [120, 100, 70], hash2(x, y) * 0.4)
    } else {
      const lush = clamp(bio * 0.85 + moist * 0.2, 0, 1)
      base = mix(DRY_GRASS, LUSH_GRASS, lush)
    }
    g.fillStyle = base
    g.fillRect(px, py, TILE, TILE)

    if (k !== T.Bare && bio >= 0.1) {
      for (let s = 0; s < 4; s++) {
        const r = hash2(x * 3 + s * 11, y * 5 + s * 7)
        g.fillStyle = r > 0.55 ? 'rgba(255,255,255,0.05)' : 'rgba(20,60,20,0.08)'
        g.fillRect(px + 3 + r * (TILE - 8), py + 3 + hash2(x + s, y - s) * (TILE - 8), 2, 3)
      }
    }

    if (weeds > 0.14) {
      const count = clamp(Math.ceil(weeds * 6), 1, 6)
      for (let s = 0; s < count; s++) {
        const r = hash2(x * 9 + s * 5, y * 11 + s * 3)
        const wx = px + 3 + r * (TILE - 6)
        const wy = py + 5 + hash2(x - s, y + s) * (TILE - 10)
        g.strokeStyle = `rgba(150,150,60,${0.5 + weeds * 0.4})`
        g.lineWidth = 1.4
        g.beginPath()
        g.moveTo(wx, wy + 5)
        g.lineTo(wx + (r - 0.5) * 4, wy)
        g.stroke()
      }
    }

    if (mud > 0.12) {
      g.fillStyle = `rgba(66,48,33,${clamp(mud * 0.55, 0, 0.62)})`
      g.fillRect(px, py, TILE, TILE)
    }

    if (k === T.Crop) {
      g.fillStyle = '#6c4f33'
      g.fillRect(px, py, TILE, TILE)
      g.fillStyle = 'rgba(0,0,0,0.12)'
      for (let row = 0; row < 4; row++) {
        g.fillRect(px + 2, py + 4 + row * 7, TILE - 4, 2)
      }
      const stage = clamp(bio, 0, 1)
      const plantH = 3 + stage * 11
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 3; col++) {
          const cx = px + 6 + col * 10
          const cy = py + 7 + row * 7
          g.strokeStyle = stage > 0.9 ? '#d8b74a' : stage > 0.5 ? '#7fb14c' : '#86a94e'
          g.lineWidth = 1.6
          g.beginPath()
          g.moveTo(cx, cy + 2)
          g.lineTo(cx, cy - plantH * 0.35)
          g.moveTo(cx, cy - plantH * 0.1)
          g.lineTo(cx - 3, cy - plantH * 0.3)
          g.moveTo(cx, cy - plantH * 0.2)
          g.lineTo(cx + 3, cy - plantH * 0.42)
          g.stroke()
        }
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Capa estática: árboles, cercas, edificios, etiquetas                */
  /* ------------------------------------------------------------------ */

  private bakeStatic(): void {
    const g = this.sctx
    const m = this.game.map
    g.clearRect(0, 0, MAP_PX_W, MAP_PX_H)

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const i = m.idx(x, y)
        const k = m.kind[i]
        const px = x * TILE
        const py = y * TILE
        if (k === T.Tree) {
          g.fillStyle = 'rgba(20,30,15,0.22)'
          g.beginPath()
          g.ellipse(px + 18, py + 24, 12, 5, 0, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = '#5b4227'
          g.fillRect(px + 14, py + 14, 4, 12)
          const r1 = hash2(x, y)
          g.fillStyle = r1 > 0.5 ? '#39703a' : '#437d3f'
          g.beginPath()
          g.arc(px + 16, py + 12, 11, 0, Math.PI * 2)
          g.fill()
          g.fillStyle = 'rgba(150,210,120,0.22)'
          g.beginPath()
          g.arc(px + 12, py + 8, 6, 0, Math.PI * 2)
          g.fill()
        } else if (k === T.Fence) {
          const dmg = m.fenceDamage[i]
          g.strokeStyle = dmg ? '#7d5a3a' : '#6f4f2f'
          g.lineWidth = 2.4
          g.beginPath()
          g.moveTo(px + 2, py + 13)
          g.lineTo(px + TILE - 2, py + 11)
          g.moveTo(px + 2, py + 21)
          g.lineTo(px + TILE - 2, py + 19)
          g.stroke()
          g.fillStyle = '#5d4128'
          g.fillRect(px + 4, py + 8, 3, 18)
          g.fillRect(px + TILE - 7, py + 8, 3, 18)
          if (dmg) {
            g.strokeStyle = 'rgba(220,90,70,0.85)'
            g.lineWidth = 2
            g.beginPath()
            g.moveTo(px + 9, py + 9)
            g.lineTo(px + 17, py + 24)
            g.stroke()
          }
        } else if (k === T.Gate) {
          g.fillStyle = '#5d4128'
          g.fillRect(px + 3, py + 8, 4, 20)
          g.fillRect(px + TILE - 9, py + 8, 4, 20)
          g.strokeStyle = 'rgba(120,90,55,0.55)'
          g.lineWidth = 2
          g.beginPath()
          g.moveTo(px + 7, py + 10)
          g.lineTo(px + TILE - 9, py + 24)
          g.stroke()
        }
      }
    }

    for (const t of m.troughs) {
      const px = t.x * TILE
      const py = t.y * TILE
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.fillRect(px + 4, py + 10, TILE * 2 - 4, TILE - 14)
      g.fillStyle = '#8b8f86'
      g.fillRect(px + 2, py + 7, TILE * 2 - 4, TILE - 10)
      g.fillStyle = '#6f736b'
      g.fillRect(px + 5, py + 10, TILE * 2 - 10, TILE - 14)
    }

    for (const s of m.structures) {
      const px = s.x * TILE
      const py = s.y * TILE
      const w = s.w * TILE
      const h = s.h * TILE
      if (s.w <= 1 && s.h <= 1) {
        g.fillStyle = 'rgba(0,0,0,0.25)'
        g.fillRect(px + 6, py + 8, TILE - 8, TILE - 10)
        g.fillStyle = '#7d8b8f'
        g.fillRect(px + 4, py + 6, TILE - 8, TILE - 10)
        g.fillStyle = '#4a5a60'
        g.fillRect(px + 10, py + 12, 6, 10)
        g.fillStyle = '#c9d1cc'
        g.fillRect(px + 18, py + 10, 4, 14)
        continue
      }
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(px + 7, py + 9, w - 4, h - 4)
      g.fillStyle = shade(s.tone, -22)
      g.fillRect(px + 3, py + 3, w - 6, h - 6)
      g.fillStyle = s.tone
      g.fillRect(px + 7, py + 6, w - 14, h - 16)
      g.fillStyle = shade(s.tone, 18)
      g.fillRect(px + 7, py + 6, w - 14, Math.max(8, h * 0.32))
      g.fillStyle = 'rgba(0,0,0,0.14)'
      for (let rx = px + 12; rx < px + w - 12; rx += 13) {
        g.fillRect(rx, py + 8, 2, h - 20)
      }
      g.fillStyle = '#332418'
      g.fillRect(px + w / 2 - 9, py + h - 24, 18, 20)
      g.fillStyle = '#14100c'
      g.fillRect(px + w / 2 - 9, py + h - 24, 18, 3)
      g.fillStyle = 'rgba(255,255,255,0.82)'
      g.font = '600 10px "Segoe UI", system-ui, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'top'
      g.fillText(s.name.toUpperCase(), px + w / 2, py + 9)
    }

    g.textAlign = 'left'
    g.textBaseline = 'top'
    g.font = '700 11px "Segoe UI", system-ui, sans-serif'
    for (const z of m.zones) {
      if (z.kind === 'road') continue
      g.fillStyle = 'rgba(255,255,250,0.30)'
      g.fillText(z.name.toUpperCase(), z.x * TILE + 7, z.y * TILE + 7)
    }

    m.staticDirty = false
  }

  /* ------------------------------------------------------------------ */
  /* Frame principal                                                     */
  /* ------------------------------------------------------------------ */

  render(dt: number): void {
    this.time += dt
    this.resizeIfNeeded()
    if (!this.fitted && this.cssW > 20) {
      this.fitCamera()
      this.fitted = true
    }

    const pan = (430 * dt) / this.zoom
    if (this.keys.has('arrowleft') || this.keys.has('a')) this.camX -= pan
    if (this.keys.has('arrowright') || this.keys.has('d')) this.camX += pan
    if (this.keys.has('arrowup') || this.keys.has('w')) this.camY -= pan
    if (this.keys.has('arrowdown') || this.keys.has('s')) this.camY += pan
    this.clampCamera()

    if (this.game.map.staticDirty) this.bakeStatic()
    const dirty = this.game.map.consumeDirty(650)
    for (const i of dirty) this.drawTerrainTile(this.tctx, i % MAP_W, (i / MAP_W) | 0)

    const ctx = this.ctx
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.fillStyle = '#26342b'
    ctx.fillRect(0, 0, this.cssW, this.cssH)

    ctx.save()
    ctx.translate(this.cssW / 2, this.cssH / 2)
    ctx.scale(this.zoom, this.zoom)
    ctx.translate(-this.camX, -this.camY)
    ctx.imageSmoothingEnabled = true

    ctx.drawImage(this.terrain, 0, 0)
    ctx.drawImage(this.statics, 0, 0)

    this.drawTroughs(ctx)
    this.drawEntities(ctx)
    this.drawTaskMarkers(ctx)
    this.drawFire(ctx)
    this.drawSelection(ctx)
    ctx.restore()

    this.drawWeather(ctx, dt)
  }

  private resizeIfNeeded(): void {
    const cw = this.canvas.clientWidth
    const ch = this.canvas.clientHeight
    if (cw < 2 || ch < 2) return
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    if (cw !== this.cssW || ch !== this.cssH || dpr !== this.dpr) {
      this.cssW = cw
      this.cssH = ch
      this.dpr = dpr
      this.canvas.width = Math.round(cw * dpr)
      this.canvas.height = Math.round(ch * dpr)
      if (this.fitted) this.fitCamera()
    }
  }

  /* ------------------------------------------------------------------ */
  /* Entidades                                                           */
  /* ------------------------------------------------------------------ */

  private drawEntities(ctx: CanvasRenderingContext2D): void {
    const v = this.viewRect()
    const alpha = this.game.alpha
    const list: Array<{ y: number; a?: Animal; w?: Worker }> = []

    for (const a of this.game.animals) {
      const x = a.px + (a.x - a.px) * alpha
      const y = a.py + (a.y - a.py) * alpha
      if (x * TILE < v.x0 || x * TILE > v.x1 || y * TILE < v.y0 || y * TILE > v.y1) continue
      list.push({ y, a })
    }
    for (const w of this.game.workers) {
      const x = w.px + (w.x - w.px) * alpha
      const y = w.py + (w.y - w.py) * alpha
      if (x * TILE < v.x0 || x * TILE > v.x1 || y * TILE < v.y0 || y * TILE > v.y1) continue
      list.push({ y, w })
    }
    list.sort((p, q) => p.y - q.y)

    for (const item of list) {
      if (item.a) {
        const x = (item.a.px + (item.a.x - item.a.px) * alpha) * TILE
        const y = (item.a.py + (item.a.y - item.a.py) * alpha) * TILE
        this.drawAnimal(ctx, item.a, x, y)
      } else if (item.w) {
        const x = (item.w.px + (item.w.x - item.w.px) * alpha) * TILE
        const y = (item.w.py + (item.w.y - item.w.py) * alpha) * TILE
        this.drawWorker(ctx, item.w, x, y)
      }
    }
  }

  private drawAnimal(ctx: CanvasRenderingContext2D, a: Animal, x: number, y: number): void {
    const dir = Math.atan2(a.dirY, a.dirX)
    const scale = a.kind === 'vaca' ? 1 : a.kind === 'cerdo' ? 0.74 : 0.46

    ctx.fillStyle = 'rgba(15,25,15,0.22)'
    ctx.beginPath()
    ctx.ellipse(x + 1, y + 4, 10 * scale, 4.5 * scale, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(dir)
    ctx.scale(scale, scale)

    if (a.kind === 'vaca') {
      ctx.fillStyle = '#4a3a2a'
      for (const [lx, ly] of [
        [-6, -5],
        [-6, 5],
        [4, -5],
        [4, 5],
      ]) {
        ctx.beginPath()
        ctx.ellipse(lx, ly, 2.2, 1.4, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = a.color
      ctx.strokeStyle = 'rgba(60,45,35,0.5)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(-1, 0, 11, 7, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'rgba(55,45,38,0.32)'
      ctx.beginPath()
      ctx.ellipse(-4, -2.5, 3.2, 2.2, 0.3, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(2.5, 2.2, 2.4, 1.7, -0.2, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = a.color
      ctx.beginPath()
      ctx.ellipse(9.5, 0, 5, 4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(60,45,35,0.55)'
      ctx.stroke()
      ctx.fillStyle = '#e8d6b8'
      ctx.beginPath()
      ctx.ellipse(12, -2.6, 1.7, 1.1, 0, 0, Math.PI * 2)
      ctx.ellipse(12, 2.6, 1.7, 1.1, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#d9c9a0'
      ctx.lineWidth = 1.4
      ctx.beginPath()
      ctx.moveTo(7, -4)
      ctx.lineTo(3, -7)
      ctx.moveTo(7, 4)
      ctx.lineTo(3, 7)
      ctx.stroke()
      ctx.strokeStyle = 'rgba(50,38,30,0.7)'
      ctx.beginPath()
      ctx.moveTo(-11, 0)
      ctx.lineTo(-14, 3)
      ctx.stroke()
      ctx.fillStyle = '#2a211b'
      ctx.beginPath()
      ctx.arc(11, -1.6, 0.8, 0, Math.PI * 2)
      ctx.arc(11, 1.6, 0.8, 0, Math.PI * 2)
      ctx.fill()
    } else if (a.kind === 'cerdo') {
      ctx.fillStyle = a.color
      ctx.strokeStyle = 'rgba(120,70,70,0.5)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(0, 0, 11, 7.5, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(9, 0, 5, 4.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#c97e7e'
      ctx.beginPath()
      ctx.ellipse(12, 0, 2.2, 2.8, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#5a3c3c'
      ctx.beginPath()
      ctx.arc(8, -2, 0.7, 0, Math.PI * 2)
      ctx.arc(8, 2, 0.7, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(140,60,60,0.4)'
      ctx.beginPath()
      ctx.ellipse(-6, -3, 3, 1.8, 0.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#8f5555'
      ctx.beginPath()
      ctx.moveTo(-11, 0)
      ctx.quadraticCurveTo(-14, 1, -13, 4)
      ctx.stroke()
    } else {
      ctx.fillStyle = a.color
      ctx.strokeStyle = 'rgba(120,100,60,0.5)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#e8b23c'
      ctx.beginPath()
      ctx.moveTo(11, 0)
      ctx.lineTo(16, 2.5)
      ctx.lineTo(11, 4)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#c9563f'
      ctx.beginPath()
      ctx.arc(7, -2, 2.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(7, 2, 2.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#2a211b'
      ctx.beginPath()
      ctx.arc(10, -1.4, 1.1, 0, Math.PI * 2)
      ctx.arc(10, 1.4, 1.1, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()

    const iconY = y - (a.kind === 'vaca' ? 17 : 13)
    if (a.sick) {
      ctx.fillStyle = '#e2574c'
      ctx.beginPath()
      ctx.arc(x, iconY, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x - 2, iconY)
      ctx.lineTo(x + 2, iconY)
      ctx.moveTo(x, iconY - 2)
      ctx.lineTo(x, iconY + 2)
      ctx.stroke()
    } else if (a.thirst > 88) {
      ctx.fillStyle = '#4d9fd6'
      ctx.beginPath()
      ctx.arc(x, iconY, 4, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#fff'
      ctx.font = 'bold 7px system-ui'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('!', x, iconY + 0.5)
    } else if (a.stress > 82) {
      ctx.fillStyle = '#d9a13c'
      ctx.beginPath()
      ctx.arc(x, iconY, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  private drawWorker(ctx: CanvasRenderingContext2D, w: Worker, x: number, y: number): void {
    ctx.fillStyle = 'rgba(15,25,15,0.24)'
    ctx.beginPath()
    ctx.ellipse(x + 1, y + 5, 7, 3.4, 0, 0, Math.PI * 2)
    ctx.fill()

    ctx.strokeStyle = '#3a2f24'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 3, y + 5)
    ctx.lineTo(x - 4, y + 1)
    ctx.moveTo(x + 3, y + 5)
    ctx.lineTo(x + 4, y + 1)
    ctx.stroke()

    ctx.fillStyle = w.color
    ctx.strokeStyle = 'rgba(20,25,20,0.5)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(x, y - 1, 6, 7, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()

    ctx.fillStyle = '#e7bd92'
    ctx.beginPath()
    ctx.arc(x, y - 8, 4.2, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = '#d8bf78'
    ctx.beginPath()
    ctx.ellipse(x, y - 10, 7, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#b89e5b'
    ctx.fillRect(x - 5, y - 10, 10, 1.6)

    if (w.state === 'trabajando') {
      const swing = Math.sin(this.time * 9 + w.id) * 0.7
      ctx.save()
      ctx.translate(x + 5, y - 2)
      ctx.rotate(-0.5 + swing)
      ctx.strokeStyle = '#6d5436'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(8, 0)
      ctx.stroke()
      ctx.fillStyle = '#aab0a6'
      ctx.fillRect(8, -1.5, 4, 3)
      ctx.restore()
    }

    if (this.zoom > 1.02) {
      ctx.font = '600 8px "Segoe UI", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'bottom'
      ctx.lineWidth = 2.4
      ctx.strokeStyle = 'rgba(10,15,10,0.75)'
      ctx.strokeText(w.name.split(' ')[0], x, y - 14)
      ctx.fillStyle = '#f2f0e6'
      ctx.fillText(w.name.split(' ')[0], x, y - 14)
    }
  }

  private drawTroughs(ctx: CanvasRenderingContext2D): void {
    const pump = this.game.equipment.operational('bomba')
    for (const t of this.game.map.troughs) {
      const x = t.x * TILE + 5
      const y = t.y * TILE + 10
      const w = TILE * 2 - 10
      const h = TILE - 14
      if (pump) {
        ctx.fillStyle = '#4d93b8'
        ctx.fillRect(x, y, w, h)
        ctx.fillStyle = `rgba(180,230,245,${0.18 + Math.sin(this.time * 2 + t.x) * 0.06})`
        ctx.fillRect(x + 2, y + 2, w - 4, 2)
      } else {
        ctx.fillStyle = '#5a4b3a'
        ctx.fillRect(x, y, w, h)
        ctx.strokeStyle = 'rgba(200,180,140,0.35)'
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
      }
    }
  }

  private drawTaskMarkers(ctx: CanvasRenderingContext2D): void {
    const pulse = 1 + Math.sin(this.time * 4) * 0.08
    for (const task of this.game.tasks) {
      const x = task.x * TILE + TILE / 2
      const y = task.y * TILE + 2
      const color = task.priority === 0 ? '#e2574c' : task.priority === 1 ? '#e6b34a' : '#8fb7c9'
      ctx.fillStyle = 'rgba(0,0,0,0.25)'
      ctx.beginPath()
      ctx.arc(x + 1, y + 2, 7 * pulse, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(x, y, 7 * pulse, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.fillStyle = '#241d16'
      ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('!', x, y + 0.5)
      if (task.workerId !== null) {
        ctx.fillStyle = 'rgba(255,255,255,0.75)'
        ctx.beginPath()
        ctx.arc(x + 6, y + 6, 2.2, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }

  private drawFire(ctx: CanvasRenderingContext2D): void {
    const m = this.game.map
    let drawn = 0
    for (let i = 0; i < m.n && drawn < 100; i++) {
      const f = m.fire[i]
      if (f <= 0) continue
      drawn++
      const x = (i % m.w) * TILE + TILE / 2
      const y = ((i / m.w) | 0) * TILE + TILE / 2
      const flick = 0.7 + Math.sin(this.time * 12 + x * 0.4 + y) * 0.3
      const r = (5 + f * 7) * flick
      ctx.fillStyle = 'rgba(255,110,30,0.22)'
      ctx.beginPath()
      ctx.arc(x, y, r * 1.9, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#f07a25'
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#ffd27a'
      ctx.beginPath()
      ctx.arc(x, y - 1, r * 0.45, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = `rgba(90,80,70,${0.08 + f * 0.1})`
      ctx.beginPath()
      ctx.arc(x + Math.sin(this.time + i) * 5, y - 10 - f * 6, 5 + f * 4, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  private drawSelection(ctx: CanvasRenderingContext2D): void {
    const m = this.game.map
    const sel = this.game.selected
    if (sel) {
      const zoneId = m.zoneAt(sel.x, sel.y)
      const z = m.zones[zoneId]
      if (z) {
        ctx.strokeStyle = 'rgba(255,255,255,0.20)'
        ctx.lineWidth = 1.4
        ctx.setLineDash([])
        ctx.strokeRect(z.x * TILE + 1, z.y * TILE + 1, z.w * TILE - 2, z.h * TILE - 2)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'
      ctx.lineWidth = 1.8
      ctx.setLineDash([6, 4])
      ctx.lineDashOffset = -this.time * 18
      ctx.strokeRect(sel.x * TILE + 2, sel.y * TILE + 2, TILE - 4, TILE - 4)
      ctx.setLineDash([])
      ctx.lineDashOffset = 0
    }
    if (this.hover && (!sel || this.hover.x !== sel.x || this.hover.y !== sel.y)) {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)'
      ctx.lineWidth = 1
      ctx.strokeRect(this.hover.x * TILE + 1, this.hover.y * TILE + 1, TILE - 2, TILE - 2)
    }
  }

  /* ------------------------------------------------------------------ */
  /* Clima y luz                                                         */
  /* ------------------------------------------------------------------ */

  private drawWeather(ctx: CanvasRenderingContext2D, dt: number): void {
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    const w = this.cssW
    const h = this.cssH
    const rain = this.game.weather.rain

    if (rain > 0.02) {
      const count = Math.min(700, Math.floor(700 * rain))
      ctx.strokeStyle = `rgba(170,205,225,${0.22 + rain * 0.28})`
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let i = 0; i < count; i++) {
        this.rainY[i] += this.rainS[i] * dt
        this.rainX[i] += 46 * dt
        if (this.rainY[i] > h + 20) {
          this.rainY[i] = -20
          this.rainX[i] = Math.random() * (w + 60)
        }
        if (this.rainX[i] > w + 20) this.rainX[i] -= w + 40
        ctx.moveTo(this.rainX[i], this.rainY[i])
        ctx.lineTo(this.rainX[i] - 2.5, this.rainY[i] - this.rainL[i])
      }
      ctx.stroke()
    }

    if (this.game.weather.kind === 'tormenta') {
      if (Math.random() < 0.006) this.flash = 1
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 3.2)
      ctx.fillStyle = `rgba(220,235,255,${this.flash * 0.22})`
      ctx.fillRect(0, 0, w, h)
    }

    if (rain < 0.05 && this.game.weather.season === 0) {
      ctx.fillStyle = 'rgba(230,205,140,0.20)'
      for (let i = 0; i < 120; i++) {
        this.dustX[i] += this.dustS[i] * dt
        this.dustY[i] += Math.sin(this.time * 0.5 + i) * 4 * dt
        if (this.dustX[i] > w + 10) {
          this.dustX[i] = -10
          this.dustY[i] = Math.random() * h
        }
        ctx.fillRect(this.dustX[i], this.dustY[i], 1.4, 1.4)
      }
    }

    const light = this.game.weather.light
    const night = clamp(1 - light * 1.25, 0, 1)
    if (night > 0.01) {
      ctx.fillStyle = `rgba(12,22,48,${night * 0.62})`
      ctx.fillRect(0, 0, w, h)
    }
    const warm = clamp(1 - Math.abs(light - 0.22) * 3.6, 0, 1)
    if (warm > 0.01) {
      ctx.fillStyle = `rgba(255,140,70,${warm * 0.10})`
      ctx.fillRect(0, 0, w, h)
    }
    if (this.game.weather.temp > 32) {
      ctx.fillStyle = 'rgba(255,120,40,0.045)'
      ctx.fillRect(0, 0, w, h)
    }
  }
}
