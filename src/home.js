import { advance, fresh, restore } from './game.js'

export const maxPets = 12

export function restoreHome(data, now) {
  // Старые сохранения содержат одного котёнка без вида.
  const list = Array.isArray(data?.pets) ? data.pets : [data]
  const pets = list.map((item) => {
    const pet = item ? restore(JSON.stringify(item), now) : fresh(now)
    return { ...pet, species: pet.species === 'dog' ? 'dog' : 'cat' }
  })
  if (!pets.length) return restoreHome(null, now)
  const active =
    Number.isInteger(data?.active) && pets[data.active] ? data.active : 0
  return { pets, active }
}

export function updateActive(home, pet) {
  return {
    ...home,
    pets: home.pets.map((current, i) => (i === home.active ? pet : current)),
  }
}

export function switchPet(home, active, now) {
  return updateActive({ ...home, active }, advance(home.pets[active], now))
}

export function removePet(home, slot) {
  if (!home.pets[slot]) return home
  const pets = home.pets.filter((_, i) => i !== slot)
  if (!pets.length) return null
  const active =
    home.active > slot
      ? home.active - 1
      : Math.min(home.active, pets.length - 1)
  return { pets, active }
}

export function addPet(home, details, now) {
  if (home.pets.length >= maxPets) return home
  return {
    active: home.pets.length,
    pets: [...home.pets, { ...fresh(now), ...details }],
  }
}

// Сохраняем только нового питомца. Существующие записи аккаунта не меняем.
export function adoptGuest(session, guests) {
  const pet = guests.pets[guests.active]
  const others = guests.pets.filter((_, i) => i !== guests.active)
  const remaining = others.length ? { pets: others, active: 0 } : null
  const pets = session.pet?.pets ?? []
  const slot = pets.length
  if (slot >= maxPets) return { remaining }
  return {
    remaining,
    home: { pets: [...pets, pet], active: slot },
    request: {
      account: session.account,
      changes: [{ slot, version: 0, pet }],
      active: slot,
    },
  }
}
