// Reglas y constantes del juego. Todo lo que un docente quiera balancear vive aquí.

export const TILE = 32
export const MAP_W = 56
export const MAP_H = 40

/** Un día completo dura 60 segundos reales a velocidad 1x. */
export const DAY_SECONDS = 60
/** Paso fijo de simulación (segundos de juego). 240 ticks por día. */
export const SIM_STEP = 0.25
export const START_HOUR = 6
export const CAMPAIGN_DAYS = 30
export const SEASON_LENGTH = 15
export const PAYROLL_INTERVAL = 15
export const START_CASH = 6000

export const MILK_PRICE = 0.55
export const EGG_PRICE = 0.18

export type ItemId =
  | 'concentrado'
  | 'heno'
  | 'vacuna'
  | 'herbicida'
  | 'combustible'
  | 'medicamento'

export interface ItemDef {
  id: ItemId
  name: string
  unit: string
  pack: number
  price: number
  expiryDays: number
  icon: string
  desc: string
}

export const ITEMS: Record<ItemId, ItemDef> = {
  concentrado: {
    id: 'concentrado', name: 'Concentrado', unit: 'kg', pack: 100, price: 48,
    expiryDays: 25, icon: '🌾', desc: 'Suplemento para el rebaño. Se consume si el pasto escasea.',
  },
  heno: {
    id: 'heno', name: 'Heno', unit: 'kg', pack: 200, price: 30,
    expiryDays: 45, icon: '🌿', desc: 'Forraje seco de reserva para sequía.',
  },
  vacuna: {
    id: 'vacuna', name: 'Vacunas', unit: 'dosis', pack: 5, price: 75,
    expiryDays: 30, icon: '💉', desc: 'Necesarias para atender animales enfermos.',
  },
  herbicida: {
    id: 'herbicida', name: 'Herbicida', unit: 'L', pack: 5, price: 35,
    expiryDays: 60, icon: '🧪', desc: 'Acelera el control de malezas.',
  },
  combustible: {
    id: 'combustible', name: 'Combustible', unit: 'L', pack: 100, price: 120,
    expiryDays: 365, icon: '🛢️', desc: 'Combustible para riego y maquinaria.',
  },
  medicamento: {
    id: 'medicamento', name: 'Medicamentos', unit: 'dosis', pack: 3, price: 60,
    expiryDays: 45, icon: '💊', desc: 'Tratamientos veterinarios de emergencia.',
  },
}

export interface EquipmentDef {
  key: EquipmentKey
  name: string
  icon: string
  maintenanceCost: number
  repairCost: number
  replaceCost: number
  effect: string
}

export type EquipmentKey = 'tractor' | 'bomba' | 'ordenadora' | 'camion' | 'picadora'

export const EQUIPMENT_DEFS: EquipmentDef[] = [
  {
    key: 'tractor', name: 'Tractor', icon: '🚜', maintenanceCost: 90, repairCost: 260,
    replaceCost: 3200, effect: 'Drenaje de lodazales y tareas de campo más rápidas.',
  },
  {
    key: 'bomba', name: 'Bomba de agua', icon: '⛲', maintenanceCost: 35, repairCost: 110,
    replaceCost: 700, effect: 'Llena los bebederos y permite combatir incendios.',
  },
  {
    key: 'ordenadora', name: 'Ordeñadora', icon: '🥛', maintenanceCost: 40, repairCost: 130,
    replaceCost: 900, effect: 'Sin ella la producción de leche cae a la mitad.',
  },
  {
    key: 'camion', name: 'Camión de reparto', icon: '🚚', maintenanceCost: 70, repairCost: 220,
    replaceCost: 2600, effect: 'Sin camión no se vende la leche del día.',
  },
  {
    key: 'picadora', name: 'Picadora', icon: '⚙️', maintenanceCost: 30, repairCost: 90,
    replaceCost: 600, effect: 'Mejora el aprovechamiento del forraje.',
  },
]

export interface WorkerSeed {
  name: string
  role: string
  skill: number
  morale: number
  salary: number
  color: string
  note: string
}

export const WORKER_SEEDS: WorkerSeed[] = [
  { name: 'José Ramírez', role: 'Capataz', skill: 0.9, morale: 55, salary: 300, color: '#e0a84f', note: 'Veterano; resiste los cambios.' },
  { name: 'María González', role: 'Técnica agropecuaria', skill: 1.0, morale: 65, salary: 280, color: '#7fb7d9', note: 'Excelente control sanitario; exigente.' },
  { name: 'Luis Pérez', role: 'Obrero', skill: 0.55, morale: 45, salary: 170, color: '#c96f5b', note: 'Rápido, pero descuidado si baja la moral.' },
  { name: 'Ana Rojas', role: 'Ordeñadora', skill: 0.7, morale: 60, salary: 160, color: '#b48bd4', note: 'Cuida la calidad de la leche.' },
  { name: 'Pedro Márquez', role: 'Mantenimiento', skill: 0.75, morale: 50, salary: 180, color: '#86b87a', note: 'Conoce cada máquina de la finca.' },
]

export const COW_NAMES = [
  'Luna', 'Estrella', 'Canela', 'Miel', 'Negra', 'Blanca',
  'Pinta', 'Trueno', 'Lucero', 'Paloma', 'Vaina', 'Chocolate',
]
export const PIG_NAMES = ['Rosita', 'Tocino', 'Chancho']
export const HEN_NAMES = ['Pepa', 'Clueca', 'Pinta', 'Zurda', 'Pinta II', 'Titi']
