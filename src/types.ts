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
  state: 'idle' | 'caminando' | 'trabajando'
  note: string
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

export interface TaskData {
  equipmentId?: number
  animalId?: number
  zoneId?: number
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

export interface FinanceEntry {
  day: number
  time: number
  concept: string
  amount: number
  kind: 'income' | 'expense'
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
