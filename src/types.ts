import type { EquipmentKey, ItemId } from './config'

/** Tipos de terreno. Se guardan como Uint8Array para mantener el mapa compacto. */
export enum T {
  Pasture = 0,
  Road = 1,
  Dirt = 2,
  Water = 3,
  Bare = 4,
  Crop = 5,
  Fence = 6,
  Gate = 7,
  Tree = 8,
  Building = 9,
}

export type LogKind = 'info' | 'good' | 'warn' | 'bad'

export interface LogEntry {
  day: number
  time: number
  text: string
  kind: LogKind
}

export type ZoneKind = 'pasture' | 'yard' | 'pen' | 'crop' | 'road'

export interface Zone {
  id: number
  name: string
  x: number
  y: number
  w: number
  h: number
  kind: ZoneKind
}

export interface Structure {
  x: number
  y: number
  w: number
  h: number
  name: string
  tone: string
  icon: string
}

export interface Trough {
  x: number
  y: number
  zoneId: number
  label: string
}

export type AnimalKind = 'vaca' | 'cerdo' | 'gallina'
export type AnimalState =
  | 'pastando'
  | 'caminando'
  | 'buscando sombra'
  | 'bebiendo'
  | 'revolcándose'
  | 'descansando'
  | 'enfermo'

export interface Animal {
  id: number
  kind: AnimalKind
  name: string
  x: number
  y: number
  px: number
  py: number
  path: number[]
  pathI: number
  homeZone: number
  rotateTo: number
  think: number
  state: AnimalState
  hunger: number
  thirst: number
  stress: number
  health: number
  sick: boolean
  milk: number
  eggs: number
  color: string
  dirX: number
  dirY: number
}

export type Qualification =
  | 'peon'
  | 'ordeñador'
  | 'operador'
  | 'veterinario'
  | 'exterminador'
  | 'cazador'
  | 'vigilante'
  | 'pescador'
  | 'jardinero'
  | 'cocinero'
  | 'conuquero'
  | 'albañil'
  | 'herrero'

export type Specialty = Exclude<Qualification, 'peon'>

export interface Learning {
  specialty: Specialty
  endsDay: number
  cost: number
}

export type DangerKind = 'tigre' | 'cuatreros' | 'serpiente'

/** Catástrofes que pueden golpear la UPA durante un ejercicio fiscal. */
export type CatastropheKind =
  | 'terremoto'
  | 'inundacion'
  | 'tsunami'
  | 'huracan'
  | 'zombis'
  | 'extraterrestres'
  | 'dragon'

export interface Catastrophe {
  id: number
  kind: CatastropheKind
  title: string
  detail: string
  day: number
  exercise: number
  lossValue: number
  animalsLost: number
  tasksCreated: number
}

export interface Danger {
  id: number
  kind: DangerKind
  title: string
  detail: string
  required: Qualification
  x: number
  y: number
  startDay: number
  deadlineDay: number
  reward: number
  penalty: number
  status: 'activo' | 'resuelto' | 'fallido'
}

export type CropKind = 'forraje' | 'proteina' | 'hortaliza'
export type DietKey = 'basica' | 'maiz' | 'proteica' | 'medicinal'

export interface ConucoPlot {
  id: number
  crop: CropKind | null
  plantedDay: number
  readyDay: number
  seedCost: number
}

export type ToolMaterial = 'madera' | 'hierro' | 'acero'
export type ToolKind =
  | 'machete'
  | 'pala'
  | 'martillo'
  | 'hacha'
  | 'fumigador'
  | 'sombrero'
  | 'botas'
  | 'capa'

export interface Tool {
  id: number
  kind: ToolKind
  material: ToolMaterial
  durability: number
  maxDurability: number
  workerId: number | null
  slot: 'trabajo' | 'proteccion'
}

export type WildPlantKind =
  | 'cuerda'
  | 'medicinal'
  | 'condimento'
  | 'nutritiva'
  | 'serpientes'
  | 'repelente'

export interface WildPlant {
  id: number
  kind: WildPlantKind
  known: boolean
  zoneId: number
  x: number
  y: number
  foundDay: number
}

export type StructureKind =
  | 'plaza'
  | 'caney'
  | 'casa'
  | 'gallinero'
  | 'jaula_cerdos'
  | 'corral'
  | 'jaula'

export interface BuiltStructure {
  id: number
  kind: StructureKind
  builtDay: number
}

export interface ConstructionProject {
  id: number
  kind: StructureKind
  startDay: number
  readyDay: number
  cost: number
  builder: Qualification
}

export type LenderId = 'banco' | 'vecinos'
export type TradeSource = 'vecino' | 'lechero' | 'ganadero' | 'feriante'
export type TradeEffect =
  | { kind: 'item'; item: ItemId; qty: number }
  | { kind: 'tool'; toolKind: ToolKind; material: ToolMaterial }
  | { kind: 'milkBonus'; multiplier: number; days: number }
  | { kind: 'sellCow'; price: number }

export interface Loan {
  id: number
  lender: LenderId
  principal: number
  balance: number
  rate: number
  takenDay: number
  dueDay: number
  status: 'activo' | 'pagado' | 'vencido'
}

export interface TradeOffer {
  id: number
  source: TradeSource
  title: string
  detail: string
  effect: TradeEffect
  price: number
  townPrice: number
  expiresDay: number
  qty: number
}

export interface Worker {
  id: number
  name: string
  role: string
  x: number
  y: number
  px: number
  py: number
  path: number[]
  pathI: number
  speed: number
  skill: number
  morale: number
  salary: number
  color: string
  taskId: number | null
  state: 'idle' | 'caminando' | 'trabajando' | 'aprendiendo' | 'descansando'
  note: string
  qualification: Qualification
  learning: Learning | null
  toolId: number | null
  gearToolId: number | null
  heatStress: number
  rainFatigue: number
  /** Energía física (0 agotado, 100 descansado). Se gasta trabajando y se recupera descansando. */
  energy: number
  /** Hambre acumulada (0 saciado, 100 hambriento). Se reduce comiendo. */
  hunger: number
}

export type TaskType =
  | 'reparar_cerca'
  | 'desmalezar'
  | 'drenar'
  | 'reparar_equipo'
  | 'atender_animal'
  | 'incendio'
  | 'cosechar'
  | 'fumigar'
  | 'desatascar'
  | 'cazar_tigre'
  | 'patrullar'
  | 'cazar_serpiente'
  | 'investigar_planta'

export interface TaskData {
  equipmentId?: number
  animalId?: number
  zoneId?: number
  dangerId?: number
  plantId?: number
  radius?: number
}

export interface Task {
  id: number
  type: TaskType
  title: string
  x: number
  y: number
  zoneId: number
  priority: number // 0 = alta, 1 = normal, 2 = baja
  work: number
  done: number
  workerId: number | null
  cost: number
  data: TaskData
  createdAt: number
  dueDay?: number
}

export type MissionMetric =
  | 'milkSold'
  | 'tasksDone'
  | 'repairs'
  | 'irrigations'
  | 'animalsTreated'
  | 'fencesRepaired'
  | 'fumigations'
  | 'harvests'
  | 'payrollsPaid'
  | 'dangersResolved'
  | 'plantsIdentified'

export interface Mission {
  id: number
  title: string
  detail: string
  metric: MissionMetric
  source: 'plan' | 'evento'
  target: number
  startValue: number
  progress: number
  startDay: number
  deadlineDay: number
  reward: number
  penalty: number
  moraleReward: number
  moralePenalty: number
  status: 'activa' | 'cumplida' | 'fallida'
}

export interface DecisionRecord {
  day: number
  time: number
  label: string
  detail: string
  cash: number
  morale: number
  risk: number
  kind: LogKind
}

export interface WorkerCandidate {
  key: string
  name: string
  role: string
  qualification: Qualification
  skill: number
  morale: number
  salary: number
  hireCost: number
  color: string
  note: string
}

export interface Equipment {
  id: number
  key: EquipmentKey
  name: string
  icon: string
  integrity: number
  broken: boolean
  maintenanceCost: number
  repairCost: number
  replaceCost: number
  effect: string
}

export interface Lot {
  id: number
  item: ItemId
  qty: number
  unitCost: number
  expiresDay: number
  boughtDay: number
}

/** Clasificación educativa de cada asiento contable. */
export type LedgerCategory =
  | 'compra'
  | 'venta'
  | 'tarea'
  | 'mision'
  | 'amenaza'
  | 'evento'
  | 'nomina'
  | 'equipo'
  | 'capacitacion'
  | 'contratacion'
  | 'credito'
  | 'deuda'
  | 'obra'
  | 'forja'
  | 'conuco'
  | 'comercio'
  | 'relacion'
  | 'merma'
  | 'cierre'
  | 'catastrofe'
  | 'evaluacion'
  | 'otro'

export type AccountId =
  | 'caja'
  | 'inventario'
  | 'activos'
  | 'cuentas_por_cobrar'
  | 'ingresos_operativos'
  | 'ingresos_misiones'
  | 'otros_ingresos'
  | 'gastos_operativos'
  | 'gastos_personal'
  | 'gastos_financieros'
  | 'perdidas'
  | 'prestamos'
  | 'cuentas_por_pagar'
  | 'patrimonio'
  | 'resultados'
  | 'ganancias_perdidas'

/** Una línea de asiento: cargo (débito) o abono (crédito). */
export interface LedgerLine {
  account: AccountId
  debit: number
  credit: number
}

export interface FinanceEntry {
  id: number
  day: number
  time: number
  concept: string
  detail: string
  /** Efecto neto sobre la caja; 0 en asientos no monetarios. */
  amount: number
  kind: 'income' | 'expense' | 'neutral'
  category: LedgerCategory
  lines: LedgerLine[]
}

/** Sumas y saldo de una cuenta en el libro mayor. */
export interface AccountBalance {
  account: AccountId
  debit: number
  credit: number
  balance: number
}

/** Radiografía financiera de la UPA al cierre del ejercicio. */
export interface FinancialIndicators {
  totalAssets: number
  totalLiabilities: number
  totalEquity: number
  currentAssets: number
  inventory: number
  cash: number
  currentLiabilities: number
  workingCapital: number
  currentRatio: number
  acidTest: number
  debtRatio: number
  solvency: number
  revenue: number
  expenses: number
  netIncome: number
  netMargin: number
  roa: number
  roe: number
  status: 'solvente' | 'ajustada' | 'endeudada'
}

export type AdministratorAward = 'condecoracion' | 'cheque' | 'vale'

export interface AdministratorVerdict {
  score: number
  award: AdministratorAward
  title: string
  message: string
  amount: number
  icon: string
  notes: string[]
}

/** Libro cerrado de un ejercicio: se conserva completo para consulta y evaluación. */
export interface ClosedExercise {
  exercise: number
  startDay: number
  endDay: number
  entries: FinanceEntry[]
  balances: AccountBalance[]
  indicators: FinancialIndicators
  verdict: AdministratorVerdict
  netIncome: number
  revenue: number
  expenses: number
  history: DayStats[]
  catastrophes: Catastrophe[]
  stats: Record<string, number>
}

export type WeatherKind =
  | 'despejado'
  | 'nublado'
  | 'llovizna'
  | 'lluvia'
  | 'tormenta'
  | 'calor'

export interface DayStats {
  day: number
  cash: number
  income: number
  expense: number
  milk: number
  milkLost: number
  waste: number
  tasksPending: number
  tasksDone: number
  morale: number
  incidents: number
}

export interface Market {
  milkPrice: number
  eggPrice: number
  feedPriceMod: number
}
