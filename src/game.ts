import {
  ADMIN_BONUS_RATE,
  ADMIN_CHEQUE_RATE,
  ADMIN_CHEQUE_SCORE,
  ADMIN_DECORATION_SCORE,
  ADMIN_VALE_RATE,
  BANK_DAYS,
  BANK_LIMIT,
  BANK_RATE,
  CANDIDATE_COUNT,
  CANDIDATE_REFRESH_DAYS,
  CATASTROPHE_CHANCE,
  CATASTROPHE_INFO,
  CATASTROPHE_KINDS,
  CATASTROPHE_MAX_DAY,
  CATASTROPHE_MIN_DAY,
  CONUCO_DISCOUNT,
  CONUCO_GROWTH_DAYS,
  CONUCO_PLOTS,
  COW_NAMES,
  CROP_INFO,
  DAY_SECONDS,
  DIET_INFO,
  EVENT_MAX_SECONDS,
  EVENT_MIN_SECONDS,
  FISCAL_DAYS,
  MAX_EXERCISES,
  MIN_EXERCISES,
  EGG_PRICE,
  EXHAUSTED_ENERGY,
  HEN_NAMES,
  HIRING_PROFILES,
  HUNGRY_THRESHOLD,
  IDLE_ENERGY_RECOVERY,
  IDLE_HUNGER_GAIN,
  IRRIGATION_COST,
  IRRIGATION_FUEL,
  ITEMS,
  MEAL_COST,
  MEAL_HUNGER_REDUCTION,
  MOVE_ENERGY_DRAIN,
  REST_ENERGY_RECOVERY,
  REST_UNTIL_ENERGY,
  STARVING_THRESHOLD,
  TASK_FAIL_PROGRESS,
  TASK_SUCCESS_MAX,
  TASK_SUCCESS_MIN,
  WORK_ENERGY_DRAIN,
  WORK_HUNGER_GAIN,
  LENDER_INFO,
  MATERIAL_DURABILITY,
  NEIGHBOR_DAYS,
  NEIGHBOR_LIMIT,
  NEIGHBOR_RATE,
  HEAT_STRESS_TEMP,
  PPE_BOTAS_RAIN,
  PPE_SOMBRERO_TEMP,
  PLANT_COUNT,
  PLANT_INFO,
  PROTECTIVE_TOOLS,
  RAIN_FATIGUE_RAIN,
  RELATION_REVEAL_COOLDOWN,
  RELATION_REVEAL_COST,
  RELATION_REVEAL_MIN,
  SNAKE_DAYS,
  SNAKE_PENALTY,
  SNAKE_REWARD,
  WEED_WILDLIFE_THRESHOLD,
  MAX_ACTIVE_MISSIONS,
  MAX_CONCURRENT_TASKS,
  MAX_WORKERS,
  MEETING_COST,
  MILK_PRICE,
  MILK_WITHOUT_MILKER,
  MISSION_INTERVAL_DAYS,
  PAYROLL_INTERVAL,
  PIG_NAMES,
  PLAN_MISSIONS,
  QUALIFICATION_INFO,
  RELATION_GIFT_INTERVAL,
  RELATION_PRICE_BONUS,
  RELATION_START,
  RUSTLER_DAYS,
  RUSTLER_PENALTY,
  RUSTLER_REWARD,
  SEASON_LENGTH,
  SIM_STEP,
  START_CASH,
  STRUCTURE_DEFS,
  TIGER_DAYS,
  TIGER_PENALTY,
  TIGER_REWARD,
  TOOL_DEFS,
  TRADE_OFFER_COUNT,
  TRADE_REFRESH_DAYS,
  TRADE_SOURCE_INFO,
  TRAINING_COOLDOWN_DAYS,
  TRAINING_SALARY_INCREASE,
  TRAINING_SKILL_GAIN,
  WORKER_SEEDS,
  trainingCost,
  trainingDays,
  workerHireCost,
  type ItemId,
} from './config'
import { clamp, currentHour, formatMoney, RNG } from './core'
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
import {
  CREDIT_NORMAL_ACCOUNTS,
  EquipmentManager,
  Finance,
  Inventory,
  PERMANENT_ACCOUNTS,
  RESULT_ACCOUNTS,
  Pathfinder,
  Weather,
  financialIndicators,
  seasonName,
} from './systems'
import { triggerRandomEvent } from './events'
import { spawnEventMission, spawnPlanMission } from './missions'
import {
  T,
  type AccountBalance,
  type AccountId,
  type AdministratorVerdict,
  type Animal,
  type BuiltStructure,
  type Catastrophe,
  type CatastropheKind,
  type ClosedExercise,
  type ConucoPlot,
  type ConstructionProject,
  type CropKind,
  type Danger,
  type DayStats,
  type DecisionRecord,
  type DietKey,
  type Equipment,
  type FinanceEntry,
  type FinancialIndicators,
  type LedgerLine,
  type LogEntry,
  type LenderId,
  type Loan,
  type LogKind,
  type Market,
  type Mission,
  type Qualification,
  type Specialty,
  type StructureKind,
  type Task,
  type TaskData,
  type TaskType,
  type Tool,
  type ToolKind,
  type ToolMaterial,
  type TradeOffer,
  type WildPlant,
  type WildPlantKind,
  type Worker,
  type WorkerCandidate,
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
    feedBought: number
    payrollLate: number
    irrigations: number
    animalsTreated: number
    fencesRepaired: number
    fumigations: number
    harvests: number
    payrollsPaid: number
    missionsDone: number
    missionsFailed: number
    missionReward: number
    missionPenalty: number
    dangersResolved: number
    dangersFailed: number
    hires: number
    trainings: number
    staffingCost: number
    fishCaught: number
    conucoHarvests: number
    structuresBuilt: number
    toolsCrafted: number
    toolsBroken: number
    loansTaken: number
    loansPaid: number
    loanInterest: number
    debtsLate: number
    tradesDone: number
    tradeSavings: number
    relation: number
    relationGifts: number
    relationDonations: number
    plantsIdentified: number
    ppeIncidents: number
    taskFailures: number
    mealsServed: number
    mealsPaid: number
    exhaustions: number
    catastrophes: number
    catastropheLoss: number
    decorations: number
    cheques: number
    vales: number
  }
  morale: number
  notes: string[]
  history: DayStats[]
  exercise: number
  totalExercises: number
  closedExercises: ClosedExercise[]
  finalVerdict: AdministratorVerdict | null
}

/** Resultado que la interfaz muestra al cerrar un ejercicio (no el último). */
export interface ExerciseCloseResult {
  exercise: number
  totalExercises: number
  closed: ClosedExercise
  final: boolean
}

const REVENUE_ACCOUNTS: AccountId[] = [
  'ingresos_operativos',
  'ingresos_misiones',
  'otros_ingresos',
]

const EXPENSE_ACCOUNTS: AccountId[] = [
  'gastos_operativos',
  'gastos_personal',
  'gastos_financieros',
  'perdidas',
]

const round2 = (value: number): number => Math.round(value * 100) / 100

/** Valor en libros de cada animal para capitalizar el rebaño y registrar su salida. */
const ANIMAL_BOOK_VALUE: Record<Animal['kind'], number> = {
  vaca: 850,
  cerdo: 520,
  gallina: 110,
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
  missions: Mission[] = []
  dangers: Danger[] = []
  decisions: DecisionRecord[] = []
  candidates: WorkerCandidate[] = []
  tools: Tool[] = []
  structures: BuiltStructure[] = []
  projects: ConstructionProject[] = []
  conuco: ConucoPlot[] = []
  wildPlants: WildPlant[] = []
  diet: DietKey = 'basica'
  loans: Loan[] = []
  tradeOffers: TradeOffer[] = []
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

  /** Ejercicio fiscal actual (1..totalExercises) y total sorteado para la partida. */
  exercise = 1
  totalExercises = MIN_EXERCISES
  closedExercises: ClosedExercise[] = []
  catastrophes: Catastrophe[] = []
  lastClose: ExerciseCloseResult | null = null
  nextCatastropheDay = 0
  nextCatastropheKind: CatastropheKind | null = null

  droughtDays = 0
  floodDays = 0
  nextPayrollDay = PAYROLL_INTERVAL
  payrollDue = false
  lastMeetingDay = -99
  lastTrainingDay = -99
  lastSkillDrillDay = -99
  lastRevealDay = -99
  lastPpeWarningDay = -99
  nextMissionDay = 1 + MISSION_INTERVAL_DAYS
  nextCandidateDay = 1 + CANDIDATE_REFRESH_DAYS
  nextTradeDay = 1 + TRADE_REFRESH_DAYS
  lastStaffWarningDay = -99
  lastGardenDay = 0
  lastGiftDay = 0
  neighborRelation = RELATION_START
  milkBonusDays = 0
  milkBonusMultiplier = 1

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
    irrigations: 0,
    animalsTreated: 0,
    fencesRepaired: 0,
    fumigations: 0,
    harvests: 0,
    payrollsPaid: 0,
    missionsDone: 0,
    missionsFailed: 0,
    missionReward: 0,
    missionPenalty: 0,
    hires: 0,
    trainings: 0,
    staffingCost: 0,
    dangersResolved: 0,
    dangersFailed: 0,
    fishCaught: 0,
    conucoHarvests: 0,
    structuresBuilt: 0,
    toolsCrafted: 0,
    toolsBroken: 0,
    loansTaken: 0,
    loansPaid: 0,
    loanInterest: 0,
    debtsLate: 0,
    tradesDone: 0,
    tradeSavings: 0,
    relation: RELATION_START,
    relationGifts: 0,
    relationDonations: 0,
    plantsIdentified: 0,
    ppeIncidents: 0,
    taskFailures: 0,
    mealsServed: 0,
    mealsPaid: 0,
    exhaustions: 0,
    catastrophes: 0,
    catastropheLoss: 0,
    decorations: 0,
    cheques: 0,
    vales: 0,
  }

  onToast?: (text: string, kind: LogKind) => void
  onDecision?: (record: DecisionRecord) => void
  onGameOver?: (report: GameReport) => void
  onExerciseClose?: (result: ExerciseCloseResult) => void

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
    this.totalExercises = MIN_EXERCISES + this.rng.int(0, MAX_EXERCISES - MIN_EXERCISES)
    this.map = createFarm(this.rng)
    this.finance = new Finance(START_CASH)

    this.weather.newSeason(this.rng, 0)
    this.weather.rollDay(this.rng)
    this.weather.update(0, false, false)

    this.spawnWorkers()
    this.spawnAnimals()
    this.seedInventory()
    this.seedTools()
    this.seedWildPlants()
    this.seedConuco()
    this.seedProblems()
    this.rollCandidates()
    this.rollTradeOffers()
    spawnPlanMission(this)
    this.openInitialExercise()
    this.scheduleCatastrophe()

    this.addLog('info', 'Llegas a la UPA La Esperanza: una finca con potencial, pero con cuentas atrasadas y equipos cansados.')
    this.addLog('info', `Objetivo: administrar ${this.totalExercises} ejercicios fiscales de ${FISCAL_DAYS} días. Cada cierre evalúa tus finanzas y tu gestión.`)
    this.addLog('warn', 'Revisa Tareas, Insumos y Equipos antes de acelerar el tiempo. El libro se cierra al día 365 de cada ejercicio.')
  }

  /** Asiento de apertura con caja, inventario, rebaño y maquinaria valorados. */
  private openInitialExercise(): void {
    const inventoryValue = Math.round(this.inventory.value() * 100) / 100
    const equipmentValue = Math.round(
      this.equipment.list.reduce((sum, e) => sum + e.replaceCost * (e.integrity / 100) * 0.6, 0) * 100,
    ) / 100
    const herdValue = round2(
      this.animals.reduce((sum, animal) => sum + this.animalBookValue(animal.kind), 0),
    )
    const structureValue = round2(
      this.structures.reduce((sum, structure) => {
        const def = STRUCTURE_DEFS.find((item) => item.kind === structure.kind)
        return sum + (def?.cost ?? 150) * 0.6
      }, 0),
    )
    const productiveValue = round2(equipmentValue + herdValue + structureValue)
    const capital = round2(START_CASH + inventoryValue + productiveValue)
    const lines: LedgerLine[] = [
      { account: 'caja', debit: START_CASH, credit: 0 },
      { account: 'inventario', debit: inventoryValue, credit: 0 },
      { account: 'activos', debit: productiveValue, credit: 0 },
      { account: 'patrimonio', debit: 0, credit: capital },
    ]
    this.finance.journal('Apertura: capital inicial de la UPA', 1, 0, lines, {
      category: 'cierre',
      kind: 'neutral',
      detail: `Balance inicial del ejercicio 1: caja ${formatMoney(START_CASH)}, inventario ${formatMoney(inventoryValue)}, rebaño ${formatMoney(herdValue)} y maquinaria ${formatMoney(equipmentValue)} aportados a la unidad de producción.`,
    })
  }

  private animalBookValue(kind: Animal['kind']): number {
    return ANIMAL_BOOK_VALUE[kind]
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

  get assignedTaskCount(): number {
    return this.tasks.filter((t) => t.workerId !== null).length
  }

  get milkers(): Worker[] {
    return this.workers.filter((w) => w.qualification === 'ordeñador' && !w.learning)
  }

  get milkStaffed(): boolean {
    return this.milkers.length > 0
  }

  get relationBonus(): number {
    return clamp(this.neighborRelation / 100, 0, 1) * RELATION_PRICE_BONUS
  }

  hasQualification(qualification: Qualification): boolean {
    return this.workers.some((w) => w.qualification === qualification && !w.learning)
  }

  toolForWorker(worker: Worker): Tool | null {
    return this.tools.find((t) => t.id === worker.toolId && t.durability > 0) ?? null
  }

  gearForWorker(worker: Worker): Tool | null {
    return this.tools.find((t) => t.id === worker.gearToolId && t.durability > 0) ?? null
  }

  workerHasGear(worker: Worker, kind: ToolKind): boolean {
    return this.gearForWorker(worker)?.kind === kind
  }

  /** Devuelve la falta de protección que sufre el peón con el clima actual. */
  weatherGearMissing(worker: Worker): string | null {
    const gear = this.gearForWorker(worker)
    const canopy = this.structures.some((s) => s.kind === 'caney')
    if (this.weather.temp >= PPE_SOMBRERO_TEMP && !canopy && gear?.kind !== 'sombrero') {
      return 'sombrero'
    }
    if (this.weather.rain >= PPE_BOTAS_RAIN && gear?.kind !== 'botas' && gear?.kind !== 'capa') {
      return 'botas'
    }
    return null
  }

  get weedPressure(): number {
    let total = 0
    let count = 0
    for (const z of this.map.zones) {
      if (z.kind !== 'pasture' && z.kind !== 'crop') continue
      total += this.map.zoneStats(z.id).weeds
      count++
    }
    return count ? total / count : 0
  }

  get snakeRisk(): number {
    const weeds = this.weedPressure
    const attract = this.wildPlants.some((p) => p.kind === 'serpientes')
    const repel = this.wildPlants.some((p) => p.kind === 'repelente' && p.known)
    return clamp((weeds > WEED_WILDLIFE_THRESHOLD ? (weeds - WEED_WILDLIFE_THRESHOLD) * 1.4 : 0) + (attract ? 0.18 : 0) - (repel ? 0.3 : 0), 0, 1)
  }

  nextEntityId(): number {
    return this.nextId++
  }

  addLog(kind: LogKind, text: string): void {
    this.log.push({ day: this.day, time: this.dayTime, text, kind })
    if (this.log.length > 240) this.log.shift()
  }

  toast(text: string, kind: LogKind = 'info'): void {
    this.onToast?.(text, kind)
  }

  /** Registra una decisión del jugador con su efecto concreto para hacerlo visible. */
  recordDecision(
    label: string,
    detail: string,
    cash: number,
    morale: number,
    risk: number,
    kind: LogKind = 'info',
  ): void {
    const record: DecisionRecord = {
      day: this.day,
      time: this.dayTime,
      label,
      detail,
      cash,
      morale,
      risk,
      kind,
    }
    this.decisions.unshift(record)
    if (this.decisions.length > 10) this.decisions.pop()
    this.onDecision?.(record)
  }

  taskRequirement(task: Task): Qualification | null {
    switch (task.type) {
      case 'atender_animal':
        return 'veterinario'
      case 'fumigar':
        return 'exterminador'
      case 'desatascar':
      case 'drenar':
      case 'reparar_equipo':
        return 'operador'
      case 'cazar_tigre':
      case 'cazar_serpiente':
        return 'cazador'
      case 'patrullar':
        return 'vigilante'
      case 'investigar_planta': {
        const plant = this.wildPlants.find((p) => p.id === task.data.plantId)
        return plant ? PLANT_INFO[plant.kind].researcher : 'jardinero'
      }
      default:
        return null
    }
  }

  taskTool(task: Task): ToolKind | null {
    switch (task.type) {
      case 'desmalezar':
      case 'cosechar':
        return 'machete'
      case 'drenar':
      case 'incendio':
        return 'pala'
      case 'reparar_cerca':
      case 'reparar_equipo':
        return 'martillo'
      case 'fumigar':
        return 'fumigador'
      default:
        return null
    }
  }

  /** Motivo por el que un trabajador no puede tomar una tarea (null si está apto). */
  workerReadiness(worker: Worker): string | null {
    if (worker.learning) return 'está estudiando'
    if (worker.energy < EXHAUSTED_ENERGY) return 'está agotado; necesita descansar'
    if (worker.hunger >= STARVING_THRESHOLD) return 'tiene demasiada hambre; dale de comer'
    if (worker.state === 'descansando') return 'está descansando'
    return null
  }

  canWorkerDo(worker: Worker, task: Task): boolean {
    if (worker.learning || worker.taskId !== null) return false
    if (worker.state === 'descansando') return false
    if (worker.energy < EXHAUSTED_ENERGY) return false
    if (worker.hunger >= STARVING_THRESHOLD) return false
    const need = this.taskRequirement(task)
    if (need && worker.qualification !== need) return false
    const tool = this.taskTool(task)
    if (tool) {
      const equipped = this.toolForWorker(worker)
      if (!equipped || equipped.kind !== tool) return false
    }
    if (this.weather.temp >= PPE_SOMBRERO_TEMP + 2) {
      const shade = this.structures.some((s) => s.kind === 'caney')
      if (!shade && !this.workerHasGear(worker, 'sombrero')) return false
    }
    if (this.weather.rain >= PPE_BOTAS_RAIN + 0.2) {
      const gear = this.gearForWorker(worker)
      if (!gear || (gear.kind !== 'botas' && gear.kind !== 'capa')) return false
    }
    return true
  }

  busyWorkerCount(): number {
    return this.workers.filter((w) => w.taskId !== null || w.state === 'aprendiendo').length
  }

  activeMissions(): Mission[] {
    return this.missions.filter((m) => m.status === 'activa')
  }

  activeDangers(): Danger[] {
    return this.dangers.filter((d) => d.status === 'activo')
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
    this.updateEnvironmentalStrain(dt)
    this.simulateAnimals(dt)
    this.simulateWorkers(dt)
    this.simulateFire(dt)
    this.simulateProduction(dt)

    this.assignTimer += dt
    if (this.assignTimer >= 0.8) {
      this.assignTimer = 0
      this.autoAssignTasks()
      this.updateMissions()
    }

    this.scanTimer += dt
    if (this.scanTimer >= 4) {
      this.scanTimer = 0
      this.scanForIssues()
    }

    this.eventTimer -= dt
    if (this.eventTimer <= 0) {
      this.eventTimer = this.rng.range(EVENT_MIN_SECONDS, EVENT_MAX_SECONDS)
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
      if (this.day >= FISCAL_DAYS) {
        this.closeExercise()
        return
      }
      this.day++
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

    if (this.nextCatastropheKind && this.nextCatastropheDay === this.day) {
      const kind = this.nextCatastropheKind
      this.nextCatastropheKind = null
      this.nextCatastropheDay = 0
      this.triggerCatastrophe(kind)
    }

    this.updateMarket()
    this.expireInventory()
    this.feedHerd()
    this.applyDailyWear()
    this.updateMorale()
    this.handlePayroll()
    this.updateTraining()
    this.completeProjects()
    this.harvestConuco()
    this.applyFishAndGarden()
    this.applyDiet()
    this.resolveExpiredMissions()
    this.resolveExpiredDangers()
    this.handleLoans()
    this.maybeGift()

    if (this.milkBonusDays > 0) {
      this.milkBonusDays--
      if (this.milkBonusDays === 0) this.addLog('info', 'Terminó el precio especial del comprador de leche.')
    }
    if (this.day >= this.nextMissionDay) {
      if (spawnPlanMission(this)) this.nextMissionDay = this.day + MISSION_INTERVAL_DAYS
      else this.nextMissionDay = this.day + 2
    }
    if (this.day >= this.nextCandidateDay) {
      this.rollCandidates()
      this.nextCandidateDay = this.day + CANDIDATE_REFRESH_DAYS
    }
    if (this.day >= this.nextTradeDay) {
      this.rollTradeOffers()
      this.nextTradeDay = this.day + TRADE_REFRESH_DAYS
    }
    this.updateStaffingAlerts()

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
        const price = this.market.milkPrice * (this.milkBonusDays > 0 ? this.milkBonusMultiplier : 1)
        const revenue = this.milkToday * price
        this.finance.income(revenue, `Venta de leche (${this.milkToday.toFixed(1)} L)`, this.day, this.dayTime, {
          category: 'venta',
          counterAccount: 'ingresos_operativos',
          detail: `${this.milkToday.toFixed(1)} litros a ${formatMoney(price)}/L.`,
        })
        this.stats.milkSold += this.milkToday
        this.addLog('good', `Se vendieron ${this.milkToday.toFixed(1)} L de leche por $${revenue.toFixed(0)}.`)
      } else {
        this.milkLostToday = this.milkToday
        this.stats.milkLost += this.milkToday
        const lostValue = this.milkToday * this.market.milkPrice
        this.stats.wasteValue += lostValue
        this.finance.loss(lostValue, `Leche perdida por camión averiado (${this.milkToday.toFixed(1)} L)`, this.day, this.dayTime, {
          category: 'merma',
          detail: 'Sin camión operativo la leche no se puede vender; el inventario se da de baja.',
        })
        this.addLog('bad', `El camión está averiado: se perdieron ${this.milkToday.toFixed(1)} L de leche.`)
      }
    }

    if (this.eggsToday > 0.1) {
      if (camion) {
        const revenue = this.eggsToday * this.market.eggPrice
        this.finance.income(revenue, `Venta de huevos (${this.eggsToday.toFixed(0)})`, this.day, this.dayTime, {
          category: 'venta',
          counterAccount: 'ingresos_operativos',
          detail: `${this.eggsToday.toFixed(0)} huevos a ${formatMoney(this.market.eggPrice)}/u.`,
        })
      } else {
        const lostValue = this.eggsToday * this.market.eggPrice
        this.stats.wasteValue += lostValue
        this.finance.loss(lostValue, `Huevos perdidos por camión averiado (${this.eggsToday.toFixed(0)})`, this.day, this.dayTime, {
          category: 'merma',
          detail: 'Sin transporte los huevos no llegan al mercado.',
        })
      }
    }

    this.updateMissions()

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
    if (this.dayHistory.length > FISCAL_DAYS) this.dayHistory.shift()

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
      this.finance.loss(lot.value, `Merma por vencimiento: ${lot.qty.toFixed(0)} de ${lot.item}`, this.day, this.dayTime, {
        category: 'merma',
        detail: `Lote de ${lot.item} vencido; se da de baja del inventario.`,
      })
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
    const fish = this.inventory.consume('pescado', need * 0.4)
    obtained += fish.qty
    if (fish.qty > 0) this.addLog('info', `Se usaron ${fish.qty.toFixed(0)} kg de pescado del río en la ración.`)

    const conc = this.inventory.consume('concentrado', need - obtained)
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
    const structureBonus =
      (this.structures.some((s) => s.kind === 'plaza') ? 1 : 0) +
      (this.structures.some((s) => s.kind === 'casa') ? 2 : 0)
    for (const w of this.workers) {
      if (backlog > 6) w.morale -= 0.7
      else w.morale += 0.5
      if (this.payrollDue) w.morale -= 1.6
      w.morale = clamp(w.morale + structureBonus, 0, 100)
    }
    if (this.rng.chance(0.35)) this.maybeResign()
  }

  private maybeResign(): void {
    if (this.workers.length <= 1) return
    const casa = this.structures.some((s) => s.kind === 'casa')
    for (const w of this.workers) {
      if (w.morale < 22 && this.rng.chance(casa ? 0.07 : 0.14)) {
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
        qualification: s.qualification,
        learning: null,
        toolId: null,
        gearToolId: null,
        heatStress: 0,
        rainFatigue: 0,
        energy: 100,
        hunger: 12 + (i % 3) * 4,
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
    this.inventory.add('madera', 20, 2.25, this.day, this.day + 365)
    this.inventory.add('hierro', 15, 6, this.day, this.day + 365)
  }

  private seedTools(): void {
    const add = (kind: ToolKind, material: ToolMaterial, workerIndex: number): void => {
      const max = MATERIAL_DURABILITY[material]
      const tool: Tool = {
        id: this.nextId++,
        kind,
        material,
        durability: max,
        maxDurability: max,
        workerId: null,
        slot: PROTECTIVE_TOOLS.includes(kind) ? 'proteccion' : 'trabajo',
      }
      this.tools.push(tool)
      const worker = this.workers[workerIndex]
      if (worker) {
        tool.workerId = worker.id
        if (tool.slot === 'proteccion') worker.gearToolId = tool.id
        else worker.toolId = tool.id
      }
    }
    add('machete', 'hierro', 2)
    add('martillo', 'hierro', 4)
    add('pala', 'madera', 0)
    add('fumigador', 'hierro', 1)
    add('sombrero', 'madera', 0)
    add('botas', 'hierro', 2)
  }

  private seedWildPlants(): void {
    const kinds: WildPlantKind[] = ['cuerda', 'medicinal', 'condimento', 'nutritiva', 'serpientes', 'repelente']
    const zones = this.map.zones.filter((z) => z.kind === 'pasture' || z.kind === 'crop')
    for (let i = 0; i < Math.min(PLANT_COUNT, kinds.length); i++) {
      const zone = zones[i % zones.length]
      const spot = this.map.walkableInZone(zone.id, this.rng, true)
      this.wildPlants.push({
        id: this.nextId++,
        kind: kinds[i],
        known: false,
        zoneId: zone.id,
        x: spot.x,
        y: spot.y,
        foundDay: this.day,
      })
    }
  }

  private seedConuco(): void {
    for (let i = 0; i < CONUCO_PLOTS; i++) {
      this.conuco.push({ id: this.nextId++, crop: null, plantedDay: 0, readyDay: 0, seedCost: 0 })
    }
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

    if (this.structures.some((s) => s.kind === 'jaula_cerdos') && a.kind === 'cerdo') {
      a.stress = clamp(a.stress - 4, 0, 100)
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
    const bookValue = round2(this.animalBookValue(a.kind))
    if (bookValue > 0) {
      this.finance.journal(
        `Muerte de animal: ${a.name}`,
        this.day,
        this.dayTime,
        [
          { account: 'perdidas', debit: bookValue, credit: 0 },
          { account: 'activos', debit: 0, credit: bookValue },
        ],
        {
          category: 'merma',
          kind: 'neutral',
          detail: `${a.kind} del rebaño: se da de baja su valor en libros, sin movimiento de caja.`,
        },
      )
    }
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

  private updateEnvironmentalStrain(dt: number): void {
    const dts = dt / DAY_SECONDS
    const heat = Math.max(0, this.weather.temp - HEAT_STRESS_TEMP) / 8
    const rain = this.weather.rain
    const canopy = this.structures.some((s) => s.kind === 'caney')
    let warned = false
    for (const w of this.workers) {
      const gear = this.gearForWorker(w)
      const missing = this.weatherGearMissing(w)
      const protectedHeat = canopy || gear?.kind === 'sombrero'
      const wetProtected = gear?.kind === 'botas' || gear?.kind === 'capa'
      const wet = Math.max(0, rain - RAIN_FATIGUE_RAIN)
      const heatGain = (heat * (protectedHeat ? 8 : 20) + (missing === 'sombrero' ? 16 : 0)) * dts
      const rainGain =
        (wet * (wetProtected ? 8 : 18) + (missing === 'botas' ? 18 : 0)) * dts
      w.heatStress = clamp(w.heatStress + heatGain - (heat > 0 ? 2 : 14) * dts, 0, 100)
      w.rainFatigue = clamp(w.rainFatigue + rainGain - (wet > 0 ? 2 : 14) * dts, 0, 100)
      if (w.heatStress > 72 || w.rainFatigue > 72) {
        w.morale = clamp(w.morale - 1.2 * dts, 0, 100)
      }
      if (missing && w.taskId !== null && this.rng.chance(dt * 0.012)) {
        this.stats.ppeIncidents++
        warned = true
      }
      if (gear && (heat > 0 || rain > 0)) {
        gear.durability -= dts * 0.35
        if (gear.durability <= 0) {
          gear.durability = 0
          w.gearToolId = null
          gear.workerId = null
          this.addLog('warn', `Se rompió el equipo de protección de ${w.name}.`)
          this.recordDecision(
            `Rotura de protección de ${w.name}`,
            'El sombrero, botas o capa dejó de proteger: hay que forjar o comprar uno nuevo.',
            0,
            -1,
            1,
            'bad',
          )
        }
      }
    }
    if (warned && this.day - this.lastPpeWarningDay >= 1) {
      this.lastPpeWarningDay = this.day
      this.addLog('warn', 'Parte del equipo trabaja sin protección adecuada: calor o lluvia reducen el rendimiento.')
    }
  }

  private simulateWorkers(dt: number): void {
    for (const w of this.workers) {
      const hungerBefore = w.hunger

      if (w.learning) {
        w.state = 'aprendiendo'
        w.energy = clamp(w.energy + IDLE_ENERGY_RECOVERY * dt, 0, 100)
        w.hunger = clamp(w.hunger + IDLE_HUNGER_GAIN * dt, 0, 100)
        this.noteHungerCrossing(w, hungerBefore)
        this.maybeAutoFeed(w)
        continue
      }

      if (w.taskId === null) {
        if (w.state === 'descansando') {
          w.energy = clamp(w.energy + REST_ENERGY_RECOVERY * dt, 0, 100)
          w.hunger = clamp(w.hunger + IDLE_HUNGER_GAIN * 0.5 * dt, 0, 100)
          if (w.energy >= REST_UNTIL_ENERGY) {
            w.state = 'idle'
            this.addLog('good', `${w.name} terminó su descanso y vuelve a estar disponible.`)
          }
        } else {
          w.state = 'idle'
          w.energy = clamp(w.energy + IDLE_ENERGY_RECOVERY * dt, 0, 100)
          w.hunger = clamp(w.hunger + IDLE_HUNGER_GAIN * dt, 0, 100)
        }
        this.noteHungerCrossing(w, hungerBefore)
        this.maybeAutoFeed(w)
        continue
      }

      const task = this.tasks.find((t) => t.id === w.taskId)
      if (!task) {
        w.taskId = null
        w.state = 'idle'
        continue
      }

      // El hambre extrema obliga a comer: si no hay comida ni caja, el peón se detiene.
      if (w.hunger >= STARVING_THRESHOLD && !this.serveMeal(w, true)) {
        this.releaseWorkerTask(w)
        w.state = 'descansando'
        this.addLog('bad', `${w.name} no puede seguir: tiene hambre y no hay comida ni caja para una ración.`)
        this.toast(`${w.name} necesita comer`, 'bad')
        continue
      }

      // El agotamiento obliga a descansar y libera la tarea para otro trabajador.
      if (w.energy <= EXHAUSTED_ENERGY) {
        this.sendToRest(w)
        continue
      }

      if (w.state === 'caminando') {
        this.followPath(w, dt, w.speed * (0.72 + w.morale / 250) * this.workerPaceFactor(w))
        w.energy = clamp(w.energy - MOVE_ENERGY_DRAIN * dt, 0, 100)
        w.hunger = clamp(w.hunger + WORK_HUNGER_GAIN * 0.5 * dt, 0, 100)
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
        if (this.structures.some((s) => s.kind === 'caney')) rate *= 1.15
        rate *= clamp(1 - (w.heatStress + w.rainFatigue) / 240, 0.45, 1)
        rate *= this.workerSpeedFactor(w)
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
        w.energy = clamp(w.energy - WORK_ENERGY_DRAIN * dt, 0, 100)
        w.hunger = clamp(w.hunger + WORK_HUNGER_GAIN * dt, 0, 100)
        w.morale = clamp(w.morale - 0.015 * dt, 0, 100)
        this.noteHungerCrossing(w, hungerBefore)

        if (w.energy <= EXHAUSTED_ENERGY) {
          this.sendToRest(w)
          continue
        }
        if (task.done >= task.work) this.attemptCompleteTask(task, w)
      }

      this.maybeAutoFeed(w)
    }
  }

  /** Velocidad relativa según energía y hambre; también se muestra en la interfaz. */
  workerSpeedFactor(worker: Worker): number {
    const energy = clamp(0.55 + (worker.energy / 100) * 0.45, 0.4, 1)
    const hungerPenalty = Math.max(0, worker.hunger - HUNGRY_THRESHOLD)
    const hunger = clamp(1 - hungerPenalty / 130, 0.55, 1)
    return energy * hunger
  }

  /** Factor de desplazamiento: un peón agotado o hambriento camina más lento. */
  private workerPaceFactor(worker: Worker): number {
    return clamp(0.7 + this.workerSpeedFactor(worker) * 0.3, 0.7, 1)
  }

  /** Probabilidad de éxito de una tarea según habilidad y estado del trabajador. */
  taskSuccessChance(worker: Worker, task: Task): number {
    let chance = TASK_SUCCESS_MIN + (TASK_SUCCESS_MAX - TASK_SUCCESS_MIN) * clamp(worker.skill, 0, 1)
    chance += (worker.morale - 50) / 400
    chance += (worker.energy - 50) / 500
    chance -= Math.max(0, worker.hunger - HUNGRY_THRESHOLD) / 350
    chance -= (worker.heatStress + worker.rainFatigue) / 900
    const need = this.taskRequirement(task)
    if (need && worker.qualification === need) chance += 0.05
    const tool = this.taskTool(task)
    if (tool && this.toolForWorker(worker)?.kind === tool) chance += 0.04
    return clamp(chance, TASK_SUCCESS_MIN, TASK_SUCCESS_MAX)
  }

  private attemptCompleteTask(task: Task, worker: Worker): void {
    if (this.rng.chance(this.taskSuccessChance(worker, task))) {
      this.completeTask(task, worker)
    } else {
      this.failTask(task, worker)
    }
  }

  private failTask(task: Task, worker: Worker): void {
    this.stats.taskFailures++
    task.done = Math.max(0, task.done - task.work * TASK_FAIL_PROGRESS)
    worker.morale = clamp(worker.morale - 3, 0, 100)
    worker.energy = clamp(worker.energy - 3, 0, 100)
    const chance = Math.round(this.taskSuccessChance(worker, task) * 100)
    this.addLog(
      'warn',
      `Fallo en "${task.title}": ${worker.name} debió repetir ${Math.round(TASK_FAIL_PROGRESS * 100)}% del trabajo (${chance}% de éxito).`,
    )
    this.toast(`✖ ${task.title}: hubo que repetir`, 'warn')
    this.recordDecision(
      `Fallo: ${task.title}`,
      `La habilidad de ${worker.name} (${(worker.skill * 100).toFixed(0)}%) y su estado físico dejan ${chance}% de éxito; se perdió parte del avance.`,
      0,
      -3,
      1,
      'bad',
    )
  }

  private noteHungerCrossing(worker: Worker, before: number): void {
    if (before < HUNGRY_THRESHOLD && worker.hunger >= HUNGRY_THRESHOLD && worker.hunger < STARVING_THRESHOLD) {
      this.addLog('warn', `${worker.name} tiene hambre: su rendimiento baja. Dale de comer desde Personal.`)
    }
  }

  /** Da de comer automáticamente cuando el hambre es crítica. */
  private maybeAutoFeed(worker: Worker): void {
    if (worker.hunger >= STARVING_THRESHOLD) this.serveMeal(worker, true)
  }

  /**
   * Sirve una ración: usa 1 verdura o 1 pescado del almacén; si no hay,
   * compra la comida por MEAL_COST. Devuelve true si el trabajador comió.
   */
  private serveMeal(worker: Worker, auto: boolean): boolean {
    let source = 'verdura'
    let meal = this.inventory.consume('verdura', 1)
    if (meal.qty < 1) {
      meal = this.inventory.consume('pescado', 1)
      source = 'pescado'
    }

    if (meal.qty >= 1) {
      worker.hunger = clamp(worker.hunger - MEAL_HUNGER_REDUCTION, 0, 100)
      worker.morale = clamp(worker.morale + 1.2, 0, 100)
      this.stats.mealsServed++
      this.addLog('good', `${worker.name} comió ${source === 'pescado' ? 'pescado' : 'verduras'} de la despensa.`)
      return true
    }

    if (!this.finance.canAfford(MEAL_COST)) {
      if (!auto) this.toast('No hay comida en la despensa ni caja para comprarla', 'bad')
      return false
    }

    this.finance.spend(MEAL_COST, `Comida de ${worker.name}`, this.day, this.dayTime, {
      category: 'nomina',
      counterAccount: 'gastos_personal',
      detail: 'Ración comprada fuera de la finca porque no había verdura ni pescado.',
    })
    worker.hunger = clamp(worker.hunger - MEAL_HUNGER_REDUCTION, 0, 100)
    worker.morale = clamp(worker.morale + 1.2, 0, 100)
    this.stats.mealsServed++
    this.stats.mealsPaid++
    this.addLog('info', `${worker.name} comió una ración comprada por ${formatMoney(MEAL_COST)}.`)
    return true
  }

  feedWorker(workerId: number): boolean {
    const worker = this.workers.find((w) => w.id === workerId)
    if (!worker) return false
    if (worker.hunger < 8) {
      this.toast(`${worker.name} no tiene hambre`, 'info')
      return false
    }
    const ok = this.serveMeal(worker, false)
    if (ok) this.toast(`${worker.name} comió`, 'good')
    return ok
  }

  feedCrew(): number {
    let served = 0
    for (const worker of this.workers) {
      if (worker.hunger >= HUNGRY_THRESHOLD && this.serveMeal(worker, false)) served++
    }
    if (!served) this.toast('Nadie necesitaba comer o faltó comida', 'info')
    return served
  }

  restWorker(workerId: number): boolean {
    const worker = this.workers.find((w) => w.id === workerId)
    if (!worker) return false
    if (worker.learning) {
      this.toast(`${worker.name} está en capacitación`, 'info')
      return false
    }
    if (worker.taskId === null && worker.state === 'descansando') return true
    this.releaseWorkerTask(worker)
    worker.state = 'descansando'
    worker.path = []
    this.addLog('info', `${worker.name} fue enviado a descansar.`)
    this.toast(`${worker.name} descansa`, 'good')
    this.recordDecision(
      `Descanso de ${worker.name}`,
      `Energía ${worker.energy.toFixed(0)}%; recupera fuerzas hasta ${REST_UNTIL_ENERGY}% antes de volver a tareas.`,
      0,
      0,
      0,
      'info',
    )
    return true
  }

  private sendToRest(worker: Worker): void {
    this.releaseWorkerTask(worker)
    worker.state = 'descansando'
    worker.path = []
    this.stats.exhaustions++
    this.addLog('bad', `${worker.name} se agotó y se retira a descansar.`)
    this.toast(`${worker.name} necesita descansar`, 'warn')
    this.recordDecision(
      `Agotamiento de ${worker.name}`,
      'Sin energía no puede trabajar: la tarea queda libre y el peón descansa hasta recuperarse.',
      0,
      0,
      1,
      'warn',
    )
  }

  private releaseWorkerTask(worker: Worker): void {
    if (worker.taskId !== null) {
      const task = this.tasks.find((t) => t.id === worker.taskId)
      if (task) task.workerId = null
      worker.taskId = null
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
    const staff = this.milkStaffed ? 1 : MILK_WITHOUT_MILKER
    for (const a of this.animals) {
      if (a.kind === 'vaca' && !a.sick) {
        const q = clamp(
          0.2 + a.health / 150 + (1 - a.stress / 100) * 0.35 + (1 - a.hunger / 100) * 0.15,
          0,
          1.15,
        )
        this.milkToday += 16 * q * ord * staff * dts
      } else if (a.kind === 'gallina' && !a.sick) {
        const gallinero = this.structures.some((s) => s.kind === 'gallinero') ? 1.15 : 1
        this.eggsToday += 0.85 * (a.health / 100) * gallinero * dts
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
      dueDay?: number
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
        (type === 'cazar_tigre' || type === 'patrullar' || type === 'cazar_serpiente') &&
        t.data.dangerId === data.dangerId
      ) {
        return t
      }
      if (type === 'investigar_planta' && t.data.plantId === data.plantId) return t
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
      case 'cazar_tigre':
        title = 'Cazar tigre · amenaza al rebaño'
        work = 10
        priority = 0
        break
      case 'patrullar':
        title = 'Patrullar el perímetro'
        work = 8
        priority = 0
        break
      case 'cazar_serpiente':
        title = 'Retirar serpiente de la maleza'
        work = 7
        priority = 0
        break
      case 'investigar_planta': {
        const plant = this.wildPlants.find((p) => p.id === data.plantId)
        const info = plant ? PLANT_INFO[plant.kind] : null
        title = `Investigar ${info ? info.hidden.toLowerCase() : 'planta silvestre'}`
        work = 7
        priority = 1
        break
      }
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
      dueDay: opts.dueDay,
    }
    this.tasks.push(task)
    this.addLog(task.priority === 0 ? 'warn' : 'info', `Nueva tarea: ${task.title}`)
    if (task.priority === 0) this.toast(`Tarea urgente: ${task.title}`, 'warn')
    return task
  }

  private autoAssignTasks(): void {
    if (!this.autoAssign) return
    let slots = MAX_CONCURRENT_TASKS - this.assignedTaskCount
    if (slots <= 0) return
    const idle = this.workers.filter((w) => w.taskId === null && !w.learning)
    if (!idle.length) return
    const pending = this.tasks
      .filter((t) => t.workerId === null)
      .sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt)

    for (const task of pending) {
      if (!idle.length || slots <= 0) break
      let best = -1
      let bestScore = -Infinity
      for (let i = 0; i < idle.length; i++) {
        const w = idle[i]
        if (!this.canWorkerDo(w, task)) continue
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
        if (this.assignWorkerToTask(w, task)) slots--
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
    if (this.assignedTaskCount >= MAX_CONCURRENT_TASKS) {
      this.toast(`Solo ${MAX_CONCURRENT_TASKS} tareas pueden ejecutarse a la vez`, 'warn')
      return false
    }
    const idle = this.workers
      .filter((w) => w.taskId === null && !w.learning)
      .sort((a, b) => b.skill - a.skill)
    const w = idle.find((worker) => this.canWorkerDo(worker, task))
    if (!w) {
      const need = this.taskRequirement(task)
      const tool = this.taskTool(task)
      const missing = need ? QUALIFICATION_INFO[need].label : tool ? `herramienta ${tool}` : 'personal disponible'
      this.toast(`Nadie puede hacer esa tarea: falta ${missing}`, 'warn')
      return false
    }
    return this.assignWorkerToTask(w, task)
  }

  /** Asigna una tarea a un trabajador concreto elegido por el jugador. */
  assignTaskToWorker(taskId: number, workerId: number): boolean {
    const task = this.tasks.find((t) => t.id === taskId)
    const worker = this.workers.find((w) => w.id === workerId)
    if (!task || !worker) return false
    if (task.workerId === worker.id) return true
    if (worker.taskId !== null) {
      this.toast(`${worker.name} ya está ocupado en otra tarea`, 'warn')
      return false
    }
    if (task.workerId === null && this.assignedTaskCount >= MAX_CONCURRENT_TASKS) {
      this.toast(`Solo ${MAX_CONCURRENT_TASKS} tareas pueden ejecutarse a la vez`, 'warn')
      return false
    }
    const reason = this.workerReadiness(worker)
    if (reason) {
      this.toast(`${worker.name} no puede: ${reason}`, 'warn')
      return false
    }
    if (!this.canWorkerDo(worker, task)) {
      const need = this.taskRequirement(task)
      const tool = this.taskTool(task)
      const missing = need ? QUALIFICATION_INFO[need].label : tool ? `herramienta ${tool}` : 'los requisitos de la tarea'
      this.toast(`${worker.name} no cumple: falta ${missing}`, 'warn')
      return false
    }
    return this.assignWorkerToTask(worker, task)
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
        this.stats.fencesRepaired++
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
          this.stats.animalsTreated++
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
        this.stats.harvests++
        this.addLog('good', 'Cosecha de maíz: 130 kg de forraje entran al almacén.')
        break
      }
      case 'fumigar':
        this.clearWeeds(zoneId, 0.6)
        this.inventory.consume('herbicida', 1)
        this.stats.fumigations++
        break
      case 'desatascar': {
        const tr = this.equipment.get('tractor')
        tr.broken = false
        tr.integrity = Math.max(65, tr.integrity)
        this.clearMud(zoneId, 0.6)
        this.addLog('good', 'El tractor fue liberado del barro y vuelve a estar operativo.')
        break
      }
      case 'cazar_tigre':
      case 'patrullar':
      case 'cazar_serpiente':
        this.resolveDanger(task.data.dangerId ?? -1)
        break
      case 'investigar_planta': {
        const plant = this.wildPlants.find((p) => p.id === task.data.plantId)
        if (plant) this.completePlantResearch(plant)
        break
      }
    }

    if (task.cost > 0) {
      this.finance.spend(task.cost, `Tarea: ${task.title}`, this.day, this.dayTime, {
        category: 'tarea',
        counterAccount: 'gastos_operativos',
        detail: `Insumos y jornal para completar la tarea (${worker.name}).`,
      })
    }

    const assigned = this.workers.find((w) => w.id === task.workerId) ?? worker
    this.wearTool(assigned ?? worker, task)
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
    if (
      task.type !== 'cazar_tigre' &&
      task.type !== 'patrullar' &&
      task.type !== 'cazar_serpiente' &&
      task.type !== 'investigar_planta'
    ) {
      this.recordDecision(
        `Completar: ${task.title}`,
        `Tarea cerrada; el equipo sube 1.5 de moral.${task.cost > 0 ? ` Insumo y jornal: ${formatMoney(task.cost)}.` : ''}`,
        -task.cost,
        1.5,
        0,
        'good',
      )
    }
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
    const conucoDiscount =
      this.hasQualification('conuquero') &&
      (item === 'concentrado' || item === 'heno' || item === 'verdura')
    if (conucoDiscount) price *= 1 - CONUCO_DISCOUNT
    price = Math.round(price)
    if (!this.finance.canAfford(price)) {
      this.toast('Caja insuficiente para esa compra', 'bad')
      return false
    }
    this.finance.spend(price, `Compra de ${def.name}`, this.day, this.dayTime, {
      category: 'compra',
      counterAccount: 'inventario',
      detail: `${def.pack} ${def.unit} entran al almacén; vencen el día ${this.day + def.expiryDays}.`,
    })
    this.inventory.add(item, def.pack, price / def.pack, this.day, this.day + def.expiryDays)
    if (item === 'concentrado' || item === 'heno') this.stats.feedBought += def.pack
    this.addLog(
      'good',
      `Compra: ${def.pack} ${def.unit} de ${def.name} por $${price} (vence el día ${this.day + def.expiryDays}).`,
    )
    this.toast(`Comprado: ${def.name}`, 'good')
    this.recordDecision(
      `Comprar ${def.name}`,
      `${def.pack} ${def.unit} por ${formatMoney(price)}${conucoDiscount ? ' con descuento del conuco' : ''}; vence el D${this.day + def.expiryDays}.`,
      -price,
      0,
      0,
      'good',
    )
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
    this.finance.spend(eq.maintenanceCost, `Mantenimiento: ${eq.name}`, this.day, this.dayTime, {
      category: 'equipo',
      counterAccount: 'gastos_operativos',
      detail: `Mantenimiento preventivo; integridad previa ${eq.integrity.toFixed(0)}%.`,
    })
    this.equipment.maintain(eq)
    this.addLog('good', `Mantenimiento preventivo de ${eq.name} (integridad ${eq.integrity.toFixed(0)}%).`)
    this.toast(`Mantenimiento: ${eq.name}`, 'good')
    this.recordDecision(
      `Mantener ${eq.name}`,
      `${formatMoney(eq.maintenanceCost)} para evitar fallas; integridad ahora ${eq.integrity.toFixed(0)}%.`,
      -eq.maintenanceCost,
      0,
      0,
      'good',
    )
    return true
  }

  repairEquipment(id: number): boolean {
    const eq = this.equipment.list.find((e) => e.id === id)
    if (!eq || !eq.broken) return false
    if (!this.finance.canAfford(eq.repairCost)) {
      this.toast('Caja insuficiente para la reparación', 'bad')
      return false
    }
    this.finance.spend(eq.repairCost, `Reparación: ${eq.name}`, this.day, this.dayTime, {
      category: 'equipo',
      counterAccount: 'gastos_operativos',
      detail: 'Reparación correctiva para devolver el equipo a servicio.',
    })
    this.equipment.repair(eq)
    for (const task of [...this.tasks]) {
      if (task.type === 'reparar_equipo' && task.data.equipmentId === eq.id) this.cancelTask(task.id)
    }
    this.stats.repairs++
    this.addLog('good', `Reparación correctiva de ${eq.name} por $${eq.repairCost}.`)
    this.toast(`${eq.name} reparada`, 'good')
    this.recordDecision(
      `Reparar ${eq.name}`,
      `${formatMoney(eq.repairCost)} devuelven el equipo a servicio y evitan mermas.`,
      -eq.repairCost,
      0,
      0,
      'good',
    )
    return true
  }

  replaceEquipment(id: number): boolean {
    const eq = this.equipment.list.find((e) => e.id === id)
    if (!eq) return false
    if (!this.finance.canAfford(eq.replaceCost)) {
      this.toast('Caja insuficiente para reponer el equipo', 'bad')
      return false
    }
    this.finance.spend(eq.replaceCost, `Reposición: ${eq.name}`, this.day, this.dayTime, {
      category: 'equipo',
      counterAccount: 'activos',
      detail: 'Compra de una unidad nueva; queda como activo productivo.',
    })
    this.equipment.replace(eq)
    for (const task of [...this.tasks]) {
      if (task.type === 'reparar_equipo' && task.data.equipmentId === eq.id) this.cancelTask(task.id)
    }
    this.addLog('good', `Se repuso ${eq.name} por $${eq.replaceCost}.`)
    this.toast(`Equipo repuesto: ${eq.name}`, 'good')
    this.recordDecision(
      `Reponer ${eq.name}`,
      `${formatMoney(eq.replaceCost)} por una unidad nueva; se elimina el riesgo de falla recurrente.`,
      -eq.replaceCost,
      1,
      0,
      'good',
    )
    return true
  }

  payPayroll(): boolean {
    if (!this.payrollDue) {
      this.toast('No hay nómina pendiente', 'info')
      return false
    }
    const total = this.payrollTotal()
    this.finance.spend(total, 'Pago de nómina', this.day, this.dayTime, {
      category: 'nomina',
      counterAccount: 'gastos_personal',
      detail: `Salarios de ${this.workers.length} trabajadores por la quincena.`,
    })
    for (const w of this.workers) w.morale = clamp(w.morale + 9, 0, 100)
    this.payrollDue = false
    this.nextPayrollDay += PAYROLL_INTERVAL
    this.addLog('good', `Nómina pagada: $${total.toFixed(0)}. El equipo recupera confianza.`)
    this.toast('Nómina pagada', 'good')
    this.stats.payrollsPaid++
    this.recordDecision(
      'Pagar la nómina',
      `${formatMoney(total)} a ${this.workers.length} trabajadores; +9 de moral y se evita el atraso.`,
      -total,
      9,
      0,
      'good',
    )
    return true
  }

  doMeeting(): boolean {
    if (this.day - this.lastMeetingDay < 3) {
      this.toast('Ya hubo una reunión esta semana', 'info')
      return false
    }
    if (!this.finance.canAfford(MEETING_COST)) {
      this.toast('Caja insuficiente para la reunión', 'bad')
      return false
    }
    this.finance.spend(MEETING_COST, 'Reunión motivacional', this.day, this.dayTime, {
      category: 'nomina',
      counterAccount: 'gastos_personal',
      detail: 'Tiempo de equipo dedicado a coordinar prioridades.',
    })
    this.lastMeetingDay = this.day
    for (const w of this.workers) w.morale = clamp(w.morale + 8, 0, 100)
    this.addLog('good', 'Reunión motivacional: el equipo sube la moral y aclara prioridades.')
    this.toast('Moral del equipo mejorada', 'good')
    this.recordDecision(
      'Reunión motivacional',
      `${formatMoney(MEETING_COST)}; +8 de moral y prioridades más claras.`,
      -MEETING_COST,
      8,
      0,
      'good',
    )
    return true
  }

  /** Práctica breve de habilidad; distinta de la escuela rural que cambia cualificación. */
  doTraining(): boolean {
    if (this.day - this.lastSkillDrillDay < 4) {
      this.toast('La práctica breve ya se realizó hace poco', 'info')
      return false
    }
    if (!this.finance.canAfford(140)) {
      this.toast('Caja insuficiente para capacitar', 'bad')
      return false
    }
    const target = [...this.workers].sort((a, b) => a.skill - b.skill)[0]
    if (!target) return false
    this.finance.spend(140, 'Práctica breve', this.day, this.dayTime, {
      category: 'capacitacion',
      counterAccount: 'gastos_personal',
      detail: `Práctica de habilidad para ${target.name}.`,
    })
    target.skill = clamp(target.skill + 0.05, 0, 1)
    this.lastSkillDrillDay = this.day
    this.stats.trainings++
    this.stats.staffingCost += 140
    this.addLog('good', `Práctica breve para ${target.name}: habilidad ${(target.skill * 100).toFixed(0)}%.`)
    this.toast(`Práctica: ${target.name}`, 'good')
    this.recordDecision(
      `Práctica breve de ${target.name}`,
      `${formatMoney(140)}; habilidad ${(target.skill * 100).toFixed(0)}%. No cambia su cualificación.`,
      -140,
      0,
      0,
      'good',
    )
    return true
  }

  irrigate(zoneId: number): boolean {
    const z = this.map.zones[zoneId]
    if (!z || z.kind !== 'pasture') return false
    if (!this.equipment.operational('bomba')) {
      this.toast('La bomba está averiada: no hay agua a presión', 'bad')
      return false
    }
    if (this.inventory.total('combustible') < IRRIGATION_FUEL) {
      this.toast(`No hay combustible suficiente (${IRRIGATION_FUEL} L)`, 'bad')
      return false
    }
    if (!this.finance.canAfford(IRRIGATION_COST)) {
      this.toast('Caja insuficiente para el jornal de riego', 'bad')
      return false
    }
    this.inventory.consume('combustible', IRRIGATION_FUEL)
    this.finance.spend(IRRIGATION_COST, 'Jornal de riego', this.day, this.dayTime, {
      category: 'tarea',
      counterAccount: 'gastos_operativos',
      detail: `Riego de ${z.name} con ${IRRIGATION_FUEL} L de combustible.`,
    })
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
    this.stats.irrigations++
    this.recordDecision(
      `Irrigar ${z.name}`,
      `${IRRIGATION_FUEL} L de combustible y ${formatMoney(IRRIGATION_COST)} de jornal; sube la humedad y baja el riesgo de sequía.`,
      -IRRIGATION_COST,
      0,
      0,
      'good',
    )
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
    this.recordDecision(
      `Rotar rebaño a ${z.name}`,
      `${moved} vaca(s) se trasladan; el potrero anterior descansa y baja la presión de maleza y parásitos.`,
      0,
      0,
      0,
      'good',
    )
    return moved
  }

  /* ------------------------------------------------------------------ */
  /* Personal, capacitación y misiones                                   */
  /* ------------------------------------------------------------------ */

  private changeMorale(amount: number): void {
    for (const w of this.workers) w.morale = clamp(w.morale + amount, 0, 100)
  }

  private cancelTask(taskId: number): void {
    const task = this.tasks.find((t) => t.id === taskId)
    if (!task) return
    if (task.workerId !== null) {
      const worker = this.workers.find((w) => w.id === task.workerId)
      if (worker) {
        worker.taskId = null
        if (!worker.learning) worker.state = 'idle'
      }
    }
    this.tasks = this.tasks.filter((t) => t.id !== taskId)
  }

  private profileAvailable(profile: (typeof HIRING_PROFILES)[number]): boolean {
    switch (profile.demand) {
      case 'siempre':
        return true
      case 'zafra':
        return this.weather.season === 0
      case 'plaga':
        return this.tasks.some((t) => t.type === 'fumigar')
      case 'tigre':
        return this.activeDangers().some((d) => d.kind === 'tigre' || d.kind === 'serpiente')
      case 'robo':
        return this.activeDangers().some((d) => d.kind === 'cuatreros')
      case 'servicios':
        return this.rng.chance(0.45)
      case 'obras':
        return this.structures.length === 0 || this.rng.chance(0.5)
    }
  }

  rollCandidates(): void {
    const pool = HIRING_PROFILES.filter((p) => this.profileAvailable(p))
    const picked: WorkerCandidate[] = []
    while (picked.length < CANDIDATE_COUNT && pool.length) {
      const profile = pool.splice(this.rng.int(0, pool.length - 1), 1)[0]
      picked.push({
        key: profile.key,
        name: profile.name,
        role: profile.role,
        qualification: profile.qualification,
        skill: profile.baseSkill,
        morale: profile.baseMorale,
        salary: profile.baseSalary,
        hireCost: workerHireCost(profile.baseSkill, profile.baseMorale, profile.baseSalary, profile.qualification),
        color: profile.color,
        note: profile.note,
      })
    }
    this.candidates = picked
  }

  hireWorker(candidateKey: string): boolean {
    const candidate = this.candidates.find((c) => c.key === candidateKey)
    if (!candidate) return false
    if (this.workers.length >= MAX_WORKERS) {
      this.toast(`La finca ya tiene ${MAX_WORKERS} trabajadores`, 'warn')
      return false
    }
    if (!this.finance.canAfford(candidate.hireCost)) {
      this.toast('Caja insuficiente para contratar', 'bad')
      return false
    }
    this.finance.spend(candidate.hireCost, `Contratación: ${candidate.name}`, this.day, this.dayTime, {
      category: 'contratacion',
      counterAccount: 'gastos_personal',
      detail: `Vinculación de ${candidate.role} (${QUALIFICATION_INFO[candidate.qualification].label}).`,
    })
    const p = this.map.nearestWalkable(24 + this.workers.length % 4, 21, false)
    const worker: Worker = {
      id: this.nextId++,
      name: candidate.name,
      role: candidate.role,
      x: p.x + 0.5,
      y: p.y + 0.5,
      px: p.x + 0.5,
      py: p.y + 0.5,
      path: [],
      pathI: 0,
      speed: 2.15 + this.rng.range(0, 0.3),
      skill: candidate.skill,
      morale: candidate.morale,
      salary: candidate.salary,
      color: candidate.color,
      taskId: null,
      state: 'idle',
      note: candidate.note,
      qualification: candidate.qualification,
      learning: null,
      toolId: null,
      gearToolId: null,
      heatStress: 0,
      rainFatigue: 0,
      energy: 100,
      hunger: 10,
    }
    this.workers.push(worker)
    this.candidates = this.candidates.filter((c) => c.key !== candidateKey)
    this.stats.hires++
    this.stats.staffingCost += candidate.hireCost
    const info = QUALIFICATION_INFO[candidate.qualification]
    this.addLog('good', `Contratado ${candidate.name} como ${info.label} por ${formatMoney(candidate.hireCost)}; nómina ${formatMoney(candidate.salary)}.`)
    this.toast(`${candidate.name} se incorporó`, 'good')
    this.recordDecision(
      `Contratar a ${candidate.name}`,
      `${info.label} · habilidad ${(candidate.skill * 100).toFixed(0)}% · moral ${candidate.morale.toFixed(0)}.`,
      -candidate.hireCost,
      1,
      0,
      'good',
    )
    return true
  }

  /** Da de baja a un contrato temporal para no seguir pagando su nómina. */
  dismissWorker(workerId: number): boolean {
    if (this.workers.length <= 1) {
      this.toast('La finca necesita al menos un trabajador', 'warn')
      return false
    }
    const worker = this.workers.find((w) => w.id === workerId)
    if (!worker) return false
    if (worker.taskId !== null) this.cancelTask(worker.taskId)
    for (const tool of this.tools) {
      if (tool.workerId === worker.id) tool.workerId = null
    }
    worker.toolId = null
    worker.gearToolId = null
    this.workers = this.workers.filter((w) => w.id !== worker.id)
    this.changeMorale(-2)
    this.addLog('warn', `${worker.name} salió de la nómina: se ahorra ${formatMoney(worker.salary)} por ciclo, pero baja 2 de moral.`)
    this.toast(`${worker.name} dado de baja`, 'warn')
    this.recordDecision(
      `Dar de baja a ${worker.name}`,
      `Contrato cerrado: ahorro futuro de ${formatMoney(worker.salary)} por nómina y −2 de moral. No entra caja ahora.`,
      0,
      -2,
      0,
      'warn',
    )
    return true
  }

  trainWorker(workerId: number, specialty: Specialty): boolean {
    const worker = this.workers.find((w) => w.id === workerId)
    if (!worker || worker.qualification !== 'peon') {
      this.toast('Solo un peón puede especializarse aquí', 'warn')
      return false
    }
    const info = QUALIFICATION_INFO[specialty]
    if (!info.trainable) {
      this.toast('Esa especialidad se contrata, no se aprende en la finca', 'warn')
      return false
    }
    if (worker.learning || this.workers.some((w) => w.learning)) {
      this.toast('Ya hay un peón estudiando; espera a que termine', 'warn')
      return false
    }
    if (this.day - this.lastTrainingDay < TRAINING_COOLDOWN_DAYS) {
      this.toast('La escuela rural está ocupada unos días más', 'warn')
      return false
    }
    const cost = trainingCost(specialty)
    if (!this.finance.canAfford(cost)) {
      this.toast('Caja insuficiente para la capacitación', 'bad')
      return false
    }
    this.finance.spend(cost, `Capacitación: ${info.label}`, this.day, this.dayTime, {
      category: 'capacitacion',
      counterAccount: 'gastos_personal',
      detail: `${worker.name} estudia ${info.label} durante ${trainingDays(specialty)} día(s).`,
    })
    if (worker.taskId !== null) this.cancelTask(worker.taskId)
    worker.learning = { specialty, endsDay: this.day + trainingDays(specialty), cost }
    worker.state = 'aprendiendo'
    worker.taskId = null
    worker.morale = clamp(worker.morale + 2, 0, 100)
    this.lastTrainingDay = this.day
    this.stats.trainings++
    this.stats.staffingCost += cost
    this.addLog('warn', `${worker.name} estudia ${info.label} hasta el día ${worker.learning.endsDay}; no hace otras tareas mientras aprende.`)
    this.toast(`${worker.name} comenzó a estudiar`, 'warn')
    this.recordDecision(
      `Enviar a ${worker.name} a estudiar`,
      `${info.label} · ${trainingDays(specialty)} días sin trabajar · +${(TRAINING_SKILL_GAIN * 100).toFixed(0)}% habilidad y +${(TRAINING_SALARY_INCREASE * 100).toFixed(0)}% salario al terminar.`,
      -cost,
      2,
      1,
      'warn',
    )
    return true
  }

  private updateTraining(): void {
    for (const worker of this.workers) {
      if (!worker.learning || worker.learning.endsDay > this.day) continue
      const specialty = worker.learning.specialty
      const info = QUALIFICATION_INFO[specialty]
      worker.qualification = specialty
      worker.role = info.label
      worker.skill = clamp(worker.skill + TRAINING_SKILL_GAIN, 0, 1)
      worker.salary = Math.round(worker.salary * (1 + TRAINING_SALARY_INCREASE))
      worker.learning = null
      worker.state = 'idle'
      this.addLog('good', `${worker.name} terminó su capacitación: ahora es ${info.label}.`)
      this.toast(`${worker.name} ya es ${info.label}`, 'good')
      this.recordDecision(
        `${worker.name} se graduó`,
        `Nueva cualificación ${info.label}; habilidad ${(worker.skill * 100).toFixed(0)}% y salario ${formatMoney(worker.salary)}.`,
        -Math.round(worker.salary * TRAINING_SALARY_INCREASE),
        3,
        0,
        'good',
      )
    }
  }

  private updateMissions(): void {
    for (const mission of this.missions) {
      if (mission.status !== 'activa') continue
      const current = this.stats[mission.metric] ?? 0
      mission.progress = clamp(current - mission.startValue, 0, mission.target)
      if (mission.progress >= mission.target) this.resolveMission(mission)
    }
  }

  private resolveMission(mission: Mission): void {
    if (mission.status !== 'activa') return
    mission.status = 'cumplida'
    this.finance.income(mission.reward, `Misión cumplida: ${mission.title}`, this.day, this.dayTime, {
      category: 'mision',
      counterAccount: 'ingresos_misiones',
      detail: `Meta ${mission.metric}: ${mission.progress.toFixed(0)} / ${mission.target}.`,
    })
    this.stats.missionsDone++
    this.stats.missionReward += mission.reward
    this.changeMorale(mission.moraleReward)
    this.addLog('good', `Misión cumplida: ${mission.title}. Ingreso ${formatMoney(mission.reward)}.`)
    this.toast(`✔ ${mission.title} (+${formatMoney(mission.reward)})`, 'good')
    this.recordDecision(
      `Misión cumplida: ${mission.title}`,
      `${mission.detail} Recompensa ${formatMoney(mission.reward)} y ${mission.moraleReward} de moral.`,
      mission.reward,
      mission.moraleReward,
      0,
      'good',
    )
  }

  private resolveExpiredMissions(): void {
    for (const mission of this.missions) {
      if (mission.status !== 'activa' || this.day <= mission.deadlineDay) continue
      mission.status = 'fallida'
      this.finance.spend(mission.penalty, `Misión fallida: ${mission.title}`, this.day, this.dayTime, {
        category: 'mision',
        counterAccount: 'perdidas',
        detail: 'Penalidad por incumplir el compromiso con el comprador.',
      })
      this.stats.missionsFailed++
      this.stats.missionPenalty += mission.penalty
      this.changeMorale(-mission.moralePenalty)
      this.addLog('bad', `Misión fallida: ${mission.title}. Penalidad ${formatMoney(mission.penalty)}.`)
      this.toast(`✖ ${mission.title} (−${formatMoney(mission.penalty)})`, 'bad')
      this.recordDecision(
        `Misión fallida: ${mission.title}`,
        `Venció el D${mission.deadlineDay}. Costo ${formatMoney(mission.penalty)} y ${mission.moralePenalty} de moral.`,
        -mission.penalty,
        -mission.moralePenalty,
        1,
        'bad',
      )
    }
    this.missions = this.missions.filter((m) => this.day - m.deadlineDay <= 6)
  }

  /* ------------------------------------------------------------------ */
  /* Amenazas con plazo                                                  */
  /* ------------------------------------------------------------------ */

  spawnDanger(kind: Danger['kind'], x?: number, y?: number): Danger | null {
    if (this.activeDangers().some((d) => d.kind === kind)) return null
    const cfg =
      kind === 'tigre'
        ? { title: 'Tigre cerca del rebaño', detail: 'Un felino ronda los potreros. Contrata un cazador antes del plazo.', days: TIGER_DAYS, reward: TIGER_REWARD, penalty: TIGER_PENALTY, task: 'cazar_tigre' as const, mission: 'Tigre antes del anochecer' }
        : kind === 'cuatreros'
          ? { title: 'Cuatreros en el perímetro', detail: 'Se vieron extraños junto a las cercas. Un vigilante debe patrullar.', days: RUSTLER_DAYS, reward: RUSTLER_REWARD, penalty: RUSTLER_PENALTY, task: 'patrullar' as const, mission: 'Patrulla urgente' }
          : { title: 'Serpiente en la maleza', detail: 'La maleza densa atrae una serpiente venenosa. Retírala pronto.', days: SNAKE_DAYS, reward: SNAKE_REWARD, penalty: SNAKE_PENALTY, task: 'cazar_serpiente' as const, mission: 'Serpiente en el potrero' }

    const zone = this.map.zones.find((z) => z.kind === 'pasture') ?? this.map.zones[ZONE_PATIO]
    const center = this.map.zoneCenter(zone.id)
    const px = x ?? center.x
    const py = y ?? center.y
    const danger: Danger = {
      id: this.nextId++,
      kind,
      title: cfg.title,
      detail: cfg.detail,
      required: kind === 'cuatreros' ? 'vigilante' : 'cazador',
      x: px,
      y: py,
      startDay: this.day,
      deadlineDay: this.day + cfg.days,
      reward: cfg.reward,
      penalty: cfg.penalty,
      status: 'activo',
    }
    this.dangers.push(danger)
    this.createTask(cfg.task, px, py, {
      priority: 0,
      data: { dangerId: danger.id },
      dueDay: danger.deadlineDay,
    })
    spawnEventMission(this, cfg.mission)
    this.rollCandidates()
    this.addLog('bad', `${cfg.title} Plazo: ${cfg.days} día(s).`)
    this.toast(`⚠ ${cfg.title}`, 'bad')
    return danger
  }

  private resolveDanger(dangerId: number): void {
    const danger = this.dangers.find((d) => d.id === dangerId)
    if (!danger || danger.status !== 'activo') return
    danger.status = 'resuelto'
    this.finance.income(danger.reward, `Amenaza resuelta: ${danger.title}`, this.day, this.dayTime, {
      category: 'amenaza',
      counterAccount: 'otros_ingresos',
      detail: 'Recompensa o evitación de pérdida por controlar la amenaza.',
    })
    this.stats.dangersResolved++
    this.changeMorale(3)
    this.addLog('good', `${danger.title} resuelta. Recompensa ${formatMoney(danger.reward)}.`)
    this.toast(`✔ ${danger.title} (+${formatMoney(danger.reward)})`, 'good')
    this.recordDecision(
      `Resolver: ${danger.title}`,
      `Se contrató al especialista requerido y se actuó dentro del plazo. Ingreso ${formatMoney(danger.reward)}.`,
      danger.reward,
      3,
      0,
      'good',
    )
  }

  private resolveExpiredDangers(): void {
    for (const danger of this.dangers) {
      if (danger.status !== 'activo' || this.day <= danger.deadlineDay) continue
      danger.status = 'fallido'
      this.finance.spend(danger.penalty, `Amenaza no contenida: ${danger.title}`, this.day, this.dayTime, {
        category: 'amenaza',
        counterAccount: 'perdidas',
        detail: 'Costo directo de la amenaza que no se pudo contener.',
      })
      this.stats.dangersFailed++
      this.stats.incidents++
      this.changeMorale(-5)
      for (const task of [...this.tasks]) {
        if (task.data.dangerId === danger.id) this.cancelTask(task.id)
      }
      this.addLog('bad', `${danger.title} no se contuvo a tiempo. Pérdida ${formatMoney(danger.penalty)}.`)
      this.toast(`✖ ${danger.title} (−${formatMoney(danger.penalty)})`, 'bad')
      this.recordDecision(
        `No contener: ${danger.title}`,
        `Venció el D${danger.deadlineDay}. Costo ${formatMoney(danger.penalty)}, −5 moral y +1 incidente.`,
        -danger.penalty,
        -5,
        1,
        'bad',
      )
    }
    this.dangers = this.dangers.filter((d) => this.day - d.deadlineDay <= 5)
  }

  private updateStaffingAlerts(): void {
    const needed = new Set<Qualification>()
    for (const task of this.tasks) {
      const req = this.taskRequirement(task)
      if (req && !this.hasQualification(req)) needed.add(req)
    }
    for (const danger of this.activeDangers()) {
      if (!this.hasQualification(danger.required)) needed.add(danger.required)
    }
    const messages: string[] = []
    if (needed.size && this.day - this.lastStaffWarningDay >= 3) {
      const labels = [...needed].map((q) => QUALIFICATION_INFO[q].label).join(', ')
      messages.push(`Falta personal cualificado (${labels}). Revisa contratación o capacitación.`)
    }
    const severe = this.weather.temp >= PPE_SOMBRERO_TEMP + 2 || this.weather.rain >= PPE_BOTAS_RAIN + 0.2
    if (
      severe &&
      this.tasks.length &&
      this.workers.some((w) => w.taskId !== null && this.weatherGearMissing(w) !== null)
    ) {
      messages.push('Clima extremo: revisa sombreros, botas y capas antes de asignar tareas.')
    }
    if (messages.length) {
      this.lastStaffWarningDay = this.day
      this.addLog('warn', messages.join(' '))
    }
  }

  /* ------------------------------------------------------------------ */
  /* Crédito, trueque y relaciones                                       */
  /* ------------------------------------------------------------------ */

  private lenderLimit(lender: LenderId): number {
    const base = LENDER_INFO[lender].limit
    return lender === 'vecinos' ? Math.round(base + this.neighborRelation * 2) : base
  }

  borrow(lender: LenderId, amount: number): boolean {
    const info = LENDER_INFO[lender]
    const outstanding = this.loans
      .filter((l) => l.lender === lender && (l.status === 'activo' || l.status === 'vencido'))
      .reduce((sum, l) => sum + l.balance, 0)
    const available = this.lenderLimit(lender) - outstanding
    if (!Number.isFinite(amount) || amount < 50 || amount > available) {
      this.toast(`Préstamo entre $50 y ${formatMoney(Math.max(0, available))}`, 'warn')
      return false
    }
    const rate = info.rate * (lender === 'vecinos' ? 1 - this.relationBonus * 0.35 : 1)
    const days = info.days + (lender === 'vecinos' && this.neighborRelation >= 70 ? 1 : 0)
    const loan: Loan = {
      id: this.nextId++,
      lender,
      principal: amount,
      balance: Math.round(amount * (1 + rate)),
      rate,
      takenDay: this.day,
      dueDay: this.day + days,
      status: 'activo',
    }
    this.loans.push(loan)
    this.finance.income(amount, `Préstamo ${info.label}`, this.day, this.dayTime, {
      category: 'credito',
      counterAccount: 'prestamos',
      detail: `Principal ${formatMoney(amount)}; vence el día ${loan.dueDay}.`,
    })
    this.stats.loansTaken++
    if (lender === 'vecinos') this.neighborRelation = clamp(this.neighborRelation + 1, 0, 100)
    this.addLog('warn', `Préstamo de ${info.label}: ${formatMoney(amount)} a ${(rate * 100).toFixed(1)}%, vence D${loan.dueDay}.`)
    this.toast(`Préstamo recibido: ${formatMoney(amount)}`, 'warn')
    this.recordDecision(
      `Pedir préstamo al ${info.label.toLowerCase()}`,
      `Recibes ${formatMoney(amount)}; devuelves ${formatMoney(loan.balance)} el D${loan.dueDay}.`,
      amount,
      lender === 'vecinos' ? 1 : 0,
      1,
      'warn',
    )
    return true
  }

  payLoan(loanId: number): boolean {
    const loan = this.loans.find((l) => l.id === loanId && (l.status === 'activo' || l.status === 'vencido'))
    if (!loan) return false
    if (!this.finance.canAfford(loan.balance)) {
      this.toast('Caja insuficiente para saldar la deuda', 'bad')
      return false
    }
    this.finance.spend(loan.balance, `Pago de deuda ${LENDER_INFO[loan.lender].label}`, this.day, this.dayTime, {
      category: 'deuda',
      counterAccount: 'prestamos',
      detail: `Se cancela el saldo de ${formatMoney(loan.balance)} con ${LENDER_INFO[loan.lender].label}.`,
    })
    loan.status = 'pagado'
    this.stats.loansPaid++
    this.stats.loanInterest += loan.balance - loan.principal
    if (loan.lender === 'vecinos') this.neighborRelation = clamp(this.neighborRelation + 3, 0, 100)
    this.addLog('good', `Deuda con ${LENDER_INFO[loan.lender].label} saldada por ${formatMoney(loan.balance)}.`)
    this.toast('Deuda saldada', 'good')
    this.recordDecision(
      `Pagar deuda con ${LENDER_INFO[loan.lender].label.toLowerCase()}`,
      `Se pagaron ${formatMoney(loan.balance)} antes de seguir generando intereses o recargos.`,
      -loan.balance,
      loan.lender === 'vecinos' ? 3 : 0,
      0,
      'good',
    )
    return true
  }

  private handleLoans(): void {
    for (const loan of this.loans) {
      if (loan.status !== 'activo' || this.day < loan.dueDay) continue
      loan.status = 'vencido'
      const fee = Math.round(loan.balance * 0.1)
      loan.balance += fee
      this.finance.spend(fee, `Recargo por deuda vencida ${LENDER_INFO[loan.lender].label}`, this.day, this.dayTime, {
        category: 'deuda',
        counterAccount: 'gastos_financieros',
        detail: 'Interés moratorio por no pagar antes del vencimiento.',
      })
      this.stats.loanInterest += fee
      this.stats.debtsLate++
      this.changeMorale(-3)
      if (loan.lender === 'vecinos') this.neighborRelation = clamp(this.neighborRelation - 8, 0, 100)
      this.addLog('bad', `Deuda vencida con ${LENDER_INFO[loan.lender].label}: recargo ${formatMoney(fee)}.`)
      this.recordDecision(
        `Deuda vencida con ${LENDER_INFO[loan.lender].label.toLowerCase()}`,
        `Recargo ${formatMoney(fee)}, −3 moral y relación vecinal ${loan.lender === 'vecinos' ? '−8' : 'sin cambio'}.`,
        -fee,
        -3,
        1,
        'bad',
      )
    }
  }

  rollTradeOffers(): void {
    this.tradeOffers = this.tradeOffers.filter((o) => o.expiresDay >= this.day)
    while (this.tradeOffers.length < TRADE_OFFER_COUNT) {
      const source = this.rng.pick(['vecino', 'lechero', 'ganadero', 'feriante'] as const)
      const offer = this.makeTradeOffer(source)
      if (offer) this.tradeOffers.push(offer)
      if (this.tradeOffers.length > 30) break
    }
  }

  private makeTradeOffer(source: TradeOffer['source']): TradeOffer | null {
    const roll = this.rng.next()
    const base = {
      id: this.nextId++,
      source,
      expiresDay: this.day + this.rng.int(3, 5),
    }
    const discount = 1 - this.relationBonus
    if (roll < 0.45) {
      const item = this.rng.pick(['concentrado', 'heno', 'medicamento', 'vacuna', 'combustible', 'cuerda', 'condimento', 'verdura', 'madera', 'hierro', 'acero'] as ItemId[])
      const def = ITEMS[item]
      const qty = def.pack
      const townPrice = def.price * qty
      const price = Math.round(townPrice * this.rng.range(0.72, 0.98) * discount)
      return {
        ...base,
        title: `${TRADE_SOURCE_INFO[source].label} trae ${def.name}`,
        detail: `${qty} ${def.unit} a precio local. Evitas el viaje al pueblo y la relación mejora el trato.`,
        effect: { kind: 'item', item, qty },
        price,
        townPrice: Math.round(townPrice),
        qty,
      }
    }
    if (roll < 0.7) {
      const def = this.rng.pick(TOOL_DEFS)
      const material = this.rng.pick(['madera', 'hierro', 'acero'] as ToolMaterial[])
      const bonus = material === 'acero' ? 1.8 : material === 'hierro' ? 1.2 : 0.8
      const townPrice = Math.round(def.cashCost * bonus)
      return {
        ...base,
        title: `${TRADE_SOURCE_INFO[source].label} ofrece ${def.label}`,
        detail: `Herramienta de ${material} con durabilidad ${MATERIAL_DURABILITY[material]} usos.`,
        effect: { kind: 'tool', toolKind: def.kind, material },
        price: Math.round(townPrice * this.rng.range(0.75, 0.98) * discount),
        townPrice,
        qty: 1,
      }
    }
    if (roll < 0.86) {
      const days = this.rng.int(2, 4)
      const price = this.rng.int(90, 170)
      return {
        ...base,
        title: 'Lechero ofrece contrato',
        detail: `Paga ${formatMoney(price)} ahora por ${days} días de precio mejorado en la leche.`,
        effect: { kind: 'milkBonus', multiplier: 1.2, days },
        price,
        townPrice: 0,
        qty: days,
      }
    }
    if (this.cows().length <= 6) return null
    const price = this.rng.int(380, 560)
    return {
      ...base,
      title: 'Comprador de ganado ofrece una res',
      detail: `Paga ${formatMoney(price)} por una vaca; conviene si el rebaño sobra o hay caja apretada.`,
      effect: { kind: 'sellCow', price },
      price,
      townPrice: 0,
      qty: 1,
    }
  }

  acceptTrade(offerId: number): boolean {
    const offer = this.tradeOffers.find((o) => o.id === offerId)
    if (!offer) return false
    if (offer.expiresDay < this.day) {
      this.tradeOffers = this.tradeOffers.filter((o) => o.id !== offerId)
      return false
    }
    if (offer.effect.kind !== 'milkBonus' && offer.effect.kind !== 'sellCow' && !this.finance.canAfford(offer.price)) {
      this.toast('Caja insuficiente para aceptar eltrueque', 'bad')
      return false
    }
    let detail = offer.detail
    if (offer.effect.kind === 'item') {
      this.finance.spend(offer.price, `Comercio local: ${offer.title}`, this.day, this.dayTime, {
        category: 'comercio',
        counterAccount: 'inventario',
        detail: `${offer.qty} de ${ITEMS[offer.effect.item].name} ingresan al almacén.`,
      })
      this.inventory.add(offer.effect.item, offer.qty, offer.price / Math.max(1, offer.qty), this.day, this.day + ITEMS[offer.effect.item].expiryDays)
      const savings = Math.max(0, offer.townPrice - offer.price)
      this.stats.tradeSavings += savings
      detail += ` Ahorro frente al pueblo: ${formatMoney(savings)}.`
    } else if (offer.effect.kind === 'tool') {
      this.finance.spend(offer.price, `Herramienta local: ${offer.title}`, this.day, this.dayTime, {
        category: 'comercio',
        counterAccount: 'activos',
        detail: `Herramienta de ${offer.effect.material} adquirida para el equipo.`,
      })
      this.addTool(offer.effect.toolKind, offer.effect.material)
      const savings = Math.max(0, offer.townPrice - offer.price)
      this.stats.tradeSavings += savings
      detail += ` Ahorro frente al pueblo: ${formatMoney(savings)}.`
    } else if (offer.effect.kind === 'milkBonus') {
      this.finance.income(offer.price, `Contrato lechero: ${offer.title}`, this.day, this.dayTime, {
        category: 'comercio',
        counterAccount: 'ingresos_operativos',
        detail: `Contrato por ${offer.effect.days} día(s) con precio ×${offer.effect.multiplier}.`,
      })
      this.milkBonusDays = Math.max(this.milkBonusDays, offer.effect.days)
      this.milkBonusMultiplier = offer.effect.multiplier
      detail += ` Precio de la leche ×${offer.effect.multiplier} por ${offer.effect.days} día(s).`
    } else {
      const cow = this.cows().find((a) => !a.sick)
      if (!cow) {
        this.toast('No hay una vaca sana para vender', 'warn')
        return false
      }
      this.animals = this.animals.filter((a) => a.id !== cow.id)
      this.tasks = this.tasks.filter((t) => t.data.animalId !== cow.id)
      const bookValue = round2(this.animalBookValue(cow.kind))
      const gain = round2(offer.price - bookValue)
      const saleLines: LedgerLine[] = [
        { account: 'caja', debit: offer.price, credit: 0 },
        { account: 'activos', debit: 0, credit: bookValue },
      ]
      if (gain > 0) saleLines.push({ account: 'otros_ingresos', debit: 0, credit: gain })
      else if (gain < 0) saleLines.push({ account: 'perdidas', debit: -gain, credit: 0 })
      this.finance.journal(`Venta de ${cow.name}`, this.day, this.dayTime, saleLines, {
        category: 'comercio',
        kind: 'income',
        amount: offer.price,
        detail: `Venta de una vaca del rebaño; se da de baja su valor en libros y se reconoce la diferencia como resultado.`,
      })
      detail += ` Se vendió ${cow.name}.`
    }
    this.tradeOffers = this.tradeOffers.filter((o) => o.id !== offerId)
    this.stats.tradesDone++
    this.neighborRelation = clamp(this.neighborRelation + 2, 0, 100)
    this.addLog('good', `Trueque aceptado: ${offer.title}.`)
    this.toast(`Trueque: ${offer.title}`, 'good')
    this.recordDecision(
      `Aceptar trueque: ${offer.title}`,
      detail,
      offer.effect.kind === 'item' || offer.effect.kind === 'tool' ? -offer.price : offer.price,
      1,
      0,
      'good',
    )
    return true
  }

  supportNeighbors(): boolean {
    if (!this.finance.canAfford(80)) {
      this.toast('Caja insuficiente para apoyar al vecindario', 'bad')
      return false
    }
    this.finance.spend(80, 'Apoyo a vecinos', this.day, this.dayTime, {
      category: 'relacion',
      counterAccount: 'gastos_operativos',
      detail: 'Donación comunitaria que mejora la relación y el comercio local.',
    })
    this.neighborRelation = clamp(this.neighborRelation + 8, 0, 100)
    this.changeMorale(2)
    this.stats.relationDonations++
    this.addLog('good', 'Apoyaste a los vecinos: mejora la relación y el comercio local.')
    this.toast('Relación vecinal mejorada', 'good')
    this.recordDecision('Apoyar a los vecinos', 'Donación de $80: +8 relación, mejores precios y más confianza.', -80, 2, 0, 'good')
    return true
  }

  private maybeGift(): void {
    if (this.day - this.lastGiftDay < RELATION_GIFT_INTERVAL || this.neighborRelation < 50) return
    if (!this.rng.chance(clamp((this.neighborRelation - 45) / 110, 0, 0.5))) return
    this.lastGiftDay = this.day
    this.stats.relationGifts++
    const cash = this.rng.int(60, 140)
    const item = this.rng.pick(['concentrado', 'heno', 'medicamento', 'verdura', 'cuerda'] as ItemId[])
    if (this.rng.chance(0.45)) {
      this.finance.income(cash, 'Regalo de vecinos', this.day, this.dayTime, {
        category: 'relacion',
        counterAccount: 'otros_ingresos',
        detail: 'Aporte voluntario de la comunidad por la buena relación.',
      })
      this.addLog('good', `Los vecinos te regalaron ${formatMoney(cash)} en efectivo.`)
      this.recordDecision('Regalo de los vecinos', 'La buena relación se convierte en dinero en caja.', cash, 1, 0, 'good')
    } else {
      const def = ITEMS[item]
      this.inventory.add(item, def.pack, 0, this.day, this.day + def.expiryDays)
      this.addLog('good', `Los vecinos regalaron ${def.pack} ${def.unit} de ${def.name}.`)
      this.recordDecision('Regalo de los vecinos', `${def.pack} ${def.unit} de ${def.name} recibidos sin costo.`, def.pack * def.price, 1, 0, 'good')
    }
    this.toast('🎁 Regalo de los vecinos', 'good')
  }

  /* ------------------------------------------------------------------ */
  /* Obras, herramientas y conuco                                        */
  /* ------------------------------------------------------------------ */

  private addTool(kind: ToolKind, material: ToolMaterial): Tool {
    const max = MATERIAL_DURABILITY[material]
    const tool: Tool = {
      id: this.nextId++,
      kind,
      material,
      durability: max,
      maxDurability: max,
      workerId: null,
      slot: PROTECTIVE_TOOLS.includes(kind) ? 'proteccion' : 'trabajo',
    }
    this.tools.push(tool)
    return tool
  }

  buildStructure(kind: StructureKind): boolean {
    const def = STRUCTURE_DEFS.find((s) => s.kind === kind)
    if (!def) return false
    if (!this.hasQualification(def.builder)) {
      this.toast(`Necesitas un ${QUALIFICATION_INFO[def.builder].label} para esta obra`, 'warn')
      return false
    }
    if (kind !== 'jaula' && this.structures.some((s) => s.kind === kind)) {
      this.toast('Esa obra ya existe en la finca', 'info')
      return false
    }
    if (this.projects.some((p) => p.kind === kind)) {
      this.toast('Ya hay una obra de este tipo en ejecución', 'info')
      return false
    }
    if (!this.finance.canAfford(def.cost)) {
      this.toast('Caja insuficiente para la obra', 'bad')
      return false
    }
    for (const [item, qty] of Object.entries(def.materials)) {
      if (this.inventory.total(item as ItemId) < qty) {
        this.toast(`Faltan ${ITEMS[item as ItemId].name} para la obra`, 'bad')
        return false
      }
    }
    this.finance.spend(def.cost, `Obra: ${def.label}`, this.day, this.dayTime, {
      category: 'obra',
      counterAccount: 'activos',
      detail: `Construcción de ${def.label}; se entrega en ${def.days} día(s) y queda como activo.`,
    })
    for (const [item, qty] of Object.entries(def.materials)) {
      this.inventory.consume(item as ItemId, qty)
    }
    this.projects.push({
      id: this.nextId++,
      kind,
      startDay: this.day,
      readyDay: this.day + def.days,
      cost: def.cost,
      builder: def.builder,
    })
    this.addLog('warn', `Obra iniciada: ${def.label}. Lista el D${this.day + def.days}.`)
    this.toast(`Obra iniciada: ${def.label}`, 'warn')
    this.recordDecision(
      `Construir ${def.label}`,
      `${def.days} día(s), ${QUALIFICATION_INFO[def.builder].label} y ${formatMoney(def.cost)}. Efecto: ${def.effect}`,
      -def.cost,
      1,
      0,
      'warn',
    )
    return true
  }

  private completeProjects(): void {
    for (const project of [...this.projects]) {
      if (project.readyDay > this.day) continue
      const def = STRUCTURE_DEFS.find((s) => s.kind === project.kind)
      if (!def) continue
      this.structures.push({ id: this.nextId++, kind: project.kind, builtDay: this.day })
      this.projects = this.projects.filter((p) => p.id !== project.id)
      this.stats.structuresBuilt++
      this.addLog('good', `Obra terminada: ${def.label}. ${def.effect}`)
      this.toast(`Obra terminada: ${def.label}`, 'good')
    }
  }

  craftTool(kind: ToolKind, material: ToolMaterial): boolean {
    if (!this.hasQualification('herrero')) {
      this.toast('Necesitas un herrero para forjar herramientas', 'warn')
      return false
    }
    const def = TOOL_DEFS.find((t) => t.kind === kind)
    if (!def) return false
    const materialBonus = material === 'acero' ? 60 : material === 'hierro' ? 20 : 0
    let cost = def.cashCost + materialBonus
    const useRope = this.inventory.total('cuerda') > 0 && !PROTECTIVE_TOOLS.includes(kind)
    if (useRope) {
      this.inventory.consume('cuerda', 1)
      cost = Math.max(1, cost - 15)
    }
    const needs: Partial<Record<ItemId, number>> = { ...def.materials }
    needs[material] = (needs[material] ?? 0) + (material === 'madera' ? 2 : 1)
    for (const [item, qty] of Object.entries(needs)) {
      if (this.inventory.total(item as ItemId) < qty) {
        this.toast(`Falta ${ITEMS[item as ItemId].name} para forjar`, 'bad')
        return false
      }
    }
    if (!this.finance.canAfford(cost)) {
      this.toast('Caja insuficiente para forjar la herramienta', 'bad')
      return false
    }
    this.finance.spend(cost, `Forja: ${def.label}`, this.day, this.dayTime, {
      category: 'forja',
      counterAccount: 'activos',
      detail: `Herramienta ${def.label} de ${material}.`,
    })
    for (const [item, qty] of Object.entries(needs)) this.inventory.consume(item as ItemId, qty)
    const tool = this.addTool(kind, material)
    this.stats.toolsCrafted++
    const ropeNote = useRope ? ' Se usó cuerda de fibra y abarató la forja.' : ''
    this.addLog('good', `Herrero forjó ${def.label} de ${material} (${tool.maxDurability} usos).${ropeNote}`)
    this.toast(`${def.label} forjada`, 'good')
    this.recordDecision(
      `Forjar ${def.label} de ${material}`,
      `${tool.maxDurability} usos · ${formatMoney(cost)}.${ropeNote}`,
      -cost,
      0,
      0,
      'good',
    )
    return true
  }

  equipTool(toolId: number, workerId: number): boolean {
    const tool = this.tools.find((t) => t.id === toolId)
    const worker = this.workers.find((w) => w.id === workerId)
    if (!tool || !worker) return false
    const slot = tool.slot
    if (slot === 'proteccion') {
      for (const w of this.workers) if (w.gearToolId === tool.id) w.gearToolId = null
      if (worker.gearToolId !== null) {
        const old = this.tools.find((t) => t.id === worker.gearToolId)
        if (old) old.workerId = null
      }
      worker.gearToolId = tool.id
    } else {
      for (const w of this.workers) if (w.toolId === tool.id) w.toolId = null
      if (worker.toolId !== null) {
        const old = this.tools.find((t) => t.id === worker.toolId)
        if (old) old.workerId = null
      }
      worker.toolId = tool.id
    }
    tool.workerId = worker.id
    this.addLog('info', `${worker.name} ahora usa ${tool.kind} de ${tool.material} (${tool.durability}/${tool.maxDurability}).`)
    this.recordDecision(
      `Equipar ${tool.kind} a ${worker.name}`,
      `${slot === 'proteccion' ? 'Protección ambiental' : 'Herramienta de trabajo'} de ${tool.material}; durabilidad ${tool.durability}/${tool.maxDurability}.`,
      0,
      0,
      0,
    )
    return true
  }

  private wearTool(worker: Worker, task: Task): void {
    const tool = this.toolForWorker(worker)
    if (!tool || this.taskTool(task) !== tool.kind) return
    tool.durability -= task.type === 'incendio' ? 2 : 1
    if (tool.durability > 0) return
    tool.durability = 0
    tool.workerId = null
    worker.toolId = null
    this.stats.toolsBroken++
    this.addLog('bad', `Se rompió un ${tool.kind} de ${tool.material} usado por ${worker.name}.`)
    this.toast(`Se rompió un ${tool.kind}`, 'bad')
    this.recordDecision(
      `Rotura de ${tool.kind}`,
      `El desgaste llegó al límite tras completar "${task.title}". Hay que forjar o comprar otra.`,
      0,
      -1,
      1,
      'bad',
    )
  }

  plantCrop(crop: CropKind): boolean {
    if (!this.hasQualification('conuquero')) {
      this.toast('Necesitas un conuquero para sembrar', 'warn')
      return false
    }
    const plot = this.conuco.find((p) => p.crop === null)
    const def = CROP_INFO[crop]
    if (!plot) {
      this.toast('No hay parcelas libres en el conuco', 'warn')
      return false
    }
    if (!this.finance.canAfford(def.seedCost)) {
      this.toast('Caja insuficiente para la semilla', 'bad')
      return false
    }
    this.finance.spend(def.seedCost, `Siembra: ${def.label}`, this.day, this.dayTime, {
      category: 'conuco',
      counterAccount: 'gastos_operativos',
      detail: `Semilla para la parcela ${plot.id}; cosecha estimada el día ${plot.readyDay}.`,
    })
    plot.crop = crop
    plot.plantedDay = this.day
    plot.readyDay = this.day + CONUCO_GROWTH_DAYS
    plot.seedCost = def.seedCost
    this.addLog('info', `Sembrado ${def.label} en el conuco; cosecha el D${plot.readyDay}.`)
    this.toast(`Siembra: ${def.label}`, 'good')
    this.recordDecision(
      `Sembrar ${def.label}`,
      `Semilla ${formatMoney(def.seedCost)} · cosecha estimada el D${plot.readyDay}.`,
      -def.seedCost,
      0,
      0,
      'good',
    )
    return true
  }

  private harvestConuco(): void {
    for (const plot of this.conuco) {
      if (!plot.crop || plot.readyDay > this.day) continue
      const def = CROP_INFO[plot.crop]
      this.inventory.add(def.yieldItem, def.yieldQty, plot.seedCost / def.yieldQty, this.day, this.day + 30)
      this.stats.conucoHarvests++
      this.addLog('good', `Cosecha del conuco: ${def.yieldQty} ${ITEMS[def.yieldItem].unit} de ${ITEMS[def.yieldItem].name}.`)
      plot.crop = null
      plot.plantedDay = 0
      plot.readyDay = 0
      plot.seedCost = 0
    }
  }

  private applyFishAndGarden(): void {
    if (this.hasQualification('pescador')) {
      const qty = Math.round(5 + this.milkers.length + this.rng.range(0, 3))
      this.inventory.add('pescado', qty, 0, this.day, this.day + ITEMS.pescado.expiryDays)
      this.stats.fishCaught += qty
    }
    if (this.hasQualification('jardinero') && this.day - this.lastGardenDay >= 2) {
      this.lastGardenDay = this.day
      this.changeMorale(1.5)
      this.addLog('good', 'El jardín ornamental y medicinal mejora el ánimo del equipo.')
    }
  }

  private applyDiet(): void {
    const def = DIET_INFO[this.diet]
    if (this.diet === 'basica') return
    if ((def.needsCook && !this.hasQualification('cocinero')) || (this.diet === 'medicinal' && !this.hasQualification('jardinero'))) {
      return
    }
    for (const need of def.needs) {
      if (this.inventory.total(need.item) < need.qty) return
    }
    for (const need of def.needs) this.inventory.consume(need.item, need.qty)
    let bonus = def.morale
    if (this.inventory.total('condimento') > 0 && this.hasQualification('cocinero')) {
      this.inventory.consume('condimento', 1)
      bonus += 2
    }
    this.changeMorale(bonus)
    this.addLog('good', `Dieta ${def.label.toLowerCase()}: +${bonus} moral en el equipo.`)
  }

  setDiet(diet: DietKey): boolean {
    if (diet === this.diet) return false
    const def = DIET_INFO[diet]
    if (def.needsCook && !this.hasQualification('cocinero')) {
      this.toast('Necesitas un cocinero para preparar esa dieta', 'warn')
      return false
    }
    if (diet === 'medicinal' && !this.hasQualification('jardinero')) {
      this.toast('Necesitas un jardinero para seleccionar las hierbas', 'warn')
      return false
    }
    this.diet = diet
    const needs = def.needs.map((n) => `${n.qty} ${ITEMS[n.item].name}`).join(', ') || 'sin insumos extra'
    this.addLog('info', `Dieta del personal: ${def.label.toLowerCase()} (${needs}).`)
    this.toast(`Dieta: ${def.label}`, 'good')
    this.recordDecision(
      `Elegir dieta ${def.label.toLowerCase()}`,
      `${def.desc} Consumo diario: ${needs}. Efecto esperado: +${def.morale} moral si hay ingredientes.`,
      0,
      def.morale,
      0,
      'good',
    )
    return true
  }

  /* ------------------------------------------------------------------ */
  /* Saber campesino sobre plantas silvestres                            */
  /* ------------------------------------------------------------------ */

  investigatePlant(plantId: number): boolean {
    const plant = this.wildPlants.find((p) => p.id === plantId)
    if (!plant || plant.known) return false
    const info = PLANT_INFO[plant.kind]
    if (!this.hasQualification(info.researcher)) {
      this.toast(`Necesitas ${QUALIFICATION_INFO[info.researcher].label} para investigarla`, 'warn')
      return false
    }
    if (this.tasks.some((t) => t.type === 'investigar_planta' && t.data.plantId === plantId)) {
      this.toast('Ya hay alguien investigando esa planta', 'info')
      return false
    }
    this.createTask('investigar_planta', plant.x, plant.y, {
      priority: 1,
      work: 7,
      data: { plantId },
    })
    this.addLog('info', `${QUALIFICATION_INFO[info.researcher].label} investigará una ${info.hidden.toLowerCase()}.`)
    return true
  }

  private completePlantResearch(plant: WildPlant): void {
    plant.known = true
    plant.foundDay = this.day
    this.stats.plantsIdentified++
    const info = PLANT_INFO[plant.kind]
    this.completePlantBenefits(plant.kind)
    const extra =
      plant.kind === 'cuerda'
        ? ' Se cosecharon 4 rollos de cuerda.'
        : plant.kind === 'medicinal'
          ? ' Se sumaron 3 dosis al botiquín.'
          : plant.kind === 'condimento'
            ? ' Se sumaron 3 manojos a la cocina.'
            : plant.kind === 'nutritiva'
              ? ' Se sumaron 25 kg de verdura.'
              : plant.kind === 'repelente'
                ? ' Su olor reducirá las serpientes.'
                : ' Ojo: atrae serpientes; conviene despejar la zona.'
    this.addLog('good', `Planta identificada: ${info.label}. ${info.effect}${extra}`)
    this.toast(`Descubierto: ${info.label}`, 'good')
    this.recordDecision(
      `Identificar ${info.label}`,
      `${info.effect}${extra}`,
      0,
      1,
      plant.kind === 'serpientes' ? 1 : 0,
      'good',
    )
  }

  revealPlantWithNeighbor(plantId: number): boolean {
    const plant = this.wildPlants.find((p) => p.id === plantId)
    if (!plant || plant.known) return false
    if (this.neighborRelation < RELATION_REVEAL_MIN) {
      this.toast(`Necesitas relación ${RELATION_REVEAL_MIN}+ para que un vecino te lo explique`, 'warn')
      return false
    }
    if (this.day - this.lastRevealDay < RELATION_REVEAL_COOLDOWN) {
      this.toast('El vecino vuelve en unos días', 'info')
      return false
    }
    if (!this.finance.canAfford(RELATION_REVEAL_COST)) {
      this.toast('No hay dinero para la consulta', 'bad')
      return false
    }
    this.finance.spend(RELATION_REVEAL_COST, 'Consejo de vecino', this.day, this.dayTime, {
      category: 'relacion',
      counterAccount: 'gastos_operativos',
      detail: `Pago por identificar una planta silvestre: ${PLANT_INFO[plant.kind].label}.`,
    })
    this.lastRevealDay = this.day
    this.neighborRelation = clamp(this.neighborRelation + 2, 0, 100)
    plant.known = true
    plant.foundDay = this.day
    this.stats.plantsIdentified++
    const info = PLANT_INFO[plant.kind]
    this.completePlantBenefits(plant.kind)
    this.addLog('good', `Un vecino de confianza te reveló: ${info.label}. ${info.hint}`)
    this.toast(`Vecino: es ${info.label}`, 'good')
    this.recordDecision(
      `Consejo vecinal: ${info.label}`,
      `${info.hint} Pagaste ${formatMoney(RELATION_REVEAL_COST)} y +2 relación.`,
      -RELATION_REVEAL_COST,
      1,
      0,
      'good',
    )
    return true
  }

  private completePlantBenefits(kind: WildPlantKind): void {
    if (kind === 'cuerda') this.inventory.add('cuerda', 4, 3, this.day, this.day + 365)
    else if (kind === 'medicinal') this.inventory.add('medicamento', 3, 0, this.day, this.day + 45)
    else if (kind === 'condimento') this.inventory.add('condimento', 3, 0, this.day, this.day + 30)
    else if (kind === 'nutritiva') this.inventory.add('verdura', 25, 0, this.day, this.day + 15)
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
  /* Indicadores, cierre fiscal y evaluación del administrador           */
  /* ------------------------------------------------------------------ */

  private balanceOf(balances: AccountBalance[], account: AccountId): number {
    return balances.find((b) => b.account === account)?.balance ?? 0
  }

  /** Ingresos, gastos y resultado del ejercicio a partir de las cuentas de resultado. */
  private resultTotals(balances: AccountBalance[]): {
    revenue: number
    expenses: number
    netIncome: number
  } {
    let revenue = 0
    let expenses = 0
    for (const account of REVENUE_ACCOUNTS) {
      revenue += Math.max(0, this.balanceOf(balances, account))
    }
    for (const account of EXPENSE_ACCOUNTS) {
      expenses += Math.max(0, this.balanceOf(balances, account))
    }
    return { revenue: round2(revenue), expenses: round2(expenses), netIncome: round2(revenue - expenses) }
  }

  /** Instantánea financiera que también usa la pestaña Libros durante el ejercicio. */
  financialSnapshot(): {
    balances: AccountBalance[]
    revenue: number
    expenses: number
    netIncome: number
    indicators: FinancialIndicators
  } {
    const balances = this.finance.accountBalances()
    const totals = this.resultTotals(balances)
    return {
      balances,
      ...totals,
      indicators: financialIndicators(balances, totals.revenue, totals.expenses),
    }
  }

  private adjustInventoryToPhysical(day: number): void {
    const ledger = this.balanceOf(this.finance.accountBalances(), 'inventario')
    const physical = round2(this.inventory.value())
    const difference = round2(ledger - physical)
    if (Math.abs(difference) < 0.01) return
    if (difference > 0) {
      this.finance.journal(
        'Ajuste de cierre: inventario físico',
        day,
        this.dayTime,
        [
          { account: 'perdidas', debit: difference, credit: 0 },
          { account: 'inventario', debit: 0, credit: difference },
        ],
        {
          category: 'cierre',
          kind: 'neutral',
          detail: `El mayor registraba ${formatMoney(ledger)} y el almacén físico vale ${formatMoney(physical)}; se reconoce la merma no asentada.`,
        },
      )
      this.stats.wasteValue += difference
    } else {
      const gain = -difference
      this.finance.journal(
        'Ajuste de cierre: inventario físico',
        day,
        this.dayTime,
        [
          { account: 'inventario', debit: gain, credit: 0 },
          { account: 'otros_ingresos', debit: 0, credit: gain },
        ],
        {
          category: 'cierre',
          kind: 'neutral',
          detail: `El almacén físico vale ${formatMoney(physical)} y el mayor registraba ${formatMoney(ledger)}; se reconoce el inventario no asentado.`,
        },
      )
    }
  }

  private applyAnnualDepreciation(day: number): void {
    const active = this.balanceOf(this.finance.accountBalances(), 'activos')
    const depreciation = round2(active * 0.1)
    if (depreciation < 0.01) return
    this.finance.journal(
      'Depreciación anual de activos productivos',
      day,
      this.dayTime,
      [
        { account: 'gastos_operativos', debit: depreciation, credit: 0 },
        { account: 'activos', debit: 0, credit: depreciation },
      ],
      {
        category: 'cierre',
        kind: 'neutral',
        detail: '10% del valor en libros de los activos productivos: desgaste de un ejercicio completo.',
      },
    )
  }

  private closeResultAccounts(day: number): void {
    const balances = this.finance.accountBalances()
    const revenueLines: LedgerLine[] = []
    let revenueTotal = 0
    for (const account of REVENUE_ACCOUNTS) {
      const value = round2(Math.max(0, this.balanceOf(balances, account)))
      if (value < 0.01) continue
      revenueTotal += value
      revenueLines.push({ account, debit: value, credit: 0 })
    }
    if (revenueTotal > 0) {
      revenueLines.push({ account: 'resultados', debit: 0, credit: round2(revenueTotal) })
      this.finance.journal(
        'Cierre de cuentas de ingresos',
        day,
        this.dayTime,
        revenueLines,
        {
          category: 'cierre',
          kind: 'neutral',
          detail: 'Los ingresos del ejercicio se trasladan a la cuenta de resultados.',
        },
      )
    }

    const expenseLines: LedgerLine[] = []
    let expenseTotal = 0
    for (const account of EXPENSE_ACCOUNTS) {
      const value = round2(Math.max(0, this.balanceOf(this.finance.accountBalances(), account)))
      if (value < 0.01) continue
      expenseTotal += value
      expenseLines.push({ account, debit: 0, credit: value })
    }
    if (expenseTotal > 0) {
      expenseLines.push({ account: 'resultados', debit: round2(expenseTotal), credit: 0 })
      this.finance.journal(
        'Cierre de cuentas de gastos y pérdidas',
        day,
        this.dayTime,
        expenseLines,
        {
          category: 'cierre',
          kind: 'neutral',
          detail: 'Los gastos, pérdidas y mermas del ejercicio se trasladan a la cuenta de resultados.',
        },
      )
    }

    const resultBalance = round2(this.balanceOf(this.finance.accountBalances(), 'resultados'))
    if (resultBalance > 0.01) {
      this.finance.journal(
        'Traslado de la utilidad del ejercicio',
        day,
        this.dayTime,
        [
          { account: 'resultados', debit: resultBalance, credit: 0 },
          { account: 'ganancias_perdidas', debit: 0, credit: resultBalance },
        ],
        {
          category: 'cierre',
          kind: 'neutral',
          detail: `Utilidad de ${formatMoney(resultBalance)}: pasa a ganancias y pérdidas acumuladas.`,
        },
      )
    } else if (resultBalance < -0.01) {
      const loss = -resultBalance
      this.finance.journal(
        'Traslado de la pérdida del ejercicio',
        day,
        this.dayTime,
        [
          { account: 'ganancias_perdidas', debit: loss, credit: 0 },
          { account: 'resultados', debit: 0, credit: loss },
        ],
        {
          category: 'cierre',
          kind: 'neutral',
          detail: `Pérdida de ${formatMoney(loss)}: reduce las ganancias y pérdidas acumuladas.`,
        },
      )
    }
  }

  /**
   * Evalúa al administrador con los indicadores del ejercicio y decide si
   * recibe condecoración con bono, cheque o un vale para pagar daños.
   */
  private evaluateAdministrator(indicators: FinancialIndicators): AdministratorVerdict {
    let score = 50
    const notes: string[] = []

    if (indicators.netIncome > 0) {
      score += 18
      notes.push(`El ejercicio dejó utilidad de ${formatMoney(indicators.netIncome)}.`)
    } else if (indicators.netIncome < 0) {
      score -= 20
      notes.push(`El ejercicio cerró con pérdida de ${formatMoney(-indicators.netIncome)}.`)
    } else {
      notes.push('El ejercicio cerró sin utilidad ni pérdida.')
    }

    if (indicators.acidTest >= 1.2) {
      score += 10
      notes.push(`Prueba ácida holgada (${indicators.acidTest.toFixed(2)}): la caja cubre las deudas corrientes.`)
    } else if (indicators.acidTest >= 1) {
      score += 6
      notes.push(`Prueba ácida saludable (${indicators.acidTest.toFixed(2)}).`)
    } else if (indicators.acidTest >= 0.7) {
      score -= 2
      notes.push(`Prueba ácida ajustada (${indicators.acidTest.toFixed(2)}): conviene reforzar la caja.`)
    } else {
      score -= 12
      notes.push(`Prueba ácida crítica (${indicators.acidTest.toFixed(2)}): la caja no cubre los compromisos inmediatos.`)
    }

    if (indicators.debtRatio <= 0.4) {
      score += 8
      notes.push(`Endeudamiento bajo (${(indicators.debtRatio * 100).toFixed(0)}% de los activos).`)
    } else if (indicators.debtRatio <= 0.65) {
      score += 4
      notes.push(`Endeudamiento controlado (${(indicators.debtRatio * 100).toFixed(0)}%).`)
    } else if (indicators.debtRatio <= 0.85) {
      score -= 4
      notes.push(`Endeudamiento alto (${(indicators.debtRatio * 100).toFixed(0)}%).`)
    } else {
      score -= 10
      notes.push(`Endeudamiento crítico (${(indicators.debtRatio * 100).toFixed(0)}%).`)
    }

    if (indicators.netMargin >= 0.15) {
      score += 8
      notes.push(`Margen neto excelente (${(indicators.netMargin * 100).toFixed(1)}%).`)
    } else if (indicators.netMargin >= 0.05) {
      score += 4
      notes.push(`Margen neto positivo (${(indicators.netMargin * 100).toFixed(1)}%).`)
    } else if (indicators.netMargin < 0) {
      score -= 8
      notes.push('Margen neto negativo: los ingresos no alcanzaron para cubrir los gastos.')
    }

    if (indicators.cash >= 0) score += 4
    else {
      score -= 10
      notes.push('La caja terminó en negativo: hay que refinanciar o vender activos.')
    }
    if (indicators.workingCapital > 0) {
      score += 4
      notes.push(`Capital de trabajo positivo (${formatMoney(indicators.workingCapital)}).`)
    } else {
      score -= 4
      notes.push(`Capital de trabajo negativo (${formatMoney(indicators.workingCapital)}).`)
    }

    const broken = this.equipment.brokenList().length
    if (broken === 0) score += 4
    else {
      score -= Math.min(10, broken * 3)
      notes.push(`${broken} equipo(s) fuera de servicio al cierre.`)
    }
    const morale = this.avgMorale()
    if (morale >= 60) score += 4
    else if (morale < 40) {
      score -= 6
      notes.push(`Moral baja al cierre (${morale.toFixed(0)}/100).`)
    }
    const catastrophesThisExercise = this.catastrophes.filter((c) => c.exercise === this.exercise).length
    if (catastrophesThisExercise > 0) {
      score -= Math.min(10, catastrophesThisExercise * 4)
      notes.push(`El ejercicio sufrió ${catastrophesThisExercise} catástrofe(s).`)
    }

    score = Math.round(clamp(score, 0, 100))
    if (score >= ADMIN_DECORATION_SCORE) {
      const amount = Math.max(250, Math.round((indicators.totalAssets * ADMIN_BONUS_RATE) / 50) * 50)
      return {
        score,
        award: 'condecoracion',
        title: 'Condecoración al mérito administrativo',
        message: 'La junta directiva reconoce tu gestión: recibes una condecoración y un bono en efectivo para la UPA.',
        amount,
        icon: '🏅',
        notes,
      }
    }
    if (score >= ADMIN_CHEQUE_SCORE) {
      const amount = Math.max(120, Math.round((indicators.totalAssets * ADMIN_CHEQUE_RATE) / 10) * 10)
      return {
        score,
        award: 'cheque',
        title: 'Cheque de reconocimiento',
        message: 'La gestión fue aceptable: la junta emite un cheque para premiar el ejercicio y reforzar la caja.',
        amount,
        icon: '🧾',
        notes,
      }
    }
    const amount = Math.max(
      180,
      Math.round((Math.max(0, -indicators.netIncome) + indicators.expenses * ADMIN_VALE_RATE) / 10) * 10,
    )
    return {
      score,
      award: 'vale',
      title: 'Vale para pagar daños',
      message: 'El ejercicio no alcanzó el estándar: deberás firmar un vale para cubrir las pérdidas y daños causados a la UPA.',
      amount,
      icon: '📝',
      notes,
    }
  }

  private applyAdministratorAward(verdict: AdministratorVerdict): void {
    if (verdict.award === 'vale') {
      this.stats.vales++
      this.finance.journal(
        `${verdict.title} (${formatMoney(verdict.amount)})`,
        this.day,
        this.dayTime,
        [
          { account: 'perdidas', debit: verdict.amount, credit: 0 },
          { account: 'cuentas_por_pagar', debit: 0, credit: verdict.amount },
        ],
        {
          category: 'evaluacion',
          kind: 'neutral',
          detail: 'El vale queda como cuenta por pagar; no sale caja en este momento.',
        },
      )
      this.addLog('bad', `${verdict.title}: ${formatMoney(verdict.amount)} quedan como deuda con la junta.`)
      this.toast(`Vale por ${formatMoney(verdict.amount)}`, 'bad')
      return
    }
    if (verdict.award === 'condecoracion') this.stats.decorations++
    else this.stats.cheques++
    this.finance.income(verdict.amount, verdict.title, this.day, this.dayTime, {
      category: 'evaluacion',
      counterAccount: 'otros_ingresos',
      detail: verdict.message,
    })
    this.addLog('good', `${verdict.title}: ingreso de ${formatMoney(verdict.amount)}.`)
    this.toast(`${verdict.icon} ${verdict.title}`, 'good')
  }

  /** Convierte el balance final en las líneas del asiento de apertura siguiente. */
  private buildOpeningLines(balances: AccountBalance[]): LedgerLine[] {
    const lines: LedgerLine[] = []
    for (const account of PERMANENT_ACCOUNTS) {
      const value = round2(this.balanceOf(balances, account))
      if (Math.abs(value) < 0.01) continue
      const creditNormal = CREDIT_NORMAL_ACCOUNTS.includes(account)
      if (creditNormal) {
        if (value > 0) lines.push({ account, debit: 0, credit: value })
        else lines.push({ account, debit: -value, credit: 0 })
      } else {
        if (value > 0) lines.push({ account, debit: value, credit: 0 })
        else lines.push({ account, debit: 0, credit: -value })
      }
    }
    const debit = round2(lines.reduce((sum, line) => sum + line.debit, 0))
    const credit = round2(lines.reduce((sum, line) => sum + line.credit, 0))
    const difference = round2(debit - credit)
    if (Math.abs(difference) > 0.005) {
      const equity = lines.find((line) => line.account === 'ganancias_perdidas')
      if (equity) {
        if (difference > 0) equity.credit = round2(equity.credit + difference)
        else equity.debit = round2(equity.debit - difference)
      } else {
        lines.push(
          difference > 0
            ? { account: 'ganancias_perdidas', debit: 0, credit: difference }
            : { account: 'ganancias_perdidas', debit: -difference, credit: 0 },
        )
      }
    }
    return lines
  }

  private advanceExercise(openingLines: LedgerLine[]): void {
    const carryPayroll = this.payrollDue
    this.exercise++
    this.day = 1
    this.dayTime = 0
    this.dayHistory = []
    this.tasks = []
    this.missions = []
    this.dangers = []
    this.tradeOffers = []
    // Una nómina impaga no se perdona con el cierre: pasa como obligación al
    // nuevo ejercicio y debe pagarse para recuperar la moral del equipo.
    this.payrollDue = carryPayroll
    this.nextPayrollDay = carryPayroll ? 1 : PAYROLL_INTERVAL
    this.nextMissionDay = 1 + MISSION_INTERVAL_DAYS
    this.nextCandidateDay = 1 + CANDIDATE_REFRESH_DAYS
    this.nextTradeDay = 1 + TRADE_REFRESH_DAYS
    this.lastMeetingDay = -99
    this.lastTrainingDay = -99
    this.lastSkillDrillDay = -99
    this.lastRevealDay = -99
    this.lastPpeWarningDay = -99
    this.lastStaffWarningDay = -99
    this.droughtDays = 0
    this.floodDays = 0
    this.milkToday = 0
    this.milkLostToday = 0
    this.eggsToday = 0
    this.tasksDoneToday = 0
    this.incidentsToday = 0
    this.wasteToday = 0
    this.finance.startNewPeriod(openingLines, 1, this.exercise)
    this.weather.newSeason(this.rng, 0)
    this.weather.rollDay(this.rng)
    this.weather.update(0, false, false)
    this.rollCandidates()
    this.rollTradeOffers()
    spawnPlanMission(this)
    this.scheduleCatastrophe()
    this.addLog(
      'info',
      `Comienza el ejercicio ${this.exercise} de ${this.totalExercises}. Se mantienen la nómina pendiente, la maquinaria, el inventario y las deudas del balance anterior.`,
    )
    this.toast(`Ejercicio ${this.exercise} de ${this.totalExercises}`, 'info')
    this.scanForIssues()
  }

  private closeExercise(): void {
    if (this.over) return
    this.paused = true
    const endDay = this.day
    const startDay = 1
    this.addLog('info', `Cierre del ejercicio ${this.exercise}: se preparan ajustes y asientos de cierre.`)

    this.adjustInventoryToPhysical(endDay)
    this.applyAnnualDepreciation(endDay)

    const beforeAward = this.financialSnapshot()
    const verdict = this.evaluateAdministrator(beforeAward.indicators)
    this.applyAdministratorAward(verdict)

    const afterAward = this.financialSnapshot()
    this.closeResultAccounts(endDay)
    const finalBalances = this.finance.accountBalances()
    const closed: ClosedExercise = {
      exercise: this.exercise,
      startDay,
      endDay,
      entries: this.finance.snapshot(),
      balances: finalBalances.map((b) => ({ ...b })),
      indicators: afterAward.indicators,
      verdict,
      netIncome: afterAward.netIncome,
      revenue: afterAward.revenue,
      expenses: afterAward.expenses,
      history: [...this.dayHistory],
      catastrophes: this.catastrophes.filter((c) => c.exercise === this.exercise),
      stats: { ...this.stats },
    }
    this.closedExercises.push(closed)
    this.lastClose = {
      exercise: this.exercise,
      totalExercises: this.totalExercises,
      closed,
      final: this.exercise >= this.totalExercises,
    }

    const resultLabel = closed.netIncome >= 0 ? 'utilidad' : 'pérdida'
    this.addLog(
      closed.netIncome >= 0 ? 'good' : 'warn',
      `Ejercicio ${this.exercise} cerrado: ${resultLabel} de ${formatMoney(Math.abs(closed.netIncome))}. Evaluación: ${verdict.score}/100 (${verdict.award}).`,
    )

    if (this.exercise >= this.totalExercises) {
      this.endGame(`Cierre del ejercicio ${this.exercise}: fin de la partida`, true)
      return
    }

    const openingLines = this.buildOpeningLines(finalBalances)
    this.advanceExercise(openingLines)
    this.onExerciseClose?.(this.lastClose)
  }

  /* ------------------------------------------------------------------ */
  /* Catástrofes                                                         */
  /* ------------------------------------------------------------------ */

  private scheduleCatastrophe(): void {
    this.nextCatastropheKind = null
    this.nextCatastropheDay = 0
    if (!this.rng.chance(CATASTROPHE_CHANCE)) return
    this.nextCatastropheKind = this.rng.pick(CATASTROPHE_KINDS)
    this.nextCatastropheDay = this.rng.int(CATASTROPHE_MIN_DAY, CATASTROPHE_MAX_DAY)
  }

  private damageInventory(ratio: number): number {
    let value = 0
    for (const item of Object.keys(ITEMS) as ItemId[]) {
      const qty = this.inventory.total(item)
      if (qty <= 0) continue
      const lost = this.inventory.consume(item, qty * ratio)
      value += lost.value
    }
    value = round2(value)
    if (value > 0) {
      this.finance.loss(
        value,
        'Pérdida de inventario por catástrofe',
        this.day,
        this.dayTime,
        {
          category: 'catastrofe',
          detail: 'Insumos destruidos o arrastrados por la catástrofe; se dan de baja del almacén.',
        },
      )
    }
    return value
  }

  private loseAnimals(count: number): { animals: number; value: number } {
    let lost = 0
    let value = 0
    const candidates = [...this.animals]
    for (let i = 0; i < count && candidates.length; i++) {
      const animal = this.rng.pick(candidates)
      candidates.splice(candidates.indexOf(animal), 1)
      this.animals = this.animals.filter((a) => a.id !== animal.id)
      this.tasks = this.tasks.filter((t) => t.data.animalId !== animal.id)
      lost++
      value += this.animalBookValue(animal.kind)
    }
    value = round2(value)
    if (value > 0) {
      this.finance.journal(
        'Pérdida de animales por catástrofe',
        this.day,
        this.dayTime,
        [
          { account: 'perdidas', debit: value, credit: 0 },
          { account: 'activos', debit: 0, credit: value },
        ],
        {
          category: 'catastrofe',
          kind: 'neutral',
          detail: `${lost} animal(es) del rebaño se perdieron; se da de baja su valor en libros y no hay movimiento de caja.`,
        },
      )
    }
    return { animals: lost, value }
  }

  private damageEquipment(keys: Equipment['key'][], severity: number): number {
    let loss = 0
    for (const key of keys) {
      const equipment = this.equipment.get(key)
      if (!equipment) continue
      const impact = round2(equipment.replaceCost * 0.12 * severity)
      equipment.integrity = clamp(equipment.integrity - severity * 12, 0, 100)
      if (severity >= 3) this.breakEquipment(key)
      loss += impact
      this.finance.journal(
        `Daño de catástrofe: ${equipment.name}`,
        this.day,
        this.dayTime,
        [
          { account: 'perdidas', debit: impact, credit: 0 },
          { account: 'activos', debit: 0, credit: impact },
        ],
        {
          category: 'catastrofe',
          kind: 'neutral',
          detail: 'Deterioro extraordinario del equipo por la catástrofe.',
        },
      )
    }
    return round2(loss)
  }

  private damageStructure(severity: number): number {
    if (!this.structures.length || severity < 3) return 0
    const structure = this.rng.pick(this.structures)
    this.structures = this.structures.filter((s) => s.id !== structure.id)
    const loss = round2(150 + severity * 60)
    this.finance.journal(
      `Obra destruida por catástrofe: ${structure.kind}`,
      this.day,
      this.dayTime,
      [
        { account: 'perdidas', debit: loss, credit: 0 },
        { account: 'activos', debit: 0, credit: loss },
      ],
      {
        category: 'catastrofe',
        kind: 'neutral',
        detail: 'Una obra de la finca quedó destruida; se da de baja su valor en libros.',
      },
    )
    return loss
  }

  /** Dispara una catástrofe concreta. Es pública para pruebas y para el modo docente. */
  triggerCatastrophe(kind?: CatastropheKind): Catastrophe {
    const chosen = kind ?? this.rng.pick(CATASTROPHE_KINDS)
    const info = CATASTROPHE_INFO[chosen]
    const severity = info.severity
    let lossValue = 0
    let animalsLost = 0
    let tasksCreated = 0
    const createTask = (type: TaskType, x: number, y: number, data: TaskData = {}): void => {
      this.createTask(type, x, y, { priority: 0, data })
      tasksCreated++
    }
    const pasture = this.map.zones.filter((z) => z.kind === 'pasture')
    const zone = pasture.length ? this.rng.pick(pasture) : this.map.zones[ZONE_PATIO]
    const center = this.map.zoneCenter(zone.id)

    switch (chosen) {
      case 'terremoto': {
        lossValue += this.damageInventory(0.12)
        lossValue += this.damageEquipment(['tractor', 'bomba', 'ordenadora'], severity)
        lossValue += this.damageStructure(severity)
        this.damageFence(zone.id, 3)
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        createTask('reparar_equipo', center.x, center.y, {
          equipmentId: this.equipment.get('tractor').id,
        })
        break
      }
      case 'inundacion': {
        this.floodDays = Math.max(this.floodDays, 6)
        this.weather.kind = 'tormenta'
        lossValue += this.damageInventory(0.18)
        this.damageCrop(ZONE_PARCELA, 0.25)
        for (let i = 0; i < this.map.n; i++) {
          const k = this.map.kind[i]
          if (k === T.Road || k === T.Dirt || k === T.Pasture) {
            this.map.mud[i] = Math.min(1, this.map.mud[i] + 0.35)
            this.map.moisture[i] = Math.min(1, this.map.moisture[i] + 0.25)
          }
        }
        createTask('drenar', center.x, center.y, { zoneId: zone.id })
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        break
      }
      case 'tsunami': {
        this.floodDays = Math.max(this.floodDays, 9)
        this.weather.kind = 'tormenta'
        lossValue += this.damageInventory(0.42)
        const animals = this.loseAnimals(Math.min(3, this.cows().length))
        animalsLost += animals.animals
        lossValue += animals.value
        this.damageCrop(ZONE_PARCELA, 0.55)
        this.damageStructure(severity)
        for (let i = 0; i < this.map.n; i++) {
          const k = this.map.kind[i]
          if (k === T.Road || k === T.Dirt) this.map.mud[i] = 1
        }
        createTask('drenar', center.x, center.y, { zoneId: zone.id })
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        createTask('drenar', center.x + 2, center.y, { zoneId: zone.id })
        break
      }
      case 'huracan': {
        this.floodDays = Math.max(this.floodDays, 4)
        this.weather.kind = 'tormenta'
        lossValue += this.damageInventory(0.14)
        lossValue += this.damageEquipment(['camion', 'picadora', 'bomba'], severity)
        lossValue += this.damageStructure(severity)
        this.damageFence(zone.id, 4)
        this.damageCrop(ZONE_PARCELA, 0.3)
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        createTask('reparar_equipo', center.x, center.y, { equipmentId: this.equipment.get('camion').id })
        break
      }
      case 'zombis': {
        for (const worker of this.workers) {
          worker.morale = clamp(worker.morale - 14, 0, 100)
          worker.energy = clamp(worker.energy - 28, 0, 100)
        }
        lossValue += this.damageInventory(0.1)
        const animals = this.loseAnimals(1)
        animalsLost += animals.animals
        lossValue += animals.value
        createTask('patrullar', center.x, center.y, { zoneId: zone.id })
        createTask('patrullar', center.x + 2, center.y, { zoneId: zone.id })
        this.changeMorale(-8)
        break
      }
      case 'extraterrestres': {
        const cows = this.loseAnimals(Math.min(3, this.cows().length))
        animalsLost += cows.animals
        lossValue += cows.value
        this.damageCrop(ZONE_PARCELA, 0.18)
        createTask('patrullar', center.x, center.y, { zoneId: zone.id })
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        this.changeMorale(-5)
        break
      }
      case 'dragon': {
        const spot = { x: center.x, y: center.y }
        this.startFire(spot.x, spot.y)
        lossValue += this.damageInventory(0.2)
        lossValue += this.damageEquipment(['tractor', 'camion'], severity)
        const cows = this.loseAnimals(2)
        animalsLost += cows.animals
        lossValue += cows.value
        this.damageFence(zone.id, 3)
        createTask('incendio', spot.x, spot.y, { radius: 4 })
        createTask('reparar_cerca', center.x, center.y, { zoneId: zone.id })
        this.changeMorale(-10)
        break
      }
    }

    if (lossValue > 0) {
      this.stats.wasteValue += lossValue
      this.stats.catastropheLoss += lossValue
    }
    this.stats.animalsLost += animalsLost
    this.stats.incidents++
    this.stats.catastrophes++

    const catastrophe: Catastrophe = {
      id: this.nextId++,
      kind: chosen,
      title: info.label,
      detail: info.detail,
      day: this.day,
      exercise: this.exercise,
      lossValue: round2(lossValue),
      animalsLost,
      tasksCreated,
    }
    this.catastrophes.push(catastrophe)
    this.addLog('bad', `${info.icon} ${info.label}: pérdidas por ${formatMoney(lossValue)}${animalsLost ? ` y ${animalsLost} animal(es)` : ''}.`)
    this.toast(`${info.icon} ¡${info.label}!`, 'bad')
    this.recordDecision(
      `Catástrofe: ${info.label}`,
      `${info.detail} Pérdida estimada ${formatMoney(lossValue)}; ${animalsLost} animal(es) perdido(s) y ${tasksCreated} tarea(s) de respuesta.`,
      -lossValue,
      -5,
      1,
      'bad',
    )
    return catastrophe
  }

  /* ------------------------------------------------------------------ */
  /* Cierre y reporte                                                    */
  /* ------------------------------------------------------------------ */

  endGame(reason: string, victory = false): void {
    if (this.over) return
    this.over = true
    this.paused = true
    const morale = this.avgMorale()
    this.stats.relation = this.neighborRelation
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
    if (victory) {
      notes.push(`Completaste ${this.totalExercises} ejercicios fiscales de ${FISCAL_DAYS} días cada uno.`)
    } else if (this.closedExercises.length) {
      notes.push(`La partida terminó en el ejercicio ${this.exercise}; se cerraron ${this.closedExercises.length} ejercicio(s).`)
    }
    notes.push(`Merma acumulada por vencimientos, pérdidas y catástrofes: $${this.stats.wasteValue.toFixed(0)} (${wastePct.toFixed(1)}% del gasto).`)
    if (wastePct < 1 && this.stats.wasteValue < 80) notes.push('Merma contenida: buen control de inventarios y logística.')
    if (this.payrollDue) notes.push('Quedó una nómina pendiente: la moral del equipo se resintió.')
    if (this.stats.payrollLate > 0) notes.push(`La nómina acumuló ${this.stats.payrollLate} día(s) de atraso durante la partida.`)
    const broken = this.equipment.brokenList()
    if (broken.length) notes.push(`Equipos fuera de servicio al cierre: ${broken.map((e) => e.name).join(', ')}.`)
    if (this.stats.milkLost > 1) notes.push(`Se perdieron ${this.stats.milkLost.toFixed(0)} L de leche por logística.`)
    if (morale < 45) notes.push(`Moral promedio baja (${morale.toFixed(0)}/100): el equipo trabajó desmotivado.`)
    if (this.stats.tasksDone > 25) notes.push(`Se completaron ${this.stats.tasksDone} tareas: buena capacidad de ejecución.`)
    if (this.stats.missionsFailed > 0) notes.push(`${this.stats.missionsFailed} misión(es) vencieron: ${formatMoney(this.stats.missionPenalty)} en penalidades.`)
    if (this.stats.dangersFailed > 0) notes.push(`${this.stats.dangersFailed} amenaza(s) no se contuvieron a tiempo.`)
    if (this.stats.plantsIdentified < 3) notes.push('Poca investigación de plantas silvestres: desconociste remedios, fibra y riesgos del campo.')
    else notes.push(`Identificaste ${this.stats.plantsIdentified} plantas silvestres y aprovechaste el saber campesino.`)
    if (this.stats.ppeIncidents > 0) notes.push(`${this.stats.ppeIncidents} incidente(s) por trabajar sin protección frente a calor o lluvia.`)
    if (this.stats.loansTaken > 0) notes.push(`Usaste ${this.stats.loansTaken} préstamo(s); intereses y recargos: ${formatMoney(this.stats.loanInterest)}.`)
    if (this.stats.tradesDone > 0) notes.push(`${this.stats.tradesDone} trueque(s) locales ahorraron ${formatMoney(this.stats.tradeSavings)} frente al pueblo.`)
    notes.push(`Relación vecinal final: ${this.neighborRelation.toFixed(0)}/100; regalos recibidos: ${this.stats.relationGifts}.`)
    if (this.stats.exhaustions > 0) notes.push(`${this.stats.exhaustions} agotamiento(s): hubo que retirar personal a descansar durante el ejercicio.`)
    if (this.stats.mealsServed > 0) {
      const boughtShare = this.stats.mealsPaid / this.stats.mealsServed
      notes.push(`Se sirvieron ${this.stats.mealsServed} ración(es); ${this.stats.mealsPaid} se compraron fuera (${Math.round(boughtShare * 100)}%).`)
      if (boughtShare > 0.5) notes.push('La despensa no cubrió la alimentación del equipo: comprar verdura o pescado a tiempo habría reducido costos.')
    }
    if (this.stats.taskFailures > 0) notes.push(`${this.stats.taskFailures} tarea(s) fallaron y debieron repetirse: habilidad, energía y hambre afectaron el resultado.`)
    if (this.stats.catastrophes > 0) {
      notes.push(`Sobreviviste ${this.stats.catastrophes} catástrofe(s) con pérdidas por ${formatMoney(this.stats.catastropheLoss)}.`)
    }
    if (this.stats.decorations + this.stats.cheques + this.stats.vales > 0) {
      notes.push(
        `Evaluaciones de la junta: ${this.stats.decorations} condecoración(es), ${this.stats.cheques} cheque(s) y ${this.stats.vales} vale(s).`,
      )
    }

    const report: GameReport = {
      victory,
      title: victory ? 'Partida completada' : 'Gestión terminada',
      reason,
      day: this.day,
      cash: this.finance.cash,
      score,
      grade,
      stats: { ...this.stats },
      morale,
      notes,
      history: [...this.dayHistory],
      exercise: this.exercise,
      totalExercises: this.totalExercises,
      closedExercises: this.closedExercises,
      finalVerdict: this.lastClose?.closed.verdict ?? this.closedExercises.at(-1)?.verdict ?? null,
    }
    this.addLog(victory ? 'good' : 'bad', `${reason}. Puntaje: ${score} (${grade}).`)
    this.onGameOver?.(report)
  }
}
