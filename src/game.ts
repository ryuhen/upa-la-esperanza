import {
  CAMPAIGN_DAYS,
  COW_NAMES,
  DAY_SECONDS,
  EGG_PRICE,
  HEN_NAMES,
  ITEMS,
  MILK_PRICE,
  PAYROLL_INTERVAL,
  PIG_NAMES,
  SEASON_LENGTH,
  SIM_STEP,
  START_CASH,
  WORKER_SEEDS,
  type ItemId,
} from './config'
import { clamp, currentHour, RNG } from './core'
import {
  createFarm,
  FarmMap,
  ZONE_CORRAL,
  ZONE_ESTE,
  ZONE_NORTE,
  ZONE_OESTE,
  ZONE_PARCELA,
  ZONE_PATIO,
  ZONE_SUR,
} from './map'
import { EquipmentManager, Finance, Inventory, Pathfinder, Weather, seasonName } from './systems'
import { triggerRandomEvent } from './events'
import {
  T,
  type Animal,
  type DayStats,
  type Equipment,
  type LogEntry,
  type LogKind,
  type Market,
  type Task,
  type TaskData,
  type TaskType,
  type Worker,
} from './types'

export interface GameReport {
  victory: boolean
  title: string
  reason: string
  day: number
  cash: number
  score: number
  grade: string
  stats: {
    milkSold: number
    milkLost: number
    wasteValue: number
    tasksDone: number
    incidents: number
    repairs: number
    fires: number
    animalsLost: number
    payrollLate: number
  }
  morale: number
  notes: string[]
  history: DayStats[]
}

export class Game {
  readonly seed: number
  readonly rng: RNG
  readonly map: FarmMap
  readonly weather = new Weather()
  readonly inventory = new Inventory()
  readonly finance: Finance
  readonly equipment = new EquipmentManager()
  readonly pathfinder = new Pathfinder()

  animals: Animal[] = []
  workers: Worker[] = []
  tasks: Task[] = []
  log: LogEntry[] = []
  dayHistory: DayStats[] = []

  day = 1
  dayTime = 0
  speed = 1
  paused = true
  started = false
  over = false
  autoAssign = true
  selected: { x: number; y: number } | null = { x: 28, y: 22 }

  droughtDays = 0
  floodDays = 0
  nextPayrollDay = PAYROLL_INTERVAL
  payrollDue = false
  lastMeetingDay = -99
  lastTrainingDay = -99

  market: Market = { milkPrice: MILK_PRICE, eggPrice: EGG_PRICE, feedPriceMod: 1 }

  milkToday = 0
  milkLostToday = 0
  eggsToday = 0
  tasksDoneToday = 0
  incidentsToday = 0
  wasteToday = 0

  stats = {
    milkSold: 0,
    milkLost: 0,
    wasteValue: 0,
    tasksDone: 0,
    incidents: 0,
    repairs: 0,
    fires: 0,
    animalsLost: 0,
    feedBought: 0,
    payrollLate: 0,
  }

  onToast?: (text: string, kind: LogKind) => void
  onGameOver?: (report: GameReport) => void

  private accumulator = 0
  private assignTimer = 0
  private scanTimer = 0
  private visualTimer = 0
  private eventTimer = 10
  private nextId = 1
  private fireAnnounced = false

  constructor(seed = (Date.now() >>> 0)) {
    this.seed = seed >>> 0
    this.rng = new RNG(this.seed)
    this.map = createFarm(this.rng)
    this.finance = new Finance(START_CASH)

    this.weather.newSeason(this.rng, 0)
    this.weather.rollDay(this.rng)
    this.weather.update(0, false, false)

    this.spawnWorkers()
    this.spawnAnimals()
    this.seedInventory()
    this.seedProblems()

    this.addLog('info', 'Llegas a la UPA La Esperanza: una finca con potencial, pero con cuentas atrasadas y equipos cansados.')
    this.addLog('info', 'Objetivo: completar 30 días de gestión, pagar la nómina y entregar la unidad en verde.')
    this.addLog('warn', 'Revisa Tareas, Insumos y Equipos antes de acelerar el tiempo.')
  }

  /* ------------------------------------------------------------------ */
  /* Consultas básicas                                                   */
  /* ------------------------------------------------------------------ */

  get hour(): number {
    return currentHour(this.dayTime)
  }

  get seasonLabel(): string {
    return seasonName(this.weather.season)
  }

  get seasonIntensityLabel(): string {
    return this.weather.seasonIntensity === 2 ? 'agresiva' : 'moderada'
  }

  get pendingTasks(): number {
    return this.tasks.length
  }

  get alpha(): number {
    return clamp(this.accumulator / SIM_STEP, 0, 1)
  }

  get isNight(): boolean {
    return this.hour < 6 || this.hour > 18.5
  }

  zoneName(id: number): string {
    return this.map.zones[id]?.name ?? 'UPA'
  }

  payrollTotal(): number {
    let t = 0
    for (const w of this.workers) t += w.salary
    return t
  }

  avgMorale(): number {
    if (!this.workers.length) return 0
    let t = 0
    for (const w of this.workers) t += w.morale
    return t / this.workers.length
  }

  cows(): Animal[] {
    return this.animals.filter((a) => a.kind === 'vaca')
  }

  animalsInZone(zoneId: number): Animal[] {
    return this.animals.filter((a) => a.homeZone === zoneId && a.rotateTo < 0)
  }

  addLog(kind: LogKind, text: string): void {
    this.log.push({ day: this.day, time: this.dayTime, text, kind })
    if (this.log.length > 240) this.log.shift()
  }

  toast(text: string, kind: LogKind = 'info'): void {
    this.onToast?.(text, kind)
  }

  start(): void {
    if (this.started) return
    this.started = true
    this.paused = false
    this.addLog('good', 'Comienza la gestión. El reloj corre: 1 minuto real = 1 día en la UPA.')
    this.toast('Turno iniciado. Usa Espacio para pausar y pensar.', 'good')
  }

  setSpeed(s: number): void {
    if (s <= 0) {
      this.paused = true
      return
    }
    this.paused = false
    this.speed = s
  }

  /* ------------------------------------------------------------------ */
  /* Bucle principal                                                     */
  /* ------------------------------------------------------------------ */

  update(realDt: number): void {
    if (!this.started || this.over) return
    if (this.paused) return
    this.accumulator += Math.min(realDt, 0.12) * this.speed
    let guard = 0
    while (this.accumulator >= SIM_STEP && guard < 60) {
      this.tick(SIM_STEP)
      this.accumulator -= SIM_STEP
      guard++
      if (this.over) break
    }
    if (guard >= 60) this.accumulator = 0
  }

  private tick(dt: number): void {
    for (const a of this.animals) {
      a.px = a.x
      a.py = a.y
    }
    for (const w of this.workers) {
      w.px = w.x
      w.py = w.y
    }

    this.weather.update(this.dayTime, this.droughtDays > 0, this.floodDays > 0)
    this.simulateTerrain(dt)
    this.simulateAnimals(dt)
    this.simulateWorkers(dt)
    this.simulateFire(dt)
    this.simulateProduction(dt)

    this.assignTimer += dt
    if (this.assignTimer >= 0.8) {
      this.assignTimer = 0
      this.autoAssignTasks()
    }

    this.scanTimer += dt
    if (this.scanTimer >= 4) {
      this.scanTimer = 0
      this.scanForIssues()
    }

    this.eventTimer -= dt
    if (this.eventTimer <= 0) {
      this.eventTimer = this.rng.range(14, 26)
      this.triggerEvent()
    }

    this.visualTimer += dt
    if (this.visualTimer >= 0.25) {
      this.visualTimer = 0
      this.map.refreshVisuals()
    }

    this.dayTime += dt
    if (this.dayTime >= DAY_SECONDS) {
      this.dayTime -= DAY_SECONDS
      this.endOfDay()
      this.day++
      if (this.day > CAMPAIGN_DAYS) {
        this.day = CAMPAIGN_DAYS
        this.endGame('Cierre de campaña', true)
        return
      }
      this.startOfDay()
    }

    this.checkFailure()
  }

  private checkFailure(): void {
    if (this.over) return
    if (this.finance.cash < -1500) {
      this.endGame('Insolvencia: la caja no cubre las deudas mínimas')
      return
    }
    if (this.workers.length === 0) {
      this.endGame('El personal abandonó la unidad de producción')
      return
    }
    const cows = this.animals.filter((a) => a.kind === 'vaca').length
    if (cows === 0) {
      this.endGame('Se perdió todo el rebaño bovino')
    }
  }

  /* ------------------------------------------------------------------ */
  /* Ciclo diario                                                        */
  /* ------------------------------------------------------------------ */

  private startOfDay(): void {
    this.finance.resetDaily()
    this.milkToday = 0
    this.milkLostToday = 0
    this.eggsToday = 0
    this.tasksDoneToday = 0
    this.incidentsToday = 0
    this.wasteToday = 0
    this.fireAnnounced = false

    if ((this.day - 1) % SEASON_LENGTH === 0) {
      const season = Math.floor((this.day - 1) / SEASON_LENGTH) % 2
      this.weather.newSeason(this.rng, season)
      this.addLog(
        'warn',
        `Comienza la ${seasonName(season).toLowerCase()} (${this.seasonIntensityLabel}). Ajusta el plan de alimentación y agua.`,
      )
    }
    this.weather.rollDay(this.rng)
    this.weather.update(this.dayTime, this.droughtDays > 0, this.floodDays > 0)

    if (this.droughtDays > 0) this.droughtDays--
    if (this.floodDays > 0) this.floodDays--

    this.updateMarket()
    this.expireInventory()
    this.feedHerd()
    this.applyDailyWear()
    this.updateMorale()
    this.handlePayroll()

    if (this.droughtDays > 0) this.addLog('bad', 'La sequía persiste: el pasto y los bebederos están bajo presión.')
    if (this.floodDays > 0) this.addLog('bad', 'El agua sigue acumulándose: caminos y potreros encharcados.')

    this.addLog(
      'info',
      `Día ${this.day} · ${this.seasonLabel} · ${this.weather.kind.toUpperCase()} · ${this.weather.temp.toFixed(0)}°C`,
    )
    this.scanForIssues()
  }

  private endOfDay(): void {
    const camion = this.equipment.operational('camion')

    if (this.milkToday > 0.1) {
      if (camion) {
        const revenue = this.milkToday * this.market.milkPrice
        this.finance.income(revenue, `Venta de leche (${this.milkToday.toFixed(1)} L)`, this.day, this.dayTime)
        this.stats.milkSold += this.milkToday
        this.addLog('good', `Se vendieron ${this.milkToday.toFixed(1)} L de leche por $${revenue.toFixed(0)}.`)
      } else {
        this.milkLostToday = this.milkToday
        this.stats.milkLost += this.milkToday
        this.stats.wasteValue += this.milkToday * this.market.milkPrice
        this.addLog('bad', `El camión está averiado: se perdieron ${this.milkToday.toFixed(1)} L de leche.`)
      }
    }

    if (this.eggsToday > 0.1) {
      if (camion) {
        const revenue = this.eggsToday * this.market.eggPrice
        this.finance.income(revenue, `Venta de huevos (${this.eggsToday.toFixed(0)})`, this.day, this.dayTime)
      } else {
        this.stats.wasteValue += this.eggsToday * this.market.eggPrice
      }
    }

    const morale = this.avgMorale()
    this.dayHistory.push({
      day: this.day,
      cash: this.finance.cash,
      income: this.finance.incomeToday,
      expense: this.finance.expenseToday,
      milk: this.milkToday,
      milkLost: this.milkLostToday,
      waste: this.wasteToday,
      tasksPending: this.tasks.length,
      tasksDone: this.tasksDoneToday,
      morale,
      incidents: this.incidentsToday,
    })
    if (this.dayHistory.length > 60) this.dayHistory.shift()

    this.addLog(
      'info',
      `Cierre día ${this.day}: ingresos $${this.finance.incomeToday.toFixed(0)} · gastos $${this.finance.expenseToday.toFixed(0)} · caja $${this.finance.cash.toFixed(0)}.`,
    )
    this.milkToday = 0
    this.eggsToday = 0
  }

  private updateMarket(): void {
    this.market.milkPrice = MILK_PRICE * this.rng.range(0.86, 1.16)
    this.market.eggPrice = EGG_PRICE * this.rng.range(0.85, 1.2)
    this.market.feedPriceMod = this.rng.range(0.9, 1.16)
  }

  private expireInventory(): void {
    const expired = this.inventory.expire(this.day)
    for (const lot of expired) {
      this.stats.wasteValue += lot.value
      this.wasteToday += lot.value
      this.addLog(
        'warn',
        `Merma por vencimiento: ${lot.qty.toFixed(0)} de ${lot.item} ($${lot.value.toFixed(0)}).`,
      )
    }
    if (expired.length) this.toast(`Se vencieron ${expired.length} lote(s) de insumos`, 'warn')
  }

  private feedHerd(): void {
    let need = 0
    for (const a of this.animals) {
      const st = this.map.zoneStats(a.homeZone)
      if (a.kind === 'vaca' && st.biomass < 0.4) need += 2.6
      else if (a.kind === 'cerdo' && st.biomass < 0.3) need += 1.2
      else if (a.kind === 'gallina') need += 0.12
    }
    if (need <= 0) return

    let obtained = 0
    const conc = this.inventory.consume('concentrado', need)
    obtained += conc.qty
    if (obtained < need - 0.001) {
      const heno = this.inventory.consume('heno', (need - obtained) * 1.5)
      obtained += heno.qty / 1.5
      if (heno.qty > 0) {
        this.addLog('info', 'Se usó heno de reserva para complementar la ración.')
      }
    }

    const ratio = clamp(obtained / need, 0, 1)
    if (ratio < 0.999) {
      for (const a of this.animals) {
        a.hunger = clamp(a.hunger + (1 - ratio) * 30, 0, 100)
        a.stress = clamp(a.stress + (1 - ratio) * 12, 0, 100)
      }
      this.addLog('bad', `Ración insuficiente (${(ratio * 100).toFixed(0)}%): el ganado pasa hambre.`)
      this.toast('Falta alimento para el rebaño', 'bad')
    } else {
      this.addLog('info', `Se distribuyeron ${need.toFixed(0)} kg de alimento.`)
    }
  }

  private applyDailyWear(): void {
    const failed = this.equipment.dailyWear(this.rng)
    for (const eq of failed) {
      this.stats.incidents++
      this.incidentsToday++
      this.addLog('bad', `Falla mecánica: ${eq.name} quedó fuera de servicio.`)
      this.createTask('reparar_equipo', 24, 22, {
        priority: 0,
        data: { equipmentId: eq.id },
      })
    }
    if (failed.length) this.toast(`Equipo averiado: ${failed.map((e) => e.name).join(', ')}`, 'bad')
  }

  private updateMorale(): void {
    const backlog = this.tasks.length
    for (const w of this.workers) {
      if (backlog > 6) w.morale -= 0.7
      else w.morale += 0.5
      if (this.payrollDue) w.morale -= 1.6
      w.morale = clamp(w.morale, 0, 100)
    }
    if (this.rng.chance(0.35)) this.maybeResign()
  }

  private maybeResign(): void {
    if (this.workers.length <= 1) return
    for (const w of this.workers) {
      if (w.morale < 22 && this.rng.chance(0.14)) {
        this.removeWorker(w)
        this.addLog('bad', `${w.name} renunció: la moral y el pago atrasado pasaron factura.`)
        this.toast(`${w.name} renunció`, 'bad')
        break
      }
    }
  }

  private handlePayroll(): void {
    if (!this.payrollDue && this.day >= this.nextPayrollDay && this.day < this.nextPayrollDay + PAYROLL_INTERVAL) {
      this.payrollDue = true
      this.addLog('warn', `Nómina pendiente: ${this.workers.length} trabajadores por $${this.payrollTotal().toFixed(0)}.`)
      this.toast('Nómina pendiente de pago', 'warn')
    }
    if (this.payrollDue) {
      const late = this.day - this.nextPayrollDay
      if (late >= 1) {
        this.stats.payrollLate++
        for (const w of this.workers) w.morale = clamp(w.morale - 5, 0, 100)
        this.addLog('bad', 'La nómina sigue sin pagarse: cae la moral y sube el ausentismo.')
      }
      if (late >= 2 && this.rng.chance(0.2)) this.maybeResign()
    }
  }

  /* ------------------------------------------------------------------ */
  /* Creación de la partida                                              */
  /* ------------------------------------------------------------------ */

  private spawnWorkers(): void {
    WORKER_SEEDS.forEach((s, i) => {
      const p = this.map.nearestWalkable(23 + (i % 3), 21 + Math.floor(i / 3), false)
      this.workers.push({
        id: this.nextId++,
        name: s.name,
        role: s.role,
        x: p.x + 0.5,
        y: p.y + 0.5,
        px: p.x + 0.5,
        py: p.y + 0.5,
        path: [],
        pathI: 0,
        speed: 2.15 + (i % 2) * 0.25,
        skill: s.skill,
        morale: s.morale,
        salary: s.salary,
        color: s.color,
        taskId: null,
        state: 'idle',
        note: s.note,
      })
    })
  }

  private spawnAnimals(): void {
    const zoneCounts: Array<[number, number]> = [
      [ZONE_NORTE, 4],
      [ZONE_OESTE, 3],
      [ZONE_ESTE, 3],
      [ZONE_SUR, 2],
    ]
    let ci = 0
    for (const [zone, count] of zoneCounts) {
      for (let i = 0; i < count; i++) {
        this.addAnimal('vaca', COW_NAMES[ci % COW_NAMES.length], zone)
        ci++
      }
    }
    for (const name of PIG_NAMES) this.addAnimal('cerdo', name, ZONE_CORRAL)
    for (const name of HEN_NAMES) this.addAnimal('gallina', name, ZONE_PATIO)
  }

  private addAnimal(kind: Animal['kind'], name: string, zone: number): Animal {
    const p = this.map.walkableInZone(zone, this.rng, true)
    const palette =
      kind === 'vaca'
        ? ['#f1e7d0', '#d8b48b', '#c9c2b8', '#8a6748']
        : kind === 'cerdo'
          ? ['#e8a3a3', '#d98b8b', '#f0b7b0']
          : ['#f5efe0', '#e8dcc0', '#d8cdb0']
    const a: Animal = {
      id: this.nextId++,
      kind,
      name,
      x: p.x + 0.5,
      y: p.y + 0.5,
      px: p.x + 0.5,
      py: p.y + 0.5,
      path: [],
      pathI: 0,
      homeZone: zone,
      rotateTo: -1,
      think: this.rng.range(0.2, 2),
      state: 'descansando',
      hunger: this.rng.range(18, 40),
      thirst: this.rng.range(15, 40),
      stress: this.rng.range(5, 18),
      health: this.rng.range(82, 100),
      sick: false,
      milk: 0,
      eggs: 0,
      color: this.rng.pick(palette),
      dirX: 0,
      dirY: 1,
    }
    this.animals.push(a)
    return a
  }

  private seedInventory(): void {
    this.inventory.add('concentrado', 90, 0.48, this.day, this.day + 14)
    this.inventory.add('heno', 120, 0.15, this.day, this.day + 30)
    this.inventory.add('vacuna', 3, 15, this.day, this.day + 18)
    this.inventory.add('combustible', 70, 1.2, this.day, this.day + 180)
    this.inventory.add('medicamento', 2, 20, this.day, this.day + 25)
  }

  private seedProblems(): void {
    const damaged = this.map.damageFence(1, this.rng, 2)
    if (damaged.length) {
      this.createTask('reparar_cerca', damaged[0].x, damaged[0].y, { priority: 1 })
      this.addLog('warn', 'Hay una cerca rota en el Potrero Norte: el ganado podría escaparse.')
    }
    const east = this.map.zones[ZONE_ESTE]
    for (let y = east.y; y < east.y + east.h; y++) {
      for (let x = east.x; x < east.x + east.w; x++) {
        this.map.weeds[this.map.idx(x, y)] = Math.min(1, this.map.weeds[this.map.idx(x, y)] + 0.42)
      }
    }
    this.createTask('desmalezar', east.x + 4, east.y + 6, { priority: 2, data: { zoneId: ZONE_ESTE } })
    this.addLog('warn', 'El Potrero Este tiene maleza alta compitiendo con el pasto.')
  }

  /* ------------------------------------------------------------------ */
  /* Simulación del terreno                                              */
  /* ------------------------------------------------------------------ */

  private simulateTerrain(dt: number): void {
    const dts = dt / DAY_SECONDS
    const m = this.map
    const rain = this.weather.rain
    const temp = this.weather.temp
    const light = this.weather.light
    const drought = this.droughtDays > 0
    const flood = this.floodDays > 0
    const evap = 0.1 + Math.max(0, temp - 24) * 0.03 + (drought ? 0.4 : 0)

    for (let i = 0; i < m.n; i++) {
      const k = m.kind[i]
      if (k === T.Pasture || k === T.Bare || k === T.Crop) {
        let moist = m.moisture[i] + (rain * 1.15 - evap * 0.6 - 0.015) * dts
        if (flood) moist += 0.4 * dts
        m.moisture[i] = clamp(moist, 0, 1)

        const waterF = m.moisture[i] < 0.16 ? 0.03 : 1 - Math.abs(m.moisture[i] - 0.65) * 0.9
        const growth =
          (k === T.Crop ? 0.34 : 0.27) *
          light *
          clamp(waterF, 0.03, 1) *
          m.fertility[i] *
          (1 - m.weeds[i] * 0.75)
        m.biomass[i] = clamp(m.biomass[i] + growth * dts * (flood ? 0.6 : 1), 0, 1)

        const weedRate = m.biomass[i] < 0.34 ? 0.24 : -0.05
        m.weeds[i] = clamp(
          m.weeds[i] + weedRate * dts * (m.moisture[i] > 0.25 ? 1 : 0.15),
          0,
          1,
        )
        m.mud[i] = Math.max(0, m.mud[i] - (temp > 26 ? 0.55 : 0.15) * dts)
      } else if (k === T.Dirt || k === T.Road) {
        const moist = m.moisture[i] + (rain * 1.05 - evap * 0.7) * dts
        m.moisture[i] = clamp(moist, 0, 1)
        m.mud[i] = clamp(
          m.mud[i] + (rain * 0.95 - (temp > 26 ? 0.6 : 0.18)) * dts,
          0,
          1,
        )
      } else if (k === T.Water) {
        m.fire[i] = 0
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Animales                                                            */
  /* ------------------------------------------------------------------ */

  private simulateAnimals(dt: number): void {
    const dts = dt / DAY_SECONDS
    const temp = this.weather.temp
    const pump = this.equipment.operational('bomba')
    const m = this.map

    for (const a of this.animals) {
      a.think -= dt
      if (a.think <= 0) {
        a.think = this.rng.range(1.4, 2.8)
        this.decideAnimal(a)
      }

      if (a.path.length && a.pathI < a.path.length) {
        const base = a.kind === 'gallina' ? 0.7 : a.kind === 'cerdo' ? 0.95 : 0.85
        this.followPath(a, dt, base)
      }

      const tx = clamp(Math.floor(a.x), 0, m.w - 1)
      const ty = clamp(Math.floor(a.y), 0, m.h - 1)
      const i = m.idx(tx, ty)
      const k = m.kind[i]
      const shade = m.shade[i]
      const grazing =
        a.state === 'pastando' &&
        a.path.length === 0 &&
        k === T.Pasture &&
        m.biomass[i] > 0.06 &&
        !a.sick

      let hungerRate = a.kind === 'vaca' ? 55 : a.kind === 'cerdo' ? 62 : 45
      if (grazing) {
        const bite = (a.kind === 'vaca' ? 2.4 : a.kind === 'cerdo' ? 1.1 : 0.22) * dts
        m.biomass[i] = Math.max(0, m.biomass[i] - bite)
        hungerRate = -170
        if (m.moisture[i] > 0.55) m.mud[i] = clamp(m.mud[i] + 0.3 * dts, 0, 1)
        m.weeds[i] = Math.max(0, m.weeds[i] - 0.04 * dts)
      }
      a.hunger = clamp(a.hunger + hungerRate * dts, 0, 100)

      const thirstRate = 52 + Math.max(0, temp - 24) * 4.5
      a.thirst = clamp(a.thirst + thirstRate * dts, 0, 100)
      if (a.thirst > 96) a.health = clamp(a.health - 8 * dts, 0, 100)

      if (temp > 30.5 && shade < 0.28) {
        a.stress = clamp(a.stress + 38 * dts, 0, 100)
        if (a.stress > 85) a.health = clamp(a.health - 3 * dts, 0, 100)
      } else {
        a.stress = clamp(a.stress - 16 * dts, 0, 100)
      }
      if (a.hunger > 92) a.health = clamp(a.health - 4 * dts, 0, 100)

      if (a.sick) {
        a.health = clamp(a.health - 6 * dts, 0, 100)
        a.stress = clamp(a.stress + 8 * dts, 0, 100)
        a.state = 'enfermo'
      } else {
        a.health = clamp(a.health + 1.2 * dts, 0, 100)
      }

      if (a.state === 'revolcándose') {
        m.mud[i] = clamp(m.mud[i] + 0.7 * dts, 0, 1)
        a.stress = clamp(a.stress - 28 * dts, 0, 100)
      }

      if (a.thirst > 55 && pump && this.nearTrough(a)) {
        a.thirst = Math.max(0, a.thirst - 90 * dts)
      }

      if (m.moisture[i] > 0.6 && (k === T.Pasture || k === T.Road || k === T.Dirt)) {
        m.mud[i] = clamp(m.mud[i] + 0.12 * dts, 0, 1)
      }

      if (a.health <= 0) {
        this.killAnimal(a)
      }
    }
    this.animals = this.animals.filter((a) => a.health > 0)
  }

  private decideAnimal(a: Animal): void {
    if (a.sick) {
      a.state = 'enfermo'
      return
    }

    if (a.rotateTo >= 0 && a.rotateTo !== a.homeZone) {
      if (!a.path.length) {
        const spot = this.map.walkableInZone(a.rotateTo, this.rng, true)
        const ok = this.pathToEntity(a, spot.x, spot.y, true)
        if (!ok) {
          a.homeZone = a.rotateTo
          a.rotateTo = -1
        } else {
          a.state = 'caminando'
        }
      } else {
        a.state = 'caminando'
      }
      return
    }
    if (a.rotateTo === a.homeZone) a.rotateTo = -1
    if (a.path.length) return

    const m = this.map
    const idx = m.idx(
      clamp(Math.floor(a.x), 0, m.w - 1),
      clamp(Math.floor(a.y), 0, m.h - 1),
    )
    const st = m.zoneStats(a.homeZone)
    const trough = this.findTrough(a)
    const pump = this.equipment.operational('bomba')

    if (a.thirst > 55 && trough && pump) {
      if (this.nearTrough(a)) {
        a.thirst = Math.max(0, a.thirst - 45)
        a.state = 'bebiendo'
        return
      }
      if (this.pathToEntity(a, trough.x, trough.y, true)) {
        a.state = 'caminando'
        return
      }
    }

    if (this.weather.temp > 30 && m.shade[idx] < 0.3) {
      const spot = this.findSpot(a.homeZone, (_x, _y, i) => m.shade[i] > 0.35)
      if (spot) {
        this.pathToEntity(a, spot.x, spot.y, true)
        a.state = 'buscando sombra'
        return
      }
    }

    if (a.kind === 'cerdo' && this.weather.temp > 28.5 && a.stress > 35) {
      const spot = this.findSpot(a.homeZone, (_x, _y, i) => m.mud[i] > 0.28)
      if (spot) {
        this.pathToEntity(a, spot.x, spot.y, true)
        a.state = 'revolcándose'
        return
      }
    }

    if (a.hunger > 38 || st.biomass > 0.25) {
      const spot = this.findSpot(
        a.homeZone,
        (_x, _y, i) => m.kind[i] === T.Pasture && m.biomass[i] > 0.22,
      )
      if (spot) {
        this.pathToEntity(a, spot.x, spot.y, true)
        a.state = 'pastando'
        return
      }
    }

    if (this.rng.chance(0.42)) {
      const spot = m.walkableInZone(a.homeZone, this.rng, true)
      if (this.pathToEntity(a, spot.x, spot.y, true)) {
        a.state = 'caminando'
        return
      }
    }
    a.state = 'descansando'

    if (a.kind === 'vaca' && a.stress > 74 && this.rng.chance(0.05)) {
      const other = this.animals.find(
        (o) => o.id !== a.id && o.kind === 'vaca' && o.homeZone === a.homeZone,
      )
      if (other) {
        a.health = clamp(a.health - 10, 0, 100)
        other.health = clamp(other.health - 10, 0, 100)
        a.stress = clamp(a.stress + 15, 0, 100)
        other.stress = clamp(other.stress + 15, 0, 100)
        this.addLog('warn', `Pelea entre ${a.name} y ${other.name} por estrés y espacio.`)
        this.toast(`Pelea de animales en ${this.zoneName(a.homeZone)}`, 'warn')
        this.stats.incidents++
      }
    }
  }

  private findSpot(
    zoneId: number,
    test: (x: number, y: number, i: number) => boolean,
  ): { x: number; y: number } | null {
    const z = this.map.zones[zoneId]
    if (!z) return null
    for (let n = 0; n < 70; n++) {
      const x = this.rng.int(z.x, z.x + z.w - 1)
      const y = this.rng.int(z.y, z.y + z.h - 1)
      if (!this.map.isWalkable(x, y, true)) continue
      const i = this.map.idx(x, y)
      if (test(x, y, i)) return { x, y }
    }
    return null
  }

  private findTrough(a: Animal): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null
    let bestD = Infinity
    for (const t of this.map.troughs) {
      const d =
        t.zoneId === a.homeZone
          ? 0
          : Math.abs(t.x - a.x) + Math.abs(t.y - a.y)
      if (d < bestD) {
        bestD = d
        best = { x: t.x, y: t.y }
      }
    }
    return best
  }

  private nearTrough(a: Animal): boolean {
    for (const t of this.map.troughs) {
      const cx1 = t.x + 0.5
      const cx2 = t.x + 1.5
      const cy = t.y + 0.5
      if (Math.hypot(a.x - cx1, a.y - cy) < 2.1 || Math.hypot(a.x - cx2, a.y - cy) < 2.1) {
        return true
      }
    }
    return false
  }

  private killAnimal(a: Animal): void {
    this.stats.animalsLost++
    this.stats.incidents++
    this.incidentsToday++
    this.addLog('bad', `${a.name} (${a.kind}) murió. Pérdida productiva y contable.`)
    this.toast(`Murió ${a.name}`, 'bad')
    for (const task of this.tasks) {
      if (task.data.animalId === a.id) {
        if (task.workerId !== null) {
          const w = this.workers.find((x) => x.id === task.workerId)
          if (w) {
            w.taskId = null
            w.state = 'idle'
          }
        }
      }
    }
    this.tasks = this.tasks.filter((t) => t.data.animalId !== a.id)
  }

  private followPath(e: Animal | Worker, dt: number, baseSpeed: number): void {
    if (!e.path.length || e.pathI >= e.path.length) {
      e.path = []
      return
    }
    const tile = e.path[e.pathI]
    const tx = (tile % this.map.w) + 0.5
    const ty = Math.floor(tile / this.map.w) + 0.5
    let dx = tx - e.x
    let dy = ty - e.y
    const len = Math.hypot(dx, dy)
    if (len < 0.0001) {
      e.pathI++
      if (e.pathI >= e.path.length) e.path = []
      return
    }
    dx /= len
    dy /= len
    const speed = baseSpeed * this.map.speedAt(Math.floor(e.x), Math.floor(e.y))
    const step = speed * dt
    if (step >= len) {
      e.x = tx
      e.y = ty
      e.pathI++
      if (e.pathI >= e.path.length) e.path = []
    } else {
      e.x += dx * step
      e.y += dy * step
    }
    if ('dirX' in e) {
      e.dirX = dx
      e.dirY = dy
    }
  }

  private pathToEntity(e: Animal | Worker, tx: number, ty: number, forAnimal: boolean): boolean {
    const target = this.map.nearestWalkable(tx, ty, forAnimal)
    const sx = clamp(Math.floor(e.x), 0, this.map.w - 1)
    const sy = clamp(Math.floor(e.y), 0, this.map.h - 1)
    const path = this.pathfinder.find(this.map, sx, sy, target.x, target.y, forAnimal)
    if (!path.length) {
      if (sx === target.x && sy === target.y) {
        e.path = []
        e.pathI = 0
        return true
      }
      return false
    }
    e.path = path
    e.pathI = 0
    return true
  }

  /* ------------------------------------------------------------------ */
  /* Trabajadores                                                        */
  /* ------------------------------------------------------------------ */

  private simulateWorkers(dt: number): void {
    for (const w of this.workers) {
      if (w.taskId === null) {
        w.state = 'idle'
        continue
      }
      const task = this.tasks.find((t) => t.id === w.taskId)
      if (!task) {
        w.taskId = null
        w.state = 'idle'
        continue
      }

      if (w.state === 'caminando') {
        this.followPath(w, dt, w.speed * (0.72 + w.morale / 250))
        if (!w.path.length) w.state = 'trabajando'
      }

      if (w.state === 'trabajando') {
        const d = Math.hypot(w.x - (task.x + 0.5), w.y - (task.y + 0.5))
        if (d > 3.1) {
          w.state = 'caminando'
          this.pathToEntity(w, task.x, task.y, false)
          continue
        }

        let rate = w.skill * (0.55 + w.morale / 120) * 1.55
        if (task.type === 'drenar' || task.type === 'desatascar') {
          rate *= this.equipment.operational('tractor') ? 1.35 : 0.55
        }
        if (task.type === 'incendio') {
          const pump = this.equipment.operational('bomba')
          rate *= pump ? 1.15 : 0.3
          this.extinguishAround(task.x, task.y, 3, dt * (pump ? 0.22 : 0.07))
          if (!this.fireNear(task.x, task.y, 5)) task.done = task.work
        }
        if (task.type === 'atender_animal') rate *= w.skill >= 0.9 ? 1.15 : 0.85

        task.done += rate * dt
        w.morale = clamp(w.morale - 0.015 * dt, 0, 100)
        if (task.done >= task.work) this.completeTask(task, w)
      }
    }
  }

  private removeWorker(w: Worker): void {
    if (w.taskId !== null) {
      const task = this.tasks.find((t) => t.id === w.taskId)
      if (task) task.workerId = null
    }
    this.workers = this.workers.filter((x) => x.id !== w.id)
  }

  /* ------------------------------------------------------------------ */
  /* Fuego                                                               */
  /* ------------------------------------------------------------------ */

  private simulateFire(dt: number): void {
    const m = this.map
    const rain = this.weather.rain
    let burning = 0
    let first = -1

    for (let i = 0; i < m.n; i++) {
      if (m.fire[i] <= 0) continue
      burning++
      if (first < 0) first = i
      m.biomass[i] = Math.max(0, m.biomass[i] - (dt / DAY_SECONDS) * 4.5)
      m.fire[i] = Math.max(0, m.fire[i] - dt * (0.026 + rain * 0.18))
      if (m.fire[i] <= 0) {
        m.fire[i] = 0
        continue
      }
      if (burning < 70 && this.rng.chance(dt * 0.055)) {
        const x = i % m.w
        const y = (i / m.w) | 0
        const dir = this.rng.int(0, 3)
        const nx = x + (dir === 0 ? 1 : dir === 1 ? -1 : 0)
        const ny = y + (dir === 2 ? 1 : dir === 3 ? -1 : 0)
        if (!m.inside(nx, ny)) continue
        const ni = m.idx(nx, ny)
        if (m.kind[ni] === T.Fence) {
          if (!m.fenceDamage[ni]) {
            m.fenceDamage[ni] = 1
            m.staticDirty = true
          }
        } else if (m.moisture[ni] < 0.5 && m.biomass[ni] > 0.35) {
          m.addFire(nx, ny)
        }
      }
    }

    if (burning > 0) {
      if (!this.fireAnnounced) {
        this.fireAnnounced = true
        this.stats.incidents++
        this.incidentsToday++
        this.stats.fires++
        this.addLog('bad', '¡Incendio activo! Sin bomba operativa, controlarlo será muy difícil.')
        this.toast('¡Incendio en la UPA!', 'bad')
      }
      if (!this.tasks.some((t) => t.type === 'incendio')) {
        this.createTask('incendio', first % m.w, (first / m.w) | 0, { priority: 0 })
      }
    }
  }

  fireNear(x: number, y: number, radius: number): boolean {
    const m = this.map
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (!m.inside(x + dx, y + dy)) continue
        if (m.fire[m.idx(x + dx, y + dy)] > 0) return true
      }
    }
    return false
  }

  private extinguishAround(x: number, y: number, radius: number, amount: number): void {
    const m = this.map
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        if (!m.inside(x + dx, y + dy)) continue
        const i = m.idx(x + dx, y + dy)
        if (m.fire[i] > 0) m.fire[i] = Math.max(0, m.fire[i] - amount)
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Producción                                                          */
  /* ------------------------------------------------------------------ */

  private simulateProduction(dt: number): void {
    const dts = dt / DAY_SECONDS
    const ord = this.equipment.operational('ordenadora') ? 1 : 0.5
    for (const a of this.animals) {
      if (a.kind === 'vaca' && !a.sick) {
        const q = clamp(
          0.2 + a.health / 150 + (1 - a.stress / 100) * 0.35 + (1 - a.hunger / 100) * 0.15,
          0,
          1.15,
        )
        this.milkToday += 16 * q * ord * dts
      } else if (a.kind === 'gallina' && !a.sick) {
        this.eggsToday += 0.85 * (a.health / 100) * dts
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Tareas                                                              */
  /* ------------------------------------------------------------------ */

  private triggerEvent(): void {
    triggerRandomEvent(this)
  }

  createTask(
    type: TaskType,
    x: number,
    y: number,
    opts: {
      priority?: number
      work?: number
      cost?: number
      data?: TaskData
      title?: string
    } = {},
  ): Task {
    const zoneId = this.map.zoneAt(x, y)
    const zn = this.zoneName(zoneId)
    const data = opts.data ?? {}

    for (const t of this.tasks) {
      if (t.type !== type) continue
      if (type === 'reparar_equipo' && t.data.equipmentId === data.equipmentId) return t
      if (type === 'atender_animal' && t.data.animalId === data.animalId) return t
      if (
        (type === 'desmalezar' || type === 'drenar' || type === 'fumigar') &&
        t.data.zoneId === zoneId
      ) {
        return t
      }
      if (
        type === 'reparar_cerca' ||
        type === 'incendio' ||
        type === 'cosechar' ||
        type === 'desatascar'
      ) {
        return t
      }
    }

    let priority = 1
    let work = 6
    let cost = 0
    let title = ''
    switch (type) {
      case 'reparar_cerca':
        title = `Reparar cerca · ${zn}`
        work = 5
        cost = 15
        priority = 1
        break
      case 'desmalezar':
        title = `Desmalezar ${zn}`
        work = 8
        priority = 2
        break
      case 'drenar':
        title = `Drenar lodazal · ${zn}`
        work = 10
        priority = 2
        break
      case 'reparar_equipo': {
        const eq = this.equipment.list.find((e) => e.id === data.equipmentId)
        title = `Reparar ${eq?.name ?? 'equipo'}`
        work = 7
        cost = eq?.repairCost ?? 100
        priority = 0
        break
      }
      case 'atender_animal': {
        const a = this.animals.find((an) => an.id === data.animalId)
        title = `Atender a ${a?.name ?? 'animal'}`
        work = 6
        cost = 25
        priority = 0
        break
      }
      case 'incendio':
        title = `Controlar incendio · ${zn}`
        work = 22
        priority = 0
        break
      case 'cosechar':
        title = 'Cosechar maíz'
        work = 6
        priority = 1
        break
      case 'fumigar':
        title = `Fumigar plaga · ${zn}`
        work = 8
        cost = 20
        priority = 1
        break
      case 'desatascar':
        title = 'Desatascar el tractor'
        work = 9
        priority = 1
        break
    }

    const task: Task = {
      id: this.nextId++,
      type,
      title: opts.title ?? title,
      x,
      y,
      zoneId,
      priority: opts.priority ?? priority,
      work: opts.work ?? work,
      done: 0,
      workerId: null,
      cost: opts.cost ?? cost,
      data,
      createdAt: this.day * DAY_SECONDS + this.dayTime,
    }
    this.tasks.push(task)
    this.addLog(task.priority === 0 ? 'warn' : 'info', `Nueva tarea: ${task.title}`)
    if (task.priority === 0) this.toast(`Tarea urgente: ${task.title}`, 'warn')
    return task
  }

  private autoAssignTasks(): void {
    if (!this.autoAssign) return
    const idle = this.workers.filter((w) => w.taskId === null)
    if (!idle.length) return
    const pending = this.tasks
      .filter((t) => t.workerId === null)
      .sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt)

    for (const task of pending) {
      if (!idle.length) break
      let best = -1
      let bestScore = -Infinity
      for (let i = 0; i < idle.length; i++) {
        const w = idle[i]
        const dist = Math.hypot(w.x - task.x, w.y - task.y)
        let score = w.skill * 0.8 + (w.morale / 100) * 0.3 - dist * 0.018
        if (task.type === 'atender_animal' && w.skill >= 0.95) score += 1.2
        if (task.type === 'reparar_equipo' && w.role.includes('Mantenimiento')) score += 1.2
        if (task.type === 'reparar_equipo' && w.role.includes('Capataz')) score += 0.4
        if (score > bestScore) {
          bestScore = score
          best = i
        }
      }
      if (best >= 0) {
        const w = idle.splice(best, 1)[0]
        this.assignWorkerToTask(w, task)
      }
    }
  }

  private assignWorkerToTask(w: Worker, task: Task): boolean {
    if (task.workerId !== null) {
      const prev = this.workers.find((x) => x.id === task.workerId)
      if (prev && prev.id !== w.id) {
        prev.taskId = null
        prev.state = 'idle'
      }
    }
    const ok = this.pathToEntity(w, task.x, task.y, false)
    if (!ok) {
      this.addLog('warn', `No hay ruta hacia "${task.title}". Revisa cercas y accesos.`)
      return false
    }
    task.workerId = w.id
    w.taskId = task.id
    w.state = 'caminando'
    return true
  }

  assignTask(taskId: number): boolean {
    const task = this.tasks.find((t) => t.id === taskId)
    if (!task) return false
    const idle = this.workers.filter((w) => w.taskId === null)
    if (!idle.length) {
      this.toast('No hay trabajadores libres', 'warn')
      return false
    }
    const w = idle[0]
    return this.assignWorkerToTask(w, task)
  }

  cycleTaskPriority(taskId: number): void {
    const task = this.tasks.find((t) => t.id === taskId)
    if (!task) return
    task.priority = (task.priority + 1) % 3
    const label = task.priority === 0 ? 'Alta' : task.priority === 1 ? 'Normal' : 'Baja'
    this.addLog('info', `Prioridad de "${task.title}" cambiada a ${label}.`)
  }

  private completeTask(task: Task, worker: Worker): void {
    const m = this.map
    const zoneId = task.data.zoneId ?? task.zoneId

    switch (task.type) {
      case 'reparar_cerca':
        m.repairFenceArea(task.x, task.y)
        break
      case 'desmalezar':
        this.clearWeeds(zoneId, 0.5)
        break
      case 'drenar':
        this.clearMud(zoneId, 0.7)
        this.equipment.use('tractor', 0.6)
        break
      case 'reparar_equipo': {
        const eq = this.equipment.list.find((e) => e.id === task.data.equipmentId)
        if (eq) {
          this.equipment.repair(eq)
          this.stats.repairs++
        }
        break
      }
      case 'atender_animal': {
        const a = this.animals.find((an) => an.id === task.data.animalId)
        if (a) {
          const vac = this.inventory.consume('vacuna', 1)
          if (vac.qty < 1) this.inventory.consume('medicamento', 1)
          a.sick = false
          a.health = Math.min(100, a.health + 35)
          a.stress = Math.max(0, a.stress - 25)
          this.addLog('good', `${a.name} fue atendido y evoluciona favorablemente.`)
        }
        break
      }
      case 'incendio':
        this.extinguishAround(task.x, task.y, 6, 2)
        break
      case 'cosechar': {
        const z = m.zones[ZONE_PARCELA]
        if (z) {
          for (let y = z.y; y < z.y + z.h; y++) {
            for (let x = z.x; x < z.x + z.w; x++) {
              const i = m.idx(x, y)
              if (m.kind[i] === T.Crop) m.biomass[i] = 0.18
            }
          }
        }
        this.inventory.add('heno', 130, 0.08, this.day, this.day + 45)
        this.addLog('good', 'Cosecha de maíz: 130 kg de forraje entran al almacén.')
        break
      }
      case 'fumigar':
        this.clearWeeds(zoneId, 0.6)
        this.inventory.consume('herbicida', 1)
        break
      case 'desatascar': {
        const tr = this.equipment.get('tractor')
        tr.broken = false
        tr.integrity = Math.max(65, tr.integrity)
        this.clearMud(zoneId, 0.6)
        this.addLog('good', 'El tractor fue liberado del barro y vuelve a estar operativo.')
        break
      }
    }

    if (task.cost > 0) {
      this.finance.spend(task.cost, `Tarea: ${task.title}`, this.day, this.dayTime)
    }

    const assigned = this.workers.find((w) => w.id === task.workerId) ?? worker
    if (assigned) {
      assigned.taskId = null
      assigned.state = 'idle'
      assigned.morale = clamp(assigned.morale + 1.5, 0, 100)
    }
    this.tasks = this.tasks.filter((t) => t.id !== task.id)
    this.stats.tasksDone++
    this.tasksDoneToday++
    this.addLog('good', `Completado: ${task.title}`)
    this.toast(`✔ ${task.title}`, 'good')
    this.map.refreshVisuals()
  }

  private clearWeeds(zoneId: number, amount: number): void {
    const z = this.map.zones[zoneId]
    if (!z) return
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = this.map.idx(x, y)
        this.map.weeds[i] = Math.max(0, this.map.weeds[i] - amount)
      }
    }
  }

  private clearMud(zoneId: number, amount: number): void {
    const z = this.map.zones[zoneId]
    if (!z) return
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = this.map.idx(x, y)
        this.map.mud[i] = Math.max(0, this.map.mud[i] - amount)
      }
    }
  }

  private scanForIssues(): void {
    const m = this.map

    if (!this.tasks.some((t) => t.type === 'incendio')) {
      for (let i = 0; i < m.n; i++) {
        if (m.fire[i] > 0) {
          this.createTask('incendio', i % m.w, (i / m.w) | 0, { priority: 0 })
          break
        }
      }
    }

    for (const eq of this.equipment.brokenList()) {
      if (!this.tasks.some((t) => t.type === 'reparar_equipo' && t.data.equipmentId === eq.id)) {
        this.createTask('reparar_equipo', 24, 22, {
          priority: 0,
          data: { equipmentId: eq.id },
        })
      }
    }

    if (m.brokenFenceCount() > 0 && !this.tasks.some((t) => t.type === 'reparar_cerca')) {
      for (let i = 0; i < m.n; i++) {
        if (m.kind[i] === T.Fence && m.fenceDamage[i]) {
          this.createTask('reparar_cerca', i % m.w, (i / m.w) | 0, { priority: 1 })
          break
        }
      }
    }

    for (const a of this.animals) {
      if (a.sick && !this.tasks.some((t) => t.type === 'atender_animal' && t.data.animalId === a.id)) {
        this.createTask('atender_animal', Math.floor(a.x), Math.floor(a.y), {
          priority: 0,
          data: { animalId: a.id },
        })
      }
    }

    for (const z of m.zones) {
      if (z.kind === 'pasture') {
        const st = m.zoneStats(z.id)
        if (st.weeds > 0.5 && !this.tasks.some((t) => t.type === 'desmalezar' && t.data.zoneId === z.id)) {
          const c = m.zoneCenter(z.id)
          this.createTask('desmalezar', c.x, c.y, { priority: 2, data: { zoneId: z.id } })
        }
      }
      if (z.kind === 'pasture' || z.kind === 'yard' || z.kind === 'road') {
        const st = m.zoneStats(z.id)
        if (st.mud > 0.55 && !this.tasks.some((t) => t.type === 'drenar' && t.data.zoneId === z.id)) {
          const c = m.zoneCenter(z.id)
          this.createTask('drenar', c.x, c.y, { priority: 2, data: { zoneId: z.id } })
        }
      }
    }

    const parcela = m.zones[ZONE_PARCELA]
    if (parcela) {
      const st = m.zoneStats(ZONE_PARCELA)
      if (st.biomass > 0.95 && !this.tasks.some((t) => t.type === 'cosechar')) {
        const c = m.zoneCenter(ZONE_PARCELA)
        this.createTask('cosechar', c.x, c.y, { priority: 1 })
      }
    }
  }

  /* ------------------------------------------------------------------ */
  /* Eventos externos (clima, plagas, cuatreros, etc.)                   */
  /* ------------------------------------------------------------------ */

  startFire(x: number, y: number): boolean {
    if (!this.map.addFire(x, y)) return false
    this.fireAnnounced = true
    this.stats.incidents++
    this.incidentsToday++
    this.stats.fires++
    this.addLog('bad', `Incendio en ${this.zoneName(this.map.zoneAt(x, y))}.`)
    this.toast('¡Incendio en la UPA!', 'bad')
    if (!this.tasks.some((t) => t.type === 'incendio')) {
      this.createTask('incendio', x, y, { priority: 0 })
    }
    return true
  }

  damageFence(zoneId: number, count = 2): { x: number; y: number }[] {
    const hit = this.map.damageFence(zoneId, this.rng, count)
    if (hit.length) {
      this.createTask('reparar_cerca', hit[0].x, hit[0].y, { priority: 1 })
      this.addLog('warn', `Cerca dañada en ${this.zoneName(zoneId)}: riesgo de fuga y de entrada de intrusos.`)
    }
    return hit
  }

  scatterWeeds(zoneId: number, amount: number): void {
    const z = this.map.zones[zoneId]
    if (!z) return
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = this.map.idx(x, y)
        this.map.weeds[i] = clamp(this.map.weeds[i] + amount, 0, 1)
      }
    }
    this.addLog('warn', `Malezas en expansión en ${z.name}.`)
  }

  damageCrop(zoneId: number, amount: number): void {
    const z = this.map.zones[zoneId]
    if (!z) return
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = this.map.idx(x, y)
        if (this.map.kind[i] === T.Crop) {
          this.map.biomass[i] = Math.max(0, this.map.biomass[i] - amount)
        }
      }
    }
  }

  breakEquipment(key: Equipment['key']): void {
    const eq = this.equipment.get(key)
    if (!eq || eq.broken) return
    eq.broken = true
    eq.integrity = Math.min(eq.integrity, 30)
    this.stats.incidents++
    this.incidentsToday++
    this.addLog('bad', `${eq.name} se averió. Sin ella, la operación pierde capacidad.`)
    this.toast(`${eq.name} averiada`, 'bad')
    this.createTask('reparar_equipo', 24, 22, {
      priority: 0,
      data: { equipmentId: eq.id },
    })
  }

  /* ------------------------------------------------------------------ */
  /* Acciones del jugador                                                */
  /* ------------------------------------------------------------------ */

  buyItem(item: ItemId): boolean {
    const def = ITEMS[item]
    let price = def.price
    if (item === 'concentrado' || item === 'heno') price *= this.market.feedPriceMod
    price = Math.round(price)
    if (!this.finance.canAfford(price)) {
      this.toast('Caja insuficiente para esa compra', 'bad')
      return false
    }
    this.finance.spend(price, `Compra de ${def.name}`, this.day, this.dayTime)
    this.inventory.add(item, def.pack, price / def.pack, this.day, this.day + def.expiryDays)
    if (item === 'concentrado' || item === 'heno') this.stats.feedBought += def.pack
    this.addLog(
      'good',
      `Compra: ${def.pack} ${def.unit} de ${def.name} por $${price} (vence el día ${this.day + def.expiryDays}).`,
    )
    this.toast(`Comprado: ${def.name}`, 'good')
    return true
  }

  maintainEquipment(id: number): boolean {
    const eq = this.equipment.list.find((e) => e.id === id)
    if (!eq) return false
    if (eq.broken) {
      this.toast('Está averiado: requiere reparación, no mantenimiento', 'warn')
      return false
    }
    if (eq.integrity > 98) {
      this.toast(`${eq.name} está en buen estado`, 'info')
      return false
    }
    if (!this.finance.canAfford(eq.maintenanceCost)) {
      this.toast('Caja insuficiente para el mantenimiento', 'bad')
      return false
    }
    this.finance.spend(eq.maintenanceCost, `Mantenimiento: ${eq.name}`, this.day, this.dayTime)
    this.equipment.maintain(eq)
    this.addLog('good', `Mantenimiento preventivo de ${eq.name} (integridad ${eq.integrity.toFixed(0)}%).`)
    this.toast(`Mantenimiento: ${eq.name}`, 'good')
    return true
  }

  repairEquipment(id: number): boolean {
    const eq = this.equipment.list.find((e) => e.id === id)
    if (!eq || !eq.broken) return false
    if (!this.finance.canAfford(eq.repairCost)) {
      this.toast('Caja insuficiente para la reparación', 'bad')
      return false
    }
    this.finance.spend(eq.repairCost, `Reparación: ${eq.name}`, this.day, this.dayTime)
    this.equipment.repair(eq)
    this.stats.repairs++
    this.addLog('good', `Reparación correctiva de ${eq.name} por $${eq.repairCost}.`)
    this.toast(`${eq.name} reparada`, 'good')
    return true
  }

  replaceEquipment(id: number): boolean {
    const eq = this.equipment.list.find((e) => e.id === id)
    if (!eq) return false
    if (!this.finance.canAfford(eq.replaceCost)) {
      this.toast('Caja insuficiente para reponer el equipo', 'bad')
      return false
    }
    this.finance.spend(eq.replaceCost, `Reposición: ${eq.name}`, this.day, this.dayTime)
    this.equipment.replace(eq)
    this.addLog('good', `Se repuso ${eq.name} por $${eq.replaceCost}.`)
    this.toast(`Equipo repuesto: ${eq.name}`, 'good')
    return true
  }

  payPayroll(): boolean {
    if (!this.payrollDue) {
      this.toast('No hay nómina pendiente', 'info')
      return false
    }
    const total = this.payrollTotal()
    this.finance.spend(total, 'Pago de nómina', this.day, this.dayTime)
    for (const w of this.workers) w.morale = clamp(w.morale + 9, 0, 100)
    this.payrollDue = false
    this.nextPayrollDay += PAYROLL_INTERVAL
    this.addLog('good', `Nómina pagada: $${total.toFixed(0)}. El equipo recupera confianza.`)
    this.toast('Nómina pagada', 'good')
    return true
  }

  doMeeting(): boolean {
    if (this.day - this.lastMeetingDay < 3) {
      this.toast('Ya hubo una reunión esta semana', 'info')
      return false
    }
    if (!this.finance.canAfford(60)) {
      this.toast('Caja insuficiente para la reunión', 'bad')
      return false
    }
    this.finance.spend(60, 'Reunión motivacional', this.day, this.dayTime)
    this.lastMeetingDay = this.day
    for (const w of this.workers) w.morale = clamp(w.morale + 8, 0, 100)
    this.addLog('good', 'Reunión motivacional: el equipo sube la moral y aclara prioridades.')
    this.toast('Moral del equipo mejorada', 'good')
    return true
  }

  doTraining(): boolean {
    if (this.day - this.lastTrainingDay < 4) {
      this.toast('La capacitación ya se realizó hace poco', 'info')
      return false
    }
    if (!this.finance.canAfford(140)) {
      this.toast('Caja insuficiente para capacitar', 'bad')
      return false
    }
    const target = [...this.workers].sort((a, b) => a.skill - b.skill)[0]
    if (!target) return false
    this.finance.spend(140, 'Capacitación', this.day, this.dayTime)
    target.skill = clamp(target.skill + 0.05, 0, 1)
    this.lastTrainingDay = this.day
    this.addLog('good', `Capacitación para ${target.name}: habilidad ${(target.skill * 100).toFixed(0)}%.`)
    this.toast(`Capacitación: ${target.name}`, 'good')
    return true
  }

  irrigate(zoneId: number): boolean {
    const z = this.map.zones[zoneId]
    if (!z || z.kind !== 'pasture') return false
    if (!this.equipment.operational('bomba')) {
      this.toast('La bomba está averiada: no hay agua a presión', 'bad')
      return false
    }
    if (this.inventory.total('combustible') < 12) {
      this.toast('No hay combustible suficiente (12 L)', 'bad')
      return false
    }
    if (!this.finance.canAfford(6)) {
      this.toast('Caja insuficiente para el jornal de riego', 'bad')
      return false
    }
    this.inventory.consume('combustible', 12)
    this.finance.spend(6, 'Jornal de riego', this.day, this.dayTime)
    this.equipment.use('bomba', 0.8)
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = this.map.idx(x, y)
        const k = this.map.kind[i]
        if (k === T.Pasture || k === T.Bare || k === T.Crop) {
          this.map.moisture[i] = clamp(this.map.moisture[i] + 0.3, 0, 1)
        }
      }
    }
    this.addLog('info', `Riego aplicado en ${z.name}: humedad del suelo recuperada.`)
    this.toast(`Riego: ${z.name}`, 'good')
    return true
  }

  rotateHerd(zoneId: number): number {
    const z = this.map.zones[zoneId]
    if (!z || z.kind !== 'pasture') return 0
    let moved = 0
    for (const a of this.animals) {
      if (a.kind === 'vaca' && a.homeZone !== zoneId) {
        a.rotateTo = zoneId
        a.path = []
        a.pathI = 0
        a.think = 0
        moved++
      }
    }
    if (moved === 0) {
      this.toast('El rebaño ya está en ese potrero', 'info')
      return 0
    }
    this.addLog('info', `Orden de traslado del rebaño hacia ${z.name}. El pastoreo anterior queda en descanso.`)
    this.toast(`Rebaño en camino a ${z.name}`, 'good')
    return moved
  }

  /* ------------------------------------------------------------------ */
  /* Inspección de una casilla                                           */
  /* ------------------------------------------------------------------ */

  describeTile(x: number, y: number) {
    const m = this.map
    const zoneId = m.zoneAt(x, y)
    const zone = m.zones[zoneId]
    const stats = m.zoneStats(zoneId)
    const animals = this.animalsInZone(zoneId)
    const cows = animals.filter((a) => a.kind === 'vaca').length
    const pigs = animals.filter((a) => a.kind === 'cerdo').length
    const hens = animals.filter((a) => a.kind === 'gallina').length
    const i = m.idx(x, y)
    const pumpOk = this.equipment.operational('bomba')
    const fuel = this.inventory.total('combustible')
    const cowsElsewhere = this.cows().some((a) => a.homeZone !== zoneId)
    return {
      x,
      y,
      zoneId,
      zoneName: zone?.name ?? 'UPA',
      zoneKind: zone?.kind ?? 'yard',
      tileName: m.tileLabel(x, y),
      stats,
      cows,
      pigs,
      hens,
      biomass: m.biomass[i] ?? 0,
      moisture: m.moisture[i] ?? 0,
      weeds: m.weeds[i] ?? 0,
      mud: m.mud[i] ?? 0,
      shade: m.shade[i] ?? 0,
      fire: m.fire[i] ?? 0,
      brokenFence: m.kind[i] === T.Fence && !!m.fenceDamage[i],
      cropReady: zoneId === ZONE_PARCELA && stats.biomass > 0.95,
      pumpOk,
      fuel,
      canIrrigate: zone?.kind === 'pasture' && pumpOk && fuel >= 12,
      canRotate: zone?.kind === 'pasture' && cowsElsewhere,
      taskCount: this.tasks.filter((t) => t.zoneId === zoneId).length,
    }
  }

  /* ------------------------------------------------------------------ */
  /* Cierre y reporte                                                    */
  /* ------------------------------------------------------------------ */

  endGame(reason: string, victory = false): void {
    if (this.over) return
    this.over = true
    this.paused = true
    const morale = this.avgMorale()
    const wastePct =
      (this.stats.wasteValue / Math.max(1, this.finance.totalExpense)) * 100
    const score = Math.round(
      this.finance.cash * 0.06 +
        this.stats.milkSold * 0.4 +
        this.stats.tasksDone * 8 -
        this.stats.wasteValue * 0.6 +
        (morale - 50) * 12 -
        this.stats.incidents * 7 -
        this.stats.payrollLate * 25 -
        this.tasks.length * 8 +
        (victory ? 250 : 0),
    )
    const grade = score >= 2400 ? 'A' : score >= 1900 ? 'B' : score >= 1400 ? 'C' : 'D'

    const notes: string[] = []
    if (victory) notes.push('Completaste los 30 días de la campaña.')
    notes.push(`Merma acumulada por vencimientos y pérdidas: $${this.stats.wasteValue.toFixed(0)} (${wastePct.toFixed(1)}% del gasto).`)
    if (wastePct < 1 && this.stats.wasteValue < 80) notes.push('Merma contenida: buen control de inventarios y logística.')
    if (this.payrollDue) notes.push('Quedó una nómina pendiente: la moral del equipo se resintió.')
    if (this.stats.payrollLate > 0) notes.push(`La nómina acumuló ${this.stats.payrollLate} día(s) de atraso durante la campaña.`)
    const broken = this.equipment.brokenList()
    if (broken.length) notes.push(`Equipos fuera de servicio al cierre: ${broken.map((e) => e.name).join(', ')}.`)
    if (this.stats.milkLost > 1) notes.push(`Se perdieron ${this.stats.milkLost.toFixed(0)} L de leche por logística.`)
    if (morale < 45) notes.push(`Moral promedio baja (${morale.toFixed(0)}/100): el equipo trabajó desmotivado.`)
    if (this.stats.tasksDone > 25) notes.push(`Se completaron ${this.stats.tasksDone} tareas: buena capacidad de ejecución.`)

    const report: GameReport = {
      victory,
      title: victory ? 'Campaña completada' : 'Gestión terminada',
      reason,
      day: this.day,
      cash: this.finance.cash,
      score,
      grade,
      stats: { ...this.stats },
      morale,
      notes,
      history: [...this.dayHistory],
    }
    this.addLog(victory ? 'good' : 'bad', `${reason}. Puntaje: ${score} (${grade}).`)
    this.onGameOver?.(report)
  }
}
