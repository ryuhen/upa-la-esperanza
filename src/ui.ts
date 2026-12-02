import {
  CONUCO_DISCOUNT,
  CONUCO_GROWTH_DAYS,
  CROP_INFO,
  DIET_INFO,
  FISCAL_DAYS,
  ITEMS,
  LENDER_INFO,
  MATERIAL_DURABILITY,
  MAX_WORKERS,
  PAYROLL_INTERVAL,
  PLANT_INFO,
  PROTECTIVE_TOOLS,
  QUALIFICATION_INFO,
  RELATION_REVEAL_COST,
  RELATION_REVEAL_MIN,
  STRUCTURE_DEFS,
  TOOL_DEFS,
  TRADE_SOURCE_INFO,
  trainingCost,
  trainingDays,
  type ItemId,
} from './config'
import { formatClock, formatMoney, formatNumber } from './core'
import type { ExerciseCloseResult, Game, GameReport } from './game'
import type { Renderer } from './render'
import { ACCOUNT_LABELS, LEDGER_CATEGORY_LABELS, WEATHER_ICON, WEATHER_LABEL } from './systems'
import type {
  AccountBalance,
  AdministratorVerdict,
  ClosedExercise,
  CropKind,
  DecisionRecord,
  DietKey,
  FinanceEntry,
  FinancialIndicators,
  LenderId,
  LogKind,
  MissionMetric,
  Qualification,
  Specialty,
  StructureKind,
  ToolKind,
  ToolMaterial,
  TradeEffect,
  Worker,
} from './types'

type TabId =
  | 'resumen'
  | 'potreros'
  | 'tareas'
  | 'misiones'
  | 'personal'
  | 'insumos'
  | 'campo'
  | 'equipos'
  | 'comercio'
  | 'nomina'
  | 'libros'
  | 'registro'

const PRIORITY_LABEL = ['Alta', 'Normal', 'Baja'] as const
const WORKER_STATE: Record<Worker['state'], string> = {
  idle: 'Libre',
  caminando: 'En camino',
  trabajando: 'Trabajando',
  aprendiendo: 'Aprendiendo',
  descansando: 'Descansando',
}

const TRAINABLE_SPECIALTIES: Specialty[] = (Object.keys(QUALIFICATION_INFO) as Qualification[]).filter(
  (q): q is Specialty => q !== 'peon' && QUALIFICATION_INFO[q].trainable,
)
const MATERIALS: ToolMaterial[] = ['madera', 'hierro', 'acero']
const CONUCO_ITEMS: ItemId[] = ['concentrado', 'heno', 'verdura']

const MISSION_METRIC_LABEL: Record<MissionMetric, string> = {
  milkSold: 'Leche vendida',
  tasksDone: 'Tareas completadas',
  repairs: 'Reparaciones',
  irrigations: 'Riegos',
  animalsTreated: 'Animales atendidos',
  fencesRepaired: 'Cercas reparadas',
  fumigations: 'Fumigaciones',
  harvests: 'Cosechas',
  payrollsPaid: 'Nóminas pagadas',
  dangersResolved: 'Amenazas resueltas',
  plantsIdentified: 'Plantas identificadas',
}

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v)
const esc = (v: unknown): string =>
  String(v).replace(/[&<>"']/g, (c) => {
    switch (c) {
      case '&':
        return '&amp;'
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '"':
        return '&quot;'
      default:
        return '&#39;'
    }
  })
const money = (n: number): string => formatMoney(n)
const pct = (v: number): number => Math.round(clamp01(v) * 100)
const ratioText = (v: number): string => (v >= 90 ? '∞' : v.toFixed(2))

const STATUS_LABEL: Record<FinancialIndicators['status'], string> = {
  solvente: 'Solvente',
  ajustada: 'Ajustada',
  endeudada: 'Endeudada',
}

const qualificationLabel = (q: Qualification | null): string =>
  q ? QUALIFICATION_INFO[q].label : 'Sin cualificación especial'

const toolKindLabel = (kind: ToolKind | null | undefined): string =>
  kind ? TOOL_DEFS.find((t) => t.kind === kind)?.label ?? kind : 'Ninguna'

const signed = (n: number, suffix = ''): string =>
  `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(Math.abs(n) < 10 && n !== 0 ? 1 : 0)}${suffix}`

const materialsText = (materials: Partial<Record<ItemId, number>>): string =>
  Object.entries(materials)
    .map(([item, qty]) => `${qty} ${ITEMS[item as ItemId].name}`)
    .join(', ') || 'sin materiales'

function meterClass(value: number, invert = false): string {
  if (invert) {
    if (value > 0.55) return 'red'
    if (value > 0.3) return 'gold'
    return ''
  }
  if (value < 0.25) return 'red'
  if (value < 0.5) return 'gold'
  return ''
}

function bar(label: string, value: number, cls = ''): string {
  const p = pct(value)
  return `<div class="zone-bar"><span>${esc(label)}</span><div class="meter thin ${cls}"><span style="width:${p}%"></span></div><b>${p}%</b></div>`
}

export class HUD {
  private game: Game
  private renderer: Renderer
  private tab: TabId = 'resumen'
  private tabButtons: HTMLButtonElement[]

  private panelEl: HTMLElement
  private selectedEl: HTMLElement
  private pauseEl: HTMLElement
  private dayBanner: HTMLElement
  private toastsEl: HTMLElement
  private modalRoot: HTMLElement
  private badgeTareas: HTMLElement
  private badgeMisiones: HTMLElement
  private badgeNomina: HTMLElement
  private badgeEquipos: HTMLElement
  private decisionFlash: HTMLElement
  private speedButtons: HTMLButtonElement[]
  private payrollStat: HTMLElement | null

  private elapsed = 0
  private panelElapsed = 0
  private lastPanelHtml = ''
  private lastSelectedHtml = ''
  private lastDay = 0
  private bannerTimer: number | undefined
  private decisionTimer: number | undefined
  private lastReport: GameReport | null = null
  private resumeAfterModal = false

  constructor(game: Game, renderer: Renderer) {
    this.game = game
    this.renderer = renderer

    this.panelEl = this.must<HTMLElement>('panel')
    this.selectedEl = this.must<HTMLElement>('selected-card')
    this.pauseEl = this.must<HTMLElement>('pause-overlay')
    this.dayBanner = this.must<HTMLElement>('day-banner')
    this.toastsEl = this.must<HTMLElement>('toasts')
    this.modalRoot = this.must<HTMLElement>('modal-root')
    this.badgeTareas = this.must<HTMLElement>('badge-tareas')
    this.badgeMisiones = this.must<HTMLElement>('badge-misiones')
    this.badgeNomina = this.must<HTMLElement>('badge-nomina')
    this.badgeEquipos = this.must<HTMLElement>('badge-equipos')
    this.decisionFlash = this.must<HTMLElement>('decision-flash')
    this.payrollStat = document.querySelector<HTMLElement>('.stat-payroll')
    this.speedButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-speed]'))
    this.tabButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.tab'))

    const seedEl = document.getElementById('st-seed')
    if (seedEl) seedEl.textContent = `Semilla ${this.game.seed.toString(36).toUpperCase()}`

    this.bindEvents()
    this.updateTopbar()
    this.updateSelected()
    this.updateBadges()
    this.updatePause()
    this.updateSpeedButtons()
    this.renderPanel()
    this.showIntro()
  }

  /* ------------------------------------------------------------------ */
  /* Utilidades DOM                                                      */
  /* ------------------------------------------------------------------ */

  private must<T extends HTMLElement>(id: string): T {
    const el = document.getElementById(id)
    if (!el) throw new Error(`Falta el elemento #${id} en index.html`)
    return el as T
  }

  private setText(id: string, text: string): void {
    const el = document.getElementById(id)
    if (el && el.textContent !== text) el.textContent = text
  }

  private bindEvents(): void {
    for (const btn of this.tabButtons) {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as TabId | undefined
        if (tab) this.setTab(tab)
      })
    }

    for (const btn of this.speedButtons) {
      btn.addEventListener('click', () => {
        if (!this.game.started || this.game.over) return
        const speed = Number(btn.dataset.speed)
        if (speed === 0) {
          this.togglePause()
        } else {
          this.game.setSpeed(speed)
          this.updateSpeedButtons()
          this.updatePause()
        }
      })
    }

    const helpBtn = document.getElementById('btn-help')
    helpBtn?.addEventListener('click', () => this.openHelp())

    document.addEventListener('click', (event) => {
      const target = event.target as HTMLElement | null
      const actionEl = target?.closest<HTMLElement>('[data-action]')
      if (actionEl) this.handleAction(actionEl)
    })

    this.panelEl.addEventListener('change', (event) => {
      const input = event.target as HTMLInputElement
      if (input.dataset.toggle === 'auto-assign') {
        this.game.autoAssign = input.checked
        this.forceRefresh()
        return
      }
      if (input.dataset.equip === 'tool' && input.value) {
        const toolId = Number(input.dataset.toolId)
        const workerId = Number(input.value)
        if (Number.isFinite(toolId) && Number.isFinite(workerId)) {
          this.game.equipTool(toolId, workerId)
          this.forceRefresh()
        }
      }
    })

    window.addEventListener('keydown', (event) => {
      if (event.target instanceof HTMLInputElement) return
      if (event.code === 'Escape') {
        if (this.modalRoot.childElementCount > 0 && this.game.started) this.closeModal()
      }
    })
  }

  /* ------------------------------------------------------------------ */
  /* Acciones                                                            */
  /* ------------------------------------------------------------------ */

  private handleAction(el: HTMLElement): void {
    const action = el.dataset.action
    if (!action) return
    const id = Number(el.dataset.id)
    const zone = Number(el.dataset.zone)

    switch (action) {
      case 'start':
        this.game.start()
        this.lastDay = 0
        this.closeModal()
        this.forceRefresh()
        return
      case 'resume':
        if (this.game.started && !this.game.over) this.game.setSpeed(this.game.speed || 1)
        break
      case 'pause':
        this.togglePause()
        break
      case 'help':
        this.openHelp()
        break
      case 'close-modal':
        this.closeModal()
        break
      case 'restart':
        window.location.reload()
        return
      case 'go-tab': {
        const tab = el.dataset.tab as TabId | undefined
        if (tab) this.setTab(tab)
        return
      }
      case 'close-selected':
        this.game.selected = null
        break
      case 'focus-selected':
        if (this.game.selected) {
          this.renderer.centerOn(this.game.selected.x, this.game.selected.y)
        }
        break
      case 'buy': {
        const item = el.dataset.item as ItemId | undefined
        if (item) this.game.buyItem(item)
        break
      }
      case 'maintain':
        if (Number.isFinite(id)) this.game.maintainEquipment(id)
        break
      case 'repair':
        if (Number.isFinite(id)) this.game.repairEquipment(id)
        break
      case 'replace':
        if (Number.isFinite(id)) this.game.replaceEquipment(id)
        break
      case 'pay-payroll':
        this.game.payPayroll()
        break
      case 'meeting':
        this.game.doMeeting()
        break
      case 'training':
        this.game.doTraining()
        break
      case 'assign-task':
        if (Number.isFinite(id)) this.game.assignTask(id)
        break
      case 'assign-worker': {
        const workerId = Number(el.dataset.worker)
        if (Number.isFinite(id) && Number.isFinite(workerId)) this.game.assignTaskToWorker(id, workerId)
        break
      }
      case 'feed-worker':
        if (Number.isFinite(id)) this.game.feedWorker(id)
        break
      case 'feed-crew':
        this.game.feedCrew()
        break
      case 'rest-worker':
        if (Number.isFinite(id)) this.game.restWorker(id)
        break
      case 'hire': {
        const key = el.dataset.candidate
        if (key) this.game.hireWorker(key)
        break
      }
      case 'dismiss-worker':
        if (Number.isFinite(id)) this.game.dismissWorker(id)
        break
      case 'train-specialty': {
        const specialty = el.dataset.specialty as Specialty | undefined
        if (Number.isFinite(id) && specialty) this.game.trainWorker(id, specialty)
        break
      }
      case 'borrow': {
        const lender = el.dataset.lender as LenderId | undefined
        const amount = Number(el.dataset.amount)
        if (lender && Number.isFinite(amount)) this.game.borrow(lender, amount)
        break
      }
      case 'pay-loan':
        if (Number.isFinite(id)) this.game.payLoan(id)
        break
      case 'accept-trade':
        if (Number.isFinite(id)) this.game.acceptTrade(id)
        break
      case 'support-neighbors':
        this.game.supportNeighbors()
        break
      case 'build': {
        const kind = el.dataset.kind as StructureKind | undefined
        if (kind) this.game.buildStructure(kind)
        break
      }
      case 'craft': {
        const kind = el.dataset.kind as ToolKind | undefined
        const material = el.dataset.material as ToolMaterial | undefined
        if (kind && material) this.game.craftTool(kind, material)
        break
      }
      case 'plant': {
        const crop = el.dataset.crop as CropKind | undefined
        if (crop) this.game.plantCrop(crop)
        break
      }
      case 'set-diet': {
        const diet = el.dataset.diet as DietKey | undefined
        if (diet) this.game.setDiet(diet)
        break
      }
      case 'investigate-plant':
        if (Number.isFinite(id)) this.game.investigatePlant(id)
        break
      case 'reveal-plant':
        if (Number.isFinite(id)) this.game.revealPlantWithNeighbor(id)
        break
      case 'focus-danger': {
        const danger = this.game.dangers.find((d) => d.id === id)
        if (danger) this.focusTile(Math.round(danger.x), Math.round(danger.y))
        break
      }
      case 'cycle-priority':
        if (Number.isFinite(id)) this.game.cycleTaskPriority(id)
        break
      case 'focus-task': {
        const task = this.game.tasks.find((t) => t.id === id)
        if (task) this.focusTile(task.x, task.y)
        break
      }
      case 'focus-zone': {
        const z = this.game.map.zones[zone]
        if (z) {
          const c = this.game.map.zoneCenter(zone)
          this.game.selected = c
          this.renderer.centerOn(c.x, c.y)
        }
        break
      }
      case 'irrigate':
        if (Number.isFinite(zone)) this.game.irrigate(zone)
        break
      case 'rotate':
        if (Number.isFinite(zone)) this.game.rotateHerd(zone)
        break
      default:
        return
    }

    this.forceRefresh()
  }

  private focusTile(x: number, y: number): void {
    this.game.selected = { x, y }
    this.renderer.centerOn(x, y)
    this.updateSelected()
  }

  private setTab(tab: TabId): void {
    this.tab = tab
    for (const btn of this.tabButtons) {
      btn.classList.toggle('active', btn.dataset.tab === tab)
    }
    this.panelEl.scrollTop = 0
    this.lastPanelHtml = ''
    this.renderPanel()
  }

  togglePause(): void {
    if (!this.game.started || this.game.over || this.modalRoot.childElementCount > 0) return
    if (this.game.paused) this.game.setSpeed(this.game.speed || 1)
    else this.game.setSpeed(0)
    this.updateSpeedButtons()
    this.updatePause()
  }

  private forceRefresh(): void {
    this.updateTopbar()
    this.updateSelected()
    this.updateBadges()
    this.updatePause()
    this.updateSpeedButtons()
    this.lastPanelHtml = ''
    this.renderPanel()
  }

  /* ------------------------------------------------------------------ */
  /* Actualización periódica                                             */
  /* ------------------------------------------------------------------ */

  update(dt: number): void {
    this.elapsed += dt
    this.panelElapsed += dt

    if (this.elapsed >= 0.12) {
      this.elapsed = 0
      this.updateTopbar()
      this.updateSelected()
      this.updateBadges()
      this.updatePause()
      this.updateSpeedButtons()
    }

    if (this.panelElapsed >= 0.6) {
      this.panelElapsed = 0
      this.renderPanel()
    }

    if (this.game.started && this.game.day !== this.lastDay) {
      this.lastDay = this.game.day
      this.showDayBanner()
    }

    if (this.game.over) this.updatePause()
  }

  private updateTopbar(): void {
    const g = this.game
    const weather = g.weather
    const avgMorale = g.avgMorale()
    const seasonShort = weather.season === 0 ? 'Seca' : 'Lluviosa'
    const forecast = `${WEATHER_ICON[weather.forecast]} ${WEATHER_LABEL[weather.forecast]}`

    this.setText('st-day', `E${g.exercise}/${g.totalExercises}`)
    this.setText('st-clock', `Día ${g.day}/${FISCAL_DAYS} · ${formatClock(g.dayTime)}`)
    this.setText('st-season', seasonShort)
    this.setText('st-season-sub', `Intensidad ${g.seasonIntensityLabel}`)
    this.setText('st-weather', `${WEATHER_ICON[weather.kind]} ${WEATHER_LABEL[weather.kind]}`)
    this.setText('st-weather-sub', `${weather.temp.toFixed(0)} °C · Próx. ${forecast}`)
    this.setText('st-cash', money(g.finance.cash))
    this.setText(
      'st-cash-sub',
      `Hoy: +${money(g.finance.incomeToday)} · −${money(g.finance.expenseToday)}`,
    )
    this.setText('st-morale', avgMorale.toFixed(0))
    this.setText('st-morale-sub', `${g.workers.length} trabajador${g.workers.length === 1 ? '' : 'es'}`)
    this.setText('st-relacion', g.neighborRelation.toFixed(0))
    this.setText('st-relacion-sub', `Bono ${(g.relationBonus * 100).toFixed(0)}% · ${g.stats.relationGifts} regalo(s)`)
    this.setText('st-ambiente', `Maleza ${pct(g.weedPressure)}%`)
    this.setText('st-ambiente-sub', `Riesgo serpientes ${pct(g.snakeRisk)}%`)

    const relationStat = document.querySelector<HTMLElement>('.stat-relation')
    relationStat?.classList.toggle('due', g.neighborRelation < 30)
    const ambientStat = document.querySelector<HTMLElement>('.stat-ambiente')
    ambientStat?.classList.toggle('due', g.weedPressure > 0.55 || g.snakeRisk > 0.2)

    if (g.payrollDue) {
      this.setText('st-payroll', 'Nómina debida')
      this.setText('st-payroll-note', `${money(g.payrollTotal())} · desde D${g.nextPayrollDay}`)
    } else {
      this.setText('st-payroll', `Nómina D${g.nextPayrollDay}`)
      this.setText('st-payroll-note', `${money(g.payrollTotal())} · cierre D${FISCAL_DAYS}`)
    }
    this.payrollStat?.classList.toggle('due', g.payrollDue)
  }

  private updateBadges(): void {
    const tasks = this.game.tasks.length
    this.badgeTareas.textContent = String(tasks)
    this.badgeTareas.classList.toggle('hidden', tasks === 0)

    const missions = this.game.activeMissions().length + this.game.activeDangers().length
    this.badgeMisiones.textContent = String(missions)
    this.badgeMisiones.classList.toggle('hidden', missions === 0)
    this.badgeMisiones.classList.toggle('danger', this.game.activeDangers().length > 0)

    this.badgeNomina.classList.toggle('hidden', !this.game.payrollDue)

    const broken = this.game.equipment.brokenList().length
    this.badgeEquipos.textContent = String(broken)
    this.badgeEquipos.classList.toggle('hidden', broken === 0)
  }

  private updateSpeedButtons(): void {
    const g = this.game
    for (const btn of this.speedButtons) {
      const speed = Number(btn.dataset.speed)
      const active = speed === 0 ? g.paused && g.started && !g.over : !g.paused && g.speed === speed
      btn.classList.toggle('active', active)
      if (speed === 0) {
        btn.textContent = g.paused && g.started && !g.over ? '▶' : '⏸'
        btn.setAttribute('aria-label', g.paused ? 'Continuar' : 'Pausar')
      }
    }
  }

  private updatePause(): void {
    const show = this.game.started && this.game.paused && !this.game.over
    this.pauseEl.hidden = !show
  }

  private showDayBanner(): void {
    const g = this.game
    const text = `Ejercicio ${g.exercise}/${g.totalExercises} · Día ${g.day}/${FISCAL_DAYS} · ${g.seasonLabel} · ${WEATHER_ICON[g.weather.kind]} ${WEATHER_LABEL[g.weather.kind]}`
    this.dayBanner.textContent = text
    this.dayBanner.classList.add('show')
    if (this.bannerTimer !== undefined) window.clearTimeout(this.bannerTimer)
    this.bannerTimer = window.setTimeout(() => {
      this.dayBanner.classList.remove('show')
    }, 3400)
  }

  /** Muestra el efecto concreto de una decisión durante unos segundos. */
  showDecision(record: DecisionRecord): void {
    const cash =
      record.cash > 0
        ? `+${money(record.cash)}`
        : record.cash < 0
          ? `−${money(Math.abs(record.cash))}`
          : money(0)
    const kindLabel =
      record.kind === 'good' ? 'Efecto positivo' : record.kind === 'warn' ? 'Atención' : record.kind === 'bad' ? 'Riesgo' : 'Decisión'

    this.decisionFlash.className = `decision-flash ${record.kind}`
    this.decisionFlash.innerHTML = `
      <div class="decision-head">
        <span class="decision-kicker">${esc(kindLabel)} · D${record.day} ${formatClock(record.time)}</span>
        <strong>${esc(record.label)}</strong>
      </div>
      <p>${esc(record.detail)}</p>
      <div class="decision-effects">
        <span class="decision-chip cash">Caja <b>${esc(cash)}</b></span>
        <span class="decision-chip morale">Moral <b>${esc(signed(record.morale))}</b></span>
        <span class="decision-chip risk">Riesgo <b>${record.risk > 0 ? 'alto' : record.risk < 0 ? 'bajo' : 'sin cambio'}</b></span>
      </div>
    `
    this.decisionFlash.classList.remove('hidden')

    if (this.decisionTimer !== undefined) window.clearTimeout(this.decisionTimer)
    this.decisionTimer = window.setTimeout(() => {
      this.decisionFlash.classList.add('hidden')
      this.decisionTimer = undefined
    }, 6500)
  }

  /* ------------------------------------------------------------------ */
  /* Tarjeta de casilla seleccionada                                     */
  /* ------------------------------------------------------------------ */

  private updateSelected(): void {
    const sel = this.game.selected
    if (!sel) {
      this.selectedEl.hidden = true
      this.lastSelectedHtml = ''
      return
    }

    const info = this.game.describeTile(sel.x, sel.y)
    const zoneId = info.zoneId
    const isPasture = info.zoneKind === 'pasture'
    const fuel = info.fuel
    const fuelNote = fuel >= 12 ? `${fuel.toFixed(0)} L disponibles` : `Faltan ${(12 - fuel).toFixed(0)} L de combustible`
    const irrigateTitle = info.pumpOk
      ? info.canIrrigate
        ? 'Riega el potrero (12 L de combustible y $6)'
        : fuelNote
      : 'La bomba está averiada'
    const rotateTitle = info.canRotate
      ? 'Mover el rebaño a este potrero y dejar el anterior en descanso'
      : 'El rebaño ya está en este potrero'

    const animals = [info.cows ? `${info.cows} vacas` : '', info.pigs ? `${info.pigs} cerdos` : '', info.hens ? `${info.hens} gallinas` : '']
      .filter(Boolean)
      .join(' · ')

    const html = `
      <div class="selected-head">
        <div>
          <h3>${esc(info.zoneName)}</h3>
          <p>${esc(info.tileName)} · casilla ${info.x},${info.y}${animals ? ` · ${esc(animals)}` : ''}</p>
        </div>
        <button class="selected-close" data-action="close-selected" title="Cerrar inspección" aria-label="Cerrar inspección">✕</button>
      </div>
      <div class="selected-grid">
        <div class="selected-stat">Pasto <b>${pct(info.biomass)}%</b></div>
        <div class="selected-stat">Humedad <b>${pct(info.moisture)}%</b></div>
        <div class="selected-stat">Maleza <b>${pct(info.weeds)}%</b></div>
        <div class="selected-stat">Lodo <b>${pct(info.mud)}%</b></div>
        <div class="selected-stat">Sombra <b>${pct(info.shade)}%</b></div>
        <div class="selected-stat">Tareas en zona <b>${info.taskCount}</b></div>
      </div>
      ${info.brokenFence ? '<div class="alert" style="margin-top:8px"><span class="alert-icon">⚠</span><span>Cerca dañada: hay una tarea de reparación pendiente.</span></div>' : ''}
      ${info.cropReady ? '<div class="alert good" style="margin-top:8px"><span class="alert-icon">🌽</span><span>Maíz listo para cosechar. Un trabajador libre generará el forraje.</span></div>' : ''}
      <div class="selected-actions">
        ${
          isPasture
            ? `<button class="btn small good" data-action="irrigate" data-zone="${zoneId}" ${info.canIrrigate ? '' : 'disabled'} title="${esc(irrigateTitle)}">💧 Irrigar</button>
               <button class="btn small" data-action="rotate" data-zone="${zoneId}" ${info.canRotate ? '' : 'disabled'} title="${esc(rotateTitle)}">🐄 Rotar rebaño</button>`
            : ''
        }
        <button class="btn small ghost" data-action="focus-selected">Centrar</button>
      </div>
    `

    if (html !== this.lastSelectedHtml) {
      this.selectedEl.innerHTML = html
      this.lastSelectedHtml = html
    }
    this.selectedEl.hidden = false
  }

  /* ------------------------------------------------------------------ */
  /* Render del panel activo                                             */
  /* ------------------------------------------------------------------ */

  private renderPanel(): void {
    let html = ''
    switch (this.tab) {
      case 'resumen':
        html = this.panelResumen()
        break
      case 'potreros':
        html = this.panelPotreros()
        break
      case 'tareas':
        html = this.panelTareas()
        break
      case 'misiones':
        html = this.panelMisiones()
        break
      case 'personal':
        html = this.panelPersonal()
        break
      case 'insumos':
        html = this.panelInsumos()
        break
      case 'campo':
        html = this.panelCampo()
        break
      case 'equipos':
        html = this.panelEquipos()
        break
      case 'comercio':
        html = this.panelComercio()
        break
      case 'nomina':
        html = this.panelNomina()
        break
      case 'libros':
        html = this.panelLibros()
        break
      case 'registro':
        html = this.panelRegistro()
        break
    }
    if (html === this.lastPanelHtml) return
    this.lastPanelHtml = html
    const scroll = this.panelEl.scrollTop
    this.panelEl.innerHTML = html
    this.panelEl.scrollTop = scroll
  }

  private head(title: string, sub: string, pill?: string, pillClass = ''): string {
    return `<div class="panel-head">
      <div><h2>${esc(title)}</h2><p>${esc(sub)}</p></div>
      ${pill ? `<span class="head-pill ${pillClass}">${esc(pill)}</span>` : ''}
    </div>`
  }

  private decisionRows(limit = 5): string {
    const rows = this.game.decisions.slice(0, limit)
    if (!rows.length) return '<div class="empty">Todavía no se registraron decisiones.</div>'
    return `<div class="decision-list">${rows
      .map((d) => {
        const cash = d.cash > 0 ? `+${money(d.cash)}` : d.cash < 0 ? `−${money(Math.abs(d.cash))}` : money(0)
        return `<div class="decision-row ${d.kind}">
          <div class="decision-row-top"><strong>${esc(d.label)}</strong><span>D${d.day}</span></div>
          <span class="decision-row-detail">${esc(d.detail)}</span>
          <span class="decision-row-effects">Caja ${esc(cash)} · Moral ${esc(signed(d.morale))} · Riesgo ${d.risk > 0 ? 'alto' : d.risk < 0 ? 'bajo' : 'nulo'}</span>
        </div>`
      })
      .join('')}</div>`
  }

  /**
   * Libro diario con columnas Debe/Haber. Cada asiento muestra sus líneas de
   * cargo y abono para hacer visible el método de partida doble.
   */
  private journalTable(entries: FinanceEntry[], limit = 60, emptyText = 'Todavía no hay asientos registrados.'): string {
    const shown = entries.slice(-limit)
    if (!shown.length) return `<div class="empty">${esc(emptyText)}</div>`
    const rows = shown
      .map((entry) => {
        const debit = entry.lines.reduce((sum, l) => sum + l.debit, 0)
        const credit = entry.lines.reduce((sum, l) => sum + l.credit, 0)
        const lines = entry.lines
          .map(
            (line, i) => `
            <tr class="journal-line ${i === entry.lines.length - 1 ? 'last' : ''}">
              <td></td>
              <td class="journal-account"><span class="journal-arrow">↳</span>${esc(ACCOUNT_LABELS[line.account])}</td>
              <td class="num debit">${line.debit > 0 ? money(line.debit) : ''}</td>
              <td class="num credit">${line.credit > 0 ? money(line.credit) : ''}</td>
            </tr>`,
          )
          .join('')
        const cash =
          entry.amount === 0
            ? 'Sin movimiento de caja'
            : `Caja ${entry.amount > 0 ? '+' : '−'}${money(Math.abs(entry.amount))}`
        return `
          <tr class="journal-entry">
            <td class="journal-date">D${entry.day}<span>${formatClock(entry.time)}</span></td>
            <td class="journal-concept">
              <strong>#${entry.id} · ${esc(entry.concept)}</strong>
              <span>${esc(LEDGER_CATEGORY_LABELS[entry.category])} · ${esc(cash)} · Debe ${money(debit)} / Haber ${money(credit)}</span>
              ${entry.detail ? `<em>${esc(entry.detail)}</em>` : ''}
            </td>
            <td class="num"></td>
            <td class="num"></td>
          </tr>
          ${lines}`
      })
      .join('')
    return `
      <div class="ledger-table-wrap">
        <table class="ledger-table journal-table">
          <thead><tr><th>Fecha</th><th>Concepto y cuenta</th><th class="num debit">Debe</th><th class="num credit">Haber</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <p class="tiny muted" style="margin:7px 0 0">Se muestran los últimos ${Math.min(limit, entries.length)} asientos. Cada asiento cuadra: la suma del Debe iguala la del Haber.</p>
    `
  }

  private accountTable(balances: AccountBalance[]): string {
    return `
      <div class="ledger-table-wrap">
        <table class="ledger-table">
          <thead><tr><th>Cuenta</th><th class="num">Debe</th><th class="num">Haber</th><th class="num">Saldo</th></tr></thead>
          <tbody>
            ${
              balances.length
                ? balances
                    .map(
                      (b) =>
                        `<tr><td>${esc(ACCOUNT_LABELS[b.account])}</td><td class="num">${money(b.debit)}</td><td class="num">${money(b.credit)}</td><td class="num ${b.balance < 0 ? 'neg' : ''}">${money(b.balance)}</td></tr>`,
                    )
                    .join('')
                : '<tr><td colspan="4">Sin cuentas con movimiento.</td></tr>'
            }
          </tbody>
        </table>
      </div>`
  }

  private financialCards(i: FinancialIndicators): string {
    const card = (label: string, value: string, note: string, tone = ''): string =>
      `<div class="finance-item ${tone}"><span>${esc(label)}</span><b>${esc(value)}</b><small>${esc(note)}</small></div>`
    return `
      <div class="finance-grid">
        ${card('Activo total', money(i.totalAssets), `Caja ${money(i.cash)} · Inventario ${money(i.inventory)}`)}
        ${card('Pasivo total', money(i.totalLiabilities), `Cuentas por pagar y préstamos`, i.totalLiabilities > 0 ? 'warn' : 'good')}
        ${card('Patrimonio', money(i.totalEquity), 'Capital + utilidades acumuladas', i.totalEquity >= 0 ? 'good' : 'bad')}
        ${card('Capital de trabajo', money(i.workingCapital), `Activo corriente ${money(i.currentAssets)}`, i.workingCapital >= 0 ? 'good' : 'bad')}
        ${card('Liquidez corriente', ratioText(i.currentRatio), 'Activo corriente / pasivo corriente', i.currentRatio >= 1 ? 'good' : 'warn')}
        ${card('Prueba ácida', ratioText(i.acidTest), '(Caja + cobros) / pasivo corriente', i.acidTest >= 1 ? 'good' : i.acidTest >= 0.7 ? 'warn' : 'bad')}
        ${card('Endeudamiento', pct(i.debtRatio) + '%', 'Pasivo / activo total', i.debtRatio <= 0.65 ? 'good' : i.debtRatio <= 0.85 ? 'warn' : 'bad')}
        ${card('Solvencia', ratioText(i.solvency), 'Activo total / pasivo total', i.solvency >= 1.3 ? 'good' : 'warn')}
        ${card('Ingresos', money(i.revenue), 'Ingresos del ejercicio')}
        ${card('Gastos', money(i.expenses), 'Gastos, mermas y pérdidas', 'warn')}
        ${card('Resultado neto', money(i.netIncome), i.netIncome >= 0 ? 'Utilidad del ejercicio' : 'Pérdida del ejercicio', i.netIncome >= 0 ? 'good' : 'bad')}
        ${card('Margen neto', pct(i.netMargin) + '%', 'Resultado / ingresos', i.netMargin >= 0 ? 'good' : 'bad')}
        ${card('ROA', pct(i.roa) + '%', 'Resultado / activo total', i.roa >= 0 ? 'good' : 'bad')}
        ${card('ROE', pct(i.roe) + '%', 'Resultado / patrimonio', i.roe >= 0 ? 'good' : 'bad')}
        ${card('Estado', STATUS_LABEL[i.status], 'Lectura integral de los indicadores', i.status === 'solvente' ? 'good' : i.status === 'endeudada' ? 'bad' : 'warn')}
      </div>
    `
  }

  private verdictCard(verdict: AdministratorVerdict): string {
    const tone = verdict.award === 'condecoracion' ? 'good' : verdict.award === 'cheque' ? 'warn' : 'bad'
    return `
      <div class="verdict-card ${tone}">
        <div class="verdict-icon" aria-hidden="true">${esc(verdict.icon)}</div>
        <div class="verdict-copy">
          <div class="verdict-kicker">Evaluación del administrador · ${verdict.score}/100</div>
          <h3>${esc(verdict.title)}</h3>
          <p>${esc(verdict.message)}</p>
          <ul>${verdict.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>
        </div>
        <div class="verdict-amount"><span>${verdict.award === 'vale' ? 'Vale por' : 'Beneficio'}</span><b>${money(verdict.amount)}</b></div>
      </div>
    `
  }

  private closedExerciseCard(closed: ClosedExercise): string {
    const cats = closed.catastrophes
      .map(
        (c) =>
          `<li><strong>Día ${c.day}:</strong> ${esc(c.title)} · ${money(c.lossValue)} en pérdidas · ${c.animalsLost} animal(es) · ${c.tasksCreated} tarea(s) de respuesta.</li>`,
      )
      .join('')
    return `
      <details class="archive-card">
        <summary>
          <span>Ejercicio ${closed.exercise}</span>
          <strong>${money(closed.netIncome)}</strong>
          <span class="req-chip">${esc(STATUS_LABEL[closed.indicators.status])}</span>
          <span class="req-chip">${esc(closed.verdict.icon)} ${esc(closed.verdict.title)}</span>
        </summary>
        <div class="archive-body">
          <div class="kpi-grid">
            <div class="kpi"><span class="kpi-label">Ingresos</span><span class="kpi-value">${money(closed.revenue)}</span></div>
            <div class="kpi"><span class="kpi-label">Gastos</span><span class="kpi-value">${money(closed.expenses)}</span></div>
            <div class="kpi ${closed.netIncome >= 0 ? 'good' : 'bad'}"><span class="kpi-label">Resultado</span><span class="kpi-value">${money(closed.netIncome)}</span></div>
            <div class="kpi ${closed.indicators.acidTest >= 1 ? 'good' : 'warn'}"><span class="kpi-label">Prueba ácida</span><span class="kpi-value">${ratioText(closed.indicators.acidTest)}</span></div>
            <div class="kpi"><span class="kpi-label">Deuda / activo</span><span class="kpi-value">${pct(closed.indicators.debtRatio)}%</span></div>
            <div class="kpi"><span class="kpi-label">Catástrofes</span><span class="kpi-value">${closed.catastrophes.length}</span></div>
          </div>
          ${this.verdictCard(closed.verdict)}
          ${this.financialCards(closed.indicators)}
          <div class="card-title" style="margin-top:12px">Estado de resultados y balance</div>
          ${this.accountTable(closed.balances)}
          ${
            cats
              ? `<div class="card-title" style="margin-top:12px">Catástrofes del ejercicio</div><ul class="report-notes">${cats}</ul>`
              : '<p class="tiny muted" style="margin-top:10px">Este ejercicio terminó sin catástrofes.</p>'
          }
          <div class="card-title" style="margin-top:12px">Libro diario archivado</div>
          ${this.journalTable(closed.entries, 40, 'No hay asientos archivados.')}
        </div>
      </details>
    `
  }

  private panelResumen(): string {
    const g = this.game
    const cows = g.cows().length
    const broken = g.equipment.brokenList().length
    const avg = g.avgMorale()
    const expiring = this.expiringItems()
    const day = g.day
    const progress = clamp01(day / FISCAL_DAYS) * 100
    const campaignProgress =
      ((g.closedExercises.length + clamp01((day - 1) / FISCAL_DAYS)) / Math.max(1, g.totalExercises)) * 100
    const snapshot = g.financialSnapshot()
    const indicators = snapshot.indicators
    const catastrophe = g.nextCatastropheKind && g.nextCatastropheDay > 0
      ? `Riesgo de catástrofe programada: día ${g.nextCatastropheDay}`
      : 'Sin catástrofe programada en este ejercicio'
    const alerts = this.buildAlerts(expiring)

    const objective = (ok: boolean, text: string, critical = false): string =>
      `<li class="${ok ? 'done' : critical ? 'miss' : ''}"><span class="check">${ok ? '✓' : critical ? '!' : '·'}</span><span>${text}</span></li>`

    const meetingOk = g.day - g.lastMeetingDay >= 3 && g.finance.cash >= 60
    const trainingOk = g.day - g.lastTrainingDay >= 4 && g.finance.cash >= 140
    const meetingNote = g.day - g.lastMeetingDay >= 3 ? '$60 · +8 moral' : `Disponible el día ${g.lastMeetingDay + 3}`
    const trainingNote = g.day - g.lastTrainingDay >= 4 ? '$140 · +5 habilidad' : `Disponible el día ${g.lastTrainingDay + 4}`

    return `
      ${this.head('Resumen de gestión', `Ejercicio ${g.exercise}/${g.totalExercises} · Día ${day} de ${FISCAL_DAYS} · ${g.seasonLabel}`, g.payrollDue ? 'Nómina pendiente' : 'Al día', g.payrollDue ? 'danger' : '')}

      <div class="kpi-grid">
        <div class="kpi ${g.finance.cash < 0 ? 'bad' : 'good'}">
          <span class="kpi-label">Caja</span>
          <span class="kpi-value">${money(g.finance.cash)}</span>
          <span class="kpi-sub">Neto hoy ${money(g.finance.incomeToday - g.finance.expenseToday)}</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Leche hoy</span>
          <span class="kpi-value">${g.milkToday.toFixed(1)} L</span>
          <span class="kpi-sub">${money(g.market.milkPrice)}/L</span>
        </div>
        <div class="kpi ${g.pendingTasks > 7 ? 'warn' : ''}">
          <span class="kpi-label">Tareas</span>
          <span class="kpi-value">${g.pendingTasks}</span>
          <span class="kpi-sub">${g.tasksDoneToday} hechas hoy</span>
        </div>
        <div class="kpi ${avg < 45 ? 'bad' : avg >= 65 ? 'good' : ''}">
          <span class="kpi-label">Moral</span>
          <span class="kpi-value">${avg.toFixed(0)}</span>
          <span class="kpi-sub">${g.workers.length} personas</span>
        </div>
        <div class="kpi ${g.incidentsToday > 0 ? 'warn' : ''}">
          <span class="kpi-label">Incidentes</span>
          <span class="kpi-value">${g.incidentsToday}</span>
          <span class="kpi-sub">${g.stats.incidents} en la partida · ${g.stats.catastrophes} catástrofe(s)</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Inventario</span>
          <span class="kpi-value">${money(g.inventory.value())}</span>
          <span class="kpi-sub">${expiring.length} lote(s) por vencer</span>
        </div>
      </div>

      <section class="card">
        <div class="card-title">Progreso del ejercicio fiscal <span class="mini">${day}/${FISCAL_DAYS} días</span></div>
        <div class="progress-row"><span>Cerrar el ejercicio ${g.exercise} con la UPA en pie</span><strong>${pct(progress / 100)}%</strong></div>
        <div class="meter gold"><span style="width:${progress}%"></span></div>
        <div class="progress-row" style="margin-top:7px"><span>Partida completa (${g.closedExercises.length}/${g.totalExercises} ejercicios cerrados)</span><strong>${pct(campaignProgress / 100)}%</strong></div>
        <div class="meter blue"><span style="width:${campaignProgress}%"></span></div>
        <p class="tiny muted" style="margin:7px 0 0">${esc(catastrophe)}. El libro se cierra y se evalúa automáticamente al llegar al día ${FISCAL_DAYS}.</p>
      </section>

      <section class="card">
        <div class="card-title">Radiografía financiera <span class="mini">en vivo</span></div>
        <div class="kpi-grid">
          <div class="kpi ${indicators.acidTest >= 1 ? 'good' : indicators.acidTest < 0.7 ? 'bad' : 'warn'}">
            <span class="kpi-label">Prueba ácida</span>
            <span class="kpi-value">${ratioText(indicators.acidTest)}</span>
            <span class="kpi-sub">Sin contar inventario</span>
          </div>
          <div class="kpi ${indicators.workingCapital >= 0 ? 'good' : 'bad'}">
            <span class="kpi-label">Capital de trabajo</span>
            <span class="kpi-value">${money(indicators.workingCapital)}</span>
            <span class="kpi-sub">Corriente ${ratioText(indicators.currentRatio)}</span>
          </div>
          <div class="kpi ${indicators.status === 'solvente' ? 'good' : indicators.status === 'endeudada' ? 'bad' : 'warn'}">
            <span class="kpi-label">Situación</span>
            <span class="kpi-value">${STATUS_LABEL[indicators.status]}</span>
            <span class="kpi-sub">Deuda ${pct(indicators.debtRatio)}% · Solvencia ${ratioText(indicators.solvency)}</span>
          </div>
        </div>
      </section>

      <section class="card">
        <div class="card-title">Objetivos de gestión</div>
        <ul class="checklist">
          ${objective(g.exercise >= g.totalExercises && g.over && (this.lastReport?.victory ?? false), `Completar ${g.totalExercises} ejercicios de ${FISCAL_DAYS} días`)}
          ${objective(!g.payrollDue, 'Mantener la nómina al día', g.payrollDue)}
          ${objective(g.finance.cash >= 0, 'Conservar la caja en positivo', g.finance.cash < 0)}
          ${objective(cows >= 10, `Rebaño bovino de al menos 10 cabezas (${cows})`)}
          ${objective(broken === 0, 'Equipos operativos al cierre', broken > 0)}
          ${objective(avg >= 50, `Moral promedio de 50 o más (${avg.toFixed(0)})`)}
        </ul>
      </section>

      <section class="card">
        <div class="card-title">Alertas y prioridades</div>
        <div class="list">${alerts}</div>
      </section>

      <section class="card">
        <div class="card-title">Entorno y comunidad <span class="mini">saber campesino</span></div>
        <div class="progress-row"><span>Maleza promedio</span><strong>${pct(g.weedPressure)}%</strong></div>
        <div class="meter thin ${meterClass(g.weedPressure, true)}"><span style="width:${pct(g.weedPressure)}%"></span></div>
        <div class="progress-row" style="margin-top:7px"><span>Riesgo de serpientes</span><strong>${pct(g.snakeRisk)}%</strong></div>
        <div class="meter thin ${meterClass(g.snakeRisk, true)}"><span style="width:${pct(g.snakeRisk)}%"></span></div>
        <div class="progress-row" style="margin-top:7px"><span>Relación vecinal</span><strong>${g.neighborRelation.toFixed(0)} / 100</strong></div>
        <div class="meter thin blue"><span style="width:${pct(g.neighborRelation / 100)}%"></span></div>
        <p class="tiny muted" style="margin:7px 0 0">Bono de precios ${(g.relationBonus * 100).toFixed(0)}% · ${g.stats.relationGifts} regalo(s) · ${g.stats.relationDonations} apoyo(s).</p>
        <div class="btn-row" style="margin-top:7px">
          <button class="btn small ghost" data-action="go-tab" data-tab="campo">Ver campo</button>
          <button class="btn small ghost" data-action="go-tab" data-tab="comercio">Comercio y crédito</button>
        </div>
      </section>

      <section class="card">
        <div class="card-title">Misiones y amenazas <span class="mini">plazos en días</span></div>
        ${
          this.game.activeMissions().length || this.game.activeDangers().length
            ? `<div class="list">
                ${this.game
                  .activeMissions()
                  .slice(0, 3)
                  .map(
                    (m) => `<div class="progress-row"><span>${esc(m.title)}</span><strong>${m.deadlineDay - g.day}d · ${Math.round((m.progress / Math.max(1, m.target)) * 100)}%</strong></div>`,
                  )
                  .join('')}
                ${this.game
                  .activeDangers()
                  .map(
                    (d) => `<div class="alert" style="padding:6px 8px"><span class="alert-icon">⚠</span><span>${esc(d.title)} · vence D${d.deadlineDay} · ${esc(qualificationLabel(d.required))}</span></div>`,
                  )
                  .join('')}
              </div>`
            : '<div class="empty">Sin misiones activas por ahora.</div>'
        }
        <button class="btn small ghost wide" data-action="go-tab" data-tab="misiones" style="margin-top:7px">Abrir Misiones</button>
      </section>

      <section class="card">
        <div class="card-title">Decisiones recientes <span class="mini">últimas 5</span></div>
        ${this.decisionRows(5)}
      </section>

      <section class="card">
        <div class="card-title">Decisiones rápidas</div>
        <div class="btn-row">
          <button class="btn small" data-action="meeting" ${meetingOk ? '' : 'disabled'} title="${esc(meetingNote)}">👥 Reunión</button>
          <button class="btn small" data-action="training" ${trainingOk ? '' : 'disabled'} title="${esc(trainingNote)}">🎓 Capacitar</button>
          <button class="btn small ${g.payrollDue ? 'primary' : ''}" data-action="pay-payroll" ${g.payrollDue ? '' : 'disabled'}>💵 Pagar nómina</button>
          <button class="btn small ghost" data-action="go-tab" data-tab="tareas">Ver tareas</button>
        </div>
        <p class="tiny muted" style="margin:7px 0 0">Reunión: +8 moral · Capacitación: +5 habilidad al trabajador con menor destreza.</p>
      </section>

      <section class="card">
        <div class="card-title">Clima y mercado</div>
        <div class="progress-row"><span>Clima actual</span><strong>${WEATHER_ICON[g.weather.kind]} ${WEATHER_LABEL[g.weather.kind]} · ${g.weather.temp.toFixed(0)} °C</strong></div>
        <div class="progress-row"><span>Pronóstico</span><strong>${WEATHER_ICON[g.weather.forecast]} ${WEATHER_LABEL[g.weather.forecast]}</strong></div>
        <div class="progress-row"><span>Lluvia</span><strong>${pct(g.weather.rain)}%</strong></div>
        <div class="progress-row"><span>Precio de leche</span><strong>${money(g.market.milkPrice)}/L</strong></div>
        <div class="progress-row"><span>Precio de huevos</span><strong>${money(g.market.eggPrice)}/u</strong></div>
        <div class="progress-row"><span>Insumos</span><strong>${g.market.feedPriceMod >= 1 ? '+' : ''}${((g.market.feedPriceMod - 1) * 100).toFixed(0)}%</strong></div>
        <div class="progress-row"><span>Días especiales</span><strong>${g.droughtDays > 0 ? `Sequía ${g.droughtDays}d` : g.floodDays > 0 ? `Inundación ${g.floodDays}d` : 'Ninguno'}</strong></div>
      </section>
    `
  }

  private buildAlerts(expiring: Array<{ def: (typeof ITEMS)[ItemId]; days: number }>): string {
    const g = this.game
    const out: string[] = []
    const fire = g.map.fire.some((v) => v > 0)
    if (fire) out.push('<div class="alert"><span class="alert-icon">🔥</span><span>Incendio activo: controla el fuego antes de que consuma el pasto.</span></div>')
    if (g.payrollDue) out.push('<div class="alert"><span class="alert-icon">💵</span><span>Nómina vencida: paga para evitar la caída de moral y renuncias.</span></div>')
    const broken = g.equipment.brokenList()
    if (broken.length) out.push(`<div class="alert"><span class="alert-icon">🛠️</span><span>Equipos averiados: ${broken.map((e) => esc(e.name)).join(', ')}.</span></div>`)
    const sick = g.animals.filter((a) => a.sick)
    if (sick.length) out.push(`<div class="alert"><span class="alert-icon">🩺</span><span>${sick.length} animal(es) enfermo(s): ${sick.slice(0, 3).map((a) => esc(a.name)).join(', ')}.</span></div>`)
    if (g.droughtDays > 0) out.push(`<div class="alert warn"><span class="alert-icon">☀️</span><span>Sequía por ${g.droughtDays} día(s): prioriza agua y forraje de reserva.</span></div>`)
    if (g.floodDays > 0) out.push(`<div class="alert warn"><span class="alert-icon">🌊</span><span>Inundación por ${g.floodDays} día(s): evita el pastoreo en zonas anegadas.</span></div>`)
    if (expiring.length) out.push(`<div class="alert warn"><span class="alert-icon">⏳</span><span>Vencen pronto: ${expiring.map((e) => `${esc(e.def.name)} (${e.days}d)`).join(', ')}.</span></div>`)
    if (g.avgMorale() < 42 && g.workers.length) out.push('<div class="alert warn"><span class="alert-icon">🙁</span><span>Moral baja: convoca una reunión o paga la nómina.</span></div>')
    if (g.pendingTasks >= 8) out.push(`<div class="alert warn"><span class="alert-icon">📋</span><span>Cola de trabajo alta (${g.pendingTasks} tareas): prioriza lo urgente y libera personal.</span></div>`)
    const feed = g.inventory.total('concentrado') + g.inventory.total('heno')
    if (feed < 60) out.push('<div class="alert warn"><span class="alert-icon">🌾</span><span>Reserva de alimento baja: compra concentrado o heno antes del próximo cierre.</span></div>')
    const pantry = g.inventory.total('verdura') + g.inventory.total('pescado')
    if (pantry < 4) out.push(`<div class="alert warn"><span class="alert-icon">🥬</span><span>Despensa del personal baja (${pantry.toFixed(0)} ración/es): compra verdura o pescado, o cada comida costará ${money(9)}.</span></div>`)
    const exhausted = g.workers.filter((w) => w.energy <= 14 || w.state === 'descansando')
    if (exhausted.length) out.push(`<div class="alert warn"><span class="alert-icon">😴</span><span>${exhausted.length} trabajador(es) agotado(s) o descansando: ${exhausted.slice(0, 3).map((w) => esc(w.name)).join(', ')}.</span></div>`)
    const starving = g.workers.filter((w) => w.hunger >= 88)
    if (starving.length) out.push(`<div class="alert"><span class="alert-icon">🍲</span><span>${starving.length} trabajador(es) con hambre extrema: no rendirán hasta comer. Usa Comer en Personal.</span></div>`)
    const scarce = (['medicamento', 'vacuna', 'combustible', 'herbicida'] as ItemId[]).filter((item) => g.inventory.total(item) < 1)
    if (scarce.length) out.push(`<div class="alert warn"><span class="alert-icon">📦</span><span>Insumos agotados: ${scarce.map((item) => esc(ITEMS[item].name)).join(', ')}. Revisa la pestaña Insumos.</span></div>`)
    if (g.snakeRisk > 0.2) out.push(`<div class="alert warn"><span class="alert-icon">🐍</span><span>Riesgo de serpientes ${pct(g.snakeRisk)}%: desmaleza o investiga las matas densas.</span></div>`)
    for (const danger of g.activeDangers()) {
      out.push(`<div class="alert"><span class="alert-icon">⚠</span><span>${esc(danger.title)} vence el D${danger.deadlineDay}: necesitas ${esc(qualificationLabel(danger.required))}.</span></div>`)
    }
    if (g.neighborRelation < 30) out.push('<div class="alert warn"><span class="alert-icon">🤝</span><span>Relación vecinal baja: apoya al vecindario para mejorar precios y crédito.</span></div>')
    if (!out.length) out.push('<div class="alert good"><span class="alert-icon">✓</span><span>Sin alertas críticas. Aprovecha para planificar el pastoreo y el mantenimiento.</span></div>')
    return out.join('')
  }

  private panelPotreros(): string {
    const g = this.game
    const m = g.map
    const pump = g.equipment.operational('bomba')
    const fuel = g.inventory.total('combustible')
    const cash = g.finance.cash
    const cowsElsewhere = g.cows().some((a) => a.rotateTo < 0)

    const zones = [...m.zones].sort((a, b) => {
      const rank = (kind: string): number => (kind === 'pasture' ? 0 : kind === 'crop' ? 1 : kind === 'pen' ? 2 : kind === 'yard' ? 3 : 4)
      return rank(a.kind) - rank(b.kind) || a.id - b.id
    })

    let cards = ''
    for (const z of zones) {
      if (z.kind === 'road') continue
      const st = m.zoneStats(z.id)
      const animals = g.animalsInZone(z.id)
      const cows = animals.filter((a) => a.kind === 'vaca').length
      const pigs = animals.filter((a) => a.kind === 'cerdo').length
      const hens = animals.filter((a) => a.kind === 'gallina').length
      const animalText = [cows ? `${cows} vacas` : '', pigs ? `${pigs} cerdos` : '', hens ? `${hens} gallinas` : ''].filter(Boolean).join(' · ') || 'Sin animales'
      const canIrrigate = z.kind === 'pasture' && pump && fuel >= 12 && cash >= 6
      const canRotate = z.kind === 'pasture' && cowsElsewhere
      const irrigateWhy = !pump ? 'Bomba averiada' : fuel < 12 ? 'Faltan 12 L de combustible' : cash < 6 ? 'Caja insuficiente' : 'Aplica agua al potrero'

      let status = ''
      if (z.kind === 'pasture') {
        if (st.biomass < 0.25) status = '⚠ Pasto agotado: rota el rebaño o riega para favorecer el rebrote.'
        else if (st.moisture < 0.24) status = '⚠ Suelo seco: el crecimiento está limitado.'
        else if (st.weeds > 0.5) status = '⚠ Maleza alta: compite con el pasto y atrae fauna.'
        else if (st.mud > 0.55) status = '⚠ Lodazal: el ganado se estresa y el trabajo se frena.'
        else status = '✓ Condición adecuada para el pastoreo.'
      } else if (z.kind === 'crop') {
        status = st.biomass > 0.95 ? '🌽 Maíz listo: se generará tarea de cosecha.' : '🌱 Cultivo en crecimiento.'
      } else if (z.kind === 'pen') {
        status = '🐖 Corral porcino: mantén sombra, agua y lodo para regular el estrés.'
      } else {
        status = '🏠 Patio de maniobras: revisa equipos y tareas de mantenimiento.'
      }

      cards += `
        <article class="zone-card">
          <div class="zone-top"><strong>${esc(z.name)}</strong><span>${esc(animalText)}</span></div>
          <div class="zone-bars">
            ${bar(z.kind === 'crop' ? 'Cultivo' : 'Pasto', st.biomass, meterClass(st.biomass))}
            ${bar('Humedad', st.moisture, st.moisture < 0.25 ? 'red' : 'blue')}
            ${bar('Maleza', st.weeds, meterClass(st.weeds, true))}
            ${bar('Lodo', st.mud, meterClass(st.mud, true))}
            ${bar('Sombra', st.shade, 'purple')}
          </div>
          <div class="zone-note">${esc(status)}${z.kind === 'pasture' && st.weeds > 0.55 ? ` · Riesgo local de serpientes ${pct(g.snakeRisk)}%` : ''}</div>
          <div class="zone-actions">
            ${
              z.kind === 'pasture'
                ? `<button class="btn small good" data-action="irrigate" data-zone="${z.id}" ${canIrrigate ? '' : 'disabled'} title="${esc(irrigateWhy)}">💧 Irrigar</button>
                   <button class="btn small" data-action="rotate" data-zone="${z.id}" ${canRotate ? '' : 'disabled'} title="${canRotate ? 'Trasladar el rebaño a este potrero' : 'El rebaño ya está aquí'}">🐄 Rotar</button>`
                : ''
            }
            <button class="btn small ghost" data-action="focus-zone" data-zone="${z.id}">Ubicar</button>
          </div>
        </article>`
    }

    return `
      ${this.head('Potreros y recursos', 'Pastoreo rotativo, agua y sanidad del suelo', `${g.cows().length} vacas`)}
      <section class="card tight">
        <div class="card-title">Indicadores ambientales</div>
        <div class="progress-row"><span>Maleza promedio</span><strong>${pct(g.weedPressure)}%</strong></div>
        <div class="meter thin ${meterClass(g.weedPressure, true)}"><span style="width:${pct(g.weedPressure)}%"></span></div>
        <div class="progress-row" style="margin-top:6px"><span>Riesgo de serpientes</span><strong>${pct(g.snakeRisk)}%</strong></div>
        <div class="meter thin ${meterClass(g.snakeRisk, true)}"><span style="width:${pct(g.snakeRisk)}%"></span></div>
        <p class="tiny muted" style="margin:6px 0 0">La maleza por encima de 55% atrae fauna; identificar plantas repelentes la reduce.</p>
        <button class="btn small ghost" data-action="go-tab" data-tab="campo" style="margin-top:6px">Revisar campo y plantas</button>
      </section>
      ${g
        .activeDangers()
        .filter((d) => d.kind === 'serpiente')
        .map(
          (d) => `<div class="alert" style="margin-bottom:10px"><span class="alert-icon">🐍</span><span>${esc(d.title)}: ${esc(d.detail)} Vence D${d.deadlineDay}.</span></div>`,
        )
        .join('')}
      <div class="alert good" style="margin-bottom:10px"><span class="alert-icon">♻️</span><span>Rota el rebaño antes de que el pasto baje de 30%: el potrero descansado recupera biomasa. Riega solo si la humedad es baja y hay bomba, combustible y caja.</span></div>
      <div class="list">${cards}</div>
    `
  }

  private panelTareas(): string {
    const g = this.game
    const tasks = [...g.tasks].sort((a, b) => a.priority - b.priority || a.createdAt - b.createdAt)

    const cards = tasks
      .map((task) => {
        const worker = g.workers.find((w) => w.id === task.workerId)
        const unassigned = task.workerId === null || !worker
        const workerNote = worker ? `<span class="who">${esc(worker.name)}</span>` : '<span class="unassigned">Sin asignar</span>'
        const progress = task.work > 0 ? clamp01(task.done / task.work) * 100 : 0
        const zone = g.zoneName(task.zoneId)
        const need = g.taskRequirement(task)
        const tool = g.taskTool(task)
        const ready = g.workers.filter((w) => g.canWorkerDo(w, task)).length
        const chance = worker ? Math.round(g.taskSuccessChance(worker, task) * 100) : null
        const eligible = unassigned
          ? g.workers
              .filter((w) => g.canWorkerDo(w, task))
              .map((w) => ({ worker: w, chance: Math.round(g.taskSuccessChance(w, task) * 100) }))
              .sort((a, b) => b.chance - a.chance)
              .slice(0, 3)
          : []
        const gearMissing = worker ? g.weatherGearMissing(worker) : null
        const dueText = task.dueDay ? `Vence D${task.dueDay}${task.dueDay <= g.day ? ' · urgente' : ''}` : 'Sin plazo'
        return `
          <article class="task-card p${task.priority}">
            <div class="task-top">
              <span class="prio-chip p${task.priority}">${PRIORITY_LABEL[task.priority]}</span>
              <strong>${esc(task.title)}</strong>
            </div>
            <div class="task-meta">
              <span>${esc(zone)}</span>
              <span>${workerNote}</span>
              <span class="${task.dueDay && task.dueDay <= g.day ? 'due-text' : ''}">${esc(dueText)}</span>
              ${task.cost > 0 ? `<span>Costo ${money(task.cost)}</span>` : ''}
            </div>
            <div class="task-reqs">
              <span class="req-chip ${need && !g.hasQualification(need) ? 'warn' : ''}">Cualificación: ${esc(qualificationLabel(need))}</span>
              <span class="req-chip ${tool ? '' : 'muted'}">Herramienta: ${esc(toolKindLabel(tool))}</span>
              <span class="req-chip ${unassigned ? (ready > 0 ? 'ok' : 'warn') : 'ok'}">${unassigned ? `${ready} libre(s) apto(s)` : 'Asignada'}</span>
              ${chance !== null ? `<span class="req-chip ${chance >= 70 ? 'ok' : chance >= 45 ? '' : 'warn'}">Éxito estimado ${chance}%</span>` : ''}
              ${gearMissing ? `<span class="req-chip warn">Falta ${esc(gearMissing)}</span>` : ''}
            </div>
            <div class="task-progress">
              <div class="meter thin ${task.priority === 0 ? 'red' : task.priority === 1 ? 'gold' : 'blue'}"><span style="width:${progress}%"></span></div>
              <b>${Math.round(progress)}%</b>
            </div>
            <div class="task-actions">
              ${unassigned ? `<button class="btn small good" data-action="assign-task" data-id="${task.id}" ${ready === 0 ? 'disabled title="No hay personal apto; revisa cualificación, energía y herramientas"' : ''}>Asignar mejor</button>` : ''}
              ${eligible.length ? '<span class="pick-label">Elige:</span>' : ''}
              ${eligible
                .map(
                  ({ worker: candidate, chance: c }) =>
                    `<button class="btn small ghost" data-action="assign-worker" data-id="${task.id}" data-worker="${candidate.id}" title="${esc(`${candidate.name} · habilidad ${(candidate.skill * 100).toFixed(0)}% · éxito ${c}%`)}">${esc(candidate.name.split(' ')[0])} · ${c}%</button>`,
                )
                .join('')}
              <button class="btn small ghost" data-action="cycle-priority" data-id="${task.id}" title="Cambiar prioridad">Prio: ${PRIORITY_LABEL[task.priority]}</button>
              <button class="btn small ghost" data-action="focus-task" data-id="${task.id}">Ubicar</button>
            </div>
          </article>`
      })
      .join('')

    return `
      ${this.head('Cola de trabajo', 'Prioriza, asigna y verifica el avance', `${tasks.length} pendientes`)}
      <div class="switch-row">
        <label class="switch-label"><input type="checkbox" data-toggle="auto-assign" ${g.autoAssign ? 'checked' : ''} /> Asignación automática</label>
        <span class="switch-note">Los trabajadores libres toman tareas por prioridad</span>
      </div>
      ${
        tasks.length
          ? `<div class="task-list">${cards}</div>`
          : '<div class="empty"><span class="empty-icon">✅</span>No hay tareas pendientes.<br />Aprovecha para mantener equipos y revisar potreros.</div>'
      }
    `
  }

  private panelMisiones(): string {
    const g = this.game
    const order = { activa: 0, cumplida: 1, fallida: 2 }
    const missions = [...g.missions].sort(
      (a, b) => order[a.status] - order[b.status] || a.deadlineDay - b.deadlineDay,
    )
    const missionCards = missions
      .map((m) => {
        const progress = clamp01(m.progress / Math.max(1, m.target))
        const days = m.deadlineDay - g.day
        const status =
          m.status === 'activa'
            ? `<span class="status ok">Activa · ${days}d</span>`
            : m.status === 'cumplida'
              ? '<span class="status ok">Cumplida</span>'
              : '<span class="status bad">Fallida</span>'
        const urgent = m.status === 'activa' && days <= 1
        return `
          <article class="mission-card ${m.status}">
            <div class="mission-top">
              <div><strong>${esc(m.title)}</strong><span>${esc(m.source === 'plan' ? 'Plan de la finca' : 'Evento')} · ${esc(MISSION_METRIC_LABEL[m.metric])}</span></div>
              ${status}
            </div>
            <p>${esc(m.detail)}</p>
            <div class="progress-row"><span>${m.progress.toFixed(0)} / ${m.target}</span><strong>${pct(progress)}%</strong></div>
            <div class="meter thin ${urgent ? 'red' : m.status === 'fallida' ? 'red' : 'gold'}"><span style="width:${pct(progress)}%"></span></div>
            <div class="mission-foot"><span>Recompensa ${money(m.reward)}</span><span>Penalidad ${money(m.penalty)}</span><span>Vence D${m.deadlineDay}</span></div>
          </article>`
      })
      .join('')

    const dangerCards = g.dangers
      .slice()
      .sort((a, b) => (a.status === b.status ? a.deadlineDay - b.deadlineDay : a.status === 'activo' ? -1 : 1))
      .map((d) => {
        const days = d.deadlineDay - g.day
        const hired = g.candidates.some((c) => c.qualification === d.required)
        return `
          <article class="mission-card danger ${d.status}">
            <div class="mission-top">
              <div><strong>${esc(d.title)}</strong><span>${esc(qualificationLabel(d.required))} · vence D${d.deadlineDay}</span></div>
              <span class="status ${d.status === 'activo' ? 'bad' : 'ok'}">${d.status === 'activo' ? `${days}d` : d.status}</span>
            </div>
            <p>${esc(d.detail)}</p>
            <div class="mission-foot"><span>+${money(d.reward)}</span><span>−${money(d.penalty)}</span><span>${hired ? 'Especialista disponible' : 'Sin oferta activa'}</span></div>
            ${d.status === 'activo' ? `<div class="btn-row" style="margin-top:7px"><button class="btn small ghost" data-action="focus-danger" data-id="${d.id}">Ubicar</button><button class="btn small ghost" data-action="go-tab" data-tab="personal">Personal</button></div>` : ''}
          </article>`
      })
      .join('')

    const activas = g.activeMissions().length
    const amenazas = g.activeDangers().length
    return `
      ${this.head('Misiones y amenazas', 'Compromisos con plazo, recompensa y consecuencia', `${activas + amenazas} activas`, amenazas ? 'danger' : '')}
      <div class="alert ${amenazas ? '' : 'good'}" style="margin-bottom:10px">
        <span class="alert-icon">${amenazas ? '⚠' : '✓'}</span>
        <span>${amenazas ? 'Las amenazas requieren un especialista concreto; la oferta de contratación aparece cuando el peligro surge.' : 'Sin amenazas activas. Las misiones se renuevan cada pocos días y suman ingresos o penalidades según el plazo.'}</span>
      </div>
      <section class="card tight">
        <div class="card-title">Resumen de misiones <span class="mini">${g.stats.missionsDone} cumplidas · ${g.stats.missionsFailed} fallidas</span></div>
        <div class="progress-row"><span>Amenazas resueltas</span><strong>${g.stats.dangersResolved}</strong></div>
        <div class="progress-row"><span>Amenazas fallidas</span><strong>${g.stats.dangersFailed}</strong></div>
        <div class="progress-row"><span>Ingreso por misiones</span><strong style="color:var(--green)">+${money(g.stats.missionReward)}</strong></div>
        <div class="progress-row"><span>Penalidades</span><strong style="color:var(--red)">−${money(g.stats.missionPenalty)}</strong></div>
      </section>
      <section class="card"><div class="card-title">Misiones <span class="mini">más recientes primero</span></div><div class="list">${missionCards || '<div class="empty">No hay misiones registradas.</div>'}</div></section>
      <section class="card"><div class="card-title">Amenazas con plazo</div><div class="list">${dangerCards || '<div class="empty">El perímetro está tranquilo.</div>'}</div></section>
    `
  }

  private panelPersonal(): string {
    const g = this.game
    const canDismiss = g.workers.length > 1
    const canTrain = !g.workers.some((w) => w.learning) && g.day - g.lastTrainingDay >= 2

    const workerCards = g.workers
      .map((w) => {
        const initials = w.name
          .split(' ')
          .slice(0, 2)
          .map((p) => p[0])
          .join('')
        const tool = g.toolForWorker(w)
        const gear = g.gearForWorker(w)
        const missing = g.weatherGearMissing(w)
        const readiness = g.workerReadiness(w)
        const energy = clamp01(w.energy / 100)
        const hunger = clamp01(w.hunger / 100)
        const learning = w.learning
        const days = learning ? trainingDays(learning.specialty) : 0
        const progress = learning ? clamp01((g.day - (learning.endsDay - days)) / Math.max(1, days)) : 0
        const trainingButtons = TRAINABLE_SPECIALTIES.map((specialty) => {
          const info = QUALIFICATION_INFO[specialty]
          const cost = trainingCost(specialty)
          const disabled = !canTrain || g.finance.cash < cost
          return `<button class="btn small ghost" data-action="train-specialty" data-id="${w.id}" data-specialty="${specialty}" ${disabled ? 'disabled' : ''} title="${esc(`${info.label} · ${trainingDays(specialty)} días · ${money(cost)}`)}">${esc(info.short)} ${money(cost)}</button>`
        }).join('')

        return `
          <article class="worker-card personal">
            <div class="avatar" style="background:${esc(w.color)}">${esc(initials)}</div>
            <div class="worker-main">
              <div class="worker-top"><strong>${esc(w.name)}</strong><span>${money(w.salary)} / quincena</span></div>
              <div class="worker-role">${esc(w.role)} · ${esc(WORKER_STATE[w.state])} · ${esc(qualificationLabel(w.qualification))}</div>
              <div class="worker-stats">
                <div class="worker-stat">Habilidad <b>${(w.skill * 100).toFixed(0)}%</b></div>
                <div class="worker-stat">Tarea <b>${w.taskId === null ? 'ninguna' : 'asignada'}</b></div>
                <div class="worker-stat">Herramienta <b>${esc(toolKindLabel(tool?.kind))}</b></div>
                <div class="worker-stat">Protección <b>${esc(toolKindLabel(gear?.kind))}</b></div>
              </div>
              <div class="morale-line">
                <div class="meter thin ${w.morale < 30 ? 'red' : w.morale < 50 ? 'gold' : ''}"><span style="width:${pct(w.morale / 100)}%"></span></div>
                <span>${w.morale.toFixed(0)}</span>
              </div>
              <div class="stress-grid">
                <span>Energía ${pct(energy)}%</span>
                <div class="meter thin ${meterClass(energy)}"><span style="width:${pct(energy)}%"></span></div>
                <span>Hambre ${pct(hunger)}%</span>
                <div class="meter thin ${meterClass(hunger, true)}"><span style="width:${pct(hunger)}%"></span></div>
              </div>
              ${readiness ? `<div class="alert warn" style="padding:5px 7px;margin-top:5px"><span class="alert-icon">⚠</span><span>${esc(readiness.charAt(0).toUpperCase() + readiness.slice(1))}.</span></div>` : ''}
              <div class="stress-grid">
                <span>Calor ${pct(w.heatStress / 100)}%</span>
                <div class="meter thin ${meterClass(w.heatStress / 100, true)}"><span style="width:${pct(w.heatStress / 100)}%"></span></div>
                <span>Lluvia ${pct(w.rainFatigue / 100)}%</span>
                <div class="meter thin ${meterClass(w.rainFatigue / 100, true)}"><span style="width:${pct(w.rainFatigue / 100)}%"></span></div>
              </div>
              ${missing ? `<div class="alert warn" style="padding:5px 7px;margin-top:5px"><span class="alert-icon">⚠</span><span>Falta ${esc(missing)} con este clima.</span></div>` : ''}
              ${learning ? `<div class="learning-note">Estudiando ${esc(QUALIFICATION_INFO[learning.specialty].label)} hasta D${learning.endsDay} · ${pct(progress)}%<div class="meter thin blue" style="margin-top:3px"><span style="width:${pct(progress)}%"></span></div></div>` : ''}
              <div class="worker-note">${esc(w.note)}</div>
              <div class="btn-row" style="margin-top:6px">
                <button class="btn small good" data-action="feed-worker" data-id="${w.id}" title="Consume 1 verdura o 1 pescado; si no hay, cuesta ${money(9)}">Comer</button>
                <button class="btn small ghost" data-action="rest-worker" data-id="${w.id}" ${!learning && w.state !== 'descansando' ? '' : 'disabled'}>${w.state === 'descansando' ? 'Descansando' : 'Descansar'}</button>
                <button class="btn small danger" data-action="dismiss-worker" data-id="${w.id}" ${canDismiss ? '' : 'disabled title="Debe quedar al menos un trabajador"'}>Dar de baja</button>
                ${w.qualification === 'peon' && !learning ? trainingButtons : ''}
              </div>
            </div>
          </article>`
      })
      .join('')

    const candidates = g.candidates
      .map((c) => {
        const info = QUALIFICATION_INFO[c.qualification]
        const disabled = g.finance.cash < c.hireCost || g.workers.length >= MAX_WORKERS
        return `
          <article class="candidate-card">
            <div class="candidate-top"><strong>${esc(c.name)}</strong><span>${money(c.hireCost)}</span></div>
            <span class="candidate-role">${esc(c.role)} · ${esc(info.label)}</span>
            <div class="candidate-meta"><span>Habilidad ${(c.skill * 100).toFixed(0)}%</span><span>Moral ${c.morale.toFixed(0)}</span><span>Sueldo ${money(c.salary)}</span></div>
            <p>${esc(c.note)}</p>
            <button class="btn small good" data-action="hire" data-candidate="${esc(c.key)}" ${disabled ? 'disabled' : ''}>${disabled ? 'Sin condiciones' : 'Contratar'}</button>
          </article>`
      })
      .join('')

    const avgEnergy = g.workers.length ? g.workers.reduce((s, w) => s + w.energy, 0) / g.workers.length : 0
    const avgHunger = g.workers.length ? g.workers.reduce((s, w) => s + w.hunger, 0) / g.workers.length : 0
    const hungryCrew = g.workers.filter((w) => w.hunger >= 65).length
    const exhaustedCrew = g.workers.filter((w) => w.energy <= 14 || w.state === 'descansando').length

    return `
      ${this.head('Personal y cualificación', `${g.workers.length} en nómina · ${g.candidates.length} candidato(s) disponibles`, `${g.stats.hires} contratación(es)`)}
      <section class="card tight" style="margin-bottom:10px">
        <div class="card-title">Energía y alimentación <span class="mini">${hungryCrew} con hambre · ${exhaustedCrew} agotado(s)</span></div>
        <div class="progress-row"><span>Energía media</span><strong>${avgEnergy.toFixed(0)}%</strong></div>
        <div class="progress-row"><span>Hambre media</span><strong>${avgHunger.toFixed(0)}%</strong></div>
        <div class="progress-row"><span>Raciones servidas</span><strong>${g.stats.mealsServed} (${g.stats.mealsPaid} compradas)</strong></div>
        <button class="btn small good" data-action="feed-crew" ${g.workers.some((w) => w.hunger >= 65) ? '' : 'disabled'}>Dar de comer a quien lo necesite</button>
        <p class="tiny muted" style="margin:7px 0 0">Cada ración usa 1 verdura o 1 pescado del almacén; si no hay, se compra por ${money(9)}. El agotamiento obliga a descansar y el hambre extrema impide trabajar.</p>
      </section>
      <div class="alert ${g.workers.some((w) => g.weatherGearMissing(w)) ? '' : 'good'}" style="margin-bottom:10px">
        <span class="alert-icon">${g.workers.some((w) => g.weatherGearMissing(w)) ? '⚠' : '✓'}</span>
        <span>${g.workers.some((w) => g.weatherGearMissing(w)) ? 'Hay personal sin protección adecuada para el clima actual. Forja sombreros, botas o capas en Equipos.' : 'El equipo cuenta con la protección necesaria para el clima actual.'}</span>
      </div>
      <div class="list">${workerCards || '<div class="empty">No queda personal en la UPA.</div>'}</div>
      <section class="card" style="margin-top:10px">
        <div class="card-title">Contratación <span class="mini">se renueva cada 7 días</span></div>
        <div class="list">${candidates || '<div class="empty">No hay candidatos disponibles.</div>'}</div>
        <p class="tiny muted" style="margin:7px 0 0">Los especiales (cazador, vigilante, pescador, conuquero, albañil o herrero) aparecen según la demanda. Puedes dar de baja a un temporal desde su tarjeta.</p>
      </section>
      <section class="card">
        <div class="card-title">Escuela rural <span class="mini">solo peones</span></div>
        <p class="tiny muted" style="margin:0">${canTrain ? 'Hay una plaza libre para capacitar.' : 'La escuela está ocupada o en enfriamiento; espera unos días.'} Cada especialidad tarda varios días y sube habilidad y salario.</p>
      </section>
    `
  }

  private tradeEffectText(effect: TradeEffect): string {
    if (effect.kind === 'item') return `${effect.qty} ${ITEMS[effect.item].unit} de ${ITEMS[effect.item].name}`
    if (effect.kind === 'tool') return `${toolKindLabel(effect.toolKind)} de ${effect.material} · ${MATERIAL_DURABILITY[effect.material]} usos`
    if (effect.kind === 'milkBonus') return `Precio de la leche ×${effect.multiplier} por ${effect.days} día(s)`
    return `Venta de una vaca por ${money(effect.price)}`
  }

  private panelCampo(): string {
    const g = this.game
    const conuquero = g.hasQualification('conuquero')
    const crops = Object.entries(CROP_INFO) as Array<[CropKind, (typeof CROP_INFO)[CropKind]]>
    const plots = g.conuco
      .map((plot) => {
        if (!plot.crop) {
          return `<article class="field-card empty-plot"><div class="mission-top"><div><strong>Parcela ${plot.id}</strong><span>Libre · lista para sembrar</span></div><span class="status ok">Disponible</span></div><div class="btn-row" style="margin-top:7px">${crops
            .map(
              ([key, def]) =>
                `<button class="btn small good" data-action="plant" data-crop="${key}" ${conuquero ? '' : 'disabled title="Necesitas un conuquero"'} title="${esc(`${money(def.seedCost)} · cosecha D${g.day + 4}`)}">${def.icon} ${esc(def.label)} ${money(def.seedCost)}</button>`,
            )
            .join('')}</div></article>`
        }
        const def = CROP_INFO[plot.crop]
        const left = Math.max(0, plot.readyDay - g.day)
        return `<article class="field-card"><div class="mission-top"><div><strong>${def.icon} ${esc(def.label)}</strong><span>Sembrada D${plot.plantedDay}</span></div><span class="status ${left ? 'bad' : 'ok'}">${left ? `${left}d para cosechar` : 'Lista'}</span></div><p>${esc(def.desc)}</p><div class="mission-foot"><span>Entrega ${def.yieldQty} ${ITEMS[def.yieldItem].unit}</span><span>D${plot.readyDay}</span></div></article>`
      })
      .join('')

    const diets = Object.entries(DIET_INFO) as Array<[DietKey, (typeof DIET_INFO)[DietKey]]>
    const dietCards = diets
      .map(([key, def]) => {
        const blocked = (def.needsCook && !g.hasQualification('cocinero')) || (key === 'medicinal' && !g.hasQualification('jardinero'))
        const needs = def.needs.map((n) => `${n.qty} ${ITEMS[n.item].name}`).join(', ') || 'sin insumos extra'
        return `<article class="diet-card ${g.diet === key ? 'active' : ''}"><div class="mission-top"><div><strong>${def.icon} ${esc(def.label)}</strong><span>${esc(needs)}</span></div><span class="status ${g.diet === key ? 'ok' : ''}">${g.diet === key ? 'Activa' : `+${def.morale} moral`}</span></div><p>${esc(def.desc)}</p><button class="btn small ${g.diet === key ? 'ghost' : 'good'}" data-action="set-diet" data-diet="${key}" ${blocked || g.diet === key ? 'disabled' : ''} title="${blocked ? 'Falta personal cualificado' : esc(def.desc)}">${g.diet === key ? 'En uso' : 'Elegir dieta'}</button></article>`
      })
      .join('')

    const plants = g.wildPlants
      .slice()
      .sort((a, b) => Number(a.known) - Number(b.known) || a.id - b.id)
      .map((p) => {
        const info = PLANT_INFO[p.kind]
        const researcher = g.hasQualification(info.researcher)
        const researching = g.tasks.some((t) => t.type === 'investigar_planta' && t.data.plantId === p.id)
        const canReveal =
          !p.known && g.neighborRelation >= RELATION_REVEAL_MIN && g.day - g.lastRevealDay >= 4 && g.finance.cash >= RELATION_REVEAL_COST
        return `
          <article class="plant-card ${p.known ? 'known' : ''}">
            <div class="mission-top"><div><strong>${info.icon} ${esc(p.known ? info.label : info.hidden)}</strong><span>${esc(p.known ? info.hint : 'Planta sin identificar')}</span></div><span class="status ${p.known ? 'ok' : ''}">${p.known ? 'Conocida' : 'Desconocida'}</span></div>
            <p>${esc(p.known ? info.effect : info.hint)}</p>
            ${p.known ? '' : `<div class="btn-row"><button class="btn small ghost" data-action="investigate-plant" data-id="${p.id}" ${researcher && !researching ? '' : 'disabled'} title="${researcher ? `${QUALIFICATION_INFO[info.researcher].trainingDays} día(s) de estudio` : `Necesitas ${qualificationLabel(info.researcher)}`}">${researching ? 'Investigando…' : 'Investigar'}</button><button class="btn small ghost" data-action="reveal-plant" data-id="${p.id}" ${canReveal ? '' : 'disabled'} title="Relación ${RELATION_REVEAL_MIN}+ · ${money(RELATION_REVEAL_COST)} · cada 4 días">Preguntar al vecino</button></div>`}
          </article>`
      })
      .join('')

    const ppeMissing = g.workers.filter((w) => g.weatherGearMissing(w)).length
    return `
      ${this.head('Campo, conuco y saber campesino', 'Cultivos propios, dieta del personal y plantas silvestres', `${g.conuco.filter((p) => p.crop).length}/${g.conuco.length} parcelas`)}
      <section class="card tight">
        <div class="card-title">Indicadores del entorno</div>
        <div class="progress-row"><span>Maleza promedio</span><strong>${pct(g.weedPressure)}%</strong></div>
        <div class="meter thin ${meterClass(g.weedPressure, true)}"><span style="width:${pct(g.weedPressure)}%"></span></div>
        <div class="progress-row" style="margin-top:6px"><span>Riesgo de serpientes</span><strong>${pct(g.snakeRisk)}%</strong></div>
        <div class="meter thin ${meterClass(g.snakeRisk, true)}"><span style="width:${pct(g.snakeRisk)}%"></span></div>
        <div class="progress-row" style="margin-top:6px"><span>Personal sin protección</span><strong>${ppeMissing}</strong></div>
        <p class="tiny muted" style="margin:6px 0 0">Con ${conuquero ? 'conuquero en nómina: 15% de descuento en concentrado, heno y verdura.' : 'un conuquero podrías sembrar y ahorrar 15% en alimentos y verduras.'}</p>
      </section>
      <section class="card"><div class="card-title">Conuco <span class="mini">${CONUCO_GROWTH_DAYS} días de crecimiento</span></div><div class="list">${plots}</div></section>
      <section class="card"><div class="card-title">Dieta del personal <span class="mini">se consume cada día</span></div><div class="list">${dietCards}</div></section>
      <section class="card"><div class="card-title">Plantas silvestres <span class="mini">${g.stats.plantsIdentified} identificadas</span></div><div class="list">${plants}</div></section>
    `
  }

  private panelComercio(): string {
    const g = this.game
    const lenders = Object.keys(LENDER_INFO) as LenderId[]
    const lenderCards = lenders
      .map((lender) => {
        const info = LENDER_INFO[lender]
        const outstanding = g.loans
          .filter((l) => l.lender === lender && (l.status === 'activo' || l.status === 'vencido'))
          .reduce((sum, l) => sum + l.balance, 0)
        const limit = lender === 'vecinos' ? Math.round(info.limit + g.neighborRelation * 2) : info.limit
        const available = Math.max(0, limit - outstanding)
        const rate = info.rate * (lender === 'vecinos' ? 1 - g.relationBonus * 0.35 : 1)
        const days = info.days + (lender === 'vecinos' && g.neighborRelation >= 70 ? 1 : 0)
        const amounts = [500, 1000, Math.floor(available / 50) * 50]
          .filter((v, i, arr) => v >= 50 && v <= available && arr.indexOf(v) === i)
          .sort((a, b) => a - b)
        return `
          <article class="lender-card">
            <div class="mission-top"><div><strong>${info.icon} ${esc(info.label)}</strong><span>${esc(info.note)}</span></div><span class="status ${available ? 'ok' : 'bad'}">${money(available)} libres</span></div>
            <div class="mission-foot"><span>Tasa ${(rate * 100).toFixed(1)}%</span><span>${days} días</span><span>Límite ${money(limit)}</span></div>
            <div class="btn-row" style="margin-top:7px">${amounts
              .map(
                (amount) =>
                  `<button class="btn small ${amount === Math.max(...amounts) ? 'primary' : 'ghost'}" data-action="borrow" data-lender="${lender}" data-amount="${amount}">Pedir ${money(amount)}</button>`,
              )
              .join('')}</div>
          </article>`
      })
      .join('')

    const loanRows = g.loans
      .slice()
      .reverse()
      .map((l) => {
        const overdue = l.status === 'vencido'
        return `<article class="loan-row ${overdue ? 'overdue' : ''}"><div class="mission-top"><div><strong>${esc(LENDER_INFO[l.lender].label)} · ${money(l.balance)}</strong><span>Tomado D${l.takenDay} · vence D${l.dueDay}</span></div><span class="status ${l.status === 'pagado' ? 'ok' : overdue ? 'bad' : ''}">${l.status}</span></div>${l.status === 'pagado' ? '' : `<button class="btn small good" data-action="pay-loan" data-id="${l.id}" ${g.finance.cash < l.balance ? 'disabled' : ''}>Pagar ${money(l.balance)}</button>`}</article>`
      })
      .join('')

    const offerCards = g.tradeOffers
      .map((o) => {
        const source = TRADE_SOURCE_INFO[o.source]
        const expensive = o.townPrice > 0 && o.price > o.townPrice
        const needsCash = o.effect.kind === 'item' || o.effect.kind === 'tool'
        return `
          <article class="trade-card">
            <div class="mission-top"><div><strong>${source.icon} ${esc(o.title)}</strong><span>${esc(source.note)}</span></div><span class="status ${o.expiresDay <= g.day ? 'bad' : ''}">D${o.expiresDay}</span></div>
            <p>${esc(o.detail)}</p>
            <div class="mission-foot"><span>${esc(this.tradeEffectText(o.effect))}</span><span class="${expensive ? 'due-text' : ''}">${money(o.price)}${o.townPrice ? ` · pueblo ${money(o.townPrice)}` : ''}</span></div>
            <button class="btn small ${needsCash ? (g.finance.cash < o.price ? 'ghost' : 'good') : 'good'}" data-action="accept-trade" data-id="${o.id}" ${needsCash && g.finance.cash < o.price ? 'disabled' : ''}>Aceptar trueque</button>
          </article>`
      })
      .join('')

    return `
      ${this.head('Comercio, crédito y vecindario', 'Préstamos, trueques y relaciones con la comunidad', `Relación ${g.neighborRelation.toFixed(0)}`, g.neighborRelation < 30 ? 'danger' : '')}
      <section class="card tight">
        <div class="card-title">Relación vecinal <span class="mini">bono ${(g.relationBonus * 100).toFixed(0)}% en compras</span></div>
        <div class="meter thin blue"><span style="width:${pct(g.neighborRelation / 100)}%"></span></div>
        <p class="tiny muted" style="margin:7px 0 0">Regalos recibidos: ${g.stats.relationGifts} · apoyos: ${g.stats.relationDonations} · ahorro por trueques: ${money(g.stats.tradeSavings)}.</p>
        <button class="btn small good" data-action="support-neighbors" data-amount="80" ${g.finance.cash < 80 ? 'disabled' : ''} title="Donar $80: +8 relación y +2 moral">Apoyar a los vecinos ($80)</button>
      </section>
      <section class="card"><div class="card-title">Crédito disponible</div><div class="list">${lenderCards}</div><p class="tiny muted" style="margin:7px 0 0">El crédito resuelve caja hoy, pero vence con recargo. Saldar deudas con vecinos mejora la relación.</p></section>
      <section class="card"><div class="card-title">Préstamos <span class="mini">${g.loans.filter((l) => l.status !== 'pagado').length} pendiente(s)</span></div><div class="list">${loanRows || '<div class="empty">Sin deudas registradas.</div>'}</div></section>
      <section class="card"><div class="card-title">Ofertas locales <span class="mini">se renuevan cada 5 días</span></div><div class="list">${offerCards || '<div class="empty">No hay ofertas activas.</div>'}</div></section>
    `
  }

  private expiringItems(): Array<{ def: (typeof ITEMS)[ItemId]; days: number }> {
    const out: Array<{ def: (typeof ITEMS)[ItemId]; days: number }> = []
    for (const def of Object.values(ITEMS)) {
      const nearest = this.game.inventory.nearestExpiry(def.id)
      if (Number.isFinite(nearest)) {
        const days = Math.ceil(nearest - this.game.day)
        if (days <= 3) out.push({ def, days: Math.max(0, days) })
      }
    }
    return out
  }

  private itemPrice(item: ItemId): number {
    const def = ITEMS[item]
    let price = def.price
    if (item === 'concentrado' || item === 'heno') price *= this.game.market.feedPriceMod
    if (CONUCO_ITEMS.includes(item) && this.game.hasQualification('conuquero')) {
      price *= 1 - CONUCO_DISCOUNT
    }
    return Math.round(price)
  }

  private panelInsumos(): string {
    const g = this.game
    const expiring = this.expiringItems()
    const lots = g.inventory.sortedLots()

    const itemCards = Object.values(ITEMS)
      .map((def) => {
        const total = g.inventory.total(def.id)
        const nearest = g.inventory.nearestExpiry(def.id)
        const days = Number.isFinite(nearest) ? Math.ceil(nearest - g.day) : null
        const expiryClass = days === null ? '' : days <= 0 ? 'bad' : days <= 3 ? 'warn' : ''
        const expiryText = days === null ? 'Sin stock' : days <= 0 ? 'Vence hoy' : `Vence en ${days} día${days === 1 ? '' : 's'}`
        const price = this.itemPrice(def.id)
        return `
          <article class="item-card">
            <div class="item-top">
              <div class="item-icon">${def.icon}</div>
              <div class="item-name"><strong>${esc(def.name)}</strong><span>${esc(def.desc)}</span></div>
              <div class="item-qty"><strong>${formatNumber(total, total < 10 ? 1 : 0)}</strong><span>${esc(def.unit)}</span></div>
            </div>
            <div class="item-bottom">
              <span class="expiry ${expiryClass}">${esc(expiryText)} · lote ${esc(def.pack)} ${esc(def.unit)}</span>
              <button class="btn small" data-action="buy" data-item="${def.id}" title="Comprar ${def.pack} ${esc(def.unit)} por ${money(price)}">Comprar ${money(price)}</button>
            </div>
          </article>`
      })
      .join('')

    const lotRows = lots
      .map((lot) => {
        const def = ITEMS[lot.item]
        const days = Math.ceil(lot.expiresDay - this.game.day)
        const cls = days <= 0 ? 'expired' : days <= 3 ? 'near' : ''
        return `<tr class="${cls}">
          <td>${def.icon} ${esc(def.name)}</td>
          <td class="num">${formatNumber(lot.qty, 1)} ${esc(def.unit)}</td>
          <td class="num">${money(lot.unitCost)}</td>
          <td class="num">D${lot.expiresDay} (${days}d)</td>
        </tr>`
      })
      .join('')

    return `
      ${this.head('Insumos y almacén', 'Control FEFO: primero vence, primero sale', money(g.inventory.value()))}
      <div class="alert ${g.hasQualification('conuquero') ? 'good' : ''}" style="margin-bottom:9px"><span class="alert-icon">🌿</span><span>${g.hasQualification('conuquero') ? `Descuento de conuco activo: ${(CONUCO_DISCOUNT * 100).toFixed(0)}% en concentrado, heno y verdura.` : 'Con un conuquero en nómina obtendrías 15% de descuento en concentrado, heno y verdura.'}</span></div>
      ${expiring.length ? `<div class="alert warn" style="margin-bottom:9px"><span class="alert-icon">⏳</span><span>${expiring.length} lote(s) vencen en 3 días o menos. Consúmelos o pierdes su valor.</span></div>` : ''}
      <div class="list">${itemCards}</div>
      <section class="card" style="margin-top:10px">
        <div class="card-title">Lotes en almacén <span class="mini">${lots.length} lote(s)</span></div>
        ${
          lots.length
            ? `<table class="lot-table">
                <thead><tr><th>Insumo</th><th style="text-align:right">Cantidad</th><th style="text-align:right">Costo</th><th style="text-align:right">Vence</th></tr></thead>
                <tbody>${lotRows}</tbody>
              </table>`
            : '<div class="empty">El almacén está vacío.</div>'
        }
      </section>
      <p class="tiny muted">El consumo automático usa primero el lote con vencimiento más cercano. Revisa esta tabla antes de comprar de más.</p>
    `
  }

  private panelNomina(): string {
    const g = this.game
    const avg = g.avgMorale()
    const total = g.payrollTotal()
    const meetingOk = g.day - g.lastMeetingDay >= 3 && g.finance.cash >= 60
    const trainingOk = g.day - g.lastTrainingDay >= 4 && g.finance.cash >= 140
    const meetingNote = g.day - g.lastMeetingDay >= 3 ? 'Disponible ahora · $60' : `Disponible el día ${g.lastMeetingDay + 3}`
    const trainingNote = g.day - g.lastTrainingDay >= 4 ? 'Disponible ahora · $140' : `Disponible el día ${g.lastTrainingDay + 4}`

    const workers = g.workers
      .map((w) => {
        const initials = w.name
          .split(' ')
          .slice(0, 2)
          .map((p) => p[0])
          .join('')
        const moraleClass = w.morale < 30 ? 'red' : w.morale < 50 ? 'gold' : ''
        return `
          <article class="worker-card">
            <div class="avatar" style="background:${esc(w.color)}">${esc(initials)}</div>
            <div class="worker-main">
              <div class="worker-top"><strong>${esc(w.name)}</strong><span>${money(w.salary)}</span></div>
              <div class="worker-role">${esc(w.role)} · ${esc(WORKER_STATE[w.state])}</div>
              <div class="worker-stats">
                <div class="worker-stat">Habilidad <b>${(w.skill * 100).toFixed(0)}%</b></div>
                <div class="worker-stat">Tarea <b>${w.taskId === null ? 'ninguna' : 'asignada'}</b></div>
              </div>
              <div class="morale-line">
                <div class="meter thin ${moraleClass}"><span style="width:${pct(w.morale / 100)}%"></span></div>
                <span>${w.morale.toFixed(0)}</span>
              </div>
              <div class="worker-note">${esc(w.note)}</div>
            </div>
          </article>`
      })
      .join('')

    return `
      ${this.head('Nómina y personal', `${g.workers.length} trabajador(es) · cada 15 días`, g.payrollDue ? 'Pago pendiente' : 'Al día', g.payrollDue ? 'danger' : '')}
      <section class="card">
        <div class="card-title">Nómina del período <span class="mini">Próximo vencimiento: día ${g.nextPayrollDay}</span></div>
        <div class="progress-row"><span>Total a pagar</span><strong>${money(total)}</strong></div>
        <div class="progress-row"><span>Estado</span><strong style="color:${g.payrollDue ? 'var(--red)' : 'var(--green)'}">${g.payrollDue ? 'Pendiente' : 'Pagada'}</strong></div>
        <div class="progress-row"><span>Intervalo</span><strong>Cada ${PAYROLL_INTERVAL} días</strong></div>
        <button class="btn wide ${g.payrollDue ? 'primary' : ''}" data-action="pay-payroll" ${g.payrollDue ? '' : 'disabled'} style="margin-top:7px">💵 Pagar nómina (${money(total)})</button>
        <p class="tiny muted" style="margin:6px 0 0">Pagar a tiempo sube la moral. Atrasarse más de un día cuesta 5 puntos por día y puede provocar renuncias.</p>
      </section>

      <section class="card">
        <div class="card-title">Clima laboral</div>
        <div class="progress-row"><span>Moral promedio</span><strong>${avg.toFixed(0)} / 100</strong></div>
        <div class="meter ${avg < 45 ? 'red' : avg < 65 ? 'gold' : ''}"><span style="width:${pct(avg / 100)}%"></span></div>
        <div class="btn-row" style="margin-top:9px">
          <button class="btn small" data-action="meeting" ${meetingOk ? '' : 'disabled'} title="${esc(meetingNote)}">👥 Reunión ($60)</button>
          <button class="btn small" data-action="training" ${trainingOk ? '' : 'disabled'} title="${esc(trainingNote)}">🎓 Práctica breve ($140)</button>
        </div>
        <p class="tiny muted" style="margin:6px 0 0">${esc(meetingNote)} · ${esc(trainingNote)}</p>
      </section>

      <div class="list">${workers || '<div class="empty">No queda personal en la UPA.</div>'}</div>
    `
  }

  private panelEquipos(): string {
    const g = this.game
    const herrero = g.hasQualification('herrero')

    const cards = g.equipment.list
      .map((eq) => {
        const status = eq.broken ? '<span class="status bad">Averiado</span>' : '<span class="status ok">Operativo</span>'
        const cls = eq.broken ? 'red' : eq.integrity < 40 ? 'gold' : ''
        const canMaintain = !eq.broken && eq.integrity <= 98
        const canReplace = eq.broken || eq.integrity < 92
        return `
          <article class="equip-card ${eq.broken ? 'broken' : ''}">
            <div class="equip-top">
              <div class="equip-icon">${eq.icon}</div>
              <div class="equip-name"><strong>${esc(eq.name)}</strong><span>Integridad ${eq.integrity.toFixed(0)}% · ${eq.key}</span></div>
              ${status}
            </div>
            <div class="meter thin ${cls}" style="margin-top:7px"><span style="width:${pct(eq.integrity / 100)}%"></span></div>
            <div class="equip-effect">${esc(eq.effect)}</div>
            <div class="equip-actions">
              ${
                eq.broken
                  ? `<button class="btn small danger" data-action="repair" data-id="${eq.id}">🔧 Reparar ${money(eq.repairCost)}</button>`
                  : `<button class="btn small" data-action="maintain" data-id="${eq.id}" ${canMaintain ? '' : 'disabled'}>🛠️ Mantener ${money(eq.maintenanceCost)}</button>`
              }
              <button class="btn small ghost" data-action="replace" data-id="${eq.id}" ${canReplace ? '' : 'disabled'}>♻️ Reponer ${money(eq.replaceCost)}</button>
            </div>
          </article>`
      })
      .join('')

    const craftCost = (def: (typeof TOOL_DEFS)[number], material: ToolMaterial): number => {
      const bonus = material === 'acero' ? 60 : material === 'hierro' ? 20 : 0
      let cost = def.cashCost + bonus
      if (g.inventory.total('cuerda') > 0 && !PROTECTIVE_TOOLS.includes(def.kind)) {
        cost = Math.max(1, cost - 15)
      }
      return cost
    }
    const craftNeeds = (def: (typeof TOOL_DEFS)[number], material: ToolMaterial): Partial<Record<ItemId, number>> => {
      const needs: Partial<Record<ItemId, number>> = { ...def.materials }
      const item = material as ItemId
      needs[item] = (needs[item] ?? 0) + (material === 'madera' ? 2 : 1)
      return needs
    }
    const hasMaterials = (needs: Partial<Record<ItemId, number>>): boolean =>
      Object.entries(needs).every(([item, qty]) => g.inventory.total(item as ItemId) >= qty)

    const toolCards = g.tools
      .map((tool) => {
        const usedBy = g.workers.find((w) => w.id === tool.workerId)
        const options = g.workers
          .map(
            (w) =>
              `<option value="${w.id}" ${w.id === tool.workerId ? 'selected' : ''}>${esc(w.name)}</option>`,
          )
          .join('')
        return `
          <article class="tool-card ${tool.durability <= 0 ? 'broken' : ''}">
            <div class="mission-top"><div><strong>${esc(toolKindLabel(tool.kind))}</strong><span>${esc(tool.material)} · ${esc(tool.slot)}</span></div><span class="status ${tool.durability > 0 ? 'ok' : 'bad'}">${tool.durability}/${tool.maxDurability}</span></div>
            <div class="meter thin ${meterClass(tool.durability / Math.max(1, tool.maxDurability))}"><span style="width:${pct(tool.durability / Math.max(1, tool.maxDurability))}%"></span></div>
            <label class="equip-label">${usedBy ? esc(usedBy.name) : 'Sin asignar'}</label>
            <select data-equip="tool" data-tool-id="${tool.id}" aria-label="Asignar ${esc(toolKindLabel(tool.kind))}">
              <option value="" ${usedBy ? '' : 'selected'} disabled>Sin asignar</option>
              ${options}
            </select>
          </article>`
      })
      .join('')

    const forgeCards = TOOL_DEFS.map((def) => {
      const buttons = MATERIALS.map((material) => {
        const cost = craftCost(def, material)
        const needs = craftNeeds(def, material)
        const ok = herrero && g.finance.cash >= cost && hasMaterials(needs)
        return `<button class="btn small ${ok ? 'good' : 'ghost'}" data-action="craft" data-kind="${def.kind}" data-material="${material}" ${ok ? '' : 'disabled'} title="${esc(materialsText(needs))}">${material} ${money(cost)}</button>`
      }).join('')
      return `<article class="forge-card"><div class="mission-top"><div><strong>${def.icon} ${esc(def.label)}</strong><span>${def.enables.map((e) => esc(e)).join(' · ')}</span></div></div><div class="btn-row">${buttons}</div></article>`
    }).join('')

    const structureCards = STRUCTURE_DEFS.map((def) => {
      const exists = def.kind !== 'jaula' && g.structures.some((s) => s.kind === def.kind)
      const inProgress = g.projects.some((p) => p.kind === def.kind)
      const ok =
        g.hasQualification(def.builder) &&
        !exists &&
        !inProgress &&
        g.finance.cash >= def.cost &&
        hasMaterials(def.materials)
      return `<article class="structure-card"><div class="mission-top"><div><strong>${def.icon} ${esc(def.label)}</strong><span>${esc(materialsText(def.materials))}</span></div><span class="status ${exists ? 'ok' : ''}">${exists ? 'Construida' : inProgress ? 'En obra' : `${def.days}d`}</span></div><p>${esc(def.effect)}</p><div class="mission-foot"><span>${esc(qualificationLabel(def.builder))}</span><span>${money(def.cost)}</span></div><button class="btn small ${ok ? 'good' : 'ghost'}" data-action="build" data-kind="${def.kind}" ${ok ? '' : 'disabled'}>Iniciar obra</button></article>`
    }).join('')

    const projects = g.projects
      .map(
        (p) =>
          `<div class="progress-row"><span>${esc(STRUCTURE_DEFS.find((s) => s.kind === p.kind)?.label ?? p.kind)}</span><strong>Lista D${p.readyDay}</strong></div>`,
      )
      .join('')

    const broken = g.equipment.brokenList().length
    const ppeMissing = g.workers.filter((w) => g.weatherGearMissing(w)).length
    return `
      ${this.head('Equipos, herramientas y obras', 'Mantenimiento, forja, protección y construcción', broken ? `${broken} averiado(s)` : 'Todo operativo', broken ? 'danger' : '')}
      <div class="alert ${broken || ppeMissing ? '' : 'good'}" style="margin-bottom:10px">
        <span class="alert-icon">${broken || ppeMissing ? '🛠️' : '✓'}</span>
        <span>${broken ? 'Un equipo averiado frena la operación y genera una tarea urgente.' : ppeMissing ? `${ppeMissing} trabajador(es) sin protección frente al clima actual.` : 'Mantén la integridad por encima de 40% y revisa las herramientas antes de asignar tareas.'}</span>
      </div>
      <div class="list">${cards}</div>
      <section class="card" style="margin-top:10px">
        <div class="card-title">Herramientas y equipación <span class="mini">selecciona quién las usa</span></div>
        <div class="list">${toolCards || '<div class="empty">No hay herramientas en la finca.</div>'}</div>
      </section>
      <section class="card">
        <div class="card-title">Forja <span class="mini">${herrero ? 'herrero disponible' : 'necesitas un herrero'}</span></div>
        <div class="list">${forgeCards}</div>
        <p class="tiny muted" style="margin:7px 0 0">La fibra de cuerda abarata la forja. El material determina la durabilidad: madera ${MATERIAL_DURABILITY.madera}, hierro ${MATERIAL_DURABILITY.hierro}, acero ${MATERIAL_DURABILITY.acero} usos.</p>
      </section>
      <section class="card">
        <div class="card-title">Obras <span class="mini">${g.stats.structuresBuilt} terminadas</span></div>
        ${projects ? `<div class="sub-card">${projects}</div>` : ''}
        <div class="list">${structureCards}</div>
      </section>
    `
  }

  private panelRegistro(): string {
    const g = this.game
    const logs = [...g.log].slice(-80).reverse()
    const entries = [...g.finance.entries].slice(-50).reverse()
    const net = g.finance.totalIncome - g.finance.totalExpense

    const logRows = logs
      .map(
        (entry) => `
        <div class="log-row">
          <span class="log-dot ${entry.kind}"></span>
          <span class="log-time">D${entry.day} ${formatClock(entry.time)}</span>
          <span class="log-text ${entry.kind}">${esc(entry.text)}</span>
        </div>`,
      )
      .join('')

    const finRows = entries
      .map(
        (entry) => `
        <div class="fin-row">
          <span class="when">D${entry.day}</span>
          <span class="concept">${esc(entry.concept)}</span>
          <span class="amount ${entry.kind}">${entry.amount >= 0 ? '+' : ''}${money(entry.amount)}</span>
        </div>`,
      )
      .join('')

    return `
      ${this.head('Registro y trazabilidad', 'Decisiones, incidentes y movimientos', `${g.log.length} eventos`)}
      <section class="card">
        <div class="card-title">Resultado acumulado</div>
        <div class="progress-row"><span>Ingresos</span><strong style="color:var(--green)">+${money(g.finance.totalIncome)}</strong></div>
        <div class="progress-row"><span>Egresos</span><strong style="color:var(--red)">−${money(g.finance.totalExpense)}</strong></div>
        <div class="progress-row"><span>Resultado</span><strong>${money(net)}</strong></div>
        <div class="progress-row"><span>Caja actual</span><strong>${money(g.finance.cash)}</strong></div>
      </section>

      <section class="card">
        <div class="card-title">Decisiones recientes <span class="mini">últimas 10</span></div>
        ${this.decisionRows(10)}
        <p class="tiny muted" style="margin:7px 0 0">Cada entrada muestra el efecto inmediato sobre caja, moral y riesgo. Es la herramienta principal para el análisis posterior.</p>
      </section>

      <section class="card">
        <div class="card-title">Diario de la UPA <span class="mini">más reciente primero</span></div>
        ${
          logs.length
            ? `<div class="log-list">${logRows}</div>`
            : '<div class="empty">Todavía no hay eventos registrados.</div>'
        }
      </section>

      <section class="card">
        <div class="card-title">Movimientos financieros <span class="mini">últimos 50</span></div>
        ${
          entries.length
            ? `<div class="log-list">${finRows}</div>`
            : '<div class="empty">Sin movimientos financieros.</div>'
        }
      </section>
    `
  }

  private panelLibros(): string {
    const g = this.game
    const snapshot = g.financialSnapshot()
    const entries = g.finance.entries
    const balances = snapshot.balances
    const totalDebit = g.finance.totalDebits()
    const totalCredit = g.finance.totalCredits()
    const balanced = Math.abs(totalDebit - totalCredit) < 0.01
    const archived = [...g.closedExercises].reverse()

    return `
      ${this.head(
        'Libros contables',
        `Cuaderno de partida doble · Ejercicio ${g.exercise}/${g.totalExercises} · Día ${g.day}/${FISCAL_DAYS}`,
        `${entries.length} asientos`,
        balanced ? '' : 'danger',
      )}
      <div class="alert ${balanced ? 'good' : ''}" style="margin-bottom:10px">
        <span class="alert-icon">${balanced ? '✓' : '⚠'}</span>
        <span>${
          balanced
            ? 'Los libros cuadran: el total del Debe es igual al total del Haber.'
            : 'Los libros no cuadran: revisa los asientos antes de continuar.'
        }</span>
      </div>

      <section class="card tight">
        <div class="card-title">Balance de comprobación <span class="mini">${balanced ? 'cuadrado' : 'descuadrado'}</span></div>
        <div class="progress-row"><span>Total del Debe</span><strong>${money(totalDebit)}</strong></div>
        <div class="progress-row"><span>Total del Haber</span><strong>${money(totalCredit)}</strong></div>
        <div class="progress-row"><span>Diferencia</span><strong style="color:${balanced ? 'var(--green)' : 'var(--red)'}">${money(totalDebit - totalCredit)}</strong></div>
        <div class="progress-row"><span>Caja del ejercicio</span><strong>${money(g.finance.cash)}</strong></div>
        <div class="progress-row"><span>Ingresos / Gastos contables</span><strong>${money(snapshot.revenue)} / ${money(snapshot.expenses)}</strong></div>
      </section>

      <section class="card">
        <div class="card-title">Estado de resultados <span class="mini">ejercicio en curso</span></div>
        <div class="kpi-grid">
          <div class="kpi"><span class="kpi-label">Ingresos</span><span class="kpi-value">${money(snapshot.revenue)}</span></div>
          <div class="kpi"><span class="kpi-label">Gastos y pérdidas</span><span class="kpi-value">${money(snapshot.expenses)}</span></div>
          <div class="kpi ${snapshot.netIncome >= 0 ? 'good' : 'bad'}"><span class="kpi-label">Resultado preliminar</span><span class="kpi-value">${money(snapshot.netIncome)}</span></div>
        </div>
        <p class="tiny muted" style="margin:7px 0 0">Al día ${FISCAL_DAYS} se cierran ingresos y gastos contra Resultados y el saldo pasa a Ganancias y pérdidas.</p>
      </section>

      <section class="card">
        <div class="card-title">Indicadores financieros <span class="mini">actualizados con cada asiento</span></div>
        ${this.financialCards(snapshot.indicators)}
      </section>

      <section class="card ledger-book">
        <div class="card-title">Libro diario <span class="mini">columnas Debe/Haber · partida doble</span></div>
        ${this.journalTable(entries, 80)}
      </section>

      <section class="card">
        <div class="card-title">Libro mayor <span class="mini">sumas y saldos por cuenta</span></div>
        ${this.accountTable(balances)}
        <p class="tiny muted" style="margin:7px 0 0">Las cuentas acreedoras (ingresos, deudas, patrimonio) se leen como Haber − Debe; las demás, como Debe − Haber.</p>
      </section>

      <section class="card">
        <div class="card-title">Ejercicios cerrados <span class="mini">libros archivados · ${archived.length}</span></div>
        ${
          archived.length
            ? archived.map((closed) => this.closedExerciseCard(closed)).join('')
            : '<div class="empty">Todavía no hay ejercicios cerrados. El libro se archivará al llegar al día 365.</div>'
        }
      </section>
    `
  }

  /* ------------------------------------------------------------------ */
  /* Toasts                                                              */
  /* ------------------------------------------------------------------ */

  toast(text: string, kind: LogKind = 'info'): void {
    const el = document.createElement('div')
    el.className = `toast ${kind}`
    el.innerHTML = `<span class="alert-icon">${kind === 'bad' ? '⚠' : kind === 'warn' ? '•' : kind === 'good' ? '✓' : 'ℹ'}</span><span>${esc(text)}</span>`
    this.toastsEl.appendChild(el)
    while (this.toastsEl.childElementCount > 4) {
      this.toastsEl.firstElementChild?.remove()
    }
    window.setTimeout(() => {
      el.classList.add('out')
      window.setTimeout(() => el.remove(), 300)
    }, 4200)
  }

  /* ------------------------------------------------------------------ */
  /* Modales                                                             */
  /* ------------------------------------------------------------------ */

  private openModal(html: string): void {
    this.modalRoot.innerHTML = `<div class="modal-backdrop">${html}</div>`
  }

  closeModal(): void {
    this.modalRoot.innerHTML = ''
    if (this.resumeAfterModal) {
      this.resumeAfterModal = false
      if (this.game.started && !this.game.over) {
        this.game.setSpeed(this.game.speed || 1)
        this.updateSpeedButtons()
        this.updatePause()
      }
    }
  }

  private showIntro(): void {
    this.resumeAfterModal = false
    const seed = this.game.seed.toString(36).toUpperCase()
    this.openModal(`
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="intro-title">
        <div class="modal-hero">
          <div class="modal-kicker">Simulador educativo · Administración agropecuaria</div>
          <h2 id="intro-title">Tomas las riendas de la UPA La Esperanza</h2>
          <p>Acabas de ser designado administrador de una unidad de producción agrícola venezolana. La finca tiene tierra, animales, personal y equipos, pero también cercas rotas, maleza, cuentas atrasadas y máquinas cansadas. Administrarás entre 15 y 20 ejercicios fiscales de 365 días: cada cierre se audita, se evalúa y abre el siguiente periodo con el balance anterior.</p>
        </div>
        <div class="modal-body">
          <div class="modal-grid">
            <div class="modal-tile"><strong>1. Planificar</strong><span>Decide qué atender primero, cuándo comprar insumos y cómo rotar el rebaño.</span></div>
            <div class="modal-tile"><strong>2. Organizar</strong><span>Asigna tareas, mantén equipos y controla existencias con criterio FEFO.</span></div>
            <div class="modal-tile"><strong>3. Dirigir</strong><span>Paga la nómina, motiva al equipo y comunica prioridades bajo presión.</span></div>
            <div class="modal-tile"><strong>4. Controlar</strong><span>Audita el libro diario Debe/Haber, los indicadores y las alertas antes de cada cierre.</span></div>
          </div>

          <div class="modal-section">
            <h3>Sistemas que ahora puedes gestionar</h3>
            <ul>
              <li><strong>Misiones y eventos:</strong> compromisos con plazo, recompensa y penalidad; cada resolución deja asiento contable.</li>
              <li><strong>Personal:</strong> cualificación, moral, estrés, energía, hambre, herramientas, protección, contratación y capacitación.</li>
              <li><strong>Campo:</strong> conuco, dietas del equipo y plantas silvestres que pueden investigarse o revelarse con los vecinos.</li>
              <li><strong>Equipos:</strong> forja de herramientas, obras con albañil/herrero y equipación de cada trabajador.</li>
              <li><strong>Comercio:</strong> crédito bancario o vecinal, trueques locales y relación vecinal con bonos de precio.</li>
              <li><strong>Catástrofes:</strong> terremoto, inundación, tsunami, huracán, invasión zombi, extraterrestres y dragón. Puede ocurrir una por ejercicio.</li>
            </ul>
          </div>

          <div class="modal-section">
            <h3>Cómo funciona</h3>
            <ul>
              <li><strong>El tiempo corre:</strong> 1 minuto real equivale a 1 día. Usa pausa y velocidades 1x, 2x o 4x.</li>
              <li><strong>El ejercicio fiscal:</strong> dura 365 días. Al cierre se ajusta el inventario, se deprecia la maquinaria, se cierran ingresos y gastos y se calcula el resultado.</li>
              <li><strong>Evaluación:</strong> la junta revisa liquidez, deuda, resultado y daños. Puede dar condecoración con bono, cheque o vale para pagar daños.</li>
              <li><strong>Continuidad:</strong> el balance final se convierte en balance inicial del siguiente ejercicio; se conservan personal, maquinaria, inventario y deudas.</li>
              <li><strong>Libros:</strong> cada compra, misión, evento y cierre se asienta por partida doble con columnas Debe y Haber.</li>
              <li><strong>La nómina vence cada 15 días:</strong> pagar tarde baja la moral y puede provocar renuncias.</li>
              <li><strong>El objetivo:</strong> completar todos los ejercicios con la UPA en pie y una gestión financieramente sostenible.</li>
            </ul>
          </div>

          <div class="modal-section">
            <h3>Atajos</h3>
            <p><strong>Espacio</strong> pausa o continúa · <strong>1 / 2 / 4</strong> cambia la velocidad · <strong>WASD</strong> o flechas mueven la cámara · <strong>rueda</strong> hace zoom.</p>
          </div>
        </div>
        <div class="modal-foot">
          <span class="small-note">Partida reproducible: <span class="seed-chip">${esc(seed)}</span></span>
          <button class="btn primary" data-action="start">Empezar la gestión</button>
        </div>
      </div>
    `)
  }

  private showHelp(): void {
    if (this.game.started && !this.game.paused && !this.game.over) {
      this.game.setSpeed(0)
      this.resumeAfterModal = true
    } else {
      this.resumeAfterModal = false
    }
    this.openModal(`
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="help-title">
        <div class="modal-hero">
          <div class="modal-kicker">Guía rápida</div>
          <h2 id="help-title">Cómo jugar</h2>
          <p>El simulador evalúa tus decisiones de gestión, no tu destreza con el teclado. Una buena administración anticipa problemas y documenta lo que ocurre.</p>
        </div>
        <div class="modal-body">
          <div class="modal-section">
            <h3>Ciclo de gestión</h3>
            <ul>
              <li><strong>Planificar:</strong> revisa Resumen, Potreros y Misiones antes de acelerar el tiempo.</li>
              <li><strong>Organizar:</strong> asigna tareas según cualificación y herramienta, compra insumos y programa mantenimiento.</li>
              <li><strong>Dirigir:</strong> paga la nómina, capacita o da de baja personal temporal y revisa la dieta del equipo.</li>
              <li><strong>Controlar:</strong> usa Registro y el flash de decisiones para conectar cada acción con su efecto.</li>
            </ul>
          </div>
          <div class="modal-section">
            <h3>Reglas clave del ciclo fiscal</h3>
            <ul>
              <li>1 minuto real = 1 día. Cada ejercicio dura <strong>365 días</strong> y la partida encadena entre <strong>15 y 20 ejercicios</strong>.</li>
              <li>El día 365 se cierran los libros: ajuste de inventario, depreciación del 10%, cierre de ingresos y gastos y traslado del resultado a ganancias y pérdidas.</li>
              <li>La junta evalúa al administrador: condecoración con bono, cheque o vale para pagar daños. El premio entra en caja; el vale queda como cuenta por pagar.</li>
              <li>El balance final abre el siguiente ejercicio. No se reinician la nómina, la maquinaria, el inventario ni las deudas.</li>
              <li>En <strong>Libros</strong> verás cada asiento con columnas <strong>Debe/Haber</strong>; el total de cargos siempre iguala el total de abonos.</li>
              <li>Las misiones vencen: revisa el progreso y el plazo. Una amenaza sin especialista cuesta dinero y moral.</li>
              <li>Una tarea solo puede asignarse si el trabajador tiene cualificación, herramienta y protección; energía y hambre afectan su éxito.</li>
              <li>Puede ocurrir una catástrofe por ejercicio entre los días 25 y 345: terremoto, inundación, tsunami, huracán, zombis, extraterrestres o dragón.</li>
              <li>El inventario usa FEFO: primero vence, primero sale. Sin camión no se vende la leche; sin bomba no hay riego.</li>
            </ul>
          </div>
          <div class="modal-section">
            <h3>Controles</h3>
            <p><strong>Espacio</strong> pausa · <strong>1 / 2 / 4</strong> velocidad · <strong>WASD</strong> o flechas cámara · <strong>rueda</strong> zoom · <strong>Esc</strong> cierra esta ayuda.</p>
          </div>
        </div>
        <div class="modal-foot">
          <span class="small-note">La partida queda en pausa mientras lees.</span>
          <button class="btn primary" data-action="close-modal">Continuar</button>
        </div>
      </div>
    `)
  }

  openHelp(): void {
    if (this.game.over && this.lastReport) {
      this.showGameOver(this.lastReport)
      return
    }
    if (!this.game.started) {
      this.showIntro()
      return
    }
    this.showHelp()
  }

  /** Se llama al cerrar el día 365: muestra el balance, la evaluación y el nuevo ejercicio. */
  showExerciseClose(result: ExerciseCloseResult): void {
    this.resumeAfterModal = this.game.started && !this.game.over
    const closed = result.closed
    const cats = closed.catastrophes.length
      ? closed.catastrophes
          .map(
            (c) =>
              `<li><strong>Día ${c.day}:</strong> ${esc(c.title)} · ${money(c.lossValue)} · ${c.animalsLost} animal(es) · ${c.tasksCreated} tarea(s).</li>`,
          )
          .join('')
      : '<li>El ejercicio terminó sin catástrofes.</li>'

    this.openModal(`
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="close-title">
        <div class="report-hero close-hero">
          <div class="verdict-icon big" aria-hidden="true">${esc(closed.verdict.icon)}</div>
          <div class="report-headline">
            <div class="modal-kicker">Cierre del ejercicio ${result.exercise} de ${result.totalExercises}</div>
            <h2 id="close-title">${esc(closed.verdict.title)}</h2>
            <p>${esc(closed.verdict.message)}</p>
          </div>
          <div class="report-score"><b>${closed.verdict.score}</b><span>evaluación / 100</span></div>
        </div>
        <div class="modal-body">
          <div class="report-grid">
            <div class="report-stat"><span>Resultado del ejercicio</span><b style="color:${closed.netIncome >= 0 ? 'var(--green)' : 'var(--red)'}">${money(closed.netIncome)}</b></div>
            <div class="report-stat"><span>Ingresos</span><b>${money(closed.revenue)}</b></div>
            <div class="report-stat"><span>Gastos y pérdidas</span><b>${money(closed.expenses)}</b></div>
            <div class="report-stat"><span>Estado financiero</span><b>${STATUS_LABEL[closed.indicators.status]}</b></div>
            <div class="report-stat"><span>Prueba ácida</span><b>${ratioText(closed.indicators.acidTest)}</b></div>
            <div class="report-stat"><span>Asientos archivados</span><b>${closed.entries.length}</b></div>
          </div>

          ${this.verdictCard(closed.verdict)}

          <div class="modal-section">
            <h3>Balance y estado de resultados del cierre</h3>
            ${this.financialCards(closed.indicators)}
          </div>

          <div class="modal-section">
            <h3>Catástrofes del ejercicio</h3>
            <ul class="report-notes">${cats}</ul>
          </div>

          <div class="modal-section">
            <h3>Últimos asientos antes del cierre</h3>
            ${this.journalTable(closed.entries, 10, 'No hay asientos en este ejercicio.')}
          </div>

          <div class="modal-section">
            <h3>Nuevo período</h3>
            <p>El balance final se abre como balance inicial del ejercicio ${result.exercise + 1}. Se conservan la nómina, el inventario, las deudas y el estado de la maquinaria. El libro diario comienza con un asiento de apertura por partida doble.</p>
          </div>
        </div>
        <div class="modal-foot">
          <span class="small-note">La simulación quedó en pausa para que revises el cierre.</span>
          <button class="btn primary" data-action="close-modal">Continuar al ejercicio ${result.exercise + 1}</button>
        </div>
      </div>
    `)
  }

  showGameOver(report: GameReport): void {
    this.resumeAfterModal = false
    this.lastReport = report
    const low = report.grade === 'C' || report.grade === 'D'
    const finalClosed = report.closedExercises.at(-1) ?? null
    const indicators = finalClosed?.indicators ?? this.game.financialSnapshot().indicators
    const verdict = report.finalVerdict
    const history = finalClosed?.history.length ? finalClosed.history : report.history
    const maxCash = Math.max(1, ...history.map((h) => Math.abs(h.cash)))
    const bars = history.length
      ? history
          .map((h) => {
            const height = Math.max(4, Math.round((Math.abs(h.cash) / maxCash) * 64))
            return `<div class="bar ${h.cash < 0 ? 'neg' : ''}" style="height:${height}px" title="Día ${h.day}: ${money(h.cash)}"></div>`
          })
          .join('')
      : ''
    const catastrophes = report.closedExercises.flatMap((closed) =>
      closed.catastrophes.map((c) => ({ ...c, exercise: closed.exercise })),
    )

    const stat = (label: string, value: string): string =>
      `<div class="report-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`

    this.openModal(`
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div class="report-hero close-hero">
          <div class="grade-badge ${low ? 'low' : ''}">${esc(report.grade)}</div>
          <div class="report-headline">
            <div class="modal-kicker">${report.victory ? 'Partida completada' : 'Gestión terminada'} · Ejercicio ${report.exercise}/${report.totalExercises} · Día ${report.day}/${FISCAL_DAYS}</div>
            <h2 id="report-title">${esc(report.title)}</h2>
            <p>${esc(report.reason)}</p>
          </div>
          <div class="report-score"><b>${report.score}</b><span>puntaje final</span></div>
        </div>
        <div class="modal-body">
          <div class="report-grid">
            ${stat('Ejercicios cerrados', `${report.closedExercises.length}/${report.totalExercises}`)}
            ${stat('Caja final', money(report.cash))}
            ${stat('Resultado del último ejercicio', money(finalClosed?.netIncome ?? 0))}
            ${stat('Situación financiera', STATUS_LABEL[indicators.status])}
            ${stat('Prueba ácida', ratioText(indicators.acidTest))}
            ${stat('Moral promedio', `${report.morale.toFixed(0)} / 100`)}
            ${stat('Leche vendida', `${report.stats.milkSold.toFixed(0)} L`)}
            ${stat('Tareas completadas', String(report.stats.tasksDone))}
            ${stat('Merma y pérdidas', money(report.stats.wasteValue))}
            ${stat('Incidentes', String(report.stats.incidents))}
            ${stat('Animales perdidos', String(report.stats.animalsLost))}
            ${stat('Nóminas atrasadas', String(report.stats.payrollLate))}
          </div>

          <div class="modal-section">
            <h3>Evaluación final del administrador</h3>
            ${verdict ? this.verdictCard(verdict) : '<p class="tiny muted">La partida terminó antes del primer cierre fiscal, por lo que la junta aún no emitió evaluación.</p>'}
            <div class="report-grid compact">
              ${stat('Condecoraciones', String(report.stats.decorations))}
              ${stat('Cheques recibidos', String(report.stats.cheques))}
              ${stat('Vales firmados', String(report.stats.vales))}
              ${stat('Catástrofes', String(report.stats.catastrophes))}
              ${stat('Pérdida por catástrofes', money(report.stats.catastropheLoss))}
            </div>
          </div>

          <div class="modal-section">
            <h3>Estado financiero final</h3>
            ${this.financialCards(indicators)}
          </div>

          <div class="modal-section">
            <h3>Ejercicios fiscales archivados</h3>
            ${
              report.closedExercises.length
                ? `<div class="archive-list">${report.closedExercises
                    .map(
                      (closed) => `<div class="archive-row">
                        <strong>Ejercicio ${closed.exercise}</strong>
                        <span>D${closed.startDay}–D${closed.endDay} · ${closed.entries.length} asientos</span>
                        <span class="${closed.netIncome >= 0 ? 'positive' : 'negative'}">${money(closed.netIncome)}</span>
                        <span>${esc(STATUS_LABEL[closed.indicators.status])}</span>
                        <span>${esc(closed.verdict.icon)} ${esc(closed.verdict.title)}</span>
                      </div>`,
                    )
                    .join('')}</div>`
                : '<p class="tiny muted">No se completó ningún cierre fiscal.</p>'
            }
            <p class="tiny muted">Cada cierre conserva su libro diario completo, su balance y su evaluación en la pestaña Libros.</p>
          </div>

          <div class="modal-section">
            <h3>Catástrofes de la partida</h3>
            ${
              catastrophes.length
                ? `<ul class="report-notes">${catastrophes
                    .map(
                      (c) => `<li><strong>E${c.exercise} · Día ${c.day}:</strong> ${esc(c.title)} · ${money(c.lossValue)} · ${c.animalsLost} animal(es) · ${c.tasksCreated} tarea(s).</li>`,
                    )
                    .join('')}</ul>`
                : '<p class="tiny muted">Ninguna catástrofe golpeó la UPA en esta partida.</p>'
            }
          </div>

          <div class="modal-section">
            <h3>Indicadores operativos</h3>
            <div class="report-grid compact">
              ${stat('Misiones cumplidas', String(report.stats.missionsDone))}
              ${stat('Misiones fallidas', String(report.stats.missionsFailed))}
              ${stat('Ingreso por misiones', money(report.stats.missionReward))}
              ${stat('Penalidades', money(report.stats.missionPenalty))}
              ${stat('Amenazas resueltas', String(report.stats.dangersResolved))}
              ${stat('Amenazas fallidas', String(report.stats.dangersFailed))}
              ${stat('Contrataciones', String(report.stats.hires))}
              ${stat('Capacitaciones', String(report.stats.trainings))}
              ${stat('Costo de personal', money(report.stats.staffingCost))}
              ${stat('Obras terminadas', String(report.stats.structuresBuilt))}
              ${stat('Herramientas forjadas', String(report.stats.toolsCrafted))}
              ${stat('Herramientas rotas', String(report.stats.toolsBroken))}
              ${stat('Cosechas de conuco', String(report.stats.conucoHarvests))}
              ${stat('Pescado obtenido', `${report.stats.fishCaught.toFixed(0)} kg`)}
              ${stat('Préstamos tomados', String(report.stats.loansTaken))}
              ${stat('Intereses y recargos', money(report.stats.loanInterest))}
              ${stat('Deudas vencidas', String(report.stats.debtsLate))}
              ${stat('Trueques locales', String(report.stats.tradesDone))}
              ${stat('Ahorro por trueques', money(report.stats.tradeSavings))}
              ${stat('Relación vecinal', `${report.stats.relation.toFixed(0)} / 100`)}
              ${stat('Plantas identificadas', String(report.stats.plantsIdentified))}
              ${stat('Incidentes sin protección', String(report.stats.ppeIncidents))}
              ${stat('Raciones servidas', String(report.stats.mealsServed))}
              ${stat('Comidas compradas', String(report.stats.mealsPaid))}
              ${stat('Agotamientos', String(report.stats.exhaustions))}
              ${stat('Tareas fallidas', String(report.stats.taskFailures))}
            </div>
            <p class="tiny muted">Estos indicadores son informativos: no modifican la fórmula de puntaje ni los umbrales A/B/C/D.</p>
          </div>

          <div class="modal-section">
            <h3>Lectura de la partida</h3>
            <ul class="report-notes">
              ${report.notes.map((note) => `<li>${esc(note)}</li>`).join('')}
            </ul>
          </div>

          <div class="modal-section">
            <h3>Evolución de la caja en el último ejercicio</h3>
            ${
              bars
                ? `<div class="history-chart">${bars}</div>
                   <div class="history-legend"><span>Día ${history[0].day}</span><span>Cierre de cada día</span><span>Día ${history[history.length - 1].day}</span></div>`
                : '<p class="tiny muted">No se registraron cierres diarios.</p>'
            }
          </div>

          <p class="tiny muted">El puntaje conserva la fórmula original: caja, producción, tareas, mermas, moral, incidentes, atrasos y bono final. La calificación va de A (excelente) a D (gestión deficiente).</p>
        </div>
        <div class="modal-foot">
          <span class="small-note">Analiza qué decisiones causaron el resultado antes de reiniciar.</span>
          <div class="btn-row">
            <button class="btn ghost" data-action="close-modal">Ver el mapa</button>
            <button class="btn primary" data-action="restart">Nueva partida</button>
          </div>
        </div>
      </div>
    `)
  }
}
