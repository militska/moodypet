import React, { useState } from 'react'
import { PetArt, coats, Icon } from './Art'
import { advance } from './game'
import { modeFor } from './modes'
import { maxPets } from './home'

const kinds = { cat: 'Котёнок', dog: 'Щенок' }
const names = { cat: 'Персик', dog: 'Бублик' }

function Species({ species, coat, select }) {
  return (
    <div className="species">
      {Object.entries(kinds).map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={species === id}
          onClick={() => select(id)}
        >
          <PetArt species={id} coat={coat} happy={species === id} />
          {label}
        </button>
      ))}
    </div>
  )
}

export function PetCreator({ first = false, save, draft }) {
  const [species, setSpecies] = useState(first ? 'cat' : 'dog')
  const [name, setName] = useState(names[species])
  const [coat, setCoat] = useState('ginger')
  React.useEffect(() => {
    if (!draft) return
    const changed =
      name.trim() !== names.cat || species !== 'cat' || coat !== 'ginger'
    draft.current = changed
      ? { name: name.trim() || names[species], coat, species }
      : null
  }, [draft, name, coat, species])
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim()) save({ name: name.trim(), coat, species })
      }}
    >
      <b>{first ? 'Кого заведём?' : 'Новый питомец'}</b>
      <Species
        species={species}
        coat={coat}
        select={(id) => {
          if (name === names[species]) setName(names[id])
          setSpecies(id)
        }}
      />
      <label>
        Имя питомца
        <input
          name="nickname"
          required
          pattern={'.*\\S.*'}
          maxLength="14"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <fieldset>
        <legend>Окрас · {coats[coat].name}</legend>
        <div className="coats">
          {Object.entries(coats).map(([id, item]) => (
            <button
              type="button"
              key={id}
              title={item.name}
              aria-label={item.name}
              aria-pressed={coat === id}
              onClick={() => setCoat(id)}
            >
              <PetArt species={species} coat={id} happy={coat === id} />
            </button>
          ))}
        </div>
      </fieldset>
      <small className="creation-note">
        После создания изменить имя, вид и окрас нельзя.
      </small>
      <button>{first ? 'Создать питомца' : 'Добавить питомца'}</button>
    </form>
  )
}

export function PetList({ home, select, add, rehome }) {
  return (
    <>
      <b>Мои питомцы</b>
      <p>
        У каждого своё время. «Стоп» ставит на паузу только выбранного питомца.
      </p>
      <div className="pet-list">
        {home.pets.map((item, i) => {
          const pet = advance(item, Date.now())
          const status = pet.paused
            ? 'На паузе'
            : pet.sleeping
              ? 'Спит'
              : pet.food < 25
                ? 'Хочет есть'
                : pet.energy < 25
                  ? 'Хочет спать'
                  : modeFor(pet).name
          return (
            <div key={i} className="pet-row">
              <button
                aria-pressed={home.active === i}
                onClick={() => select(i)}
              >
                <PetArt
                  species={pet.species}
                  coat={pet.coat}
                  sleep={pet.sleeping}
                />
                <span>
                  {pet.name}{' '}
                  {home.active === i && <span aria-hidden="true">✓</span>}
                  <small>
                    {kinds[pet.species]} · {status}
                  </small>
                </span>
              </button>
              <button
                className="rehome-link"
                title="Удалить питомца"
                aria-label={`Удалить питомца — ${pet.name}`}
                onClick={() => rehome(i)}
              >
                <Icon name="trash" />
              </button>
            </div>
          )
        })}
      </div>
      {home.pets.length < maxPets ? (
        <button onClick={add}>＋ Добавить питомца</button>
      ) : (
        <small>Дома уже {maxPets} питомцев.</small>
      )}
    </>
  )
}

export function PetsButton({ count, open }) {
  return (
    <button className="pets-button" onClick={open} aria-haspopup="dialog">
      <Icon name="paw" />
      Мои питомцы · {count}
    </button>
  )
}
