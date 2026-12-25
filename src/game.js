import {
  activeMode,
  strokeMood,
  hasPill,
  lowEnergy,
  playMood,
  sweetTurns,
  needsPill,
  playLimit,
  savedTraits,
  traitIds,
} from './modes.js'
export const stats = ['food', 'joy', 'energy', 'clean']
export const fresh = (now) => ({
  name: 'Персик',
  born: now,
  updated: now,
  sleeping: false,
  food: 78,
  joy: 90,
  energy: 65,
  clean: 85,
})

const clamp = (n) => Math.max(0, Math.min(100, n))
export const speeds = {
  slow: { name: 'Медленно', foodHours: 24, sleepMs: 8 * 3600000 },
  medium: { name: 'Средне', foodHours: 16, sleepMs: 5 * 60000 },
  fast: { name: 'Спидран', foodHours: 1.6, sleepMs: 30000 },
}
export const speedFor = (pet) =>
  Object.hasOwn(speeds, pet.speed) ? speeds[pet.speed] : speeds.medium

export function changeSpeed(pet, speed, now) {
  return { ...advance(pet, now), speed }
}

export function togglePause(pet, now) {
  if (!pet.paused) return { ...advance(pet, now), paused: true }
  const skipped = Math.max(0, now - pet.updated)
  return {
    ...pet,
    paused: false,
    updated: pet.updated + skipped,
    born: pet.born + skipped,
  }
}

export function advance(pet, now) {
  if (pet.paused) return pet
  const { foodHours, sleepMs } = speedFor(pet)
  const decaySpeed = 20 / foodHours
  const sleepStepMs = sleepMs / 100
  const delta = Math.max(0, now - pet.updated)
  const elapsed = (delta / 3600000) * decaySpeed
  const untilFull = pet.sleeping ? (100 - pet.energy) * sleepStepMs : 0
  const asleep = Math.min(delta, untilFull)
  const awakeHours = (delta - asleep) / 3600000
  const mode = activeMode(pet)
  const energyAfterSleep = pet.energy + asleep / sleepStepMs
  const drain = 4 * decaySpeed
  // Удваиваем потерю настроения только за время бодрствования ниже порога.
  const hoursUntilTired = Math.max(0, energyAfterSleep - lowEnergy) / drain
  const tiredHours = mode.gloom ? Math.max(0, awakeHours - hoursUntilTired) : 0
  return {
    ...pet,
    updated: Math.max(now, pet.updated),
    sleeping: delta < untilFull,
    food: clamp(pet.food - elapsed * 5),
    joy: clamp(
      pet.joy - (elapsed + tiredHours * decaySpeed) * (mode.decay ?? 3),
    ),
    energy: clamp(energyAfterSleep - awakeHours * drain),
    clean: clamp(pet.clean - elapsed * 2),
  }
}

export function care(pet, action) {
  if (pet.paused || (action === 'joy' && needsPill(pet))) return pet
  if (action === 'pill') {
    if (!hasPill(pet) || pet.sleeping || pet.sweetLeft > 0) return pet
    return { ...pet, sweetLeft: sweetTurns, gamesPlayed: 0 }
  }
  const mode = activeMode(pet)
  const next =
    pet.sweetLeft > 0 ? { ...pet, sweetLeft: pet.sweetLeft - 1 } : pet
  const swing = !!mode.swing
  switch (action) {
    case 'energy':
      return { ...next, sleeping: !pet.sleeping }
    case 'food':
      return { ...next, food: clamp(pet.food + 25) }
    case 'joy':
      return {
        ...next,
        gamesPlayed: hasPill(pet) ? (pet.gamesPlayed ?? 0) + 1 : 0,
        down: pet.sweetLeft > 0 ? pet.down : swing && !pet.down,
        joy: clamp(pet.joy + playMood(pet, mode)),
        energy: clamp(pet.energy - (mode.cost ?? 8)),
        clean: clamp(pet.clean - 5),
      }
    case 'clean':
      return { ...next, clean: 100, joy: clamp(pet.joy + (mode.wash ?? 0)) }
    case 'pet':
      return {
        ...next,
        strokeDown: swing ? !pet.strokeDown : pet.strokeDown,
        joy: clamp(pet.joy + strokeMood(pet, mode)),
      }
    default:
      return pet
  }
}

export function restore(raw, now) {
  const pet = JSON.parse(raw)
  if (
    !pet ||
    typeof pet.name !== 'string' ||
    !pet.name.trim() ||
    pet.name.length > 14 ||
    typeof pet.sleeping !== 'boolean' ||
    !Number.isFinite(pet.born) ||
    !Number.isFinite(pet.updated) ||
    !stats.every((k) => Number.isFinite(pet[k]) && clamp(pet[k]) === pet[k])
  )
    return fresh(now)
  if (pet.paused !== true) delete pet.paused
  if (
    !Number.isInteger(pet.gamesPlayed) ||
    pet.gamesPlayed < 0 ||
    pet.gamesPlayed > playLimit
  )
    delete pet.gamesPlayed
  const onlyRemovedTrait =
    Array.isArray(pet.traits) &&
    pet.traits.includes('star') &&
    !pet.traits.some((id) => traitIds.includes(id))
  if (pet.mode === 'star' || (pet.mode === 'brat' && onlyRemovedTrait))
    pet.mode = 'classic'
  pet.traits = savedTraits(pet)
  if (traitIds.includes(pet.mode)) pet.mode = 'brat'
  if (!['brat', 'classic'].includes(pet.mode)) delete pet.mode
  if (!hasPill(pet)) delete pet.gamesPlayed
  if (
    !hasPill(pet) ||
    !Number.isInteger(pet.sweetLeft) ||
    pet.sweetLeft < 1 ||
    pet.sweetLeft > sweetTurns
  )
    delete pet.sweetLeft
  return advance(pet, now)
}
