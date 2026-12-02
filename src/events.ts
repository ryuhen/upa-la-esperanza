import { ITEMS, WEED_WILDLIFE_THRESHOLD, type ItemId } from './config'
import type { Game } from './game'
import { ZONE_PARCELA } from './map'
import { spawnEventMission } from './missions'
import { T, type Animal } from './types'

interface WeightedEvent {
  w: number
  run: () => void
}

function randPastureZone(game: Game): number {
  const zones = game.map.zones.filter((z) => z.kind === 'pasture')
  return game.rng.pick(zones).id
}

function randomAnimal(game: Game, kind?: Animal['kind']): Animal | null {
  const list = kind
    ? game.animals.filter((a) => a.kind === kind)
    : [...game.animals]
  if (!list.length) return null
  return game.rng.pick(list)
}

function findDryFuel(game: Game): { x: number; y: number } | null {
  const m = game.map
  for (let n = 0; n < 260; n++) {
    const x = game.rng.int(1, m.w - 2)
    const y = game.rng.int(1, m.h - 2)
    const i = m.idx(x, y)
    if (m.kind[i] !== T.Pasture) continue
    if (m.biomass[i] < 0.42) continue
    if (m.moisture[i] > 0.48) continue
    const z = m.zones[m.zoneAt(x, y)]
    if (z?.kind !== 'pasture') continue
    return { x, y }
  }
  return null
}

function steal(game: Game): void {
  const animal = game.rng.chance(0.4) ? randomAnimal(game) : null
  if (animal && game.rng.chance(0.5)) {
    game.animals = game.animals.filter((a) => a.id !== animal.id)
    game.tasks = game.tasks.filter((t) => t.data.animalId !== animal.id)
    const loss = game.rng.int(600, 1000)
    game.finance.journal(
      `Robo de animal: ${animal.name}`,
      game.day,
      game.dayTime,
      [
        { account: 'perdidas', debit: loss, credit: 0 },
        { account: 'activos', debit: 0, credit: loss },
      ],
      {
        category: 'merma',
        kind: 'neutral',
        detail: 'Pérdida de un animal del rebaño; se da de baja su valor en libros y no hay movimiento de caja.',
      },
    )
    game.stats.animalsLost++
    game.stats.incidents++
    game.addLog('bad', `Cuatreros se llevaron a ${animal.name}. La cerca rota facilitó la entrada.`)
    game.toast('¡Robo de animal!', 'bad')
    return
  }
  const items = Object.keys(ITEMS) as ItemId[]
  const item = game.rng.pick(items)
  const qty = game.inventory.total(item)
  if (qty > 0) {
    const stolen = game.inventory.consume(item, qty * game.rng.range(0.2, 0.5))
    const value = stolen.value
    game.stats.wasteValue += value
    game.stats.incidents++
    game.finance.loss(value, `Robo de ${stolen.qty.toFixed(0)} de ${ITEMS[item].name}`, game.day, game.dayTime, {
      category: 'merma',
      detail: 'Cuatreros entraron al almacén; el inventario se da de baja.',
    })
    game.addLog('bad', `Cuatreros entraron al almacén y se llevaron ${stolen.qty.toFixed(0)} de ${ITEMS[item].name}.`)
    game.toast('¡Robo en el almacén!', 'bad')
  } else {
    const amount = game.rng.int(80, 220)
    game.finance.spend(amount, 'Pérdida por cuatreros', game.day, game.dayTime, {
      category: 'merma',
      counterAccount: 'perdidas',
      detail: 'Dinero sustraído de la oficina; no hay contraprestación.',
    })
    game.stats.incidents++
    game.addLog('bad', `Cuatreros forzaron la oficina y sustrajeron $${amount}.`)
    game.toast('¡Robo en la oficina!', 'bad')
  }
}

export function triggerRandomEvent(game: Game): void {
  const rng = game.rng
  const drySeason = game.weather.season === 0
  const wetSeason = game.weather.season === 1
  const events: WeightedEvent[] = []
  const add = (w: number, run: () => void): void => {
    if (w > 0) events.push({ w, run })
  }

  add(2.0, () => {
    game.weather.kind = 'tormenta'
    game.weather.update(game.dayTime, game.droughtDays > 0, game.floodDays > 0)
    game.addLog('warn', 'Un aguacero torrencial cae sobre la UPA: caminos y potreros se encharcan.')
    game.toast('Aguacero torrencial', 'warn')
  })

  add(drySeason ? 1.7 : 0.6, () => {
    game.droughtDays = Math.max(game.droughtDays, 2)
    game.weather.kind = 'calor'
    game.weather.update(game.dayTime, true, false)
    game.addLog('bad', 'Sequía: el pasto se agosta y los bebederos bajan de nivel.')
    game.toast('Sequía en la UPA', 'bad')
  })

  add(wetSeason ? 2.2 : 0.5, () => {
    game.floodDays = Math.max(game.floodDays, 2)
    game.weather.kind = 'tormenta'
    game.weather.update(game.dayTime, false, true)
    for (let i = 0; i < game.map.n; i++) {
      const k = game.map.kind[i]
      if (k === T.Road || k === T.Dirt || k === T.Pasture) {
        game.map.mud[i] = Math.min(1, game.map.mud[i] + 0.18)
        game.map.moisture[i] = Math.min(1, game.map.moisture[i] + 0.15)
      }
    }
    game.addLog('bad', 'Inundación: el caño desbordado corta caminos y llena de lodo los potreros.')
    game.toast('Inundación en la UPA', 'bad')
  })

  add(drySeason ? 2.6 : 0.55, () => {
    const spot = findDryFuel(game)
    if (spot && game.startFire(spot.x, spot.y)) {
      game.addLog('bad', 'Una chispa o un descuido encendió el pasto seco. El fuego avanza.')
    } else {
      game.addLog('info', 'Se reportó humo, pero no se encontró foco de incendio.')
    }
  })

  add(1.6 + game.weedPressure * 1.5, () => {
    const zone = rng.chance(0.45) ? ZONE_PARCELA : randPastureZone(game)
    game.scatterWeeds(zone, 0.22)
    if (zone === ZONE_PARCELA) game.damageCrop(zone, 0.08)
    const c = game.map.zoneCenter(zone)
    game.createTask('fumigar', c.x, c.y, { priority: 1, data: { zoneId: zone } })
    game.stats.incidents++
    game.addLog('warn', `Plaga detectada en ${game.zoneName(zone)}. Hay que fumigar antes de perder rendimiento.`)
    game.toast('Plaga detectada', 'warn')
  })

  add(game.isNight ? 2.4 : 0.35, () => {
    const fences = game.map.brokenFenceCount()
    if (!fences && rng.chance(0.55)) {
      game.addLog('info', 'Ronda nocturna sin novedad: los cuatreros no encontraron paso.')
      return
    }
    if (fences && rng.chance(0.4)) {
      game.damageFence(randPastureZone(game), 1)
    }
    steal(game)
  })

  add(1.25, () => {
    const zones = game.map.zones.filter(
      (z) => z.kind === 'pasture' && game.animalsInZone(z.id).filter((a) => a.kind === 'vaca').length >= 2,
    )
    if (!zones.length) return
    const zone = rng.pick(zones)
    const cows = game.animalsInZone(zone.id).filter((a) => a.kind === 'vaca')
    const a = rng.pick(cows)
    const b = rng.pick(cows.filter((c) => c.id !== a.id))
    if (!b) return
    a.health = Math.max(0, a.health - 12)
    b.health = Math.max(0, b.health - 12)
    a.stress = Math.min(100, a.stress + 22)
    b.stress = Math.min(100, b.stress + 22)
    game.stats.incidents++
    game.createTask('atender_animal', Math.floor(a.x), Math.floor(a.y), {
      priority: 0,
      data: { animalId: a.id },
    })
    game.addLog('warn', `Pelea de animales en ${zone.name}: ${a.name} y ${b.name} resultaron heridas.`)
    game.toast('Pelea de animales', 'warn')
  })

  add(1.15 + game.weedPressure * 1.8, () => {
    const zone = rng.chance(0.5) ? ZONE_PARCELA : randPastureZone(game)
    game.damageCrop(zone, 0.12)
    game.damageFence(zone, 1)
    game.stats.incidents++
    const cause = game.weedPressure > WEED_WILDLIFE_THRESHOLD ? 'La maleza alta sirvió de refugio y ' : ''
    game.addLog('warn', `${cause}fauna silvestre entró a la finca: dañó cercas y pisoteó cultivos.`)
    game.toast('Fauna silvestre en los cultivos', 'warn')
  })

  add(drySeason ? 0.7 : 0.35, () => {
    game.spawnDanger('tigre')
  })

  add(game.isNight ? 1.1 : 0.25, () => {
    game.spawnDanger('cuatreros')
  })

  add(game.snakeRisk * 2.2 + (game.weedPressure > WEED_WILDLIFE_THRESHOLD ? 0.4 : 0), () => {
    if (!game.spawnDanger('serpiente')) {
      game.scatterWeeds(randPastureZone(game), 0.12)
    }
  })

  add(1.4, () => {
    const tr = game.equipment.get('tractor')
    if (!tr || tr.broken) return
    tr.broken = true
    tr.integrity = Math.min(tr.integrity, 48)
    game.stats.incidents++
    const z = game.map.zones[randPastureZone(game)]
    const c = game.map.zoneCenter(z.id)
    game.createTask('desatascar', c.x, c.y, { priority: 1, data: { zoneId: z.id } })
    game.addLog('bad', 'El tractor quedó atascado en el lodo. Hay que liberarlo antes de usarlo.')
    game.toast('Tractor atascado', 'bad')
  })

  add(1.1, () => {
    const zone = randPastureZone(game)
    const z = game.map.zones[zone]
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = game.map.idx(x, y)
        if (game.map.kind[i] === T.Pasture) {
          game.map.biomass[i] = Math.min(1, game.map.biomass[i] + 0.12)
        }
      }
    }
    game.addLog('good', `Floración en ${z.name}: el pasto gana vigor y biomasa.`)
    game.toast('Floración: buen momento de pastoreo', 'good')
  })

  add(wetSeason ? 2.0 : 0.5, () => {
    const zone = randPastureZone(game)
    const z = game.map.zones[zone]
    for (let y = z.y; y < z.y + z.h; y++) {
      for (let x = z.x; x < z.x + z.w; x++) {
        const i = game.map.idx(x, y)
        if (game.map.kind[i] === T.Pasture && game.map.moisture[i] > 0.35) {
          game.map.biomass[i] = Math.min(1, game.map.biomass[i] + 0.16)
        }
      }
    }
    game.addLog('good', `Rebrote en ${z.name} tras las lluvias.`)
  })

  add(1.5, () => {
    const zone = randPastureZone(game)
    game.scatterWeeds(zone, 0.26)
    const c = game.map.zoneCenter(zone)
    game.createTask('desmalezar', c.x, c.y, { priority: 2, data: { zoneId: zone } })
    game.toast('Maleza en expansión', 'warn')
  })

  add(1.25, () => {
    const a = randomAnimal(game)
    if (!a) return
    a.sick = true
    a.health = Math.min(a.health, 60)
    game.stats.incidents++
    game.createTask('atender_animal', Math.floor(a.x), Math.floor(a.y), {
      priority: 0,
      data: { animalId: a.id },
    })
    game.addLog('bad', `Enfermedad: ${a.name} presenta síntomas y baja producción.`)
    game.toast(`${a.name} está enfermo`, 'bad')
  })

  add(1.2, () => {
    const up = rng.chance(0.5)
    game.market.milkPrice = Math.max(0.2, game.market.milkPrice * (up ? 1.18 : 0.84))
    game.addLog(
      up ? 'good' : 'warn',
      `Mercado: el precio de la leche ${up ? 'sube' : 'baja'} a $${game.market.milkPrice.toFixed(2)}/L.`,
    )
  })

  add(0.65, () => {
    if (game.equipment.get('bomba').broken) return
    game.breakEquipment('bomba')
    game.addLog('bad', 'La bomba de agua falló: bebederos y combate de incendios quedan comprometidos.')
  })

  add(drySeason ? 0.16 : 0, () => {
    game.droughtDays = Math.max(game.droughtDays, 4)
    game.weather.kind = 'calor'
    game.addLog('bad', 'SEQUÍA LEGENDARIA: días de calor extremo. Prioriza agua y forraje de reserva.')
    game.toast('¡Sequía legendaria!', 'bad')
  })

  add(wetSeason ? 0.16 : 0, () => {
    game.floodDays = Math.max(game.floodDays, 3)
    game.weather.kind = 'tormenta'
    for (let i = 0; i < game.map.n; i++) {
      const k = game.map.kind[i]
      if (k === T.Road || k === T.Dirt) game.map.mud[i] = 1
    }
    game.addLog('bad', 'INUNDACIÓN TERRIBLE: caminos anegados y logística al límite.')
    game.toast('¡Inundación terrible!', 'bad')
  })

  const total = events.reduce((s, e) => s + e.w, 0)
  if (total <= 0) return
  let roll = rng.next() * total
  for (const e of events) {
    roll -= e.w
    if (roll <= 0) {
      e.run()
      if (rng.chance(0.16) && !game.activeMissions().some((m) => m.source === 'evento')) {
        spawnEventMission(game)
      }
      return
    }
  }
}
