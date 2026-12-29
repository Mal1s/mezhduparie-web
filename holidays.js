import {lessonClashes} from './schedule-copy.js'
const day=86400000
export const shiftDate=(date,n)=>new Date(Date.parse(date)+n*day).toISOString().slice(0,10)
export const spanDays=(from,to)=>1+(Date.parse(to)-Date.parse(from))/day
const valid=date=>typeof date==='string' && /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && shiftDate(date,0)===date
export function checkCalendar(input) {
  if(!Array.isArray(input) || input.length>150) throw new RangeError('Можно добавить до 150 дат и периодов')
  const known=new Set()
  return input.map(r=>{
    if(!r || typeof r.id!=='string' || !/^[a-zA-Z0-9-]{1,48}$/.test(r.id) || known.has(r.id)) throw new RangeError('Повтор записи в календаре')
    known.add(r.id)
    if(typeof r.title!=='string' || !r.title.trim() || r.title.length>80 || typeof r.note!=='string' || r.note.length>400)
      throw new RangeError('Проверь название и описание')
    if(!valid(r.from) || !valid(r.to) || r.to<r.from || spanDays(r.from,r.to)>366)
      throw new RangeError('Проверь даты начала и окончания. Максимум 366 дней.')
    if(![0,1,3,7].includes(r.lead)) throw new RangeError('Проверь срок напоминания')
    const vacation=r.vacation===true
    return {id:r.id,title:r.title.trim(),note:r.note.trim(),from:r.from,to:r.to,vacation,
      enabled:r.enabled===true,off:vacation || r.off===true,annual:!vacation && r.annual===true && r.from===r.to,lead:r.lead}
  })
}
export function applies(r,date) {
  return r.enabled && date>=r.from && (r.annual?date.slice(5)===r.from.slice(5):date<=r.to)
}
export const datesOn=(data,date)=>(data.holidays || []).filter(r=>applies(r,date))
export const blocked=(data,item)=>item.kind==='lesson' && !!data.holidays?.some(r=>r.off && applies(r,item.date))
export function dayText(data,date,notes=true) {
  const special=datesOn(data,date)
  if(!special.length) return ''
  return (special.some(h=>h.off)?'Без пар':'По расписанию')+' · '+special.map(r=>r.title+(notes && r.note?'\n'+r.note:'')).join('\n')
}
export function nextDate(r,today) {
  if(!r.annual) return r.to<today?null:r.from<today?today:r.from
  for(let year=Math.max(+today.slice(0,4),+r.from.slice(0,4));year<=2099;year++) {
    const date=year+r.from.slice(4)
    if(valid(date) && date>=today) return date
  }
  return null
}
export function nextHolidays(data,today) {
  return (data.holidays || []).filter(r=>r.enabled).map(r=>({...r,date:nextDate(r,today)}))
    .filter(r=>r.date).sort((a,b)=>a.date.localeCompare(b.date))
}
export function holidayReminders(data,today) {
  const result=[]
  for(const r of data.holidays || []) {
    if(!r.enabled || !r.lead) continue
    const target=shiftDate(today,r.lead)
    if(applies(r,target) && (r.annual || target===r.from)) {
      result.push([r.title+' · '+target.split('-').reverse().join('.'),r.off?'Без пар':'По расписанию',r.note].filter(Boolean).join('\n'))
    }
    if(r.off && r.to===today && r.from!==r.to && !datesOn(data,shiftDate(today,1)).some(h=>h.off))
      result.push('Сегодня заканчивается отдых · '+r.title+'. Проверь расписание на завтра.')
  }
  return result
}

export function countdown(r,today) {
  const days=spanDays(today,r.date)-1
  if(!days) return r.from!==r.to?'Осталось дней · '+spanDays(today,r.to):'Сегодня'
  return days===1?'Завтра':'Через '+days+' дн.'
}

export function changeDay(data,{mode,from,to,minutes,compact=false,ids,delta=0},now=new Date()) {
  const fail=text=>{throw new RangeError(text)}
  const local=new Intl.DateTimeFormat('sv-SE',{timeZone:data.timeZone || 'UTC',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(now).replace(',','')
  const move=mode==='move'
  if(!move && mode!=='shorten') fail('Выбери действие')
  if(!valid(from) || from<local.slice(0,10)) fail('Выбери сегодня или будущую дату')
  const active=i=>i.kind==='lesson' && !i.cancelled
  const partial=ids!==undefined
  if(partial && (!move || !Array.isArray(ids) || !ids.length || ids.length>32 || new Set(ids).size!==ids.length || ids.some(id=>typeof id!=='string')))
    fail('Выбери от 1 до 32 разных пар')
  if(!Number.isInteger(delta) || Math.abs(delta)>720 || (!partial && delta)) fail('Проверь сдвиг времени')
  const rows=data.items.filter(i=>active(i) && i.date===from && (!partial || ids.includes(i.id)))
  if(partial && rows.length!==ids.length) fail('Список пар изменился. Обнови расписание')
  if(!rows.length) fail('На эту дату нет пар')
  if(move) {
    if(!valid(to) || (to===from && !delta) || to<local.slice(0,10)) fail('Выбери другую дату, начиная с сегодняшнего дня')
    if(blocked(data,{date:to,kind:'lesson'})) fail('В этот день группа отдыхает. Выбери учебный день')
    if(!partial && data.items.some(i=>active(i) && i.date===to)) fail('На эту дату уже назначены пары. Выбери свободный день')
  } else {
    if(blocked(data,rows[0])) fail('В этот день группа отдыхает')
    if(!Number.isInteger(minutes) || minutes<1 || minutes>120) fail('Укажи от 1 до 120 минут')
  }
  const clock=t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)?Number(t.slice(0,2))*60+Number(t.slice(3)):NaN
  const changes=new Map()
  const times=[...new Set(rows.map(i=>i.time))].sort()
  if(!move && compact) {
    for(const i of rows) {
      const next=times[times.indexOf(i.time)+1]
      if(next && i.endTime>next || rows.some(j=>j.time===i.time && j.endTime!==i.endTime))
        fail('У подгрупп разные интервалы. Оставь начало пар без изменений')
    }
  }
  for(const i of rows) {
    if(!Number.isFinite(clock(i.time))) fail('Укажи начало пары «'+i.title+'»')
    if(from+' '+i.time<=local || move && !delta && to+' '+i.time<=local) fail('Часть занятий уже началась. Измени оставшиеся пары по отдельности')
    if(data.attendance?.[i.id]?.facts && Object.keys(data.attendance[i.id].facts).length) fail('В журнале уже есть отметки. Проверь пару «'+i.title+'»')
    if(move && delta) {
      const start=clock(i.time)+delta,end=clock(i.endTime)+delta
      if(!Number.isFinite(end) || start<0 || end>=1440 || end<=start) fail('Проверь время пары «'+i.title+'». Пара должна закончиться в тот же день')
      const format=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
      if(to+' '+format(start)<=local) fail('Новое время уже прошло')
      changes.set(i,{...i,date:to,time:format(start),endTime:format(end)})
    } else if(move) changes.set(i,{...i,date:to})
    else {
      const end=clock(i.endTime)-minutes
      if(!Number.isFinite(end) || end<=clock(i.time)) fail('Проверь окончание пары «'+i.title+'» или уменьши сокращение')
      const pad=n=>String(n).padStart(2,'0')
      const shift=compact?times.indexOf(i.time)*minutes:0
      const fmt=n=>pad(Math.floor(n/60))+':'+pad(n%60)
      changes.set(i,{...i,time:fmt(clock(i.time)-shift),endTime:fmt(end-shift)})
    }
  }
  const items=data.items.map(i=>changes.get(i) || i)
  const warnings=new Set()
  for(const entry of changes.values()) {
    if(entry.date+' '+entry.time<=local) fail('Новое время уже прошло')
    if(partial) for(const clash of lessonClashes(items,entry)) {
      if(clash.time) fail('Пересечение «'+entry.title+'» с парой '+clash.text)
      warnings.add(entry.title+' и '+clash.text)
    }
  }
  return {partial,warnings:[...warnings],items,rows:rows.sort((a,b)=>a.time.localeCompare(b.time)).map(i=>[i,changes.get(i)])}
}

export function greeting(data,date) {
  return datesOn(data,date).filter(r=>r.annual || r.from===date).map(r=>holidayScene(r).wish).filter(Boolean).join('\n')
}

export function checkPeriods(list) {
  if(!Array.isArray(list) || list.length>40) throw new RangeError('Можно сохранить до 40 периодов')
  const ids=new Set()
  const clock=t=>typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
  return list.map(r=>{
    if(!r || typeof r.id!=='string' || !/^[a-zA-Z0-9-]{1,48}$/.test(r.id) || ids.has(r.id) ||
      !['session','practice'].includes(r.type)) throw new RangeError('Проверь тип и номер периода')
    ids.add(r.id)
    if(!valid(r.from) || !valid(r.to) || r.from>r.to || spanDays(r.from,r.to)>366)
      throw new RangeError('Выбери даты по порядку в пределах 366 дней')
    if(!Array.isArray(r.days) || !r.days.length || new Set(r.days).size!==r.days.length ||
      r.days.some(n=>!Number.isInteger(n) || n<0 || n>6) ||
      !r.days.some(n=>(n-new Date(r.from).getUTCDay()+7)%7<spanDays(r.from,r.to)))
      throw new RangeError('Выбери хотя бы один день недели в этом периоде')
    if(!(r.time==='' && r.endTime==='') && !(clock(r.time) && clock(r.endTime) && r.time<r.endTime))
      throw new RangeError('Укажи начало и окончание по порядку или оставь оба поля пустыми')
    if(typeof r.title!=='string' || !r.title.trim() || r.title.length>80 ||
       typeof r.room!=='string' || r.room.length>100 || typeof r.note!=='string' || r.note.length>400)
      throw new RangeError('Проверь название, место и описание')
    return {id:r.id,type:r.type,from:r.from,to:r.to,days:r.days.slice(),title:r.title.trim(),room:r.room.trim(),
      note:r.note.trim(),time:r.time,endTime:r.endTime}
  })
}
export function periodsOn(data,date) {
  const day=new Date(date).getUTCDay()
  if(!data.periods?.length || blocked(data,{kind:'lesson',date})) return []
  return data.periods.filter(r=>r.from<=date && date<=r.to && r.days.includes(day))
}
export function periodLabel(r) {
  const kind=r.type==='practice'?'Практика':'Сессия'
  return kind===r.title?kind:kind+' · '+r.title
}

export function dayBackup(result) {
  return result.rows.map(([a,b])=>({id:a.id,date:a.date,time:a.time,endTime:a.endTime,
    newDate:b.date,newTime:b.time,newEnd:b.endTime,...(result.partial?{partial:true,subgroup:b.subgroup || ''}:{})}))
}
export function restoreDay(data,now=new Date()) {
  const saved=data.dayUndo
  if(!saved?.length) throw new RangeError('Нет изменения для отмены')
  const local=new Intl.DateTimeFormat('sv-SE',{timeZone:data.timeZone || 'UTC',dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(now).replace(',','')
  const changes=new Map()
  for(const r of saved){
    const i=data.items.find(item=>item.id===r.id)
    if(i?.kind!=='lesson' || i.cancelled || i.date!==r.newDate || i.time!==r.newTime || i.endTime!==r.newEnd || r.partial && (i.subgroup || '')!==r.subgroup)
      throw new RangeError('Расписание уже изменилось. Проверь пары вручную')
    if(i.date+' '+i.time<=local || r.date+' '+r.time<=local || Object.keys(data.attendance?.[i.id]?.facts || {}).length)
      throw new RangeError('Пары уже начались или в журнале есть отметки')
    changes.set(i,{...i,date:r.date,time:r.time,endTime:r.endTime})
  }
  if(saved[0].partial) {
    const restored=data.items.map(i=>changes.get(i) || i)
    for(const entry of changes.values()) if(lessonClashes(restored,entry).some(c=>c.time))
      throw new RangeError('На исходное время добавили занятия. Отмена недоступна')
  } else if(data.items.some(i=>i.kind==='lesson' && !i.cancelled && i.date===saved[0].date && !changes.has(i)))
    throw new RangeError('На исходную дату добавили занятия. Проверь их перед отменой')
  return {items:data.items.map(i=>changes.get(i) || i),rows:[...changes]}
}

const greetings=[
  [/^новый год/i,'С Новым годом! Пусть в этом году будет время и на учёбу, и на себя.'],
  [/влюбл|валентин/i,'С Днём влюблённых! Хороший повод сказать близким что-нибудь тёплое.'],
  [/защитника|23 февраля/i,'С праздником! Желаем сил, выдержки и надёжных друзей.'],
  [/женский день|8 марта/i,'С 8 Марта! Пусть весна принесёт новые идеи и радостные встречи.'],
  [/день труда|первомай/i,'С Первомаем! Пусть любимое дело приносит радость.'],
  [/день победы/i,'С Днём Победы! Сохраним память о тех, кто отстоял мир.'],
  [/день знаний/i,'С Днём знаний! Удачного старта и интересных открытий.'],
  [/независимости|национальный праздник/i,'С праздником! Мира и благополучия вашему дому.'],
  [/рождеств/i,'С Рождеством! Тепла и радости вам и вашим близким.'],
  [/пасха/i,'Со светлой Пасхой! Добра и мира вашей семье.'],
  [/троица/i,'Со светлым праздником Троицы! Мира и добра.'],
  [/страстная пятница/i,'Пусть этот день пройдёт в тишине и размышлении.'],
  [/ураза|ид аль-фитр/i,'С праздником Ураза-байрам! Мира и благополучия.'],
  [/курбан/i,'С Курбан-байрамом! Пусть рядом будут близкие.'],
  [/песах/i,'С праздником Песах! Тепла и радостных встреч.'],
  [/рош ха-шана/i,'Доброго и сладкого нового года!'],
  [/йом-кипур/i,'Пусть этот день принесёт покой и примирение.'],
  [/ханука/i,'С Ханукой! Света и уюта в вашем доме.'],
  [/дивали/i,'С Дивали! Пусть огни праздника принесут радость.'],
  [/холи/i,'С Холи! Ярких красок и весеннего настроения.'],
  [/весак/i,'С праздником Весак! Мира и душевного равновесия.'],
  [/навруз/i,'С Наврузом! Пусть весна принесёт добрые перемены.'],
  [/лунный новый год/i,'С Лунным Новым годом! Счастья и удачи.'],
  [/гуру нанака/i,'С праздником! Пусть добрые дела объединяют людей.']
]
export function holidayScene(r) {
  if(r.vacation) return {tile:[12,1,2].includes(+r.from.slice(5,7))?0:24,wish:'Каникулы начались! Хорошего отдыха.'}
  const index=greetings.findIndex(([match])=>match.test(r.title))
  return {tile:index<0?7:index,wish:greetings[index]?.[1] || ''}
}
