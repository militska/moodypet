import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  advance,
  care,
  restore,
  togglePause,
  changeSpeed,
} from './game.js'
import {
  reaction,
  phrase,
  modes,
  isGrumpy,
  hasPill,
  needsPill,
} from './modes.js'

test('Игра меняет настроение и расход энергии по характеру', () => {
  const p = { ...fresh(0), joy: 50 }
  assert.equal(care({ ...p, mode: 'gloom' }, 'joy').joy, 60)
  assert.equal(care({ ...p, mode: 'burnout' }, 'joy').energy, 49)
  assert.ok(reaction({ ...p, mode: 'burnout', energy: 15 }, 'joy'))
  assert.equal(care({ ...p, mode: 'toxic' }, 'clean').joy, 40)
  assert.equal(care({ ...p, mode: 'passive' }, 'pet').joy, 47)
  assert.equal(advance({ ...p, mode: 'guilt' }, 3600000).joy, 42.5)
  assert.equal(advance(p, 3600000).joy, 46.25)
})
test('Качели работают даже при 100% и после загрузки', () => {
  const p = care({ ...fresh(0), mode: 'swing' }, 'joy')
  const next = restore(JSON.stringify(p), 0)
  assert.equal(next.joy, 100)
  assert.equal(reaction(next, 'joy'), null)
  assert.equal(care(next, 'joy').joy, 90)
})
test('Старое сохранение совместимо, у каждого режима есть реакции', () => {
  const old = restore(JSON.stringify({ ...fresh(0), name: 'Пух' }), 0)
  assert.equal(old.name, 'Пух')
  for (const mode of Object.keys(modes)) {
    for (const k of ['food', 'joy', 'energy', 'clean', 'pet'])
      assert.ok(phrase({ ...old, mode }, k))
  }
})
test('Реплики меняются при повторном действии в каждом режиме', () => {
  for (const mode of Object.keys(modes)) {
    const p = { ...fresh(0), mode }
    for (const k of ['food', 'joy', 'energy', 'clean', 'pet']) {
      const first = phrase(p, k)
      assert.notEqual(phrase(p, k, first), first)
    }
    assert.equal(new Set(modes[mode].lines.pet).size, 4)
    const full = { ...p, food: 100 }
    const line = reaction(full, 'food')
    assert.notEqual(reaction(full, 'food', line), line)
  }
})
test('Старый характер становится чертой Вредины без потери котёнка', () => {
  const old = { ...fresh(0), name: 'Пух', coat: 'mint', mode: 'toxic' }
  const pet = restore(JSON.stringify(old), 0)
  assert.deepEqual(pet, { ...old, mode: 'brat', traits: ['toxic'] })
})
test('Черты сочетаются, но не действуют в милом режиме', () => {
  const pet = {
    ...fresh(0),
    joy: 40,
    mode: 'brat',
    traits: ['toxic', 'burnout', 'passive'],
  }
  assert.equal(care(pet, 'pet').joy, 37)
  assert.equal(care(pet, 'clean').joy, 30)
  assert.equal(care(pet, 'joy').energy, 49)
  const sweet = restore(JSON.stringify({ ...pet, mode: 'classic' }), 0)
  assert.equal(care(sweet, 'pet').joy, 43)
  assert.equal(care(sweet, 'joy').energy, 57)
  assert.equal(care({ ...sweet, mode: 'brat' }, 'pet').joy, 37)
})
test('Мурмеладка действует три хода, сохраняется и не сбрасывает черты', () => {
  const p = {
    ...fresh(0),
    mode: 'brat',
    traits: ['gloom', 'swing'],
    down: true,
    joy: 50,
    strokeDown: true,
  }
  let pet = care(p, 'pill')
  assert.equal(pet.sweetLeft, 3)
  assert.ok(reaction(pet, 'pill'))
  assert.equal(care({ ...p, sleeping: true }, 'pill').sweetLeft, undefined)
  assert.equal(care({ ...p, mode: 'classic' }, 'pill').sweetLeft, undefined)
  pet = restore(JSON.stringify(care(pet, 'pet')), 0)
  assert.equal(pet.sweetLeft, 2)
  assert.ok(modes.classic.lines.pet.includes(phrase(pet, 'pet')))
  pet = care(care(pet, 'pet'), 'pet')
  assert.equal(pet.joy, 59)
  assert.equal(pet.sweetLeft, 0)
  assert.equal(care(pet, 'pet').joy, 49)
  assert.equal(care(pet, 'joy').joy, 49)
})
test('Стоп сохраняет возраст, сон и остаток эффекта после двух суток вне игры', () => {
  const hour = 3600000
  const p = {
    ...fresh(0),
    sleeping: true,
    sweetLeft: 2,
    mode: 'brat',
    traits: ['gloom'],
  }
  const paused = togglePause(p, 30000)
  assert.equal(paused.energy, 75)
  const loaded = restore(JSON.stringify(paused), 48 * hour)
  assert.deepEqual(loaded, paused)
  assert.equal(care(loaded, 'pet'), loaded)
  const resumed = togglePause(loaded, 49 * hour)
  assert.equal(resumed.updated - resumed.born, 30000)
  assert.equal(resumed.food, paused.food)
  assert.equal(advance(resumed, 49 * hour + 30000).energy, 85)
})
test('Ускорение расхода на 25% не влияет на скорость сна', () => {
  const after = advance(fresh(0), 3600000)
  assert.equal(after.food, 71.75)
  assert.equal(after.energy, 60)
  assert.equal(after.clean, 82.5)
  assert.equal(advance({ ...fresh(0), sleeping: true }, 3000).energy, 66)
})
test('После трёх игр Депрессняку нужна Мурмеладка, отказ не тратит силы', () => {
  let pet = { ...fresh(0), mode: 'brat', traits: ['gloom'], joy: 0 }
  for (let i = 0; i < 3; i++) {
    assert.equal(reaction(pet, 'joy'), null)
    pet = care(pet, 'joy')
  }
  pet = restore(JSON.stringify(pet), 0)
  assert.equal(pet.joy, 30)
  assert.match(reaction(pet, 'joy'), /Мурмелад/)
  assert.equal(care(pet, 'joy'), pet)
  assert.equal(reaction({ ...pet, mode: 'classic' }, 'joy'), null)
  const reset = care(pet, 'pill')
  assert.equal(reaction(reset, 'joy'), null)
  assert.equal(care(reset, 'joy').joy, 50)
  assert.equal(care(reset, 'joy').gamesPlayed, 1)
})
test('С нуля до 100% за пять минут, после пробуждения энергия расходуется как обычно', () => {
  const pet = { ...fresh(0), sleeping: true, energy: 0 }
  const before = advance(pet, 297000)
  assert.equal(before.energy, 99)
  assert.equal(before.sleeping, true)
  const full = advance(before, 300000)
  assert.equal(full.energy, 100)
  assert.equal(full.sleeping, false)
  assert.equal(restore(JSON.stringify(pet), 3900000).energy, 95)
})
test('Кот хмурится на язвительные реплики, но не на ласковые', () => {
  for (const voice of [modes.toxic, modes.passive]) {
    for (const line of Object.values(voice.lines).flat())
      assert.ok(isGrumpy(line))
  }
  for (const line of Object.values(modes.classic.lines).flat())
    assert.ok(!isGrumpy(line))
  const p = {
    ...fresh(0),
    mode: 'brat',
    traits: ['swing', 'toxic', 'gloom'],
    down: true,
  }
  assert.ok(isGrumpy(phrase(p, 'joy')))
  assert.ok(isGrumpy(reaction({ ...p, food: 100, traits: ['toxic'] }, 'food')))
  assert.ok(!isGrumpy(phrase(care(p, 'pill'), 'pet')))
})
test('Уставший Депрессняк теряет настроение, даже если до игры оно было полным', () => {
  const pet = {
    ...fresh(0),
    mode: 'brat',
    traits: ['gloom'],
    energy: 37,
    joy: 80,
  }
  const edge = care(pet, 'joy')
  assert.equal(edge.energy, 25)
  assert.equal(edge.joy, 90)
  const tired = { ...edge, joy: 100 }
  assert.equal(reaction(tired, 'joy'), null)
  assert.equal(care(tired, 'joy').joy, 95)
  assert.equal(care(tired, 'joy').energy, 13)
  assert.ok(reaction({ ...pet, energy: 11 }, 'joy'))
  assert.equal(care({ ...pet, traits: ['gloom', 'burnout'] }, 'joy').energy, 17)
  assert.equal(care({ ...tired, sweetLeft: 2, joy: 50 }, 'joy').joy, 70)
})
test('Ускоренная потеря настроения считается только за время усталости вне сна', () => {
  const p = { ...fresh(0), mode: 'gloom', energy: 30 }
  const hour = 3600000
  const offline = advance(p, 2 * hour)
  assert.equal(offline.joy, 90 - 3.75 - 7.5)
  assert.deepEqual(offline, advance(advance(p, hour), 2 * hour))
  const sleeping = { ...p, energy: 10, sleeping: true }
  assert.equal(
    advance(sleeping, 30000).joy,
    advance({ ...sleeping, mode: 'classic' }, 30000).joy,
  )
})
test('Удалённая черта исчезает из смешанного характера без потери прогресса', () => {
  assert.ok(!Object.hasOwn(modes, 'star'))
  const pet = {
    ...fresh(0),
    mode: 'brat',
    traits: ['star', 'passive'],
    paused: true,
    joy: 42,
    coat: 'mint',
  }
  assert.deepEqual(restore(JSON.stringify(pet), 1000), {
    ...pet,
    traits: ['passive'],
  })
  for (const mode of ['star', 'brat']) {
    const saved = restore(
      JSON.stringify({ ...pet, mode, traits: ['star'] }),
      1000,
    )
    assert.equal(saved.mode, 'classic')
    assert.equal(saved.joy, 42)
    assert.equal(saved.coat, 'mint')
  }
})
test('Поглаживания Качелей чередуются независимо от игр и сохраняются', () => {
  const pet = { ...fresh(0), mode: 'brat', traits: ['swing'], joy: 40 }
  const first = care(pet, 'pet')
  assert.equal(first.joy, 43)
  assert.equal(isGrumpy(phrase(pet, 'pet')), false)
  const played = restore(JSON.stringify(care(first, 'joy')), 0)
  assert.equal(isGrumpy(phrase(played, 'pet')), true)
  const second = care(played, 'pet')
  assert.equal(second.joy, 60)
  assert.equal(care(second, 'pet').joy, 63)
  assert.equal(care(second, 'joy').joy, 50)
})
test('У других черт нет таблеточек и лимита даже в старом сохранении', () => {
  const old = {
    ...fresh(0),
    mode: 'brat',
    traits: ['swing', 'toxic'],
    gamesPlayed: 3,
    sweetLeft: 2,
  }
  const pet = restore(JSON.stringify(old), 0)
  assert.equal(hasPill(pet), false)
  assert.equal(needsPill(pet), false)
  assert.equal(pet.sweetLeft, undefined)
  assert.equal(care(pet, 'pill'), pet)
  assert.equal(reaction(pet, 'joy'), null)
  assert.ok(hasPill({ ...pet, traits: ['gloom', 'swing'] }))
})
test('На каждой скорости сон и сытость рассчитываются и при закрытой вкладке', () => {
  for (const [speed, hours, sleep] of [
    ['slow', 24, 28800000],
    ['medium', 16, 300000],
    ['fast', 1.6, 30000],
  ]) {
    const p = { ...fresh(0), food: 100, energy: 0, sleeping: true, speed }
    assert.equal(restore(JSON.stringify(p), sleep / 2).energy, 50)
    assert.equal(advance(p, sleep).sleeping, false)
    assert.equal(advance(p, hours * 1800000).food, 50)
  }
})
test('Смена скорости во сне и на паузе не меняет прошлое', () => {
  const p = changeSpeed(
    { ...fresh(0), energy: 0, sleeping: true },
    'fast',
    150000,
  )
  assert.equal(p.energy, 50)
  const paused = changeSpeed(togglePause(p, 153000), 'slow', 180000)
  assert.equal(paused.energy, 60)
  assert.equal(advance(togglePause(paused, 200000), 488000).energy, 61)
})
