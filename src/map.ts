import { MAP_H, MAP_W } from './config'
import { hash2, RNG } from './core'
import { T, type Structure, type Trough, type Zone } from './types'

export const ZONE_PATIO = 0
export const ZONE_NORTE = 1
export const ZONE_OESTE = 2
export const ZONE_ESTE = 3
export const ZONE_SUR = 4
export const ZONE_CORRAL = 5
export const ZONE_PARCELA = 6
export const ZONE_CAMINO = 7

export interface ZoneStats {
  biomass: number
  moisture: number
  weeds: number
  mud: number
  shade: number
  tiles: number
}

const W = MAP_W
const H = MAP_H
const N = W * H

export class FarmMap {
  readonly w = W
  readonly h = H
  readonly n = N

  kind = new Uint8Array(N)
  moisture = new Float32Array(N)
  biomass = new Float32Array(N)
  weeds = new Float32Array(N)
  fertility = new Float32Array(N)
  mud = new Float32Array(N)
  shade = new Float32Array(N)
  fire = new Float32Array(N)
  fenceDamage = new Uint8Array(N)
  zoneGrid = new Int16Array(N).fill(-1)

  zones: Zone[] = []
  structures: Structure[] = []
  troughs: Trough[] = []

  dirty: number[] = []
  private dirtyFlag = new Uint8Array(N)
  private bioQ = new Uint8Array(N).fill(255)
  private moistQ = new Uint8Array(N).fill(255)
  private weedQ = new Uint8Array(N).fill(255)
  private mudQ = new Uint8Array(N).fill(255)
  staticDirty = true

  constructor() {
    for (let i = 0; i < N; i++) {
      const x = i % W
      const y = (i / W) | 0
      const n = hash2(x, y)
      this.kind[i] = T.Pasture
      this.moisture[i] = 0.42 + n * 0.16
      this.biomass[i] = 0.62 + hash2(x + 17, y + 3) * 0.28
      this.weeds[i] = 0.02 + hash2(x + 5, y + 11) * 0.05
      this.fertility[i] = 0.62 + hash2(x + 23, y + 7) * 0.28
      this.mud[i] = 0
    }
  }

  idx(x: number, y: number): number {
    return x + y * W
  }

  inside(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < W && y < H
  }

  set(x: number, y: number, kind: T): void {
    if (this.inside(x, y)) this.kind[this.idx(x, y)] = kind
  }

  rect(x: number, y: number, w: number, h: number, kind: T): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, kind)
    }
  }

  zone(id: number): Zone {
    return this.zones[id]
  }

  zoneAt(x: number, y: number): number {
    if (!this.inside(x, y)) return ZONE_PATIO
    const z = this.zoneGrid[this.idx(x, y)]
    if (z >= 0) return z
    for (let r = 1; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx
          const yy = y + dy
          if (!this.inside(xx, yy)) continue
          const nz = this.zoneGrid[this.idx(xx, yy)]
          if (nz >= 0) return nz
        }
      }
    }
    return ZONE_PATIO
  }

  zoneStats(id: number): ZoneStats {
    const z = this.zones[id]
    let bio = 0
    let moist = 0
    let weeds = 0
    let mud = 0
    let shade = 0
    let tiles = 0
    if (!z) return { biomass: 0, moisture: 0, weeds: 0, mud: 0, shade: 0, tiles: 0 }
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        if (!this.inside(x, y)) continue
        const i = this.idx(x, y)
        const k = this.kind[i]
        if (k === T.Pasture || k === T.Bare || k === T.Crop) {
          bio += this.biomass[i]
          moist += this.moisture[i]
          weeds += this.weeds[i]
          mud += this.mud[i]
          shade += this.shade[i]
          tiles++
        }
      }
    }
    if (tiles === 0) return { biomass: 0, moisture: 0, weeds: 0, mud: 0, shade: 0, tiles: 0 }
    return { biomass: bio / tiles, moisture: moist / tiles, weeds: weeds / tiles, mud: mud / tiles, shade: shade / tiles, tiles }
  }

  isWalkable(x: number, y: number, forAnimal: boolean): boolean {
    if (!this.inside(x, y)) return false
    const k = this.kind[this.idx(x, y)]
    switch (k) {
      case T.Pasture:
      case T.Road:
      case T.Dirt:
      case T.Bare:
      case T.Gate:
        return true
      case T.Crop:
        return !forAnimal
      default:
        return false
    }
  }

  speedAt(x: number, y: number): number {
    if (!this.inside(x, y)) return 1
    const i = this.idx(x, y)
    return Math.max(0.28, 1 - this.mud[i] * 0.7)
  }

  nearestWalkable(x: number, y: number, forAnimal: boolean): { x: number; y: number } {
    x = Math.max(0, Math.min(W - 1, Math.round(x)))
    y = Math.max(0, Math.min(H - 1, Math.round(y)))
    if (this.isWalkable(x, y, forAnimal)) return { x, y }
    for (let r = 1; r <= 7; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
          const xx = x + dx
          const yy = y + dy
          if (this.isWalkable(xx, yy, forAnimal)) return { x: xx, y: yy }
        }
      }
    }
    return { x, y }
  }

  walkableInZone(zoneId: number, rng: RNG, forAnimal: boolean): { x: number; y: number } {
    const z = this.zones[zoneId]
    if (!z) return { x: W / 2, y: H / 2 }
    for (let t = 0; t < 80; t++) {
      const x = rng.int(z.x, z.x + z.w - 1)
      const y = rng.int(z.y, z.y + z.h - 1)
      if (this.isWalkable(x, y, forAnimal)) return { x, y }
    }
    return this.nearestWalkable(z.x + z.w / 2, z.y + z.h / 2, forAnimal)
  }

  zoneCenter(id: number): { x: number; y: number } {
    const z = this.zones[id]
    if (!z) return { x: W / 2, y: H / 2 }
    return this.nearestWalkable(z.x + z.w / 2, z.y + z.h / 2, false)
  }

  avgBiomass(id: number): number {
    return this.zoneStats(id).biomass
  }

  markTile(i: number): void {
    if (this.dirtyFlag[i]) return
    this.dirtyFlag[i] = 1
    this.dirty.push(i)
  }

  /** Detecta cambios visuales por cuantización para no repintar el mapa completo cada tick. */
  refreshVisuals(): void {
    const q = (v: number): number => Math.max(0, Math.min(15, (v * 16) | 0))
    for (let i = 0; i < N; i++) {
      const b = q(this.biomass[i])
      const m = q(this.moisture[i])
      const w = q(this.weeds[i])
      const d = q(this.mud[i])
      if (b !== this.bioQ[i] || m !== this.moistQ[i] || w !== this.weedQ[i] || d !== this.mudQ[i]) {
        this.bioQ[i] = b
        this.moistQ[i] = m
        this.weedQ[i] = w
        this.mudQ[i] = d
        this.markTile(i)
      }
    }
  }

  consumeDirty(max: number): number[] {
    if (this.dirty.length <= max) {
      const out = this.dirty
      this.dirty = []
      for (const i of out) this.dirtyFlag[i] = 0
      return out
    }
    const out = this.dirty.splice(0, max)
    for (const i of out) this.dirtyFlag[i] = 0
    return out
  }

  computeShade(): void {
    this.shade.fill(0)
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = this.idx(x, y)
        if (this.kind[i] !== T.Tree) continue
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx
            const yy = y + dy
            if (!this.inside(xx, yy)) continue
            const d = Math.sqrt(dx * dx + dy * dy)
            if (d > 2.2) continue
            const j = this.idx(xx, yy)
            const s = 1 - d / 2.8
            if (s > this.shade[j]) this.shade[j] = s
          }
        }
      }
    }
  }

  addFire(x: number, y: number): boolean {
    if (!this.inside(x, y)) return false
    const i = this.idx(x, y)
    const k = this.kind[i]
    if (k !== T.Pasture && k !== T.Bare) return false
    if (this.biomass[i] < 0.08) return false
    this.fire[i] = Math.max(this.fire[i], 0.55 + this.biomass[i] * 0.45)
    return true
  }

  fenceTilesNearZone(zoneId: number): number[] {
    const z = this.zones[zoneId]
    const out: number[] = []
    if (!z) return out
    const x0 = Math.max(0, z.x - 1)
    const y0 = Math.max(0, z.y - 1)
    const x1 = Math.min(W - 1, z.x + z.w)
    const y1 = Math.min(H - 1, z.y + z.h)
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const i = this.idx(x, y)
        if (this.kind[i] === T.Fence) out.push(i)
      }
    }
    return out
  }

  damageFence(zoneId: number, rng: RNG, count = 2): { x: number; y: number }[] {
    const tiles = this.fenceTilesNearZone(zoneId)
    const hit: { x: number; y: number }[] = []
    for (let n = 0; n < count && tiles.length > 0; n++) {
      const i = tiles.splice(rng.int(0, tiles.length - 1), 1)[0]
      this.fenceDamage[i] = 1
      hit.push({ x: i % W, y: (i / W) | 0 })
    }
    if (hit.length) this.staticDirty = true
    return hit
  }

  repairFenceArea(x: number, y: number): void {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!this.inside(x + dx, y + dy)) continue
        const i = this.idx(x + dx, y + dy)
        if (this.kind[i] === T.Fence) this.fenceDamage[i] = 0
      }
    }
    this.staticDirty = true
  }

  brokenFenceCount(): number {
    let c = 0
    for (let i = 0; i < N; i++) if (this.kind[i] === T.Fence && this.fenceDamage[i]) c++
    return c
  }

  tileLabel(x: number, y: number): string {
    if (!this.inside(x, y)) return 'Fuera del mapa'
    const k = this.kind[this.idx(x, y)]
    switch (k) {
      case T.Pasture: return this.biomass[this.idx(x, y)] < 0.12 ? 'Pasto agotado' : 'Pasto'
      case T.Road: return 'Camino de tierra'
      case T.Dirt: return 'Patio de tierra'
      case T.Water: return 'Agua'
      case T.Bare: return 'Suelo desnudo'
      case T.Crop: return 'Maíz'
      case T.Fence: return this.fenceDamage[this.idx(x, y)] ? 'Cerca dañada' : 'Cerca'
      case T.Gate: return 'Portón'
      case T.Tree: return 'Árbol (sombra)'
      case T.Building: return 'Instalación'
      default: return 'Terreno'
    }
  }
}

export function createFarm(rng: RNG): FarmMap {
  const m = new FarmMap()
  const R = (x: number, y: number, w: number, h: number, k: T): void => m.rect(x, y, w, h, k)

  // Perímetro y portón de acceso
  for (let x = 0; x < W; x++) {
    m.set(x, 0, T.Fence)
    m.set(x, H - 1, T.Fence)
  }
  for (let y = 0; y < H; y++) {
    m.set(0, y, T.Fence)
    m.set(W - 1, y, T.Fence)
  }
  m.set(27, H - 1, T.Gate)
  m.set(28, H - 1, T.Gate)

  // Cerca norte + portones
  for (let x = 1; x < W - 1; x++) m.set(x, 12, T.Fence)
  m.set(27, 12, T.Gate)
  m.set(28, 12, T.Gate)

  // Cercas laterales de potreros
  for (let y = 13; y <= 31; y++) {
    m.set(17, y, T.Fence)
    m.set(38, y, T.Fence)
  }
  m.set(17, 20, T.Gate)
  m.set(17, 21, T.Gate)
  m.set(38, 20, T.Gate)
  m.set(38, 21, T.Gate)

  // División sur
  for (let x = 1; x <= 17; x++) m.set(x, 32, T.Fence)
  for (let x = 38; x <= 54; x++) m.set(x, 32, T.Fence)
  for (let x = 18; x <= 37; x++) m.set(x, 32, T.Fence)
  m.set(8, 32, T.Gate)
  m.set(9, 32, T.Gate)
  m.set(47, 32, T.Gate)
  m.set(48, 32, T.Gate)
  m.set(27, 32, T.Gate)
  m.set(28, 32, T.Gate)

  // Patio central y camino de acceso
  R(18, 13, 20, 19, T.Dirt)
  R(27, 33, 2, 6, T.Road)

  // Instalaciones
  m.structures.push(
    { x: 20, y: 17, w: 6, h: 4, name: 'Establo', tone: '#8a5a3b', icon: '🏠' },
    { x: 30, y: 17, w: 6, h: 4, name: 'Almacén', tone: '#6f7d8c', icon: '📦' },
    { x: 34, y: 29, w: 1, h: 1, name: 'Bomba', tone: '#7c8a8f', icon: '⛲' },
  )
  R(20, 17, 6, 4, T.Building)
  R(30, 17, 6, 4, T.Building)
  R(34, 29, 1, 1, T.Building)
  R(32, 29, 2, 2, T.Water)

  // Corral porcino
  for (let x = 20; x <= 25; x++) {
    m.set(x, 24, T.Fence)
    m.set(x, 28, T.Fence)
  }
  for (let y = 24; y <= 28; y++) {
    m.set(20, y, T.Fence)
    m.set(25, y, T.Fence)
  }
  m.set(22, 24, T.Gate)
  m.set(23, 24, T.Gate)
  R(21, 25, 4, 3, T.Dirt)

  // Parcela de maíz
  R(30, 24, 6, 4, T.Crop)
  for (let y = 24; y <= 27; y++) for (let x = 30; x <= 35; x++) m.biomass[m.idx(x, y)] = 0.16

  // Bebederos
  const troughs: Trough[] = [
    { x: 50, y: 5, zoneId: ZONE_NORTE, label: 'Bebedero Norte' },
    { x: 3, y: 28, zoneId: ZONE_OESTE, label: 'Bebedero Oeste' },
    { x: 51, y: 28, zoneId: ZONE_ESTE, label: 'Bebedero Este' },
    { x: 4, y: 36, zoneId: ZONE_SUR, label: 'Bebedero Sur' },
    { x: 21, y: 27, zoneId: ZONE_CORRAL, label: 'Bebedero del Corral' },
    { x: 19, y: 22, zoneId: ZONE_PATIO, label: 'Bebedero del Patio' },
  ]
  for (const t of troughs) {
    m.set(t.x, t.y, T.Building)
    m.set(t.x + 1, t.y, T.Building)
    m.troughs.push(t)
  }

  // Laguna / caño decorativo en el potrero sur
  R(45, 35, 4, 3, T.Water)
  for (let y = 34; y <= 38; y++) {
    for (let x = 44; x <= 49; x++) {
      if (m.inside(x, y)) m.moisture[m.idx(x, y)] = Math.min(1, m.moisture[m.idx(x, y)] + 0.25)
    }
  }

  // Zonas (el orden importa: las últimas sobreescriben)
  m.zones = [
    { id: ZONE_PATIO, name: 'Patio Central', x: 18, y: 13, w: 20, h: 19, kind: 'yard' },
    { id: ZONE_NORTE, name: 'Potrero Norte', x: 1, y: 1, w: 54, h: 11, kind: 'pasture' },
    { id: ZONE_OESTE, name: 'Potrero Oeste', x: 1, y: 13, w: 16, h: 19, kind: 'pasture' },
    { id: ZONE_ESTE, name: 'Potrero Este', x: 39, y: 13, w: 16, h: 19, kind: 'pasture' },
    { id: ZONE_SUR, name: 'Potrero Sur', x: 1, y: 33, w: 54, h: 6, kind: 'pasture' },
    { id: ZONE_CORRAL, name: 'Corral porcino', x: 20, y: 24, w: 6, h: 5, kind: 'pen' },
    { id: ZONE_PARCELA, name: 'Parcela de maíz', x: 30, y: 24, w: 6, h: 4, kind: 'crop' },
    { id: ZONE_CAMINO, name: 'Camino de acceso', x: 27, y: 33, w: 2, h: 7, kind: 'road' },
  ]
  m.zoneGrid.fill(-1)
  for (const z of m.zones) {
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        if (m.inside(x, y)) m.zoneGrid[m.idx(x, y)] = z.id
      }
    }
  }

  // Árboles: generan sombra y diversifican el paisaje
  let placed = 0
  let tries = 0
  while (placed < 48 && tries < 500) {
    tries++
    const x = rng.int(2, W - 3)
    const y = rng.int(2, H - 3)
    const i = m.idx(x, y)
    if (m.kind[i] !== T.Pasture) continue
    const zid = m.zoneAt(x, y)
    const z = m.zones[zid]
    if (!z || z.kind !== 'pasture') continue
    let nearTrough = false
    for (const t of troughs) {
      if (Math.abs(t.x - x) <= 2 && Math.abs(t.y - y) <= 2) nearTrough = true
    }
    if (nearTrough) continue
    m.kind[i] = T.Tree
    placed++
  }

  m.computeShade()
  m.refreshVisuals()
  m.staticDirty = true
  return m
}
