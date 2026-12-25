import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { createAutosave, saveDelay } from './autosave.js'

function setup(t, send) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const calls = []
  const states = []
  const queue = createAutosave(
    {
      account: 'test',
      pet: { active: 0 },
      records: [
        { id: 'cat', version: 4 },
        { id: 'dog', version: 2 },
      ],
    },
    (data) => {
      calls.push(data)
      return send
        ? send(data)
        : { saved: data.changes.map((c) => ({ ...c, version: c.version + 1 })) }
    },
    (status) => states.push(status),
  )
  return { queue, calls, states }
}

test('таймер объединяет ходы и ничего не пишет без действий', async (t) => {
  const { queue, calls, states } = setup(t)
  t.mock.timers.tick(90000)
  queue.save({ active: 0, pets: [{ joy: 30 }, {}] }, 0)
  t.mock.timers.tick(saveDelay - 1)
  queue.save({ active: 0, pets: [{ joy: 75 }, {}] }, 0)
  assert.equal(calls.length, 0)
  t.mock.timers.tick(1)
  await setImmediate()
  assert.deepEqual(calls, [
    {
      account: 'test',
      active: undefined,
      changes: [{ slot: 0, id: 'cat', version: 4, pet: { joy: 75 } }],
    },
  ])
  assert.equal(states.at(-1), 'saved')
  t.mock.timers.tick(saveDelay * 3)
  assert.equal(calls.length, 1)
})

test('досрочное сохранение не дублируется таймером', async (t) => {
  const { queue, calls } = setup(t)
  queue.save({ active: 0, pets: [{ food: 50 }, {}] }, 0)
  await Promise.all([queue.flush(), queue.flush()])
  t.mock.timers.tick(saveDelay)
  assert.equal(calls.length, 1)
  assert.ok(!queue.hasChanges())
})

test('ход во время отправки сохраняется с новой версией', async (t) => {
  let finish
  const { queue, calls } = setup(t, (data) =>
    data.changes[0].version === 4
      ? new Promise((resolve) => {
          finish = resolve
        })
      : { saved: [{ slot: 0, id: 'cat', version: 6 }] },
  )
  queue.save({ active: 0, pets: [{ food: 1 }, {}] }, 0)
  const first = queue.flush()
  queue.save({ active: 0, pets: [{ food: 2 }, {}] }, 0)
  const exit = queue.flush()
  finish({ saved: [{ slot: 0, id: 'cat', version: 5 }] })
  await Promise.all([first, exit])
  assert.equal(calls.length, 2)
  assert.equal(calls[1].changes[0].version, 5)
  assert.equal(calls[1].changes[0].pet.food, 2)
  assert.ok(!queue.hasChanges())
})

test('после сбоя повторяем через 30 секунд, при конфликте останавливаемся', async (t) => {
  let status = 503
  const { queue, calls, states } = setup(t, () => {
    throw { status }
  })
  queue.save({ active: 0, pets: [{ food: 1 }, {}] }, 0)
  assert.equal(await queue.flush(), false)
  assert.equal(states.at(-1), 'error')
  status = 409
  t.mock.timers.tick(saveDelay)
  await setImmediate()
  assert.equal(states.at(-1), 'conflict')
  queue.save({ active: 0, pets: [{ food: 2 }, {}] }, 0)
  t.mock.timers.tick(saveDelay * 5)
  assert.equal(calls.length, 2)
  assert.ok(queue.hasChanges())
})

test('переключение не меняет питомцев, а разные действия уходят одним пакетом', async (t) => {
  const { queue, calls } = setup(t)
  const home = { active: 1, pets: [{ food: 70 }, { food: 60 }] }
  queue.save(home)
  await queue.flush()
  assert.deepEqual(calls[0].changes, [])
  assert.equal(calls[0].active, 1)
  queue.save(home, 1)
  queue.save({ ...home, active: 0 }, 0)
  await queue.flush()
  assert.deepEqual(
    calls[1].changes.map((c) => c.id),
    ['cat', 'dog'],
  )
})

test('переезд ждёт сохранения нового питомца и использует полученный id', async (t) => {
  const { queue, calls } = setup(t, () => ({
    saved: [{ slot: 2, id: 'new', version: 1 }],
  }))
  queue.save({ active: 2, pets: [{}, {}, {}] })
  const result = await queue.rehome(2, (data) => data)
  assert.deepEqual(result, { account: 'test', slot: 2, id: 'new', version: 1 })
  t.mock.timers.tick(saveDelay)
  assert.equal(calls.length, 1)
})
test('при ошибке сохранения питомец остаётся дома', async (t) => {
  const { queue } = setup(t, () => {
    throw new Error('offline')
  })
  queue.save({ active: 0, pets: [{}, {}] }, 0)
  let removed = false
  await assert.rejects(
    queue.rehome(0, () => {
      removed = true
    }),
    /сохранить/,
  )
  assert.equal(removed, false)
  assert.ok(queue.hasChanges())
  queue.cancelTimer()
})
