import { DAY_SECONDS, START_HOUR } from './config'

/** Generador determinista (mulberry32). Permite reproducir una partida con la misma semilla. */
export class RNG {
  private s: number

  constructor(seed: number) {
    this.s = seed >>> 0
  }

  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }

  range(a: number, b: number): number {
    return a + this.next() * (b - a)
  }

  int(a: number, b: number): number {
    return Math.floor(this.range(a, b + 1))
  }

  pick<T>(arr: readonly T[]): T {
    return arr[Math.min(arr.length - 1, this.int(0, arr.length - 1))]
  }

  chance(p: number): boolean {
    return this.next() < p
  }
}

export const clamp = (v: number, min: number, max: number): number =>
  v < min ? min : v > max ? max : v

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

export const smoothstep = (t: number): number => {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

/** Ruido determinista por celda, estable entre frames. */
export function hash2(x: number, y: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function formatMoney(n: number): string {
  const v = Math.round(n)
  const sign = v < 0 ? '-' : ''
  return `${sign}$${Math.abs(v).toLocaleString('es-VE')}`
}

export function formatNumber(n: number, digits = 0): string {
  return n.toLocaleString('es-VE', { maximumFractionDigits: digits })
}

export function formatClock(dayTime: number): string {
  const totalMinutes = Math.floor(((START_HOUR + (dayTime / DAY_SECONDS) * 24) % 24) * 60)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function currentHour(dayTime: number): number {
  return (START_HOUR + (dayTime / DAY_SECONDS) * 24) % 24
}

export function formatTime(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = Math.floor(seconds % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

export const dist2 = (ax: number, ay: number, bx: number, by: number): number => {
  const dx = ax - bx
  const dy = ay - by
  return Math.sqrt(dx * dx + dy * dy)
}

export const manhattan = (ax: number, ay: number, bx: number, by: number): number =>
  Math.abs(ax - bx) + Math.abs(ay - by)

export function timeGreeting(hour: number): string {
  if (hour < 6) return 'Madrugada'
  if (hour < 12) return 'Mañana'
  if (hour < 18) return 'Tarde'
  return 'Noche'
}
