// Reglas y constantes del juego. Todo lo que un docente quiera balancear vive aquí.

import type {
  CatastropheKind,
  CropKind,
  DietKey,
  LenderId,
  MissionMetric,
  Qualification,
  Specialty,
  StructureKind,
  ToolKind,
  ToolMaterial,
  TradeSource,
  WildPlantKind,
} from './types'

export const TILE = 32
export const MAP_W = 56
export const MAP_H = 40

/** Un día completo dura 60 segundos reales a velocidad 1x. */
export const DAY_SECONDS = 60
/** Paso fijo de simulación (segundos de juego). 240 ticks por día. */
export const SIM_STEP = 0.25
export const START_HOUR = 6
/**
 * La UPA se administra por ejercicios fiscales de 365 días.
 * Cada partida puede encadenar entre 15 y 20 ejercicios antes del cierre definitivo.
 */
export const FISCAL_DAYS = 365
export const MIN_EXERCISES = 15
export const MAX_EXERCISES = 20
/** Alias histórico: algunos textos y módulos antiguos todavía lo consultan. */
export const CAMPAIGN_DAYS = FISCAL_DAYS
export const SEASON_LENGTH = 15
export const PAYROLL_INTERVAL = 15
export const START_CASH = 6000

/** Catástrofes: probabilidad de que ocurra una por ejercicio y ventana del día. */
export const CATASTROPHE_CHANCE = 0.62
export const CATASTROPHE_MIN_DAY = 25
export const CATASTROPHE_MAX_DAY = FISCAL_DAYS - 20

export const CATASTROPHE_KINDS: CatastropheKind[] = [
  'terremoto',
  'inundacion',
  'tsunami',
  'huracan',
  'zombis',
  'extraterrestres',
  'dragon',
]

export interface CatastropheDef {
  label: string
  icon: string
  detail: string
  severity: number
}

export const CATASTROPHE_INFO: Record<CatastropheKind, CatastropheDef> = {
  terremoto: {
    label: 'Terremoto',
    icon: '🌋',
    detail: 'El suelo se sacude: equipos, cercas y obras sufren daños. Toca reparar y volver a producir.',
    severity: 3,
  },
  inundacion: {
    label: 'Inundación',
    icon: '🌊',
    detail: 'El río se desborda, los caminos se anegan y el almacén pierde insumos.',
    severity: 2,
  },
  tsunami: {
    label: 'Tsunami',
    icon: '🌊',
    detail: 'Una ola enorme arrasa la ribera: pérdidas graves de inventario, animales y vialidad.',
    severity: 4,
  },
  huracan: {
    label: 'Huracán',
    icon: '🌪️',
    detail: 'Vientos huracanados destrozan techos, cercas y maquinaria; la logística queda al límite.',
    severity: 4,
  },
  zombis: {
    label: 'Invasión zombi',
    icon: '🧟',
    detail: 'Una horda cruza la finca: el personal entra en pánico y hay que patrullar el perímetro.',
    severity: 3,
  },
  extraterrestres: {
    label: 'Extraterrestres roba vacas',
    icon: '🛸',
    detail: 'Luces extrañas sobre el potrero: el rebaño desaparece sin explicación contable.',
    severity: 3,
  },
  dragon: {
    label: 'Dragón',
    icon: '🐉',
    detail: 'Un dragón sobrevuela la UPA y prende fuego a los potreros. Combate el incendio y salva el ganado.',
    severity: 5,
  },
}

/** Umbrales de la evaluación financiera del administrador. */
export const ADMIN_DECORATION_SCORE = 78
export const ADMIN_CHEQUE_SCORE = 55
export const ADMIN_BONUS_RATE = 0.025
export const ADMIN_CHEQUE_RATE = 0.012
export const ADMIN_VALE_RATE = 0.04

export const MILK_PRICE = 0.55
export const EGG_PRICE = 0.18

/** Solo este número de obreros puede trabajar al mismo tiempo; el resto espera en la cola. */
export const MAX_CONCURRENT_TASKS = 3
export const MAX_WORKERS = 8
export const MEETING_COST = 60
export const IRRIGATION_COST = 6
export const IRRIGATION_FUEL = 12
export const MISSION_INTERVAL_DAYS = 5
export const EVENT_MIN_SECONDS = 22
export const EVENT_MAX_SECONDS = 38
export const MAX_ACTIVE_MISSIONS = 4
export const CANDIDATE_REFRESH_DAYS = 7
export const CANDIDATE_COUNT = 3

/** Un peón tarda varios días en adquirir una especialidad y no hace otras tareas mientras estudia. */
export const TRAINING_COOLDOWN_DAYS = 2
export const TRAINING_SKILL_GAIN = 0.18
export const TRAINING_SALARY_INCREASE = 0.12

/** Sin ordeñador cualificado la leche cae a esta fracción. */
export const MILK_WITHOUT_MILKER = 0.5

/**
 * Energía y alimentación del personal.
 * El día simulado dura 60 s: un trabajador activo gasta energía y acumula hambre;
 * al agotarse debe descansar y con hambre alta deja de rendir o se niega a trabajar.
 */
export const WORK_ENERGY_DRAIN = 0.78
export const MOVE_ENERGY_DRAIN = 0.1
export const IDLE_ENERGY_RECOVERY = 0.25
export const REST_ENERGY_RECOVERY = 0.9
export const WORK_HUNGER_GAIN = 0.35
export const IDLE_HUNGER_GAIN = 0.12
export const MEAL_HUNGER_REDUCTION = 42
export const MEAL_COST = 9
export const HUNGRY_THRESHOLD = 65
export const STARVING_THRESHOLD = 88
export const EXHAUSTED_ENERGY = 14
export const REST_UNTIL_ENERGY = 92

/** Probabilidad base de éxito de una tarea, modulada por la habilidad del trabajador. */
export const TASK_SUCCESS_MIN = 0.12
export const TASK_SUCCESS_MAX = 0.98
export const TASK_FAIL_PROGRESS = 0.32

/** Amenazas con plazo: cazadores y vigilantes se contratan solo cuando aparecen. */
export const TIGER_DAYS = 3
export const TIGER_REWARD = 260
export const TIGER_PENALTY = 180
export const RUSTLER_DAYS = 2
export const RUSTLER_REWARD = 200
export const RUSTLER_PENALTY = 140
export const SNAKE_DAYS = 2
export const SNAKE_REWARD = 170
export const SNAKE_PENALTY = 120

/** Conuco, cocina y dieta del personal. */
export const CONUCO_PLOTS = 4
export const CONUCO_GROWTH_DAYS = 4
export const CONUCO_DISCOUNT = 0.15

/** Crédito y comercio local. */
export const BANK_LIMIT = 2500
export const BANK_RATE = 0.12
export const BANK_DAYS = 10
export const NEIGHBOR_LIMIT = 800
export const NEIGHBOR_RATE = 0.05
export const NEIGHBOR_DAYS = 6
export const TRADE_REFRESH_DAYS = 5
export const TRADE_OFFER_COUNT = 3
export const RELATION_START = 35
export const RELATION_GIFT_INTERVAL = 6
export const RELATION_PRICE_BONUS = 0.15
export const RELATION_REVEAL_MIN = 60
export const RELATION_REVEAL_COST = 30
export const RELATION_REVEAL_COOLDOWN = 4

/** Indicadores ambientales y saber campesino. */
export const PLANT_COUNT = 6
export const WEED_WILDLIFE_THRESHOLD = 0.55
export const HEAT_STRESS_TEMP = 31
export const RAIN_FATIGUE_RAIN = 0.35
export const PPE_SOMBRERO_TEMP = 32.5
export const PPE_BOTAS_RAIN = 0.5

export type ItemId =
  | 'concentrado'
  | 'heno'
  | 'vacuna'
  | 'herbicida'
  | 'combustible'
  | 'medicamento'
  | 'pescado'
  | 'verdura'
  | 'madera'
  | 'hierro'
  | 'acero'
  | 'cuerda'
  | 'condimento'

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
  pescado: {
    id: 'pescado', name: 'Pescado del río', unit: 'kg', pack: 40, price: 0,
    expiryDays: 12, icon: '🐟', desc: 'Lo obtiene el pescador. Sustituye alimento comprado.',
  },
  verdura: {
    id: 'verdura', name: 'Verduras del conuco', unit: 'kg', pack: 20, price: 24,
    expiryDays: 15, icon: '🥬', desc: 'Base de las recetas del cocinero y la dieta del personal.',
  },
  madera: {
    id: 'madera', name: 'Madera', unit: 'tablón', pack: 20, price: 45,
    expiryDays: 365, icon: '🪵', desc: 'Material barato para obras y herramientas de baja durabilidad.',
  },
  hierro: {
    id: 'hierro', name: 'Hierro', unit: 'kg', pack: 15, price: 90,
    expiryDays: 365, icon: '⛓️', desc: 'Material versátil para corrales y herramientas resistentes.',
  },
  acero: {
    id: 'acero', name: 'Acero', unit: 'kg', pack: 10, price: 140,
    expiryDays: 365, icon: '🔩', desc: 'Material caro; herramientas mucho más duraderas.',
  },
  cuerda: {
    id: 'cuerda', name: 'Cuerda de fibra', unit: 'rollo', pack: 10, price: 30,
    expiryDays: 365, icon: '🪢', desc: 'Fibra campesina: abarata la forja de herramientas si sabes reconocerla.',
  },
  condimento: {
    id: 'condimento', name: 'Condimento de huerta', unit: 'manojo', pack: 5, price: 22,
    expiryDays: 30, icon: '🌿', desc: 'Sazón y nutrición para la comida del personal; lo descubre el cocinero.',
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
  qualification: Qualification
  skill: number
  morale: number
  salary: number
  color: string
  note: string
}

export const WORKER_SEEDS: WorkerSeed[] = [
  { name: 'José Ramírez', role: 'Capataz', qualification: 'operador', skill: 0.9, morale: 55, salary: 300, color: '#e0a84f', note: 'Veterano; resiste los cambios.' },
  { name: 'María González', role: 'Técnica agropecuaria', qualification: 'veterinario', skill: 1.0, morale: 65, salary: 280, color: '#7fb7d9', note: 'Excelente control sanitario; exigente.' },
  { name: 'Luis Pérez', role: 'Obrero', qualification: 'peon', skill: 0.55, morale: 45, salary: 170, color: '#c96f5b', note: 'Peón rápido; aún no sabe ordeñar ni manejar maquinaria.' },
  { name: 'Ana Rojas', role: 'Ordeñadora', qualification: 'ordeñador', skill: 0.7, morale: 60, salary: 160, color: '#b48bd4', note: 'Cuida la calidad de la leche.' },
  { name: 'Pedro Márquez', role: 'Mantenimiento', qualification: 'operador', skill: 0.75, morale: 50, salary: 180, color: '#86b87a', note: 'Conoce cada máquina de la finca.' },
]

export const QUALIFICATION_INFO: Record<Qualification, {
  label: string
  short: string
  hireBonus: number
  trainingCost: number
  trainingDays: number
  trainable: boolean
  seasonal: boolean
  unlocks: string
  color: string
}> = {
  peon: { label: 'Peón', short: 'Peón', hireBonus: 0, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: false, unlocks: 'Cercas, maleza, incendios y cosecha si tiene herramienta', color: '#a9b8a4' },
  ordeñador: { label: 'Ordeñador', short: 'Ordeño', hireBonus: 120, trainingCost: 180, trainingDays: 5, trainable: true, seasonal: false, unlocks: 'Ordeño: sin él la leche cae a la mitad', color: '#b48bd4' },
  operador: { label: 'Operador de tractor', short: 'Tractor', hireBonus: 140, trainingCost: 240, trainingDays: 6, trainable: true, seasonal: false, unlocks: 'Tractor, drenaje y reparación de equipos', color: '#e0a84f' },
  veterinario: { label: 'Veterinario', short: 'Veterinaria', hireBonus: 260, trainingCost: 320, trainingDays: 7, trainable: true, seasonal: false, unlocks: 'Sanidad animal; atiende enfermedades y heridas', color: '#7fb7d9' },
  exterminador: { label: 'Exterminador', short: 'Plagas', hireBonus: 200, trainingCost: 200, trainingDays: 4, trainable: true, seasonal: true, unlocks: 'Fumigación: control de plagas con fumigador', color: '#c7d96f' },
  cazador: { label: 'Cazador', short: 'Caza', hireBonus: 210, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Caza mayor: elimina tigres que amenazan el rebaño', color: '#d88f5f' },
  vigilante: { label: 'Vigilante de campo', short: 'Vigilancia', hireBonus: 190, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Patrullas: frena ladrones y cuatreros', color: '#8fa9d8' },
  pescador: { label: 'Pescador', short: 'Pesca', hireBonus: 130, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Pesca del río: alimento gratis para cerdos y gallinas', color: '#6fb7c9' },
  jardinero: { label: 'Jardinero', short: 'Jardín', hireBonus: 150, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Jardín ornamental y medicinal: calma y remedios', color: '#9bd18a' },
  cocinero: { label: 'Cocinero', short: 'Cocina', hireBonus: 170, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Recetas y dieta del personal: más moral con menos gasto', color: '#e4a86e' },
  conuquero: { label: 'Conuquero', short: 'Conuco', hireBonus: 160, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Siembra forraje, proteína y verduras; abarata compras', color: '#b6a468' },
  albañil: { label: 'Albañil', short: 'Albañilería', hireBonus: 220, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Construye plaza, caney, casa, gallinero y jaulas', color: '#cf9a76' },
  herrero: { label: 'Herrero', short: 'Herrería', hireBonus: 240, trainingCost: 0, trainingDays: 0, trainable: false, seasonal: true, unlocks: 'Forja corrales, jaulas y herramientas duraderas', color: '#a9a4a0' },
}

export type DemandKey =
  | 'siempre'
  | 'zafra'
  | 'plaga'
  | 'tigre'
  | 'robo'
  | 'servicios'
  | 'obras'

export interface HiringProfile {
  key: string
  name: string
  role: string
  qualification: Qualification
  demand: DemandKey
  baseSkill: number
  baseMorale: number
  baseSalary: number
  color: string
  note: string
}

export const HIRING_PROFILES: HiringProfile[] = [
  { key: 'peon-a', name: 'Rafael Díaz', role: 'Peón de campo', qualification: 'peon', demand: 'zafra', baseSkill: 0.42, baseMorale: 52, baseSalary: 150, color: '#c9a06b', note: 'Barato y resistente; ideal para la zafra.' },
  { key: 'peon-b', name: 'Carmen Lugo', role: 'Peón de campo', qualification: 'peon', demand: 'zafra', baseSkill: 0.5, baseMorale: 58, baseSalary: 160, color: '#d0b27a', note: 'Aprende rápido, pero empieza sin especialidad.' },
  { key: 'ordeñador', name: 'Sofía Mendoza', role: 'Ordeñadora', qualification: 'ordeñador', demand: 'siempre', baseSkill: 0.74, baseMorale: 64, baseSalary: 220, color: '#b48bd4', note: 'Ya sabe ordeñar; cuesta más que un peón.' },
  { key: 'operador', name: 'Henry Bravo', role: 'Operador de maquinaria', qualification: 'operador', demand: 'siempre', baseSkill: 0.7, baseMorale: 57, baseSalary: 240, color: '#e0a84f', note: 'Maneja tractor y repara equipos.' },
  { key: 'veterinario', name: 'Dra. Lucía Ferrer', role: 'Veterinaria', qualification: 'veterinario', demand: 'siempre', baseSkill: 0.9, baseMorale: 70, baseSalary: 340, color: '#7fb7d9', note: 'Cara, pero resuelve sanidad animal.' },
  { key: 'capataz', name: 'Omar Terán', role: 'Capataz', qualification: 'operador', demand: 'siempre', baseSkill: 0.82, baseMorale: 62, baseSalary: 290, color: '#8fbf8a', note: 'Experimentado; lidera y opera maquinaria.' },
  { key: 'exterminador', name: 'Efraín Rojas', role: 'Exterminador', qualification: 'exterminador', demand: 'plaga', baseSkill: 0.72, baseMorale: 58, baseSalary: 210, color: '#c7d96f', note: 'Aparece cuando hay plagas; usa fumigador.' },
  { key: 'cazador', name: 'Tomás Barrios', role: 'Cazador', qualification: 'cazador', demand: 'tigre', baseSkill: 0.86, baseMorale: 55, baseSalary: 300, color: '#d88f5f', note: 'Contrato temporal: solo se ofrece si un tigre amenaza el rebaño.' },
  { key: 'vigilante', name: 'Néstor Cedeño', role: 'Vigilante de campo', qualification: 'vigilante', demand: 'robo', baseSkill: 0.78, baseMorale: 61, baseSalary: 250, color: '#8fa9d8', note: 'Contrato temporal cuando hay ladrones o cuatreros.' },
  { key: 'pescador', name: 'Aquiles Ríos', role: 'Pescador', qualification: 'pescador', demand: 'servicios', baseSkill: 0.68, baseMorale: 60, baseSalary: 180, color: '#6fb7c9', note: 'Trabaja el río: baja el costo de alimentar cerdos y gallinas.' },
  { key: 'jardinero', name: 'Rosa Bermúdez', role: 'Jardinera', qualification: 'jardinero', demand: 'servicios', baseSkill: 0.66, baseMorale: 68, baseSalary: 175, color: '#9bd18a', note: 'Plantas ornamentales y medicinales para la casa.' },
  { key: 'cocinero', name: 'Delia Morales', role: 'Cocinera', qualification: 'cocinero', demand: 'servicios', baseSkill: 0.75, baseMorale: 70, baseSalary: 205, color: '#e4a86e', note: 'Da recetas para la compra y mejora la dieta del personal.' },
  { key: 'conuquero', name: 'Pablo Heredia', role: 'Conuquero', qualification: 'conuquero', demand: 'servicios', baseSkill: 0.72, baseMorale: 62, baseSalary: 195, color: '#b6a468', note: 'Siembra en tu propia tierra y abarata los insumos.' },
  { key: 'albañil', name: 'Miguel Zamora', role: 'Albañil', qualification: 'albañil', demand: 'obras', baseSkill: 0.8, baseMorale: 58, baseSalary: 260, color: '#cf9a76', note: 'Construye plazas, caney, casa, gallinero y jaulas.' },
  { key: 'herrero', name: 'Félix Ortega', role: 'Herrero', qualification: 'herrero', demand: 'obras', baseSkill: 0.84, baseMorale: 56, baseSalary: 280, color: '#a9a4a0', note: 'Forja corrales y herramientas con distinta durabilidad.' },
]

export function workerHireCost(skill: number, morale: number, salary: number, qualification: Qualification): number {
  const raw = 100 + skill * 160 + morale * 0.6 + salary * 0.35 + QUALIFICATION_INFO[qualification].hireBonus
  return Math.round(raw / 10) * 10
}

export function trainingCost(specialty: Specialty): number {
  return QUALIFICATION_INFO[specialty].trainingCost
}

export function trainingDays(specialty: Specialty): number {
  return QUALIFICATION_INFO[specialty].trainingDays
}

export const CROP_INFO: Record<CropKind, {
  label: string
  icon: string
  seedCost: number
  yieldItem: ItemId
  yieldQty: number
  desc: string
}> = {
  forraje: { label: 'Forraje', icon: '🌿', seedCost: 25, yieldItem: 'heno', yieldQty: 90, desc: 'Hierba para vacas; reduce la compra de heno.' },
  proteina: { label: 'Proteína', icon: '🫘', seedCost: 30, yieldItem: 'concentrado', yieldQty: 55, desc: 'Grano para gallinas y cerdos; abarata el concentrado.' },
  hortaliza: { label: 'Hortalizas', icon: '🥬', seedCost: 20, yieldItem: 'verdura', yieldQty: 45, desc: 'Verduras para la cocina y las recetas del personal.' },
}

export const DIET_INFO: Record<DietKey, {
  label: string
  icon: string
  morale: number
  needsCook: boolean
  needs: Array<{ item: ItemId; qty: number }>
  desc: string
}> = {
  basica: { label: 'Básica', icon: '🍚', morale: 0, needsCook: false, needs: [], desc: 'Sin receta especial: no cambia la moral ni el gasto.' },
  maiz: { label: 'A base de maíz', icon: '🌽', morale: 1, needsCook: true, needs: [{ item: 'concentrado', qty: 2 }], desc: 'Barata y energética; requiere cocinero.' },
  proteica: { label: 'Proteica', icon: '🐟', morale: 3, needsCook: true, needs: [{ item: 'pescado', qty: 1 }, { item: 'verdura', qty: 1 }], desc: 'Pescado del río y verduras del conuco: sube la moral.' },
  medicinal: { label: 'Medicinal', icon: '🌿', morale: 2, needsCook: true, needs: [{ item: 'verdura', qty: 1 }, { item: 'medicamento', qty: 1 }], desc: 'Requiere cocinero y jardín; calma al equipo y previene dolencias.' },
}

export const PLANT_INFO: Record<WildPlantKind, {
  label: string
  hidden: string
  icon: string
  researcher: Qualification
  hint: string
  effect: string
}> = {
  cuerda: {
    label: 'Fibra de cuerda', hidden: 'Planta fibrosa', icon: '🪢', researcher: 'conuquero',
    hint: 'Hojas largas y tallo resistente: sirve para atar, no para comer.',
    effect: 'Al identificarla se cosecha fibra: 4 rollos de cuerda para forjar más barato.',
  },
  medicinal: {
    label: 'Hierba medicinal', hidden: 'Hierba desconocida', icon: '🌱', researcher: 'veterinario',
    hint: 'Un vecino de confianza dice que calma resfriados del campo.',
    effect: 'Al identificarla se suman 3 dosis de medicamento al botiquín.',
  },
  condimento: {
    label: 'Hierba de sazón', hidden: 'Mata aromática', icon: '🍃', researcher: 'cocinero',
    hint: 'El cocinero reconoce su olor y la aparta para la olla.',
    effect: 'Al identificarla se suma condimento: mejora la dieta si hay cocinero.',
  },
  nutritiva: {
    label: 'Verdura silvestre', hidden: 'Hoja tierna', icon: '🥬', researcher: 'cocinero',
    hint: 'Hojas tiernas: buena para el caldo si alguien sabe prepararlas.',
    effect: 'Al identificarla se suman 25 kg de verdura al almacén.',
  },
  serpientes: {
    label: 'Planta que atrae serpientes', hidden: 'Mata densa', icon: '🐍', researcher: 'jardinero',
    hint: 'Densa y sombría: conviene despejarla antes de que llegue la fauna.',
    effect: 'Mientras exista, aumenta el riesgo de serpientes si hay maleza alta.',
  },
  repelente: {
    label: 'Planta repelente', hidden: 'Planta olorosa', icon: '🛡️', researcher: 'jardinero',
    hint: 'Su olor ahuyenta a las serpientes; vale la pena conservarla.',
    effect: 'Al identificarla reduce el riesgo de serpientes en la finca.',
  },
}

export interface StructureDef {
  kind: StructureKind
  label: string
  icon: string
  cost: number
  days: number
  builder: Qualification
  materials: Partial<Record<ItemId, number>>
  effect: string
}

export const STRUCTURE_DEFS: StructureDef[] = [
  { kind: 'plaza', label: 'Plaza de obreros', icon: '🪑', cost: 160, days: 2, builder: 'albañil', materials: { madera: 8 }, effect: '+1 moral diaria; las reuniones cuestan menos.' },
  { kind: 'caney', label: 'Caney de trabajo', icon: '🛖', cost: 190, days: 2, builder: 'albañil', materials: { madera: 12 }, effect: 'Sombra para trabajos manuales: las tareas avanzan 15% más rápido.' },
  { kind: 'casa', label: 'Casa de la finca', icon: '🏠', cost: 320, days: 3, builder: 'albañil', materials: { madera: 16, hierro: 4 }, effect: '+2 moral diaria; baja la probabilidad de renuncia.' },
  { kind: 'gallinero', label: 'Gallinero', icon: '🐔', cost: 140, days: 2, builder: 'albañil', materials: { madera: 10 }, effect: '+15% de huevos y menos estrés en las gallinas.' },
  { kind: 'jaula_cerdos', label: 'Jaula de cerdos', icon: '🐖', cost: 120, days: 2, builder: 'albañil', materials: { madera: 8, hierro: 2 }, effect: 'Menos estrés y mejor conversión del alimento en cerdos.' },
  { kind: 'corral', label: 'Corral metálico', icon: '🚧', cost: 220, days: 2, builder: 'herrero', materials: { hierro: 12 }, effect: 'Menos fugas y robos: refuerza el perímetro ganadero.' },
  { kind: 'jaula', label: 'Jaula de protección', icon: '🧺', cost: 110, days: 1, builder: 'herrero', materials: { hierro: 8 }, effect: 'Protege animales pequeños de cuatreros y fauna.' },
]

export interface ToolDef {
  kind: ToolKind
  label: string
  icon: string
  cashCost: number
  materials: Partial<Record<ItemId, number>>
  enables: string[]
}

export const TOOL_DEFS: ToolDef[] = [
  { kind: 'machete', label: 'Machete', icon: '🔪', cashCost: 25, materials: { hierro: 2 }, enables: ['Desmalezar', 'Cosechar'] },
  { kind: 'pala', label: 'Pala', icon: '🪏', cashCost: 20, materials: { madera: 2, hierro: 1 }, enables: ['Drenar', 'Controlar incendios'] },
  { kind: 'martillo', label: 'Martillo', icon: '🔨', cashCost: 18, materials: { madera: 1, hierro: 2 }, enables: ['Reparar cercas', 'Reparar equipos'] },
  { kind: 'hacha', label: 'Hacha', icon: '🪓', cashCost: 30, materials: { madera: 2, hierro: 3 }, enables: ['Cortar leña para el caney', 'Caminos despejados'] },
  { kind: 'fumigador', label: 'Fumigador', icon: '🧪', cashCost: 40, materials: { hierro: 3, acero: 1 }, enables: ['Fumigar plagas'] },
  { kind: 'sombrero', label: 'Sombrero de ala ancha', icon: '🎩', cashCost: 22, materials: { madera: 1, cuerda: 1 }, enables: ['Protege del calor extremo'] },
  { kind: 'botas', label: 'Botas de agua', icon: '🥾', cashCost: 38, materials: { madera: 1, hierro: 1 }, enables: ['Permite moverse con lluvia y lodo'] },
  { kind: 'capa', label: 'Capa impermeable', icon: '🧥', cashCost: 46, materials: { cuerda: 2, hierro: 1 }, enables: ['Protege al peón bajo la lluvia'] },
]

export const PROTECTIVE_TOOLS: ToolKind[] = ['sombrero', 'botas', 'capa']

export const MATERIAL_DURABILITY: Record<ToolMaterial, number> = {
  madera: 6,
  hierro: 14,
  acero: 26,
}

export const LENDER_INFO: Record<LenderId, {
  label: string
  icon: string
  limit: number
  rate: number
  days: number
  note: string
}> = {
  banco: { label: 'Banco', icon: '🏦', limit: BANK_LIMIT, rate: BANK_RATE, days: BANK_DAYS, note: 'Más dinero, más interés. Vencimiento estricto.' },
  vecinos: { label: 'Vecinos', icon: '🤝', limit: NEIGHBOR_LIMIT, rate: NEIGHBOR_RATE, days: NEIGHBOR_DAYS, note: 'Menos capital, interés bajo y trato directo.' },
}

export const TRADE_SOURCE_INFO: Record<TradeSource, { label: string; icon: string; note: string }> = {
  vecino: { label: 'Vecino del pueblo', icon: '🧺', note: 'Trueque local: evitas el viaje al pueblo.' },
  lechero: { label: 'Lechero visitante', icon: '🥛', note: 'Trae insumos y paga mejor por tu leche.' },
  ganadero: { label: 'Comprador de ganado', icon: '🐂', note: 'Llega a la finca y ofrece herramientas o compra una res.' },
  feriante: { label: 'Feriante', icon: '🚚', note: 'Mercado itinerante con precios por tiempo limitado.' },
}

export interface MissionTemplate {
  title: string
  detail: string
  metric: MissionMetric
  amount: number
  days: number
  reward: number
  penalty: number
  moraleReward?: number
  moralePenalty?: number
}

export const PLAN_MISSIONS: MissionTemplate[] = [
  { title: 'Pedido de leche', detail: 'Vender la leche acordada antes del vencimiento.', metric: 'milkSold', amount: 140, days: 4, reward: 200, penalty: 55 },
  { title: 'Orden de trabajo', detail: 'Completar tareas de la cola antes del plazo.', metric: 'tasksDone', amount: 3, days: 4, reward: 160, penalty: 45 },
  { title: 'Mantenimiento programado', detail: 'Reparar un equipo o dejarlo operativo.', metric: 'repairs', amount: 1, days: 4, reward: 180, penalty: 60 },
  { title: 'Riego de apoyo', detail: 'Irrigar potreros secos con bomba y combustible.', metric: 'irrigations', amount: 2, days: 4, reward: 150, penalty: 50 },
  { title: 'Control sanitario', detail: 'Atender animales enfermos o heridos.', metric: 'animalsTreated', amount: 1, days: 4, reward: 190, penalty: 65 },
  { title: 'Cerrar brechas', detail: 'Reparar cercas dañadas para evitar cuatreros.', metric: 'fencesRepaired', amount: 1, days: 3, reward: 140, penalty: 50 },
  { title: 'Cosecha puntual', detail: 'Cosechar el maíz maduro y almacenar forraje.', metric: 'harvests', amount: 1, days: 5, reward: 170, penalty: 45 },
  { title: 'Nómina al día', detail: 'Pagar la nómina dentro del plazo.', metric: 'payrollsPaid', amount: 1, days: 3, reward: 180, penalty: 60, moraleReward: 4, moralePenalty: 4 },
  { title: 'Patrulla rural', detail: 'Resolver una amenaza de ladrones o animales peligrosos.', metric: 'dangersResolved', amount: 1, days: 4, reward: 200, penalty: 60, moraleReward: 3 },
  { title: 'Botánica de la finca', detail: 'Identificar una planta silvestre con el personal adecuado.', metric: 'plantsIdentified', amount: 1, days: 5, reward: 170, penalty: 45 },
]

export const EVENT_MISSIONS: MissionTemplate[] = [
  { title: 'Cliente urgente', detail: 'Un comprador espera leche fresca. Entrega rápida, pago inmediato.', metric: 'milkSold', amount: 90, days: 3, reward: 250, penalty: 45 },
  { title: 'Subvención sanitaria', detail: 'El fondo ganadero paga si atiendes animales antes del corte.', metric: 'animalsTreated', amount: 1, days: 3, reward: 230, penalty: 60 },
  { title: 'Contrato de forraje', detail: 'Cosecha y entrega forraje antes de que venza el contrato.', metric: 'harvests', amount: 1, days: 4, reward: 210, penalty: 50 },
  { title: 'Alerta de plagas', detail: 'Fumiga la zona afectada o pagarás la pérdida del cultivo.', metric: 'fumigations', amount: 1, days: 3, reward: 120, penalty: 100 },
  { title: 'Fuga en la bomba', detail: 'Repara la bomba antes de que se pierda el agua de riego.', metric: 'repairs', amount: 1, days: 3, reward: 110, penalty: 95 },
  { title: 'Cerca vigilada', detail: 'Refuerza una cerca o los cuatreros volverán esta semana.', metric: 'fencesRepaired', amount: 1, days: 3, reward: 120, penalty: 110 },
  { title: 'Tigre antes del anochecer', detail: 'Contrata un cazador y elimina la amenaza sobre el rebaño.', metric: 'dangersResolved', amount: 1, days: 4, reward: 260, penalty: 100 },
  { title: 'Patrulla urgente', detail: 'Un vigilante debe contener a los cuatreros antes del corte.', metric: 'dangersResolved', amount: 1, days: 3, reward: 230, penalty: 90 },
  { title: 'Serpiente en el potrero', detail: 'Une a un cazador y retira la serpiente antes del anochecer.', metric: 'dangersResolved', amount: 1, days: 3, reward: 210, penalty: 85 },
  { title: 'Saber campesino', detail: 'Identifica una planta silvestre antes de que la maleza se apodere del potrero.', metric: 'plantsIdentified', amount: 1, days: 4, reward: 190, penalty: 60 },
]

export const COW_NAMES = [
  'Luna', 'Estrella', 'Canela', 'Miel', 'Negra', 'Blanca',
  'Pinta', 'Trueno', 'Lucero', 'Paloma', 'Vaina', 'Chocolate',
]
export const PIG_NAMES = ['Rosita', 'Tocino', 'Chancho']
export const HEN_NAMES = ['Pepa', 'Clueca', 'Pinta', 'Zurda', 'Pinta II', 'Titi']
