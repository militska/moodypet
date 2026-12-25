import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, togglePause, care } from './game.js'
import {
  adoptGuest,
  removePet,
  addPet,
  restoreHome,
  switchPet,
  updateActive,
} from './home.js'

test('старое сохранение становится первым котом без потери настроек', () => {
  const cat = {
    ...fresh(10),
    mode: 'brat',
    traits: ['swing'],
    paused: true,
    coat: 'mint',
  }
  const home = restoreHome(cat, 500)
  assert.deepEqual(home, { active: 0, pets: [{ ...cat, species: 'cat' }] })
})
test('у каждого питомца свои показатели, сон и пауза', () => {
  const cat = { ...fresh(10), mode: 'classic', sleeping: true }
  const pair = addPet(
    restoreHome(cat, 10),
    { name: 'Бублик', species: 'dog' },
    10,
  )
  const dog = togglePause(care(pair.pets[1], 'food'), 10)
  const home = updateActive(pair, dog)
  const restored = restoreHome(JSON.parse(JSON.stringify(home)), 600010)
  assert.equal(restored.active, 1)
  assert.deepEqual(restored.pets[1], { ...dog, traits: ['toxic'] })
  const switched = switchPet(home, 0, 600010)
  assert.equal(switched.pets[0].sleeping, false)
  assert.ok(switched.pets[0].food < cat.food)
  assert.deepEqual(switched.pets[1], dog)
})

test('приютить активного гостя без перезаписи других питомцев', () => {
  const home = restoreHome(fresh(1), 1)
  const guests = addPet(
    restoreHome(fresh(2), 2),
    { species: 'dog', name: 'Бублик', joy: 47 },
    3,
  )
  const session = { account: 'owner', pet: home }
  const result = adoptGuest(session, guests)
  assert.deepEqual(result.request, {
    account: 'owner',
    active: 1,
    changes: [{ slot: 1, version: 0, pet: guests.pets[1] }],
  })
  assert.deepEqual(result.remaining, { active: 0, pets: [guests.pets[0]] })
  assert.deepEqual(result.home.pets, [home.pets[0], guests.pets[1]])
  assert.equal(home.pets.length, 1)
  assert.equal(guests.pets.length, 2)
})
test('первый питомец и заполненный аккаунт', () => {
  const guests = restoreHome(fresh(1), 1)
  const first = adoptGuest({ pet: null }, guests)
  assert.equal(first.remaining, null)
  assert.equal(first.request.active, 0)
  assert.equal(
    adoptGuest({ pet: { pets: Array(12) } }, guests).request,
    undefined,
  )
})

test('после переезда остаётся выбранный питомец или его сосед', () => {
  const home = { pets: ['кот', 'пёс', 'котёнок'], active: 1 }
  assert.deepEqual(removePet(home, 0), { pets: ['пёс', 'котёнок'], active: 0 })
  assert.deepEqual(removePet(home, 1), { pets: ['кот', 'котёнок'], active: 1 })
  assert.deepEqual(removePet({ ...home, active: 2 }, 2), {
    pets: ['кот', 'пёс'],
    active: 1,
  })
  assert.equal(removePet({ pets: ['кот'], active: 0 }, 0), null)
  assert.equal(removePet(home, 10), home)
  assert.equal(home.pets.length, 3)
})
