import React,{useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
type Range={min:number,max:number,perSide?:boolean};
type Exercise={id:string,name:string,nameEn:string,sets:number,reps:Range,restSeconds:Range,weightKg:number|null,imageUrl:string,technique:string,imageNote?:string,primaryMuscles:string[],imageSourceUrl?:string};
type Day={type:string,weekday:string,muscleGroups:string[],exercises:Exercise[],workingSets:number};
type Plan={name:string,goal:string,days:Day[],safety:string,progression:string};
type Entry={exerciseId:string,number:number,weight:number|null,reps:number};
type Workout={id:string,day:string,startedAt:string,completedAt:string,sets:Entry[],feedback:string};
type Draft={id:string,day:string,startedAt:string,sets:Record<string,{weight:string,reps:string,done:boolean}>,feedback:string};
function read<T>(key:string,fallback:T):T{try{return JSON.parse(localStorage.getItem('trainings:'+key)||'null')??fallback}catch{return fallback}}
function write(key:string,v:unknown){localStorage.setItem('trainings:'+key,JSON.stringify(v))}
const id=()=>crypto.randomUUID?.()??Date.now().toString(36)+Math.random().toString(36).slice(2);
const date=(v:string)=>new Date(v).toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric'});
const range=(r:Range)=>r.min===r.max?String(r.min):r.min+'–'+r.max;
function App(){
 const [plan,setPlan]=useState<Plan|null>(()=>read('plan',null));
 const [day,setDay]=useState('PUSH');
 const [draft,setDraft]=useState<Draft|null>(()=>read('draft',null));
 const [history,setHistory]=useState<Workout[]>(()=>read('history',[]));
 const [pending,setPending]=useState<Workout[]>(()=>read('pending',[]));
 const [tab,setTab]=useState('plan');
 const [online,setOnline]=useState(navigator.onLine);
 const [message,setMessage]=useState('');
 const [deadline,setDeadline]=useState<number>(()=>read('deadline',0));
 const [now,setNow]=useState(Date.now());
 const [expanded,setExpanded]=useState<string[]>([]);
 const sync=async()=>{
  try{
   const q=read<Workout[]>('pending',[]);
   for(const w of q){const r=await fetch('/api/v1/workouts/'+w.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(w)});if(!r.ok)throw Error('Синхронизация не выполнена');const rest=read<Workout[]>('pending',[]).filter(x=>x.id!==w.id);write('pending',rest);setPending(rest);}
   const r=await fetch('/api/v1/workouts');if(!r.ok)throw Error();const h=await r.json();write('history',h);setHistory(h);
   setMessage('');
  }catch{setMessage('Сервер недоступен. Данные остаются на устройстве.')}
 };
 useEffect(()=>{fetch('/api/v1/plan').then(r=>{if(!r.ok)throw Error();return r.json()}).then(p=>{write('plan',p);setPlan(p)}).catch(()=>{});void sync();const on=()=>{setOnline(true);void sync()};const off=()=>setOnline(false);window.addEventListener('online',on);window.addEventListener('offline',off);return()=>{window.removeEventListener('online',on);window.removeEventListener('offline',off)}},[]);
 useEffect(()=>{write('draft',draft)},[draft]);
 useEffect(()=>{write('deadline',deadline);const t=setInterval(()=>setNow(Date.now()),500);return()=>clearInterval(t)},[deadline]);
 useEffect(()=>{if(draft){setDay(draft.day);setTab('workout')}},[]);
 const allHistory=[...pending,...history.filter(h=>!pending.some(p=>p.id===h.id))].sort((a,b)=>b.completedAt.localeCompare(a.completedAt));
 const selected=plan?.days.find(d=>d.type===day);
 const active=plan?.days.find(d=>d.type===draft?.day);
 const start=()=>{if(draft){setTab('workout');return}if(!selected)return;setDraft({id:id(),day,startedAt:new Date().toISOString(),sets:{},feedback:''});setTab('workout')};
 const getSet=(e:Exercise,n:number)=>draft?.sets[e.id+':'+n]??{weight:String(allHistory.flatMap(w=>w.sets).find(s=>s.exerciseId===e.id&&s.number===n)?.weight??e.weightKg??''),reps:String(e.reps.min),done:false};
 const update=(e:Exercise,n:number,patch:Partial<ReturnType<typeof getSet>>)=>{const prev=getSet(e,n);setDraft(d=>d?{...d,sets:{...d.sets,[e.id+':'+n]:{...prev,...patch}}}:d)};
 const finish=()=>{if(!draft||!active)return;const sets=active.exercises.flatMap(e=>Array.from({length:e.sets},(_,i)=>{const s=getSet(e,i+1);return s.done?{exerciseId:e.id,number:i+1,weight:s.weight===''?null:Number(s.weight),reps:Number(s.reps)}:null}).filter((s):s is Entry=>s!==null));if(!sets.length)return; if(sets.length<active.workingSets&&!confirm('Завершить неполную тренировку?'))return;
 const w={id:draft.id,day:draft.day,startedAt:draft.startedAt,completedAt:new Date().toISOString(),sets,feedback:draft.feedback};const q=[...read<Workout[]>('pending',[]),w];write('pending',q);setPending(q);setDraft(null);setDeadline(0);setTab('history');void sync();};
 const remaining=Math.max(0,Math.ceil((deadline-now)/1000));
 const done=Object.values(draft?.sets??{}).filter(s=>s.done).length;
 return <main><header><div className="brand"><span className="logo">✳</span><div><b>TRAININGS</b><small>SWEET HOME / PERSONAL</small></div></div><span className="status"><i className={online?'green':''}/>{online?'Online':'Offline'}</span></header>
 {!plan?<section className="hero"><h1>Загрузка плана</h1><p>Для первого запуска нужно подключение к серверу.</p></section>:<>
 {tab==='plan'&&<><section className="hero"><span className="eyebrow">МОЯ ПРОГРАММА</span><h1>{plan.name}</h1><p>{plan.goal} · {plan.days.length} дня</p></section><div className="tabs">{plan.days.map(d=><button key={d.type} className={day===d.type?'selected':''} onClick={()=>setDay(d.type)}>{d.type}</button>)}</div>{selected&&<><div className="section-title"><h2>{selected.muscleGroups.join(' · ')}</h2><span>{selected.exercises.length} упр.</span></div>{selected.exercises.map((e,i)=><article key={e.id} className="exercise"><button className="exercise-head" onClick={()=>setExpanded(old=>old.includes(e.id)?old.filter(x=>x!==e.id):[...old,e.id])}><span className="num">{String(i+1).padStart(2,'0')}</span><div><b>{e.name}</b><small>{e.sets} × {range(e.reps)} {e.reps.perSide?'на сторону':''} · отдых {range(e.restSeconds)} с</small></div><span>⌄</span></button>{expanded.includes(e.id)&&<Details e={e}/>}</article>)}<button className="primary" onClick={start}>{draft?'Продолжить тренировку':'Начать тренировку'} →</button><details className="note"><summary>Рекомендации программы</summary><p>{plan.progression}</p><p>{plan.safety}</p></details></>}</>}
 {tab==='workout'&&(!draft||!active?<section className="hero"><h1>Нет активной тренировки</h1><button className="primary" onClick={()=>setTab('plan')}>Выбрать день</button></section>:<><section className="hero"><span className="eyebrow">ТРЕНИРОВКА В ПРОЦЕССЕ</span><h1>{active.type}</h1><p>{done} / {active.workingSets} подходов</p><progress value={done} max={active.workingSets}/></section>{deadline>0&&<div className="timer"><span>Отдых</span><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong><button onClick={()=>setDeadline(0)}>Закрыть</button></div>}{active.exercises.map(e=><article key={e.id} className="exercise workout"><h3>{e.name}</h3><p className="muted">{range(e.reps)} повторений {e.reps.perSide?'на сторону':''} · {range(e.restSeconds)} с</p><details><summary>Фото и техника</summary><Details e={e}/></details><div className="setrow labels"><span>СЕТ</span><span>КГ</span><span>ПОВТ.</span><span>ГОТОВО</span></div>{Array.from({length:e.sets},(_,i)=>{const n=i+1,s=getSet(e,n);const valid=s.reps!==''&&Number.isInteger(Number(s.reps))&&Number(s.reps)>0&&Number(s.reps)<=999&&(s.weight===''||Number.isFinite(Number(s.weight))&&Number(s.weight)>=0);return <div className={'setrow '+(s.done?'done':'')} key={n}><span>{n}</span><input aria-label={e.name+' вес '+n} type="number" min="0" step="0.5" placeholder="—" value={s.weight} disabled={s.done} onChange={ev=>update(e,n,{weight:ev.target.value})}/><input aria-label={e.name+' повторения '+n} type="number" min="1" max="999" value={s.reps} disabled={s.done} onChange={ev=>update(e,n,{reps:ev.target.value})}/><button aria-label={'Отметить подход '+n} disabled={!valid&&!s.done} className={s.done?'checked':''} onClick={()=>{update(e,n,{done:!s.done});if(!s.done){setNow(Date.now());setDeadline(Date.now()+e.restSeconds.min*1000)}}}>{s.done?'✓':'○'}</button></div>})}</article>)}<label className="feedback">Самочувствие<textarea value={draft.feedback} onChange={e=>setDraft({...draft,feedback:e.target.value})} placeholder="Заметки, дискомфорт, восстановление"/></label><button className="primary" disabled={!done} onClick={finish}>Завершить тренировку</button><button className="secondary" onClick={()=>{if(confirm('Удалить незавершённую тренировку?')){setDraft(null);setDeadline(0);setTab('plan')}}}>Отменить тренировку</button></>)}
 {tab==='history'&&<><section className="hero"><span className="eyebrow">МОЙ ПРОГРЕСС</span><h1>История</h1><p>{allHistory.length} тренировок · {pending.length} ожидают синхронизации</p></section><button className="secondary" onClick={()=>void sync()}>↻ Синхронизировать</button>{allHistory.length===0&&<p className="muted">Здесь появятся завершённые тренировки.</p>}{allHistory.map(w=><article className="exercise workout" key={w.id}><h3>{w.day} <small>{date(w.completedAt)}</small></h3><p>{w.sets.length} подходов {pending.some(p=>p.id===w.id)&&'· ожидает отправки'}</p><details><summary>Результаты</summary>{w.sets.map(s=><p key={s.exerciseId+s.number}>{plan.days.flatMap(d=>d.exercises).find(e=>e.id===s.exerciseId)?.name??s.exerciseId} · {s.number}: {s.weight??'—'} кг × {s.reps}</p>)}<p>{w.feedback}</p></details></article>)}<button className="secondary" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(allHistory,null,2)],{type:'application/json'}));a.download='workout-history.json';a.click();URL.revokeObjectURL(a.href)}}>Экспорт JSON</button></>}
 </>}{message&&<p className="note">{message}</p>}<nav>{[['plan','▤','План'],['workout','✳','Тренировка'],['history','◷','История']].map(([key,icon,label])=><button key={key} className={tab===key?'current':''} onClick={()=>setTab(key)}><span>{icon}</span>{label}{key==='workout'&&draft?' •':''}</button>)}</nav></main>
}
function Details({e}:{e:Exercise}){return <div className="detail"><img src={e.imageUrl} alt={e.name} loading="lazy" onError={ev=>{ev.currentTarget.hidden=true;ev.currentTarget.nextElementSibling?.removeAttribute('hidden')}}/><p hidden>Фото недоступно. Открой источник при подключении к интернету.</p><p>{e.technique}</p>{e.imageNote&&<p className="muted">{e.imageNote}</p>}{e.imageSourceUrl&&<a href={e.imageSourceUrl} target="_blank" rel="noreferrer">Источник изображения ↗</a>}</div>}
createRoot(document.getElementById('root')!).render(<App/>);
if('serviceWorker'in navigator && import.meta.env.PROD)navigator.serviceWorker.register('/sw.js').catch(console.warn);
