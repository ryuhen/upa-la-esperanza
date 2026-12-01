import {
  EVENT_MISSIONS,
  MAX_ACTIVE_MISSIONS,
  PLAN_MISSIONS,
  type MissionTemplate,
} from './config'
import type { Game } from './game'
import type { Mission } from './types'

function metricValue(game: Game, template: MissionTemplate): number {
  return game.stats[template.metric] ?? 0
}

function spawn(game: Game, template: MissionTemplate, source: Mission['source']): boolean {
  const active = game.activeMissions()
  if (active.length >= MAX_ACTIVE_MISSIONS) return false
  if (active.some((m) => m.title === template.title)) return false

  const mission: Mission = {
    id: game.nextEntityId(),
    title: template.title,
    detail: template.detail,
    metric: template.metric,
    source,
    target: template.amount,
    startValue: metricValue(game, template),
    progress: 0,
    startDay: game.day,
    deadlineDay: game.day + template.days,
    reward: template.reward,
    penalty: template.penalty,
    moraleReward: template.moraleReward ?? 0,
    moralePenalty: template.moralePenalty ?? 2,
    status: 'activa',
  }
  game.missions.push(mission)
  game.addLog('info', `Misión ${source === 'plan' ? 'del plan' : 'urgente'}: ${mission.title} (hasta D${mission.deadlineDay}).`)
  game.toast(`Nueva misión: ${mission.title}`, source === 'evento' ? 'warn' : 'info')
  return true
}

export function spawnPlanMission(game: Game): boolean {
  if (game.activeMissions().length >= MAX_ACTIVE_MISSIONS) return false
  return spawn(game, game.rng.pick(PLAN_MISSIONS), 'plan')
}

export function spawnEventMission(game: Game, title?: string): boolean {
  if (game.activeMissions().length >= MAX_ACTIVE_MISSIONS) return false
  const template = title
    ? EVENT_MISSIONS.find((m) => m.title === title) ?? game.rng.pick(EVENT_MISSIONS)
    : game.rng.pick(EVENT_MISSIONS)
  return spawn(game, template, 'evento')
}
