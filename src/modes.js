export const modes = {
  gloom: {
    name: 'Депрессняк',
    icon: 'clean',
    hint: 'Игра тратит ещё 4% энергии. Если останется меньше 25%, настроение упадёт на 5%.',
    play: 10,
    stroke: 10,
    extraCost: 4,
    lines: {
      food: ['А завтра опять есть…', 'Пожую и полежу.'],
      joy: ['Я поиграл. Можно лечь?', 'Мячик тоже устал.'],
      sleep: ['Устал отдыхать.', 'Будите весной.'],
      wake: ['И что, опять утро?', 'Я только лёг…'],
      clean: ['Смыли последние силы.', 'Теперь грустный и мокрый.'],
      pet: [
        'Так полежим?',
        'Побудь тут ещё.',
        'За ушком чуть теплее.',
        'За ушком. Тихонько.',
      ],
      full: ['У меня нет сил на ещё один подход.', 'Сегодня хватит подвигов.'],
    },
  },
  swing: {
    name: 'Качели',
    icon: 'joy',
    hint: 'Игры и поглаживания радуют через раз. У каждого своя очередь.',
    lines: {
      food: ['Это лучшая еда в мире!', 'Срочно открываем кафе!'],
      joy: ['ЕЩЁ! ЕЩЁ! ЕЩЁ!', 'Мы едем на чемпионат!'],
      sleep: ['Спать! Срочно!', 'Всё, зимую!'],
      wake: ['Отменяем сон!', 'Кто тут хотел спать?!'],
      clean: ['Я теперь рыба!', 'Хочу жить в ванне!'],
      pet: [
        'Живи у меня!',
        'Ладно, ты мой любимчик!',
        'Не останавливайся!',
        'Ты где был всю мою жизнь?!',
      ],
      full: ['Хотел. Передумал.', 'Уже расхотелось!'],
    },
  },
  toxic: {
    name: 'Токсик',
    icon: 'food',
    hint: 'Каждая помывка портит настроение на 10%.',
    wash: -10,
    lines: {
      food: ['Ну хоть что-то ты умеешь.', 'Повар сегодня выходной?'],
      joy: ['Я поддавался.', 'Ты старался. Это видно.'],
      sleep: ['Наконец-то тишина.', 'Не храпи там.'],
      wake: ['Опять ты?', 'И кто тебя звал?'],
      clean: ['Начни с себя.', 'Тебе тоже не помешает.'],
      pet: [
        'Руки хоть помыл?',
        'Гладь по шерсти, гений.',
        'Ладно. На троечку.',
        'У тебя вторая рука есть?',
      ],
      full: ['Шкалу видишь? Вот и я вижу.', 'Ты и со второго раза не понял?'],
    },
  },
  guilt: {
    name: 'Манипулятор',
    icon: 'heart',
    hint: 'Без внимания настроение падает вдвое быстрее.',
    decay: 6,
    lines: {
      food: ['А вчера где ты был?', 'Я думал, ты забыл…'],
      joy: ['Всего одну партию?', 'И телефон отложишь?'],
      sleep: ['Уйдёшь, как я усну?', 'Только свет оставь.'],
      wake: ['Мне снилось, ты остался.', 'А я тебя всю ночь ждал.'],
      clean: ['Слёзы тоже смоешь?', 'А за ушами кто будет мыть?'],
      pet: [
        'Так трудно было раньше?',
        'Уже убираешь руку?',
        'Я весь день этого ждал.',
        'А вчера так не мог?',
      ],
      full: ['А просто обнять?', 'Лучше удели мне время.'],
    },
  },
  burnout: {
    name: 'Выгоревший',
    icon: 'energy',
    hint: 'На игру уходит 16% энергии вместо 8%.',
    cost: 16,
    lines: {
      food: ['Это обед или созвон?', 'Поем прямо над клавиатурой.'],
      joy: ['А это оплачивается?', 'На это есть бюджет?'],
      sleep: ['Я в отпуске.', 'Ставлю статус «Отошёл».'],
      wake: ['Уже понедельник?!', 'Я же брал отгул.'],
      clean: ['Смыл рабочий день.', 'Снова смыл дедлайн.'],
      pet: [
        'Это вместо премии?',
        'Вот это соцпакет.',
        'Запиши мне ещё полчаса.',
        'Наконец-то обратная связь.',
      ],
      full: ['Заведи задачу на завтра.', 'Вернёмся к этому в пятницу.'],
    },
  },
  passive: {
    name: 'Пассивный агрессор',
    icon: 'clean',
    hint: 'Копит обиду. Поглаживание отнимает 3% настроения.',
    stroke: -3,
    lines: {
      food: ['Я бы и сам справился.', 'Ну, съедобно.'],
      joy: ['Ну, если тебе весело…', 'Главное, тебе понравилось.'],
      sleep: ['Конечно, иди.', 'Отдыхай от меня, конечно.'],
      wake: ['Да я и не спал.', 'Ничего, я привык.'],
      clean: ['Теперь тебя всё устраивает?', 'Вода почти тёплая.'],
      pet: [
        'Да всё нормально.',
        'Нет, ну раз уж начал…',
        'Обычно гладят за ухом.',
        'Не отвлекайся на меня.',
      ],
      full: ['Продолжай, раз тебе так надо.', 'Угу. Давай ещё раз.'],
    },
  },
  classic: {
    name: 'Милый',
    icon: 'heart',
    hint: 'Любит игры и ласку.',
    lines: {
      food: ['Ням-ням!', 'Вкусно! Усы оближу!'],
      joy: ['Ура!', 'Лови мячик!'],
      sleep: ['Zzz', 'Мне бы сон про рыбку…'],
      wake: ['Доброе утро!', 'Доброе мяу!'],
      clean: ['Буль-буль!', 'Пена на носу!'],
      pet: [
        'Мур-р-р!',
        'Вот тут, за ушком!',
        'Мурчу на весь дом!',
        'Давай ещё обнимемся!',
      ],
    },
  },
}

export const traitIds = Object.keys(modes).filter((id) => id !== 'classic')

export function savedTraits(pet) {
  if (traitIds.includes(pet.mode)) return [pet.mode]
  const ids = traitIds.filter(
    (id) => Array.isArray(pet.traits) && pet.traits.includes(id),
  )
  return ids.length ? ids : ['toxic']
}

export function modeFor(pet) {
  if (!pet.mode || pet.mode === 'classic') return modes.classic
  const ids = savedTraits(pet)
  const traits = ids.map((id) => modes[id])
  // Каждая черта меняет базовую прибавку от поглаживания на свою величину.
  const stroke = traits.reduce((n, t) => n + (t.stroke ?? 3) - 3, 3)
  return {
    name: 'Вредина',
    hint: traits.map((t) => t.name).join(' · '),
    stroke,
    swing: ids.includes('swing'),
    play: ids.includes('gloom') ? modes.gloom.play : 20,
    gloom: ids.includes('gloom'),
    cost:
      (ids.includes('burnout') ? modes.burnout.cost : 8) +
      (ids.includes('gloom') ? modes.gloom.extraCost : 0),
    decay: ids.includes('guilt') ? modes.guilt.decay : 3,
    wash: ids.includes('toxic') ? modes.toxic.wash : 0,
    voices: traits,
  }
}

export const sweetTurns = 3
export const playLimit = 3
export const hasPill = (pet) =>
  pet.mode === 'gloom' || (pet.mode === 'brat' && pet.traits?.includes('gloom'))
export const needsPill = (pet) => hasPill(pet) && pet.gamesPlayed >= playLimit
export const activeMode = (pet) =>
  hasPill(pet) && pet.sweetLeft > 0 ? modes.classic : modeFor(pet)

export const strokeMood = (pet, mode = activeMode(pet)) =>
  mode.swing && pet.strokeDown ? -mode.stroke : (mode.stroke ?? 3)

export const lowEnergy = 25
export function playMood(pet, mode = activeMode(pet)) {
  if (mode.swing && pet.down) return -10
  if (mode.gloom && pet.energy - mode.cost < lowEnergy) return -5
  return mode.play ?? 20
}

const tiredLines = [
  'Я вымотался. Можно спать?',
  'Уже не весело… Хочу в кровать.',
  'Сил нет даже на вздох…',
]
const boredLines = [
  'Игры надоели. Где Мурмеладка?',
  'Без Мурмеладки не играю!',
  'Мяч не радует. Мурмеладку!',
]
const angryStrokes = [
  'Всё, руки прочь!',
  'Я уже передумал!',
  'Не трогай мою роскошь!',
  'Хватит! Шерсть помнёшь!',
]
const angryLines = ['Всё! Ненавижу эту игру!', 'Мячик с глаз долой!']
// В смешанном характере выражение зависит от конкретной реплики.
const complaints = new Set([
  ...Object.values(modes.toxic.lines).flat(),
  ...Object.values(modes.passive.lines).flat(),
  ...modes.swing.lines.full,
  ...modes.gloom.lines.wake,
  ...modes.burnout.lines.wake,
  ...modes.guilt.lines.joy,
  ...boredLines,
  ...angryLines,
  ...angryStrokes,
  'Так трудно было раньше?',
  'А вчера так не мог?',
  'А вчера где ты был?',
  'А за ушами кто будет мыть?',
  'Это вместо премии?',
])
export const isGrumpy = (line) => complaints.has(line)

function pick(lines, previous) {
  const choices = lines.filter((line) => line !== previous)
  return choices[Math.floor(Math.random() * choices.length)]
}
const full = {
  food: ['Я сыт!', 'В животе нет места!'],
  joy: ['Я доволен!', 'Мячик на перерыве.'],
  energy: ['Я выспался!', 'Сна ни в одном глазу!'],
  clean: ['Я чистый!', 'Шёрстка ещё блестит!'],
}

export function reaction(pet, action, previous) {
  const mode = activeMode(pet)
  if (pet.sleeping && action !== 'energy')
    return pick(
      ['Тсс… Я сплю!', 'Ещё пять минуточек…', 'Тсс… Потом…'],
      previous,
    )
  if (action === 'pill' && (!hasPill(pet) || pet.sweetLeft > 0))
    return 'Я уже лапочка!'
  if (action === 'joy' && needsPill(pet)) return pick(boredLines, previous)
  if (action === 'joy' && pet.energy < (mode.cost ?? 8))
    return pick(
      ['Хочу спать!', 'Лапки уже не бегут.', 'Сначала вздремну.'],
      previous,
    )
  if (action === 'joy' && playMood(pet, mode) < 0) return null
  if (action !== 'pet' && !pet.sleeping && Math.round(pet[action]) === 100)
    return pick(
      mode.voices?.flatMap((t) => t.lines.full) ?? full[action],
      previous,
    )
  return null
}

const puppyLines = {
  food: ['Хрум! А косточка будет?', 'Миска сияет!'],
  joy: ['Апорт! Ещё раз!', 'Я догнал свой хвост!'],
  pet: ['Гав! Ещё за ушком!', 'Хвост виляет сам!', 'Держи лапу!'],
  sleep: ['Снятся белки…', 'Сплю кверху лапами…'],
  wake: ['Доброе гав!', 'На прогулку?'],
  clean: ['Осторожно, отряхнусь!', 'Где моё полотенце?'],
}

export function phrase(pet, action, previous) {
  const mode = activeMode(pet)
  if (action === 'pill')
    return pick(
      [
        'Мурмеладка! Я теперь лапочка.',
        'Ой. Кажется, я вас люблю.',
        'Только никому не говори!',
      ],
      previous,
    )
  if (mode.swing && action === 'pet')
    return pick(
      strokeMood(pet, mode) < 0 ? angryStrokes : modes.swing.lines.pet,
      previous,
    )
  if (mode.swing && action === 'joy' && pet.down)
    return pick(angryLines, previous)
  if (action === 'joy' && playMood(pet, mode) < 0)
    return pick(tiredLines, previous)
  const key = action === 'energy' ? (pet.sleeping ? 'wake' : 'sleep') : action
  if (pet.species === 'dog' && !mode.voices)
    return pick(puppyLines[key], previous)
  return pick(
    (mode.voices ?? [mode]).flatMap((t) => t.lines[key]),
    previous,
  )
}
