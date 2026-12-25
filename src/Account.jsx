import React, { useEffect, useRef, useState } from 'react'
import { Icon } from './Art'
import { createAutosave, saveDelay } from './autosave.js'

// Файл и копия на статическом хостинге остаются гостевой игрой.
const secureSite = import.meta.env.VITE_SITE_ORIGIN || ''
const httpGuest =
  secureSite.startsWith('https://') &&
  location.origin === secureSite.replace('https://', 'http://')
export const onlineGame = location.origin === secureSite

export const localAccount = ['127.0.0.1', 'localhost', '[::1]'].includes(
  location.hostname,
)
export const canAuthenticate = onlineGame || localAccount
export const showAccount = canAuthenticate || httpGuest

export async function api(action, data = {}) {
  const res = await fetch('./auth.php', {
    method: 'POST',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-MoodyPet': '1' },
    body: JSON.stringify({ action, ...data }),
    keepalive: action === 'save',
    signal: AbortSignal.timeout(15000),
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw new Error('Сервис входа пока недоступен.')
  const result = await res.json()
  if (!res.ok)
    throw Object.assign(new Error(result.error), { status: res.status })
  return result
}

export function useCloud(session) {
  const [status, setStatus] = useState(session ? 'saved' : 'guest')
  const [queue] = useState(() =>
    createAutosave(session, (data) => api('save', data), setStatus),
  )

  useEffect(() => {
    if (!session) return
    function hide() {
      if (document.hidden) void queue.flush()
    }
    function warn(event) {
      if (!queue.hasChanges()) return
      void queue.flush()
      event.preventDefault()
      event.returnValue = true
    }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', queue.flush)
    window.addEventListener('beforeunload', warn)
    return () => {
      queue.cancelTimer()
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('pagehide', queue.flush)
      window.removeEventListener('beforeunload', warn)
    }
  }, [session, queue])

  return {
    status,
    save: queue.save,
    flush: queue.flush,
    rehome: (slot) => queue.rehome(slot, (data) => api('rehome', data)),
  }
}

const saveMessages = {
  guest: 'Питомцы живут в этом браузере',
  blocked: 'Браузер не сохраняет прогресс',
  pending: `Сохраним в течение ${saveDelay / 1000} с`,
  saving: 'Сохраняем изменения…',
  saved: 'Все изменения сохранены',
  conflict: 'Прогресс изменился в другой вкладке. Обнови страницу.',
  expired: 'Войди заново, чтобы сохранять прогресс.',
  error: 'Не удалось сохранить изменения',
}

export function ProgressPanel({ cloud, saved = true }) {
  const status = saved ? cloud.status : 'blocked'
  const guest = status === 'guest' || status === 'blocked'
  const failed = ['error', 'expired', 'conflict', 'blocked'].includes(status)
  return (
    <aside
      className={'progress-panel ' + status}
      aria-label="Сохранение прогресса"
    >
      <Icon name={guest ? 'house' : 'cloud'} />
      <div role={failed ? 'alert' : 'status'} aria-atomic="true">
        <strong>{guest ? 'Гостевой режим' : 'Сохранение на сервере'}</strong>
        <small>{saveMessages[status]}</small>
      </div>
      {status === 'error' && <button onClick={cloud.flush}>Повторить</button>}
    </aside>
  )
}

function SecureLoginLink() {
  const [checking, setChecking] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  async function connect() {
    setChecking(true)
    setUnavailable(false)
    try {
      // Проверяем доступность TLS без cookie и данных игрока.
      await fetch(secureSite + '/', {
        mode: 'no-cors',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(6000),
      })
      location.assign(secureSite + '/#login')
    } catch {
      setUnavailable(true)
    } finally {
      setChecking(false)
    }
  }
  return (
    <div className="account">
      {unavailable && (
        <small role="status">
          Вход пока недоступен. Не удалось открыть HTTPS.
        </small>
      )}
      <button disabled={checking} onClick={connect}>
        {checking ? 'Проверяем…' : 'Войти'}
      </button>
    </div>
  )
}

export function Account(props) {
  return httpGuest ? <SecureLoginLink /> : <AccountDialog {...props} />
}

function AccountDialog({ session, cloud, onSession }) {
  const dialog = useRef(null)
  const [codeMinutes, setCodeMinutes] = useState(10)
  const [testing, setTesting] = useState(false)
  const [challenge, setChallenge] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)

  function openAccount() {
    setOpen(true)
    dialog.current.showModal()
  }

  useEffect(() => {
    function openFromLink() {
      if (location.hash === '#login' && !dialog.current.open) openAccount()
    }
    openFromLink()
    window.addEventListener('hashchange', openFromLink)
    return () => window.removeEventListener('hashchange', openFromLink)
  }, [])

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    const form = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      if (session) {
        if (
          !['conflict', 'expired'].includes(cloud.status) &&
          !(await cloud.flush())
        ) {
          setError(
            'Изменения не сохранены. Проверь соединение и повтори выход.',
          )
          return
        }
        await api('logout')
        onSession(null)
      } else if (challenge) {
        const account = await api('verify', {
          challenge,
          code: form.get('code'),
        })
        if (location.hash === '#login')
          history.replaceState(null, '', location.pathname + location.search)
        onSession(account)
      } else {
        const { challenge, testing, codeMinutes } = await api('request', {
          email: form.get('email'),
          phrase: form.get('phrase'),
        })
        setCodeMinutes(codeMinutes ?? 10)
        setTesting(testing === true)
        setChallenge(challenge)
      }
    } catch (err) {
      setError(
        err.status ? err.message : 'Нет связи с сервером. Попробуй ещё раз.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="account">
        <button onClick={openAccount}>{session ? 'Аккаунт' : 'Войти'}</button>
      </div>
      <dialog
        className="auth"
        ref={dialog}
        aria-label="Аккаунт"
        onCancel={(event) => {
          if (busy) event.preventDefault()
        }}
        onClose={() => {
          if (location.hash === '#login')
            history.replaceState(null, '', location.pathname + location.search)
          setOpen(false)
          setChallenge('')
          setError('')
        }}
      >
        {open && (
          <form key={challenge || 'credentials'} onSubmit={submit}>
            {session ? (
              <>
                <b>Мой аккаунт</b>
                <p>
                  После выхода можно будет создать нового питомца. Твои питомцы
                  останутся в аккаунте.
                </p>
                {cloud.status === 'pending' && (
                  <p>Сохраним изменения перед выходом.</p>
                )}
                {['expired', 'conflict'].includes(cloud.status) && (
                  <p>Несохранённые изменения пропадут.</p>
                )}
                <button disabled={busy || cloud.status === 'saving'}>
                  Выйти из аккаунта
                </button>
              </>
            ) : challenge ? (
              <>
                <b>{testing ? 'Тестовый вход' : 'Проверь почту'}</b>
                {testing ? (
                  <p className="preview-note">
                    Введи четырёхзначный код из конфига в течение {codeMinutes}{' '}
                    минут. Письмо не отправляется.
                  </p>
                ) : (
                  <p>
                    Код действует {codeMinutes} минут. Если письма нет, проверь
                    спам.
                  </p>
                )}
                <label>
                  Код подтверждения
                  <input
                    name="code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    required
                    pattern={testing ? '[0-9]{4}' : '[0-9]{6}'}
                    maxLength={testing ? 4 : 6}
                    autoFocus
                  />
                </label>
                <button disabled={busy}>
                  {busy ? 'Проверяем…' : 'Подтвердить'}
                </button>
                <button
                  type="button"
                  className="link"
                  disabled={busy}
                  onClick={() => {
                    setChallenge('')
                    setError('')
                  }}
                >
                  Назад к вводу почты
                </button>
              </>
            ) : (
              <>
                <b>Вход</b>
                <p>
                  Впервые здесь? После подтверждения почты мы создадим аккаунт.
                  Гостевых питомцев можно будет приютить.
                </p>
                <label>
                  Почта
                  <input
                    type="email"
                    name="email"
                    required
                    autoComplete="email"
                    maxLength={254}
                  />
                </label>
                <div className="phrase-label">
                  <label htmlFor="login-phrase">Секретная фраза</label>
                  <button
                    type="button"
                    className="phrase-help"
                    aria-label="Зачем нужна секретная фраза?"
                    popoverTarget="phrase-hint"
                  >
                    ?
                  </button>
                </div>
                <div id="phrase-hint" popover="auto">
                  Секретная фраза помогает защитить ваш email. Мы не сохраняем
                  сам адрес в базе игры.
                </div>
                <input
                  id="login-phrase"
                  name="phrase"
                  type="password"
                  autoComplete="current-password"
                  aria-describedby="phrase-hint"
                  required
                  maxLength={128}
                />
                {localAccount && (
                  <p className="preview-note">
                    На обычную почту придёт письмо. Для тестового входа
                    используй данные из конфига.
                  </p>
                )}
                <button disabled={busy}>
                  {busy ? 'Проверяем…' : 'Продолжить'}
                </button>
              </>
            )}
            {error && <p role="alert">{error}</p>}
            <button
              disabled={busy}
              type="button"
              className="close"
              aria-label="Закрыть"
              onClick={() => dialog.current.close()}
            >
              ×
            </button>
          </form>
        )}
      </dialog>
    </>
  )
}
