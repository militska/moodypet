export const saveDelay = 30_000

// Первый несохранённый ход запускает таймер. Последующие ходы не отодвигают его.
export function createAutosave(session, send, notify) {
  const records = [...(session?.records ?? [])]
  let active = session?.pet?.active
  let pending = null
  let sending = null
  let timer = null
  let blocked = false

  function cancelTimer() {
    clearTimeout(timer)
    timer = null
  }

  function schedule() {
    if (timer !== null || blocked || !pending) return
    timer = setTimeout(() => {
      timer = null
      void flush()
    }, saveDelay)
  }

  function save(home, changedSlot) {
    const dirty = new Set(pending?.dirty)
    if (changedSlot !== undefined) dirty.add(changedSlot)
    // Первое сохранение гостевого дома и добавление новых питомцев.
    for (let i = records.length; i < home.pets.length; i++) dirty.add(i)
    pending = { home, dirty }
    if (blocked) return
    if (!sending) notify('pending')
    schedule()
  }

  async function write(batch) {
    const { home, dirty } = batch
    pending = null
    notify('saving')
    try {
      const changes = [...dirty]
        .sort((a, b) => a - b)
        .map((slot) => ({
          slot,
          id: records[slot]?.id,
          version: records[slot]?.version ?? 0,
          pet: home.pets[slot],
        }))
      if (changes.length || active !== home.active) {
        const result = await send({
          account: session.account,
          changes,
          active: active !== home.active ? home.active : undefined,
        })
        for (const row of result.saved) records[row.slot] = row
        active = home.active
      }
      notify(pending ? 'pending' : 'saved')
      return true
    } catch (error) {
      if (!pending) pending = batch
      else for (const slot of dirty) pending.dirty.add(slot)
      blocked = [401, 409].includes(error.status)
      notify(
        error.status === 409
          ? 'conflict'
          : error.status === 401
            ? 'expired'
            : 'error',
      )
      if (!blocked) schedule()
      return false
    }
  }

  async function flush() {
    if (sending && !(await sending)) return false
    if (blocked) return false
    if (!pending) return true
    if (sending) return sending
    cancelTimer()
    sending = write(pending).finally(() => {
      sending = null
    })
    return sending
  }

  async function rehome(slot, remove) {
    // Новому питомцу сервер присвоит id только при первом сохранении.
    if (!(await flush()) || !records[slot])
      throw new Error(
        'Сначала нужно сохранить прогресс. Проверь соединение и обнови страницу.',
      )
    const { id, version } = records[slot]
    return remove({ account: session.account, slot, id, version })
  }

  return {
    save,
    flush,
    rehome,
    cancelTimer,
    hasChanges: () => !!pending || !!sending,
  }
}
