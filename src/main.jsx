import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {Cat,Icon,coats} from './Art'
import {paint} from './meadow'
import {fresh,restore,advance,care,stats,togglePause,sleepStepMs} from './game'
import {modes,modeFor,activeMode,playMood,savedTraits,traitIds,hasPill,needsPill,playLimit,isGrumpy,reaction,phrase} from './modes'
import './style.css'

const key='pixipet.v1'
const labels={
  food:['Сытость','Покормить','Хочу есть!'],
  joy:['Настроение','Играть','Поиграем?'],
  energy:['Энергия','Уложить','Хочу спать!'],
  clean:['Чистота','Помыть','Хочу в ванну!']
}
function load(){
  try {return restore(localStorage.getItem(key),Date.now())}
  catch {return fresh(Date.now())}
}

function CharacterPicker({pet,choose}){
  const [editing,setEditing]=useState(false)
  const [traits,setTraits]=useState(()=>savedTraits(pet))
  const draft=modeFor({mode:'brat',traits})
  if(!editing) return <>
    <b>Выбери характер</b>
    <p>Характер можно менять без потери прогресса.</p>
    <div className="personalities">
      <button aria-pressed={pet.mode==='classic'} onClick={()=>choose('classic')}>
        <Cat coat={pet.coat} happy/>
        Милый<small>Любит ласку и мурчит</small>
      </button>
      <button aria-pressed={pet.mode==='brat'} onClick={()=>setEditing(true)}>
        <Cat coat={pet.coat} grumpy/>
        Вредина<small>Настроить характер ›</small>
      </button>
    </div>
  </>
  return <>
    <b>Настрой вредину</b>
    <p>Выбирай одну или несколько черт. Их эффекты складываются.</p>
    <div className="choices">
      {traitIds.map(id=>{
        const checked=traits.includes(id)
        return <button key={id} aria-pressed={checked} onClick={()=>setTraits(
          checked ? traits.filter(t=>t!==id) : [...traits,id]
        )}>
          <span className="check" aria-hidden="true">{checked?'✓':''}</span>
          <span>{modes[id].name}<small>{modes[id].hint}</small></span>
        </button>
      })}
    </div>
    <div className="apply">
      <small role="status">{traits.length ?
        <>Поглаживание {draft.swing?'±'+Math.abs(draft.stroke):(draft.stroke>0?'+':'')+draft.stroke}% к настроению · Игра −{draft.cost}% энергии</>
        : 'Выбери хотя бы одну черту'}</small>
      <div>
        <button onClick={()=>setEditing(false)}>Назад</button>
        <button disabled={!traits.length} onClick={()=>choose('brat',traits)}>Сохранить</button>
      </div>
    </div>
  </>
}

function App(){
  const [pet,setPet]=useState(load)
  const [saved,setSaved]=useState(true)
  const [response,respond]=useState(null)
  const [modal,setModal]=useState(pet.mode || pet.paused?'':'modes')
  const [coat,setCoat]=useState('ginger')
  const last=useRef(null)
  const synced=useRef(null)
  const dialog=useRef(null)
  const canvas=useRef(null)
  useEffect(()=>{
    if(!pet.mode && !pet.paused) dialog.current.showModal()
    paint(canvas.current)
    function syncPause(event){
      if(event.key!==key || !event.newValue) return
      const incoming=load()
      setPet(current=>{
        if(!!current.paused===!!incoming.paused) return current
        synced.current=incoming
        return incoming
      })
    }
    window.addEventListener('storage',syncPause)
    return ()=>window.removeEventListener('storage',syncPause)
  },[])
  useEffect(()=>{
    if(pet.paused) return
    const tick=()=>setPet(p=>advance(p,Date.now()))
    const timer=setInterval(tick,pet.sleeping ? sleepStepMs : 15000)
    document.addEventListener('visibilitychange',tick)
    return ()=>{
      clearInterval(timer)
      document.removeEventListener('visibilitychange',tick)
    }
  },[pet.sleeping,pet.paused])
  useEffect(()=>{
    if(pet===synced.current) return
    try {localStorage.setItem(key,JSON.stringify(pet)); setSaved(true)}
    catch {setSaved(false)}
  },[pet])
  useEffect(()=>{
    if(!response)return
    const timer=setTimeout(()=>respond(null),3400)
    return ()=>clearTimeout(timer)
  },[response])

  function act(k){
    if(pet.paused) return
    const p=advance(pet,Date.now())
    const blocked=reaction(p,k,last.current)
    const message=blocked || phrase(p,k,last.current)
    last.current=message
    if(blocked){respond({message});return}
    const next=care(p,k)
    setPet(next)
    respond({happy:next.joy>=p.joy,message})
  }
  function choose(mode,traits=savedTraits(pet)){
    const keepPill=hasPill({mode,traits})
    setPet({...advance(pet,Date.now()),mode,traits,
      sweetLeft:keepPill?pet.sweetLeft:0, gamesPlayed:keepPill?pet.gamesPlayed:0,
      down:traits.includes('swing') && !!pet.down,
      strokeDown:traits.includes('swing') && !!pet.strokeDown})
    respond(null)
    dialog.current.close()
  }
  function open(type){
    if(type==='name') setCoat(Object.hasOwn(coats,pet.coat)?pet.coat:'ginger')
    setModal(type)
    dialog.current.showModal()
  }
  const showPill=hasPill(pet)
  const bored=needsPill(pet)
  const mode=activeMode(pet)
  const warn=mode.gloom && !pet.sleeping && pet.energy>=mode.cost && playMood(pet,mode)<0
  const need=stats.find(k=>pet[k]<25)
  const bubble=response?.message || (pet.sleeping?'Zzz':bored?'Хочу Мурмеладку!':need?labels[need][2]:<Icon name="heart"/>)
  const grumpy=!pet.paused && (response ? isGrumpy(response.message) : bored && !pet.sleeping)
  return <main className={pet.paused?'paused':''}>
    <header>
      <h1><Icon name="heart"/>Пиксипет</h1>
      <button disabled={pet.paused} className="mode" onClick={()=>open('modes')} aria-haspopup="dialog">
        <span>{pet.mode ? modeFor(pet).name : 'Режимы'}</span>
        <svg width="14" height="10" viewBox="0 0 14 10" aria-hidden="true"><path d="M2 2l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.5"/></svg>
      </button>
      <button className="stop" onClick={()=>{
        respond(null)
        setPet(p=>togglePause(p,Date.now()))
      }}>
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
          <path fill="currentColor" d={pet.paused?'M2 0L14 7L2 14Z':'M1 1H13V13H1Z'}/>
        </svg>
        {pet.paused?'Продолжить':'Стоп'}
      </button>
      <button className="help"  aria-label="Как играть" onClick={()=>open('help')}>?</button>
    </header>
    <section>
      <div className={'world'+(pet.sleeping?' sleep':'')}>
        <canvas width="256" height="112" ref={canvas}/>
        <div className="hud">
          <button disabled={pet.paused} aria-label="Изменить имя и окрас" title="Изменить имя и окрас" onClick={()=>open('name')}>
            {pet.name}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"><path d="m4 15 12-12 5 5-12 12-6 1zM13 6l5 5"/></svg>
          </button>
          <span>День {1+Math.floor((pet.updated-pet.born)/86400000)}</span>
        </div>
        <div className="bubble" role="status">{pet.paused?'Игра на паузе':bubble}</div>
        <button disabled={pet.paused} className="cat" aria-label="Погладить котёнка" onClick={()=>act('pet')}>
          <Cat coat={pet.coat} sleep={pet.sleeping} grumpy={grumpy} happy={response?.happy}/>
        </button>
      </div>
      <div className="stats">{stats.map(k=>
        <div key={k} className={k}>
          <div className="label">{labels[k][0]} <strong>{Math.round(pet[k])}%</strong></div>
          <div className="bar"><div style={{width:pet[k]+'%'}}/></div>
        </div>)}</div>
    </section>
    <div className={showPill?'actions brat':'actions'}>{stats.map(k=>
      <button disabled={pet.paused} key={k} className={k} onClick={()=>act(k)}>
        <Icon name={k}/>{k==='joy' && showPill
          ? <span>Играть<small>{bored?'Надоело':warn?'Настр. '+playMood(pet,mode)+'%':(pet.gamesPlayed??0)+' из '+playLimit}</small></span>
          : k==='energy' && pet.sleeping?'Разбудить':labels[k][1]}
      </button>)}
      <button disabled={pet.paused} className="pet" onClick={()=>act('pet')}><Icon name="heart"/>Погладить</button>
      {showPill && <button className={bored?'pill wanted':'pill'} disabled={pet.paused || pet.sweetLeft>0 || pet.sleeping}
        title="Мурмеладка делает котёнка милым на три действия" onClick={()=>act('pill')}>
        <Icon name="pill"/>
        <span aria-live="polite">{pet.sweetLeft>0 ? <>Милый ещё<br/>{pet.sweetLeft} {pet.sweetLeft===1?'ход':'хода'}</> : <>Выпить<br/>таблеточки</>}</span>
      </button>}
    </div>
    {!saved && <p role="alert">Браузер заблокировал сохранение. Прогресс может потеряться.</p>}
    <dialog className={modal==='modes'?'picker':''} aria-label={modal==='modes'?'Режимы':modal==='name'?'Имя и окрас':'Как играть'} ref={dialog} onClose={()=>setModal('')}>
      {modal==='modes'?<CharacterPicker pet={pet} choose={choose}/>: modal==='name'?<form onSubmit={e=>{
        e.preventDefault()
        const name=e.target.nickname.value.trim()
        if(name){setPet({...pet,name,coat});dialog.current.close()}
      }}>
        <label>Имя питомца<input name="nickname" required pattern={".*\\S.*"} maxLength="14" defaultValue={pet.name}/></label>
        <fieldset>
          <legend>Окрас · {coats[coat].name}</legend>
          <div className="coats">
            {Object.entries(coats).map(([id,item])=>
              <button type="button" key={id} title={item.name} aria-label={item.name}
                aria-pressed={coat===id} onClick={()=>setCoat(id)}>
                <Cat coat={id} happy={coat===id}/>
              </button>)}
          </div>
        </fieldset>
        <button>Сохранить</button>
      </form>:<>
        <b>Как играть</b>
        <p>{modeFor(pet).name}. {modeFor(pet).hint} Для смены характера нажми кнопку рядом со знаком вопроса.</p>
        <p>Корми котёнка, играй с ним и следи за чистотой. Погладить можно и нажатием на котёнка. Нажми на карандаш возле имени, чтобы сменить окрас.</p>
        {showPill && <p>После трёх игр котёнку становится скучно. Чтобы снова играть, нажми «Выпить таблеточки». Эта кнопка даёт котёнку волшебную Мурмеладку. На три успешных действия он станет милым. Потом все выбранные черты вернутся.</p>}
        {modeFor(pet).gloom && <p>У «Депрессняка» при запасе энергии ниже 25% настроение падает вдвое быстрее, пока он бодрствует. Если после игры останется меньше 25%, она испортит настроение. Сон поможет восстановить силы.</p>}
        <p>Игры тратят энергию. Во сне она восстанавливается на 1% каждые {sleepStepMs/1000} секунды. Котёнок проснётся сам, когда выспится.</p>
        <p>«Стоп» замораживает возраст, сон и все показатели даже при закрытой вкладке. Без паузы время идёт и без тебя. Прогресс хранится только в этом браузере.</p>
        <button onClick={()=>dialog.current.close()}>Понятно</button>
      </>}
      <button className="close" aria-label="Закрыть" onClick={()=>dialog.current.close()}>×</button>
    </dialog>
  </main>
}
createRoot(document.getElementById('root')).render(<App/>)
