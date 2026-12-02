import {
  DAY_SECONDS,
  EQUIPMENT_DEFS,
  ITEMS,
  MAP_H,
  MAP_W,
  type EquipmentKey,
  type ItemId,
} from './config'
import { clamp, currentHour, RNG } from './core'
import type { FarmMap } from './map'
import type {
  AccountBalance,
  AccountId,
  Equipment,
  FinanceEntry,
  FinancialIndicators,
  LedgerCategory,
  LedgerLine,
  Lot,
  WeatherKind,
} from './types'

/* ------------------------------------------------------------------ */
/* Clima y estaciones                                                  */
/* ------------------------------------------------------------------ */

export const WEATHER_LABEL: Record<WeatherKind, string> = {
  despejado: 'Despejado',
  nublado: 'Nublado',
  llovizna: 'Llovizna',
  lluvia: 'Lluvia',
  tormenta: 'Tormenta',
  calor: 'Ola de calor',
}

export const WEATHER_ICON: Record<WeatherKind, string> = {
  despejado: '☀️',
  nublado: '☁️',
  llovizna: '🌦️',
  lluvia: '🌧️',
  tormenta: '⛈️',
  calor: '🔥',
}

export class Weather {
  season = 0 // 0 = seca, 1 = lluviosa
  seasonIntensity = 1 // 1 = moderada, 2 = agresiva
  kind: WeatherKind = 'despejado'
  forecast: WeatherKind = 'despejado'
  rain = 0
  temp = 24
  light = 0.5

  newSeason(rng: RNG, season: number): void {
    this.season = season
    this.seasonIntensity = rng.chance(0.35) ? 2 : 1
  }

  private pick(rng: RNG): WeatherKind {
    const wet = this.season === 1
    const severe = this.seasonIntensity === 2
    const r = rng.next()
    if (!wet) {
      if (severe) {
        if (r < 0.4) return 'calor'
        if (r < 0.7) return 'despejado'
        if (r < 0.87) return 'nublado'
        if (r < 0.96) return 'llovizna'
        return 'tormenta'
      }
      if (r < 0.22) return 'calor'
      if (r < 0.68) return 'despejado'
      if (r < 0.9) return 'nublado'
      if (r < 0.98) return 'llovizna'
      return 'lluvia'
    }
    if (severe) {
      if (r < 0.3) return 'tormenta'
      if (r < 0.62) return 'lluvia'
      if (r < 0.84) return 'llovizna'
      if (r < 0.94) return 'nublado'
      return 'calor'
    }
    if (r < 0.14) return 'tormenta'
    if (r < 0.44) return 'lluvia'
    if (r < 0.72) return 'llovizna'
    if (r < 0.92) return 'nublado'
    return 'despejado'
  }

  rollDay(rng: RNG): void {
    this.kind = this.pick(rng)
    this.forecast = this.pick(rng)
  }

  update(dayTime: number, drought: boolean, flood: boolean): void {
    const h = currentHour(dayTime)
    const curve = 21 + 9 * Math.sin(Math.PI * clamp((h - 6) / 12, 0, 1))
    let t = curve
    if (this.season === 0) t += 2.4 * this.seasonIntensity
    else t -= 0.8
    switch (this.kind) {
      case 'calor': t += 4.5; break
      case 'despejado': t += 0.6; break
      case 'nublado': t -= 0.4; break
      case 'llovizna': t -= 1.2; break
      case 'lluvia': t -= 2.2; break
      case 'tormenta': t -= 3; break
    }
    if (drought) t += 3.5
    if (flood) t -= 2
    this.temp = clamp(t, 14, 41)

    const daylight = h >= 6 && h <= 18 ? Math.sin(Math.PI * ((h - 6) / 12)) : 0
    const cloud = 1 - this.rain * 0.4
    this.light = clamp(daylight * cloud, 0, 1)

    const base: Record<WeatherKind, number> = {
      despejado: 0,
      nublado: 0,
      llovizna: 0.28,
      lluvia: 0.65,
      tormenta: 1,
      calor: 0,
    }
    this.rain = base[this.kind] * (this.seasonIntensity === 2 ? 1.12 : 1)
  }

  get isWet(): boolean {
    return this.rain > 0.05
  }
}

/* ------------------------------------------------------------------ */
/* Inventario con lotes y vencimiento (FEFO)                           */
/* ------------------------------------------------------------------ */

export interface ExpiredLot {
  item: ItemId
  qty: number
  value: number
}

export class Inventory {
  lots: Lot[] = []
  private nextId = 1

  add(item: ItemId, qty: number, unitCost: number, day: number, expiresDay: number): Lot {
    const lot: Lot = { id: this.nextId++, item, qty, unitCost, expiresDay, boughtDay: day }
    this.lots.push(lot)
    return lot
  }

  total(item: ItemId): number {
    let t = 0
    for (const l of this.lots) if (l.item === item) t += l.qty
    return t
  }

  value(): number {
    let v = 0
    for (const l of this.lots) v += l.qty * l.unitCost
    return v
  }

  /** Consumo FEFO: primero vence, primero sale. Devuelve cantidad y valor consumido. */
  consume(item: ItemId, qty: number): { qty: number; value: number } {
    let left = qty
    let value = 0
    const sorted = this.lots
      .filter((l) => l.item === item && l.qty > 0)
      .sort((a, b) => a.expiresDay - b.expiresDay)
    for (const lot of sorted) {
      if (left <= 0) break
      const take = Math.min(left, lot.qty)
      lot.qty -= take
      left -= take
      value += take * lot.unitCost
    }
    this.lots = this.lots.filter((l) => l.qty > 0.001)
    return { qty: qty - left, value }
  }

  expire(day: number): ExpiredLot[] {
    const expired: ExpiredLot[] = []
    for (const lot of this.lots) {
      if (lot.expiresDay <= day && lot.qty > 0.001) {
        expired.push({ item: lot.item, qty: lot.qty, value: lot.qty * lot.unitCost })
      }
    }
    if (expired.length) {
      this.lots = this.lots.filter((l) => l.expiresDay > day || l.qty <= 0.001)
    }
    return expired
  }

  sortedLots(): Lot[] {
    return [...this.lots].sort((a, b) => a.expiresDay - b.expiresDay)
  }

  nearestExpiry(item: ItemId): number {
    let best = Infinity
    for (const l of this.lots) if (l.item === item && l.qty > 0) best = Math.min(best, l.expiresDay)
    return best
  }
}

/* ------------------------------------------------------------------ */
/* Finanzas y libros contables                                         */
/* ------------------------------------------------------------------ */

export const ACCOUNT_LABELS: Record<AccountId, string> = {
  caja: 'Caja',
  inventario: 'Inventario de insumos',
  activos: 'Activos productivos',
  cuentas_por_cobrar: 'Cuentas por cobrar',
  ingresos_operativos: 'Ingresos operativos',
  ingresos_misiones: 'Ingresos por misiones',
  otros_ingresos: 'Otros ingresos',
  gastos_operativos: 'Gastos operativos',
  gastos_personal: 'Gastos de personal',
  gastos_financieros: 'Gastos financieros',
  perdidas: 'Pérdidas y mermas',
  prestamos: 'Préstamos por pagar',
  cuentas_por_pagar: 'Cuentas por pagar',
  patrimonio: 'Patrimonio',
  resultados: 'Resultados del ejercicio',
  ganancias_perdidas: 'Ganancias y pérdidas acumuladas',
}

export const LEDGER_CATEGORY_LABELS: Record<LedgerCategory, string> = {
  compra: 'Compra de insumos',
  venta: 'Venta',
  tarea: 'Tarea operativa',
  mision: 'Misión',
  amenaza: 'Amenaza',
  evento: 'Evento resuelto',
  nomina: 'Nómina',
  equipo: 'Equipos',
  capacitacion: 'Capacitación',
  contratacion: 'Contratación',
  credito: 'Crédito',
  deuda: 'Deuda',
  obra: 'Obra',
  forja: 'Forja',
  conuco: 'Conuco',
  comercio: 'Comercio',
  relacion: 'Relación vecinal',
  merma: 'Merma',
  cierre: 'Cierre del ejercicio',
  catastrofe: 'Catástrofe',
  evaluacion: 'Evaluación del administrador',
  otro: 'Otro',
}

/** Cuentas de resultado que se cierran contra la cuenta puente `resultados`. */
export const RESULT_ACCOUNTS: AccountId[] = [
  'ingresos_operativos',
  'ingresos_misiones',
  'otros_ingresos',
  'gastos_operativos',
  'gastos_personal',
  'gastos_financieros',
  'perdidas',
  'resultados',
]

/** Cuentas de naturaleza acreedora: su saldo se lee como haber − debe. */
export const CREDIT_NORMAL_ACCOUNTS: AccountId[] = [
  'ingresos_operativos',
  'ingresos_misiones',
  'otros_ingresos',
  'prestamos',
  'cuentas_por_pagar',
  'patrimonio',
  'resultados',
  'ganancias_perdidas',
]

/** Cuentas permanentes que pasan al balance inicial del siguiente ejercicio. */
export const PERMANENT_ACCOUNTS: AccountId[] = [
  'caja',
  'inventario',
  'activos',
  'cuentas_por_cobrar',
  'prestamos',
  'cuentas_por_pagar',
  'patrimonio',
  'ganancias_perdidas',
]

export interface LedgerOptions {
  category?: LedgerCategory
  counterAccount?: AccountId
  detail?: string
}

export class Finance {
  cash: number
  incomeToday = 0
  expenseToday = 0
  totalIncome = 0
  totalExpense = 0
  entries: FinanceEntry[] = []
  private nextEntryId = 1

  constructor(startCash: number) {
    this.cash = startCash
  }

  canAfford(amount: number): boolean {
    return this.cash >= amount
  }

  /** Registra un ingreso: entra dinero a caja y se abona la cuenta de resultado. */
  income(amount: number, concept: string, day: number, time: number, opts: LedgerOptions = {}): void {
    this.cash += amount
    this.incomeToday += amount
    this.totalIncome += amount
    this.push({
      day,
      time,
      concept,
      detail: opts.detail ?? '',
      amount,
      kind: 'income',
      category: opts.category ?? 'venta',
      lines: [
        { account: 'caja', debit: amount, credit: 0 },
        { account: opts.counterAccount ?? 'ingresos_operativos', debit: 0, credit: amount },
      ],
    })
  }

  /** Registra un gasto: sale dinero de caja y se carga la cuenta correspondiente. */
  spend(amount: number, concept: string, day: number, time: number, opts: LedgerOptions = {}): void {
    this.cash -= amount
    this.expenseToday += amount
    this.totalExpense += amount
    this.push({
      day,
      time,
      concept,
      detail: opts.detail ?? '',
      amount: -amount,
      kind: 'expense',
      category: opts.category ?? 'otro',
      lines: [
        { account: opts.counterAccount ?? 'gastos_operativos', debit: amount, credit: 0 },
        { account: 'caja', debit: 0, credit: amount },
      ],
    })
  }

  /**
   * Asiento sin movimiento de caja: una pérdida de inventario, un animal robado
   * o cualquier hecho económico que debe quedar en los libros.
   */
  loss(amount: number, concept: string, day: number, time: number, opts: LedgerOptions = {}): void {
    if (amount <= 0) return
    this.push({
      day,
      time,
      concept,
      detail: opts.detail ?? '',
      amount: 0,
      kind: 'neutral',
      category: opts.category ?? 'merma',
      lines: [
        { account: opts.counterAccount ?? 'perdidas', debit: amount, credit: 0 },
        { account: 'inventario', debit: 0, credit: amount },
      ],
    })
  }

  /** Asiento manual de doble partida, útil para ajustes educativos. */
  journal(
    concept: string,
    day: number,
    time: number,
    lines: LedgerLine[],
    opts: Omit<LedgerOptions, 'counterAccount'> & { amount?: number; kind?: FinanceEntry['kind'] } = {},
  ): void {
    const safe = lines.filter((l) => l.debit > 0 || l.credit > 0)
    if (!safe.length) return
    this.push({
      day,
      time,
      concept,
      detail: opts.detail ?? '',
      amount: opts.amount ?? 0,
      kind: opts.kind ?? 'neutral',
      category: opts.category ?? 'otro',
      lines: safe,
    })
  }

  private push(entry: Omit<FinanceEntry, 'id'>): void {
    // El libro debe conservar todos los asientos del ejercicio para poder
    // archivarlo completo al cierre. La interfaz limita lo que muestra, no el libro.
    this.entries.push({ ...entry, id: this.nextEntryId++ })
  }

  resetDaily(): void {
    this.incomeToday = 0
    this.expenseToday = 0
  }

  /** Copia profunda de los asientos, para archivar un ejercicio cerrado. */
  snapshot(): FinanceEntry[] {
    return this.entries.map((entry) => ({
      ...entry,
      lines: entry.lines.map((line) => ({ ...line })),
    }))
  }

  /**
   * Sumas por cuenta para el libro mayor y el balance de comprobación.
   * Los saldos de cuentas acreedoras (ingresos, deudas, patrimonio) se leen
   * como haber − debe; los de activos y gastos, como debe − haber.
   */
  accountBalances(): AccountBalance[] {
    const map = new Map<AccountId, { debit: number; credit: number }>()
    for (const entry of this.entries) {
      for (const line of entry.lines) {
        const acc = map.get(line.account) ?? { debit: 0, credit: 0 }
        acc.debit += line.debit
        acc.credit += line.credit
        map.set(line.account, acc)
      }
    }
    return [...map.entries()]
      .map(([account, v]) => {
        const creditNormal = CREDIT_NORMAL_ACCOUNTS.includes(account)
        return {
          account,
          debit: v.debit,
          credit: v.credit,
          balance: creditNormal ? v.credit - v.debit : v.debit - v.credit,
        }
      })
      .sort((a, b) => a.account.localeCompare(b.account))
  }

  /**
   * Cierra el período actual y abre el siguiente con las cuentas permanentes
   * del balance anterior como asiento de apertura. El archivo del libro cerrado
   * lo conserva el juego antes de llamar a este método.
   */
  startNewPeriod(openingLines: LedgerLine[], day: number, exercise: number): void {
    this.entries = []
    this.nextEntryId = 1
    this.incomeToday = 0
    this.expenseToday = 0
    this.totalIncome = 0
    this.totalExpense = 0
    this.journal(
      `Apertura del ejercicio ${exercise}: balance inicial`,
      day,
      0,
      openingLines,
      {
        category: 'cierre',
        kind: 'neutral',
        detail: 'Las cuentas permanentes del ejercicio anterior se trasladan como saldo inicial.',
      },
    )
  }

  totalDebits(): number {
    let t = 0
    for (const entry of this.entries) for (const line of entry.lines) t += line.debit
    return t
  }

  totalCredits(): number {
    let t = 0
    for (const entry of this.entries) for (const line of entry.lines) t += line.credit
    return t
  }
}

/**
 * Calcula los indicadores financieros del ejercicio con los saldos del mayor.
 * La prueba ácida excluye el inventario: solo caja y cuentas por cobrar.
 */
export function financialIndicators(
  balances: AccountBalance[],
  revenue: number,
  expenses: number,
): FinancialIndicators {
  const bal = (account: AccountId): number =>
    balances.find((b) => b.account === account)?.balance ?? 0
  const cash = bal('caja')
  const inventory = bal('inventario')
  const receivables = bal('cuentas_por_cobrar')
  const fixedAssets = bal('activos')
  const totalAssets = cash + inventory + receivables + fixedAssets
  const totalLiabilities = bal('prestamos') + bal('cuentas_por_pagar')
  const netIncome = revenue - expenses
  // Al calcular antes del cierre, el resultado del ejercicio todavía no vive en
  // ganancias y pérdidas; se suma para que el patrimonio refleje la realidad.
  const totalEquity = bal('patrimonio') + bal('ganancias_perdidas') + bal('resultados') + netIncome
  const currentAssets = cash + inventory + receivables
  const currentLiabilities = totalLiabilities
  const workingCapital = currentAssets - currentLiabilities
  const currentRatio = currentLiabilities > 0.01 ? currentAssets / currentLiabilities : 99
  const acidTest = currentLiabilities > 0.01 ? (currentAssets - inventory) / currentLiabilities : 99
  const debtRatio = totalAssets > 0.01 ? totalLiabilities / totalAssets : 0
  const solvency = totalLiabilities > 0.01 ? totalAssets / totalLiabilities : 99
  const netMargin = revenue > 0.01 ? netIncome / revenue : 0
  const roa = totalAssets > 0.01 ? netIncome / totalAssets : 0
  const roe = totalEquity > 0.01 ? netIncome / totalEquity : 0
  const status: FinancialIndicators['status'] =
    totalEquity <= 0 || debtRatio > 0.9 || acidTest < 0.5
      ? 'endeudada'
      : acidTest >= 1 && debtRatio <= 0.65 && netIncome >= 0
        ? 'solvente'
        : 'ajustada'
  return {
    totalAssets,
    totalLiabilities,
    totalEquity,
    currentAssets,
    inventory,
    cash,
    currentLiabilities,
    workingCapital,
    currentRatio,
    acidTest,
    debtRatio,
    solvency,
    revenue,
    expenses,
    netIncome,
    netMargin,
    roa,
    roe,
    status,
  }
}

/* ------------------------------------------------------------------ */
/* Equipos: desgaste, fallas, mantenimiento                            */
/* ------------------------------------------------------------------ */

export class EquipmentManager {
  list: Equipment[] = []
  private nextId = 1

  constructor() {
    for (const def of EQUIPMENT_DEFS) {
      this.list.push({
        id: this.nextId++,
        key: def.key,
        name: def.name,
        icon: def.icon,
        integrity: def.key === 'tractor' ? 62 : def.key === 'picadora' ? 55 : 82,
        broken: false,
        maintenanceCost: def.maintenanceCost,
        repairCost: def.repairCost,
        replaceCost: def.replaceCost,
        effect: def.effect,
      })
    }
  }

  get(key: EquipmentKey): Equipment {
    return this.list.find((e) => e.key === key)!
  }

  operational(key: EquipmentKey): boolean {
    const e = this.get(key)
    return !!e && !e.broken
  }

  /** Desgaste diario y probabilidad de falla. Devuelve los equipos que fallaron. */
  dailyWear(rng: RNG): Equipment[] {
    const failed: Equipment[] = []
    for (const e of this.list) {
      if (e.broken) continue
      e.integrity = clamp(e.integrity - rng.range(0.9, 2.4), 0, 100)
      const p = 0.004 + (100 - e.integrity) * 0.00095
      if (rng.chance(p)) {
        e.broken = true
        e.integrity = Math.min(e.integrity, 35)
        failed.push(e)
      }
    }
    return failed
  }

  use(key: EquipmentKey, wear: number): void {
    const e = this.get(key)
    if (!e || e.broken) return
    e.integrity = clamp(e.integrity - wear, 0, 100)
  }

  maintain(e: Equipment): void {
    e.integrity = clamp(e.integrity + 18, 0, 100)
  }

  repair(e: Equipment): void {
    e.broken = false
    e.integrity = Math.max(85, e.integrity)
  }

  replace(e: Equipment): void {
    e.broken = false
    e.integrity = 100
  }

  brokenList(): Equipment[] {
    return this.list.filter((e) => e.broken)
  }
}

/* ------------------------------------------------------------------ */
/* Búsqueda de rutas (BFS uniforme sobre la cuadrícula)                */
/* ------------------------------------------------------------------ */

const N = MAP_W * MAP_H

export class Pathfinder {
  private prev = new Int32Array(N)
  private seen = new Int32Array(N)
  private queue = new Int32Array(N)
  private stamp = 0

  find(map: FarmMap, sx: number, sy: number, gx: number, gy: number, forAnimal: boolean): number[] {
    if (!map.inside(sx, sy) || !map.inside(gx, gy)) return []
    const start = map.idx(sx, sy)
    const goal = map.idx(gx, gy)
    if (start === goal) return []
    this.stamp++
    const stamp = this.stamp
    const { queue, seen, prev } = this
    let head = 0
    let tail = 0
    queue[tail++] = start
    seen[start] = stamp
    prev[start] = -1
    const w = map.w
    while (head < tail) {
      const cur = queue[head++]
      if (cur === goal) break
      const cx = cur % w
      const cy = (cur / w) | 0
      for (let d = 0; d < 4; d++) {
        const nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0)
        const ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0)
        if (!map.isWalkable(nx, ny, forAnimal)) continue
        const ni = nx + ny * w
        if (seen[ni] === stamp) continue
        seen[ni] = stamp
        prev[ni] = cur
        queue[tail++] = ni
      }
    }
    if (seen[goal] !== stamp) return []
    const path: number[] = []
    let cur = prev[goal]
    while (cur !== -1 && cur !== start) {
      path.push(cur)
      cur = prev[cur]
    }
    path.reverse()
    return path
  }
}

/* ------------------------------------------------------------------ */
/* Precios y utilidades                                                */
/* ------------------------------------------------------------------ */

export function itemDef(item: ItemId) {
  return ITEMS[item]
}

export function seasonName(season: number): string {
  return season === 0 ? 'Temporada seca' : 'Temporada lluviosa'
}
