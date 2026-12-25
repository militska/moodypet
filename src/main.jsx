import React, { useState, useEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { PetArt, Icon } from './Art'
import { PetList, PetCreator, PetsButton } from './Pets'
import {
  adoptGuest,
  removePet,
  addPet,
  switchPet,
  restoreHome,
  updateActive,
  maxPets,
} from './home'
import { paint } from './meadow'
import {
  advance,
  care,
  stats,
  togglePause,
  speeds,
  speedFor,
  changeSpeed,
} from './game'
import {
  modes,
  modeFor,
  activeMode,
  playMood,
  savedTraits,
  traitIds,
  hasPill,
  needsPill,
  playLimit,
  isGrumpy,
  reaction,
  phrase,
} from './modes'
import {
  Account,
  ProgressPanel,
  api,
  canAuthenticate,
  showAccount,
  useCloud,
} from './Account'
import './style.css'

const key = 'pixipet.v2'
const welcomeKey = 'pixipet.showCreator'

function showCreator() {
  try {
    return localStorage.getItem(welcomeKey) === '1'
  } catch {
    return false
  }
}
const labels = {
  food: ['Сытость', 'Покормить', 'Хочу есть!'],
  joy: ['Настроение', 'Играть', 'Поиграем?'],
  energy: ['Энергия', 'Уложить', 'Хочу спать!'],
  clean: ['Чистота', 'Помыть', 'Хочу в ванну!'],
}
function load() {
  try {
    const data = JSON.parse(
      localStorage.getItem(key) ?? localStorage.getItem('pixipet.v1'),
    )
    return data ? restoreHome(data, Date.now()) : null
  } catch {
    return null
  }
}

function CharacterPicker({ pet, choose }) {
  const [editing, setEditing] = useState(false)
  const [traits, setTraits] = useState(() => savedTraits(pet))
  const draft = modeFor({ mode: 'brat', traits })
  if (!editing)
    return (
      <>
        <b>Выбери характер</b>
        <p>Характер можно менять без потери прогресса.</p>
        <div className="personalities">
          <button
            aria-pressed={pet.mode === 'classic'}
            onClick={() => choose('classic')}
          >
            <PetArt species={pet.species} coat={pet.coat} happy />
            Милый
            <small>
              {pet.species === 'dog'
                ? 'Виляет хвостом'
                : 'Любит ласку и мурчит'}
            </small>
          </button>
          <button
            aria-pressed={pet.mode === 'brat'}
            onClick={() => setEditing(true)}
          >
            <PetArt species={pet.species} coat={pet.coat} grumpy />
            Вредина<small>Настроить характер ›</small>
          </button>
        </div>
      </>
    )
  return (
    <>
      <b>Настрой вредину</b>
      <p>Выбирай одну или несколько черт. Их эффекты складываются.</p>
      <div className="choices">
        {traitIds.map((id) => {
          const checked = traits.includes(id)
          return (
            <button
              key={id}
              aria-pressed={checked}
              onClick={() =>
                setTraits(
                  checked ? traits.filter((t) => t !== id) : [...traits, id],
                )
              }
            >
              <span className="check" aria-hidden="true">
                {checked ? '✓' : ''}
              </span>
              <span>
                {modes[id].name}
                <small>{modes[id].hint}</small>
              </span>
            </button>
          )
        })}
      </div>
      <div className="apply">
        <small role="status">
          {traits.length ? (
            <>
              Поглаживание{' '}
              {draft.swing
                ? '±' + Math.abs(draft.stroke)
                : (draft.stroke > 0 ? '+' : '') + draft.stroke}
              % к настроению · Игра −{draft.cost}% энергии
            </>
          ) : (
            'Выбери хотя бы одну черту'
          )}
        </small>
        <div>
          <button onClick={() => setEditing(false)}>Назад</button>
          <button
            disabled={!traits.length}
            onClick={() => choose('brat', traits)}
          >
            Сохранить
          </button>
        </div>
      </div>
    </>
  )
}

function duration(ms) {
  const minutes = Math.round(ms / 60000)
  if (ms < 60000) return ms / 1000 + ' с'
  const hours = Math.floor(minutes / 60)
  return [hours && hours + ' ч', minutes % 60 && (minutes % 60) + ' мин']
    .filter(Boolean)
    .join(' ')
}

function App({ session, onSession, afterLogout, onRehome }) {
  const cloud = useCloud(session)
  const draft = useRef(null)
  const [initialHome, start] = useState(() =>
    session
      ? session.pet
        ? restoreHome(session.pet, Date.now())
        : null
      : afterLogout
        ? null
        : load(),
  )
  if (!initialHome) {
    const guests = !session && afterLogout ? load() : null
    return (
      <main className="welcome">
        <h1>
          <Icon name="heart" />
          Пиксипет
        </h1>
        {showAccount && (
          <div className={session ? '' : 'welcome-login'}>
            {!session && <span>Уже есть аккаунт?</span>}
            <Account
              session={session}
              cloud={cloud}
              onSession={(next) => onSession(next, draft.current)}
            />
          </div>
        )}
        <dialog open aria-label="Первый питомец">
          {guests?.pets.length >= maxPets ? (
            <p>В браузере уже есть {maxPets} питомцев.</p>
          ) : (
            <PetCreator
              first
              draft={draft}
              save={(details) =>
                start(addPet(guests ?? { pets: [] }, details, Date.now()))
              }
            />
          )}
          {guests && (
            <button className="resume-guests" onClick={() => start(guests)}>
              Вернуться к гостевым питомцам
            </button>
          )}
        </dialog>
      </main>
    )
  }
  return (
    <Play
      initialHome={initialHome}
      onRehome={onRehome}
      session={session}
      cloud={cloud}
      onSession={onSession}
    />
  )
}

function Play({ initialHome, session, cloud, onSession, onRehome }) {
  const [home, updateHome] = useState(initialHome)
  const pet = home.pets[home.active]
  function saveHome(next, changedSlot) {
    updateHome(next)
    if (session) cloud.save(next, changedSlot)
    else {
      try {
        localStorage.setItem(key, JSON.stringify(next))
        localStorage.removeItem(welcomeKey)
        setSaved(true)
      } catch {
        setSaved(false)
      }
    }
  }
  function setPet(change) {
    const next = typeof change === 'function' ? change(pet) : change
    saveHome(updateActive(home, next), home.active)
  }
  function changePet(next) {
    respond(null)
    last.current = null
    saveHome(next)
    if (next.pets[next.active].mode) dialog.current.close()
    else setModal('modes')
  }
  const speed = speedFor(pet)
  const [saved, setSaved] = useState(true)
  const [response, respond] = useState(null)
  const [modal, setModal] = useState(pet.mode || pet.paused ? '' : 'modes')
  const [target, setTarget] = useState(null)
  const [removing, setRemoving] = useState(false)
  const [removeError, setRemoveError] = useState('')

  async function confirmRehome() {
    if (removing || !home.pets[target]) return
    setRemoving(true)
    try {
      if (session) {
        onRehome(await cloud.rehome(target))
      } else {
        const next = removePet(home, target)
        localStorage.removeItem('pixipet.v1')
        if (next) localStorage.setItem(key, JSON.stringify(next))
        else localStorage.removeItem(key)
        onRehome(null)
      }
    } catch (error) {
      setRemoveError(
        session && error.status
          ? error.message
          : 'Не удалось подтвердить изменения. Проверь сохранение и обнови страницу.',
      )
      setRemoving(false)
    }
  }

  const last = useRef(null)
  const dialog = useRef(null)
  const canvas = useRef(null)
  useEffect(() => {
    if (
      !pet.mode &&
      !pet.paused &&
      !(canAuthenticate && location.hash === '#login')
    )
      dialog.current.showModal()
    paint(canvas.current)
    if (session && session.pet) return
    saveHome(home)
    if (session) return
    function syncSettings(event) {
      if (event.key !== key) return
      if (!event.newValue) return onRehome(null)
      const incoming = load()
      if (!incoming) return
      updateHome(incoming)
      respond(null)
      last.current = null
      dialog.current.close()
    }
    window.addEventListener('storage', syncSettings)
    return () => window.removeEventListener('storage', syncSettings)
  }, [])
  useEffect(() => {
    if (pet.paused) return
    const tick = () =>
      updateHome((current) =>
        updateActive(
          current,
          advance(current.pets[current.active], Date.now()),
        ),
      )
    const interval = pet.sleeping
      ? Math.min(15000, speed.sleepMs / 100)
      : Math.min(15000, speed.foodHours * 1000)
    const timer = setInterval(tick, interval)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [pet.sleeping, pet.paused, speed])
  useEffect(() => {
    if (!response) return
    const timer = setTimeout(() => respond(null), 3400)
    return () => clearTimeout(timer)
  }, [response])

  function act(k) {
    if (pet.paused) return
    const p = advance(pet, Date.now())
    const blocked = reaction(p, k, last.current)
    const message = blocked || phrase(p, k, last.current)
    last.current = message
    if (blocked) {
      respond({ message })
      return
    }
    const next = care(p, k)
    setPet(next)
    respond({ happy: next.joy >= p.joy, message })
  }
  function choose(mode, traits = savedTraits(pet)) {
    const keepPill = hasPill({ mode, traits })
    setPet({
      ...advance(pet, Date.now()),
      mode,
      traits,
      sweetLeft: keepPill ? pet.sweetLeft : 0,
      gamesPlayed: keepPill ? pet.gamesPlayed : 0,
      down: traits.includes('swing') && !!pet.down,
      strokeDown: traits.includes('swing') && !!pet.strokeDown,
    })
    respond(null)
    dialog.current.close()
  }
  function open(type) {
    setModal(type)
    dialog.current.showModal()
  }
  const showPill = hasPill(pet)
  const bored = needsPill(pet)
  const mode = activeMode(pet)
  const warn =
    mode.gloom &&
    !pet.sleeping &&
    pet.energy >= mode.cost &&
    playMood(pet, mode) < 0
  const need = stats.find((k) => pet[k] < 25)
  const bubble =
    response?.message ||
    (pet.sleeping ? (
      'Zzz'
    ) : bored ? (
      'Хочу Мурмеладку!'
    ) : need ? (
      labels[need][2]
    ) : (
      <Icon name="heart" />
    ))
  const grumpy =
    !pet.paused &&
    (response ? isGrumpy(response.message) : bored && !pet.sleeping)
  return (
    <main className={pet.paused ? 'paused' : ''}>
      <div className="player-bar">
        <ProgressPanel cloud={cloud} saved={saved} />
        {showAccount && (
          <Account session={session} cloud={cloud} onSession={onSession} />
        )}
      </div>
      <header>
        <h1>
          <Icon name="heart" />
          Пиксипет
        </h1>
        <button
          disabled={pet.paused}
          className="mode"
          onClick={() => open('modes')}
          aria-haspopup="dialog"
        >
          <span>{pet.mode ? modeFor(pet).name : 'Режимы'}</span>
          <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true">
            <path
              d="M2 2l5 5 5-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            />
          </svg>
        </button>
        <button
          className="stop"
          onClick={() => {
            respond(null)
            setPet((p) => togglePause(p, Date.now()))
          }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path
              fill="currentColor"
              d={pet.paused ? 'M2 0L14 7L2 14Z' : 'M1 1H13V13H1Z'}
            />
          </svg>
          {pet.paused ? 'Продолжить' : 'Стоп'}
        </button>
        <button
          className="help"
          aria-label="Как играть"
          onClick={() => open('help')}
        >
          ?
        </button>
      </header>
      <section>
        <div className={'world' + (pet.sleeping ? ' sleep' : '')}>
          <canvas width="256" height="112" ref={canvas} />
          <div className="hud">
            <strong className="pet-name" title={pet.name}>
              {pet.name}
            </strong>
            <button
              className="speed"
              title="Скорость жизни"
              aria-label={'Скорость жизни · ' + speed.name}
              aria-haspopup="dialog"
              onClick={() => open('speed')}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <circle cx="8" cy="8" r="7" />
                <path d="M8 3v5l3 2" />
              </svg>
              {speed.name}
            </button>
            <span>
              День {1 + Math.floor((pet.updated - pet.born) / 86400000)}
            </span>
          </div>
          <div className="bubble" role="status">
            {pet.paused ? 'Игра на паузе' : bubble}
          </div>
          <button
            disabled={pet.paused}
            className="cat"
            aria-label={
              pet.species === 'dog' ? 'Погладить щенка' : 'Погладить котёнка'
            }
            onClick={() => act('pet')}
          >
            <PetArt
              species={pet.species}
              coat={pet.coat}
              sleep={pet.sleeping}
              grumpy={grumpy}
              happy={response?.happy}
            />
          </button>
          <PetsButton count={home.pets.length} open={() => open('pets')} />
        </div>
        <div className="stats">
          {stats.map((k) => (
            <div key={k} className={k}>
              <div className="label">
                {labels[k][0]} <strong>{Math.round(pet[k])}%</strong>
              </div>
              <div className="bar">
                <div style={{ width: pet[k] + '%' }} />
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className={showPill ? 'actions brat' : 'actions'}>
        {stats.map((k) => (
          <button
            disabled={pet.paused}
            key={k}
            className={k}
            onClick={() => act(k)}
          >
            <Icon name={k} />
            {k === 'joy' && showPill ? (
              <span>
                Играть
                <small>
                  {bored
                    ? 'Надоело'
                    : warn
                      ? 'Настр. ' + playMood(pet, mode) + '%'
                      : (pet.gamesPlayed ?? 0) + ' из ' + playLimit}
                </small>
              </span>
            ) : k === 'energy' && pet.sleeping ? (
              'Разбудить'
            ) : (
              labels[k][1]
            )}
          </button>
        ))}
        <button
          disabled={pet.paused}
          className="pet"
          onClick={() => act('pet')}
        >
          <Icon name="heart" />
          Погладить
        </button>
        {showPill && (
          <button
            className={bored ? 'pill wanted' : 'pill'}
            disabled={pet.paused || pet.sweetLeft > 0 || pet.sleeping}
            title="Мурмеладка делает питомца милым на три действия"
            onClick={() => act('pill')}
          >
            <Icon name="pill" />
            <span aria-live="polite">
              {pet.sweetLeft > 0 ? (
                <>
                  Милый ещё
                  <br />
                  {pet.sweetLeft} {pet.sweetLeft === 1 ? 'ход' : 'хода'}
                </>
              ) : (
                <>
                  Выпить
                  <br />
                  таблеточки
                </>
              )}
            </span>
          </button>
        )}
      </div>
      <dialog
        className={modal === 'modes' ? 'picker' : ''}
        aria-label={
          {
            speed: 'Скорость жизни',
            modes: 'Режимы',
            pets: 'Мои питомцы',
            rehome: 'Отдать в добрые руки?',
            add: 'Новый питомец',
          }[modal] ?? 'Как играть'
        }
        ref={dialog}
        onCancel={(event) => {
          if (removing) event.preventDefault()
        }}
        onClose={() => setModal('')}
      >
        {modal === 'speed' ? (
          <>
            <b>Скорость жизни</b>
            <p>Выбери, как быстро питомец проголодается, устанет и выспится.</p>
            <div className="speeds">
              {Object.entries(speeds).map(([id, option]) => (
                <button
                  key={id}
                  aria-pressed={speed === option}
                  onClick={() => {
                    setPet((p) => changeSpeed(p, id, Date.now()))
                    dialog.current.close()
                  }}
                >
                  <span>{option.name}</span>
                  <small>
                    Сытость на {duration(option.foodHours * 3600000)} · Сон{' '}
                    {duration(option.sleepMs)}
                  </small>
                </button>
              ))}
            </div>
            <small>
              Время указано для полной шкалы. Скорость влияет и на настроение, и
              на чистоту. Возраст считается в обычных днях.
            </small>
          </>
        ) : modal === 'modes' ? (
          <CharacterPicker pet={pet} choose={choose} />
        ) : modal === 'pets' ? (
          <PetList
            home={home}
            select={(index) => changePet(switchPet(home, index, Date.now()))}
            add={() => setModal('add')}
            rehome={(index) => {
              setTarget(index)
              setRemoveError('')
              setModal('rehome')
              dialog.current.scrollTop = 0
            }}
          />
        ) : modal === 'rehome' && home.pets[target] ? (
          <div className="rehome-confirm">
            <b>Отдать в добрые руки?</b>
            <PetArt
              species={home.pets[target].species}
              coat={home.pets[target].coat}
              happy
            />
            <strong>{home.pets[target].name}</strong>
            <p>
              Питомец найдёт новый дом. Мы удалим его и весь его прогресс из{' '}
              {session ? 'аккаунта' : 'этого браузера'}. Вернуть питомца не
              получится.
            </p>
            <button
              autoFocus
              disabled={removing}
              onClick={() => setModal('pets')}
            >
              Оставить дома
            </button>
            <button
              className="confirm-give"
              disabled={removing || !!removeError}
              onClick={confirmRehome}
            >
              {removing ? 'Переезжаем…' : 'Да, отдать в добрые руки'}
            </button>
            {removeError && <p role="alert">{removeError}</p>}
          </div>
        ) : modal === 'add' ? (
          <PetCreator
            save={(details) => changePet(addPet(home, details, Date.now()))}
          />
        ) : (
          <>
            <b>Как играть</b>
            <p>
              {modeFor(pet).name}. {modeFor(pet).hint} Для смены характера нажми
              кнопку рядом со знаком вопроса.
            </p>
            <p>
              Корми питомца, играй с ним и следи за чистотой. Погладить можно и
              нажатием на питомца. Имя, вид и окрас выбираются только при
              создании. Открой «Мои питомцы», чтобы завести ещё одного или
              переключиться между ними.
            </p>
            {showPill && (
              <p>
                После трёх игр питомцу становится скучно. Чтобы снова играть,
                нажми «Выпить таблеточки». Эта кнопка даёт питомцу волшебную
                Мурмеладку. На три успешных действия он станет милым. Потом все
                выбранные черты вернутся.
              </p>
            )}
            {modeFor(pet).gloom && (
              <p>
                У «Депрессняка» при запасе энергии ниже 25% настроение падает
                вдвое быстрее, пока он бодрствует. Если после игры останется
                меньше 25%, она испортит настроение. Сон поможет восстановить
                силы.
              </p>
            )}
            <p>
              Игры тратят энергию. Полный сон занимает {duration(speed.sleepMs)}
              . Чтобы изменить скорость жизни, нажми на часы рядом с днём.
              Питомец проснётся сам, когда выспится.
            </p>
            <p>
              «Стоп» замораживает возраст, сон и все показатели даже при
              закрытой вкладке. Без паузы время идёт и без тебя. В гостевом
              режиме прогресс хранится в браузере, после входа — в аккаунте.
            </p>
            <button onClick={() => dialog.current.close()}>Понятно</button>
          </>
        )}
        <button
          className="close"
          disabled={removing}
          aria-label="Закрыть"
          onClick={() => dialog.current.close()}
        >
          ×
        </button>
      </dialog>
    </main>
  )
}
function GuestChoice({ session, guests, finish }) {
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const pet = guests.pets[guests.active]
  const full = session.records.length >= maxPets

  async function choose(adopt) {
    if (busy) return
    setBusy(true)
    setError('')
    const { remaining, request, home } = adoptGuest(session, guests)
    let next = session
    if (adopt) {
      try {
        const { saved } = await api('save', request)
        next = {
          ...session,
          pet: home,
          records: [...session.records, ...saved],
        }
      } catch {
        setBusy(false)
        setError(
          'Не удалось подтвердить сохранение. Обнови страницу. Гостевой питомец остался в браузере.',
        )
        return
      }
    }
    try {
      localStorage.removeItem('pixipet.v1')
      if (remaining) localStorage.setItem(key, JSON.stringify(remaining))
      else localStorage.removeItem(key)
    } catch {
      if (adopt) {
        finish(next, null)
        return
      }
      setError('Браузер не разрешил обновить гостевое сохранение.')
      setBusy(false)
      return
    }
    finish(next, remaining)
  }

  return (
    <main className="welcome">
      <h1>
        <Icon name="heart" />
        Пиксипет
      </h1>
      <dialog open className="adoption" aria-label="Гостевой питомец">
        <PetArt species={pet.species} coat={pet.coat} happy={!confirm} />
        <b>{pet.name}</b>
        {confirm ? (
          <>
            <p>
              Удалить гостевого питомца и весь его прогресс из браузера?
              Отменить это не получится.
            </p>
            <button disabled={busy} onClick={() => choose(false)}>
              Да, сбросить
            </button>
            <button
              className="resume-guests"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Назад
            </button>
          </>
        ) : (
          <>
            <p>
              {full
                ? 'В аккаунте уже 12 питомцев. Можно оставить питомца в браузере.'
                : 'Этот питомец живёт в браузере. Приютить его в аккаунте вместе со всем прогрессом?'}
            </p>
            {!full && (
              <button disabled={busy || !!error} onClick={() => choose(true)}>
                {busy ? 'Сохраняем…' : 'Приютить'}
              </button>
            )}
            <button
              className="resume-guests"
              disabled={busy}
              onClick={() => finish(session, null)}
            >
              {guests.pets.length > 1
                ? 'Оставить остальных в браузере'
                : 'Оставить в браузере'}
            </button>
            <button
              className="resume-guests"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              Сбросить
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </main>
  )
}

function Game() {
  const [revision, setRevision] = useState(0)
  const [guests, setGuests] = useState(null)
  const [session, setSession] = useState(null)
  const [afterLogout, setAfterLogout] = useState(showCreator)
  function changeSession(next, draft) {
    if (!next) {
      setAfterLogout(true)
      try {
        localStorage.setItem(welcomeKey, '1')
      } catch {
        // Без хранилища форма всё равно откроется в текущей вкладке.
      }
    } else {
      let local = load()
      if (draft) {
        local = addPet(local ?? { pets: [] }, draft, Date.now())
        try {
          localStorage.setItem(key, JSON.stringify(local))
        } catch {
          // Черновик остаётся доступен для переноса в текущей вкладке.
        }
      }
      setGuests(local)
      setAfterLogout(showCreator())
    }
    setSession(next)
  }
  useEffect(() => {
    if (!canAuthenticate) return
    let active = true
    api('status')
      .then((result) => {
        if (active && result.account) setSession(result)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])
  if (session && guests)
    return (
      <GuestChoice
        key={guests.pets.length}
        session={session}
        guests={guests}
        finish={(next, remaining) => {
          setSession(next)
          setGuests(remaining)
        }}
      />
    )
  return (
    <App
      key={`${session?.account ?? 'guest'}-${revision}`}
      onRehome={(next) => {
        setSession(next)
        setAfterLogout(false)
        setRevision((value) => value + 1)
      }}
      session={session}
      afterLogout={afterLogout}
      onSession={changeSession}
    />
  )
}
createRoot(document.getElementById('root')).render(<Game />)
