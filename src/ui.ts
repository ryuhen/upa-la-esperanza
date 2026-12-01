import { CAMPAIGN_DAYS, ITEMS, PAYROLL_INTERVAL, type ItemId } from './config'
import { formatClock, formatMoney, formatNumber } from './core'
import type { Game, GameReport } from './game'
import type { Renderer } from './render'
import { WEATHER_ICON, WEATHER_LABEL } from './systems'
import type { LogKind, Worker } from './types'

type TabId = 'resumen' | 'potreros' | 'tareas' | 'insumos' | 'nomina' | 'equipos' | 'registro'

const PRIORITY_LABEL = ['Alta', 'Normal', 'Baja'] as const
const WORKER_STATE: Record<Worker['state'], string> = {
  idle: 'Libre',
  caminando: 'En camino',
  trabajando: 'Trabajando',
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
  private badgeNomina: HTMLElement
  private badgeEquipos: HTMLElement
  private speedButtons: HTMLButtonElement[]
  private payrollStat: HTMLElement | null

  private elapsed = 0
  private panelElapsed = 0
  private lastPanelHtml = ''
  private lastSelectedHtml = ''
  private lastDay = 0
  private bannerTimer: number | undefined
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
    this.badgeNomina = this.must<HTMLElement>('badge-nomina')
    this.badgeEquipos = this.must<HTMLElement>('badge-equipos')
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

    this.setText('st-day', `${Math.min(g.day, CAMPAIGN_DAYS)} / ${CAMPAIGN_DAYS}`)
    this.setText('st-clock', formatClock(g.dayTime))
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

    if (g.payrollDue) {
      this.setText('st-payroll', 'Pendiente')
      this.setText('st-payroll-note', `${money(g.payrollTotal())} · desde día ${g.nextPayrollDay}`)
    } else {
      this.setText('st-payroll', `Día ${g.nextPayrollDay}`)
      this.setText('st-payroll-note', `${money(g.payrollTotal())} · ${Math.max(0, g.nextPayrollDay - g.day)} días`)
    }
    this.payrollStat?.classList.toggle('due', g.payrollDue)
  }

  private updateBadges(): void {
    const tasks = this.game.tasks.length
    this.badgeTareas.textContent = String(tasks)
    this.badgeTareas.classList.toggle('hidden', tasks === 0)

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
    const text = `Día ${Math.min(g.day, CAMPAIGN_DAYS)} · ${g.seasonLabel} · ${WEATHER_ICON[g.weather.kind]} ${WEATHER_LABEL[g.weather.kind]}`
    this.dayBanner.textContent = text
    this.dayBanner.classList.add('show')
    if (this.bannerTimer !== undefined) window.clearTimeout(this.bannerTimer)
    this.bannerTimer = window.setTimeout(() => {
      this.dayBanner.classList.remove('show')
    }, 3400)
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
      case 'insumos':
        html = this.panelInsumos()
        break
      case 'nomina':
        html = this.panelNomina()
        break
      case 'equipos':
        html = this.panelEquipos()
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

  private panelResumen(): string {
    const g = this.game
    const cows = g.cows().length
    const broken = g.equipment.brokenList().length
    const avg = g.avgMorale()
    const expiring = this.expiringItems()
    const day = Math.min(g.day, CAMPAIGN_DAYS)
    const progress = clamp01(day / CAMPAIGN_DAYS) * 100
    const alerts = this.buildAlerts(expiring)

    const objective = (ok: boolean, text: string, critical = false): string =>
      `<li class="${ok ? 'done' : critical ? 'miss' : ''}"><span class="check">${ok ? '✓' : critical ? '!' : '·'}</span><span>${text}</span></li>`

    const meetingOk = g.day - g.lastMeetingDay >= 3 && g.finance.cash >= 60
    const trainingOk = g.day - g.lastTrainingDay >= 4 && g.finance.cash >= 140
    const meetingNote = g.day - g.lastMeetingDay >= 3 ? '$60 · +8 moral' : `Disponible el día ${g.lastMeetingDay + 3}`
    const trainingNote = g.day - g.lastTrainingDay >= 4 ? '$140 · +5 habilidad' : `Disponible el día ${g.lastTrainingDay + 4}`

    return `
      ${this.head('Resumen de gestión', `Día ${day} de ${CAMPAIGN_DAYS} · ${g.seasonLabel}`, g.payrollDue ? 'Nómina pendiente' : 'Al día', g.payrollDue ? 'danger' : '')}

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
          <span class="kpi-sub">${g.stats.incidents} en campaña</span>
        </div>
        <div class="kpi">
          <span class="kpi-label">Inventario</span>
          <span class="kpi-value">${money(g.inventory.value())}</span>
          <span class="kpi-sub">${expiring.length} lote(s) por vencer</span>
        </div>
      </div>

      <section class="card">
        <div class="card-title">Progreso de la campaña <span class="mini">${day}/${CAMPAIGN_DAYS} días</span></div>
        <div class="progress-row"><span>Cumplir los 30 días con la UPA en pie</span><strong>${pct(progress / 100)}%</strong></div>
        <div class="meter gold"><span style="width:${progress}%"></span></div>
      </section>

      <section class="card">
        <div class="card-title">Objetivos de gestión</div>
        <ul class="checklist">
          ${objective(day >= CAMPAIGN_DAYS && g.over && (this.lastReport?.victory ?? false), `Completar la campaña de ${CAMPAIGN_DAYS} días`)}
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
        else if (st.weeds > 0.5) status = '⚠ Maleza alta: compite con el pasto.'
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
          <div class="zone-note">${esc(status)}</div>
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
        return `
          <article class="task-card p${task.priority}">
            <div class="task-top">
              <span class="prio-chip p${task.priority}">${PRIORITY_LABEL[task.priority]}</span>
              <strong>${esc(task.title)}</strong>
            </div>
            <div class="task-meta">
              <span>${esc(zone)}</span>
              <span>${workerNote}</span>
              ${task.cost > 0 ? `<span>Costo ${money(task.cost)}</span>` : ''}
            </div>
            <div class="task-progress">
              <div class="meter thin ${task.priority === 0 ? 'red' : task.priority === 1 ? 'gold' : 'blue'}"><span style="width:${progress}%"></span></div>
              <b>${Math.round(progress)}%</b>
            </div>
            <div class="task-actions">
              ${unassigned ? `<button class="btn small good" data-action="assign-task" data-id="${task.id}">Asignar libre</button>` : ''}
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
          <button class="btn small" data-action="training" ${trainingOk ? '' : 'disabled'} title="${esc(trainingNote)}">🎓 Capacitar ($140)</button>
        </div>
        <p class="tiny muted" style="margin:6px 0 0">${esc(meetingNote)} · ${esc(trainingNote)}</p>
      </section>

      <div class="list">${workers || '<div class="empty">No queda personal en la UPA.</div>'}</div>
    `
  }

  private panelEquipos(): string {
    const g = this.game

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

    const broken = g.equipment.brokenList().length
    return `
      ${this.head('Equipos y mantenimiento', 'Prevenir cuesta menos que reparar', broken ? `${broken} averiado(s)` : 'Todo operativo', broken ? 'danger' : '')}
      <div class="alert ${broken ? '' : 'good'}" style="margin-bottom:10px">
        <span class="alert-icon">${broken ? '🛠️' : '✓'}</span>
        <span>${broken ? 'Un equipo averiado frena la operación y genera una tarea urgente. Puedes repararlo aquí o dejar que un trabajador complete la tarea.' : 'Mantén la integridad por encima de 40% para reducir fallas. El mantenimiento preventivo es más barato que la reparación.'}</span>
      </div>
      <div class="list">${cards}</div>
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
          <p>Acabas de ser designado administrador de una unidad de producción agrícola venezolana. La finca tiene tierra, animales, personal y equipos, pero también cercas rotas, maleza, cuentas atrasadas y máquinas cansadas. Tienes 30 días para demostrar que sabes planificar, organizar, dirigir y controlar.</p>
        </div>
        <div class="modal-body">
          <div class="modal-grid">
            <div class="modal-tile"><strong>1. Planificar</strong><span>Decide qué atender primero, cuándo comprar insumos y cómo rotar el rebaño.</span></div>
            <div class="modal-tile"><strong>2. Organizar</strong><span>Asigna tareas, mantén equipos y controla existencias con criterio FEFO.</span></div>
            <div class="modal-tile"><strong>3. Dirigir</strong><span>Paga la nómina, motiva al equipo y comunica prioridades bajo presión.</span></div>
            <div class="modal-tile"><strong>4. Controlar</strong><span>Revisa indicadores, costos, mermas e incidentes para corregir a tiempo.</span></div>
          </div>

          <div class="modal-section">
            <h3>Cómo funciona</h3>
            <ul>
              <li><strong>El tiempo corre:</strong> 1 minuto real equivale a 1 día. Usa pausa y velocidades 1x, 2x o 4x.</li>
              <li><strong>El mapa es tu finca:</strong> haz clic en una casilla para inspeccionar el potrero, regar o mover el rebaño.</li>
              <li><strong>Siempre hay algo que hacer:</strong> cercas, maleza, lodo, plagas, incendios, enfermedades y fallas mecánicas.</li>
              <li><strong>La nómina vence cada 15 días:</strong> pagar tarde baja la moral y puede provocar renuncias.</li>
              <li><strong>El objetivo:</strong> llegar al día 30 con caja positiva, el rebaño vivo, los equipos operativos y la nómina al día.</li>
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
              <li><strong>Planificar:</strong> revisa el Resumen y los Potreros antes de acelerar el tiempo.</li>
              <li><strong>Organizar:</strong> asigna tareas, compra insumos y programa mantenimiento.</li>
              <li><strong>Dirigir:</strong> paga la nómina, convoca reuniones y capacita al personal.</li>
              <li><strong>Controlar:</strong> usa el Registro para comparar ingresos, egresos, mermas e incidentes.</li>
            </ul>
          </div>
          <div class="modal-section">
            <h3>Reglas clave</h3>
            <ul>
              <li>1 minuto real = 1 día. La campaña dura 30 días.</li>
              <li>El pasto crece con luz y humedad. Si la biomasa baja de 30%, rota el rebaño o riega.</li>
              <li>El inventario usa FEFO: primero vence, primero sale. Los lotes vencidos son pérdida contable.</li>
              <li>Sin bomba no hay agua para bebederos ni combate de incendios. Sin camión no se vende la leche.</li>
              <li>La moral baja con tareas atrasadas, nómina impaga y exceso de trabajo.</li>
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

  showGameOver(report: GameReport): void {
    this.resumeAfterModal = false
    this.lastReport = report
    const low = report.grade === 'C' || report.grade === 'D'
    const day = Math.min(report.day, CAMPAIGN_DAYS)
    const history = report.history.slice(-CAMPAIGN_DAYS)
    const maxCash = Math.max(1, ...history.map((h) => Math.abs(h.cash)))
    const bars = history.length
      ? history
          .map((h) => {
            const height = Math.max(4, Math.round((Math.abs(h.cash) / maxCash) * 64))
            return `<div class="bar ${h.cash < 0 ? 'neg' : ''}" style="height:${height}px" title="Día ${h.day}: ${money(h.cash)}"></div>`
          })
          .join('')
      : ''

    const stat = (label: string, value: string): string =>
      `<div class="report-stat"><span>${esc(label)}</span><b>${esc(value)}</b></div>`

    this.openModal(`
      <div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="report-title">
        <div class="report-hero">
          <div class="grade-badge ${low ? 'low' : ''}">${esc(report.grade)}</div>
          <div class="report-headline">
            <div class="modal-kicker">${report.victory ? 'Campaña completada' : 'Gestión terminada'} · Día ${day}</div>
            <h2 id="report-title">${esc(report.title)}</h2>
            <p>${esc(report.reason)}</p>
          </div>
          <div class="report-score"><b>${report.score}</b><span>puntaje</span></div>
        </div>
        <div class="modal-body">
          <div class="report-grid">
            ${stat('Caja final', money(report.cash))}
            ${stat('Moral promedio', `${report.morale.toFixed(0)} / 100`)}
            ${stat('Leche vendida', `${report.stats.milkSold.toFixed(0)} L`)}
            ${stat('Tareas completadas', String(report.stats.tasksDone))}
            ${stat('Merma y pérdidas', money(report.stats.wasteValue))}
            ${stat('Incidentes', String(report.stats.incidents))}
            ${stat('Reparaciones', String(report.stats.repairs))}
            ${stat('Animales perdidos', String(report.stats.animalsLost))}
            ${stat('Nóminas atrasadas', String(report.stats.payrollLate))}
          </div>

          <div class="modal-section">
            <h3>Lectura del período</h3>
            <ul class="report-notes">
              ${report.notes.map((note) => `<li>${esc(note)}</li>`).join('')}
            </ul>
          </div>

          <div class="modal-section">
            <h3>Evolución de la caja</h3>
            ${
              bars
                ? `<div class="history-chart">${bars}</div>
                   <div class="history-legend"><span>Día ${history[0].day}</span><span>Cierre de cada día</span><span>Día ${history[history.length - 1].day}</span></div>`
                : '<p class="tiny muted">No se registraron cierres diarios.</p>'
            }
          </div>

          <p class="tiny muted">El puntaje combina caja, producción, tareas completadas, mermas, moral e incidentes. La calificación va de A (excelente) a D (gestión deficiente).</p>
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
