import {blocked,shiftDate} from './holidays.js'
import {dayRhythm,localStamp} from './rhythm.js'

const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
const order=(a,b)=>(a.date+' '+a.time).localeCompare(b.date+' '+b.time)
const visible=(item,subgroup)=>!item.subgroup || item.subgroup===subgroup
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0')
export function departure(lesson,minutes) {
  if(!lesson || !minutes) return null
  const time=mins(lesson.time)-minutes
  return {date:time<0?shiftDate(lesson.date,-1):lesson.date,time:clock((1440+time)%1440)}
}

export function personalDay(data,personal={},subgroup='',now=new Date()) {
  const stamp=localStamp(data.timeZone,now)
  const [date,time]=stamp.split(' ')
  const items=(data.items || []).filter(i=>!i.cancelled && visible(i,subgroup) && !blocked(data,i))
  const agenda=items.filter(i=>i.date===date).sort(order)
  const lessons=agenda.filter(i=>i.kind==='lesson')
  const rhythm=dayRhythm(data,agenda)
  const pause=[...rhythm.values()].flatMap(r=>r.breaks).find(b=>b.start<=time && time<b.end)
  const ended=l=>l.endTime?l.endTime<=time:l.time<time
  const finished=lessons.filter(ended).length
  const next=lessons.find(l=>!ended(l))
  const current=next && next.time<=time
  const later=items.filter(i=>i.kind==='lesson' && i.date>date).sort(order)[0]
  const focus=next || later
  const countdown=next?mins(current?next.endTime || next.time:next.time)-mins(time):0
  const duration=countdown<60?countdown+' мин':Math.floor(countdown/60)+' ч'+(countdown%60?' '+countdown%60+' мин':'')
  const status=pause?pause.title+' до '+pause.end:current?'До конца пары · '+duration:next?'До пары · '+duration:lessons.length?'Пары на сегодня закончились':'Сегодня в расписании нет пар'
  const tasks=(personal.tasks || []).filter(t=>!t.done).map(t=>({...t,type:'task',time:'23:59',date:t.date || '9999-12-31'}))
  const events=new Map(items.filter(i=>i.kind==='event').map(i=>[i.id,i]))
  for(const n of data.news || []) {
    if(n.type!=='homework' || !visible(n,subgroup) || personal.done?.includes(n.id)) continue
    const event=events.get(n.eventId)
    if(!event) continue
    tasks.push({type:'homework',title:n.title,date:event.date,time:event.time,id:n.id,note:n.text})
  }
  tasks.sort(order)
  const pending=tasks.filter(t=>t.date+' '+t.time>=stamp)
  const overdue=tasks.length-pending.length
  const priorities=pending.filter(t=>t.date<=shiftDate(date,1))
  const suggestions=priorities.length?priorities:pending.slice(0,1)
  const first=lessons[0]?.time>time?lessons[0]:later
  return {date,time,lessons,finished,focus,current,pause,status,overdue,suggestions,depart:departure(first,personal.travel)}
}

export function travelAlerts(data,now=new Date()) {
  const stamp=localStamp(data.timeZone,now)
  const [date,time]=stamp.split(' ')
  const messages=[]
  const dates=[date,shiftDate(date,1)]
  const firstByGroup=new Map()
  function firstLesson(day,subgroup) {
    const key=day+'|'+(subgroup||'')
    if(!firstByGroup.has(key)) {
      let first
      for(const item of data.items) {
        if(item.date!==day || item.kind!=='lesson' || item.cancelled || !visible(item,subgroup) || blocked(data,item)) continue
        if(!first || item.time<first.time) first=item
      }
      firstByGroup.set(key,first)
    }
    return firstByGroup.get(key)
  }
  for(const uid of Object.keys(data.members || {})) {
    const settings=data.personal?.[uid]
    if(!settings?.travel || !/^u[1-9]\d*$/.test(uid)) continue
    const subgroup=data.memberSubgroups?.[uid]
    for(const day of dates) {
      const first=firstLesson(day,subgroup)
      if(!first || first.date+' '+first.time<=stamp) continue
      const due=departure(first,settings.travel)
      const wake=settings.prep?departure(first,settings.travel+settings.prep):null
      const recent=t=>stamp>=t.date+' '+t.time && (date===t.date?0:1440)+mins(time)-mins(t.time)<10
      if(wake && settings.lastWake!==day && recent(wake) && stamp<due.date+' '+due.time) {
        messages.push({chat_id:uid.slice(1),text:'Пора вставать · '+first.title+' в '+first.time+'\nВыход в '+due.time+' · на сборы '+settings.prep+' мин'})
        settings.lastWake=day
      }
      if(settings.lastDeparture===day || !recent(due)) continue
      messages.push({chat_id:uid.slice(1),text:['Пора выходить · '+(day===date?'сегодня':'завтра')+' к '+first.time,
        first.title,first.room,first.teacher].filter(Boolean).join('\n')})
      settings.lastDeparture=day
    }
  }
  return messages
}

export function updateHelper(personal,body) {
  if(body.action==='student_set') return studentSetting(personal,body)
  if(body.action==='layout_set') {
    const {field,value}=body
    const valid=field==='companion'?['spark','flare'].includes(value):['dense','compact','timing','events','details'].includes(field) ? typeof value==='boolean' : field==='pinnedCourses' ?
      Array.isArray(value) && value.length<=5 && new Set(value).size===value.length &&
      value.every(k=>typeof k==='string' && k.length>0 && k.length<=256 && k===k.trim()) : field==='favorites' &&
      Array.isArray(value) && value.length<=3 && new Set(value).size===value.length &&
      value.every(k=>typeof k==='string' && /^[a-zA-Z]{1,24}$/.test(k))
    if(!valid) throw new RangeError('Проверь настройки главной')
    return {...personal,layout:{...personal.layout,[field]:value}}
  }
  if(body.action==='quiet_set') {
    if(body.enabled===false) return {...personal,quiet:null}
    const valid=t=>typeof t==='string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t)
    if(body.enabled!==true || !valid(body.start) || !valid(body.end) || body.start===body.end)
      throw new RangeError('Укажи разное время начала и окончания')
    return {...personal,quiet:{start:body.start,end:body.end}}
  }
  if(body.action==='travel_set') {
    if(!Number.isInteger(body.minutes) || body.minutes<0 || body.minutes>240 || body.minutes%5) throw new RangeError('Укажи от 0 до 240 минут с шагом 5')
    const prep=body.prep ?? 0
    if(!Number.isInteger(prep) || prep<0 || prep>180 || prep%5) throw new RangeError('На сборы от 0 до 180 минут с шагом 5')
    return {...personal,travel:body.minutes,prep:body.minutes?prep:0}
  }
  const subject=typeof body.subject==='string'?body.subject.trim():''
  if(!subject || subject.length>80 || typeof body.note!=='string' || body.note.length>1200) throw new RangeError('Проверь предмет и заметку')
  const notes=(personal.notes || []).filter(n=>n.subject!==subject)
  if(body.note.trim()) notes.unshift({subject,note:body.note.trim()})
  if(notes.length>50) throw new RangeError('Можно сохранить заметки для 50 предметов')
  return {...personal,notes}
}

export function tomorrowPlan(data,personal={},subgroup='',now=new Date()) {
  const date=shiftDate(localStamp(data.timeZone,now).slice(0,10),1)
  const items=(data.items || []).filter(i=>i.date===date && !i.cancelled && visible(i,subgroup) && !blocked(data,i)).sort(order)
  const lessons=items.filter(i=>i.kind==='lesson')
  const tasks=(personal.tasks || []).filter(t=>t.date===date && !t.done).map(t=>({...t,type:'task'}))
  const homework=new Map((data.news || []).filter(n=>n.type==='homework' && visible(n,subgroup)).map(n=>[n.eventId,n]))
  const events=[]
  for(const item of items) {
    if(item.kind!=='event') continue
    const n=homework.get(item.id)
    if(!n) events.push(item)
    else if(!personal.done?.includes(n.id)) tasks.push({title:n.title,id:n.id,time:item.time,note:n.text,type:'homework'})
  }
  tasks.sort((a,b)=>(a.time||'23:59').localeCompare(b.time||'23:59'))
  const subjects=new Set(lessons.map(l=>l.title))
  const notes=(personal.notes || []).filter(n=>subjects.has(n.subject))
  const bags=(personal.bags || []).filter(r=>subjects.has(r.subject)).map(r=>({...r,done:r.date===date?r.done:[]}))
  return {date,lessons,tasks,events,notes,bags,depart:departure(lessons[0],personal.travel),
    wake:personal.travel && personal.prep?departure(lessons[0],personal.travel+personal.prep):null}
}

// One private shortcut shared by the timetable and the bot. Times use the group clock.
export function dayCue(data,personal={},subgroup='',now=new Date()){
  const [date,time]=localStamp(data.timeZone,now).split(' ')
  const today=(data.items || []).filter(i=>i.kind==='lesson' && i.date===date && !i.cancelled && visible(i,subgroup) && !blocked(data,i)).sort(order)
  const first=today[0]
  if(first && time<first.time){
    const leave=departure(first,personal.travel)
    if(!leave)return null
    return {kind:'travel',at:leave.time,day:leave.date,remaining:(leave.date===date?0:-1440)+mins(leave.time)-mins(time)}
  }
  if(today.some(i=>time<i.time || time<(i.endTime || data.bellEnds?.[i.time] || i.time)))return null
  if(!first && time<'18:00')return null
  const plan=tomorrowPlan(data,personal,subgroup,now)
  if(!plan.lessons.length && !plan.tasks.length && !plan.events.length)return null
  return {kind:'prepare',first:plan.lessons[0]?.time,lessons:plan.lessons.length,tasks:plan.tasks.length,events:plan.events.length}
}

export function cueText(cue,en=false){
  if(!cue)return ''
  if(cue.kind==='travel'){
    if(cue.remaining<=0)return en?'Time to leave':'Пора выходить'
    const left=cue.remaining<60?cue.remaining+(en?' min':' мин'):Math.floor(cue.remaining/60)+(en?' h':' ч')+(cue.remaining%60?' '+cue.remaining%60+(en?' min':' мин'):'')
    return (en?'Leave at ':'Выход в ')+cue.at+(en?' · in ':' · через ')+left
  }
  return [cue.first && (en?'First class at ':'Первая пара в ')+cue.first,
    cue.tasks && (en?'Tasks · ':'Заданий · ')+cue.tasks,
    cue.events && (en?'Events · ':'Событий · ')+cue.events].filter(Boolean).join('  ·  ')
}

export function dayAction(plan,poll) {
  if(poll && poll.date===plan.date && !plan.current && !plan.pause) return 'poll'
  if(plan.pause) return 'break'
  if(plan.current) return 'note'
  if(plan.finished===plan.lessons.length || plan.time>='18:00') return 'prepare'
  return 'travel'
}

export const reminderKinds={bag:'Собрать вещи',revision:'Повторить темы',limits:'Проверить пропуски',tasks:'Задачи на завтра'}
export const activeReminders=p=>!!(p?.travel || Object.values(p?.reminders || {}).some(Boolean))

function studentSetting(personal,body) {
  const fail=message=>{throw new RangeError(message)}
  const {field,subject,date,value}=body
  if(field==='preferences') {
    if(!Number.isInteger(body.limit) || body.limit<0 || body.limit>100) fail('Лимит пропусков от 0 до 100')
    const reminders={}
    for(const key of Object.keys(reminderKinds)) {
      const t=body.reminders?.[key] ?? ''
      if(typeof t!=='string' || (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) fail('Проверь время уведомлений')
      reminders[key]=t
    }
    if(!body.limit && reminders.limits) fail('Задай личный лимит пропусков')
    return {...personal,reminders,limit:body.limit}
  }
  if(!['bag','studyPlan','packed','learned'].includes(field) || typeof subject!=='string' || !subject.trim() || subject.length>100) fail('Проверь предмет')
  const bag=field==='bag'||field==='packed'
  const name=bag?'bags':'plans'
  const list=personal[name] || []
  const current=list.find(i=>i.subject===subject)
  const other=list.filter(i=>i.subject!==subject)
  if(field==='bag'||field==='studyPlan') {
    if(!Array.isArray(value) || value.length>(bag?20:80) || value.some(t=>typeof t!=='string'|| !t.trim() || t.length>100))
      fail('Проверь число и длину строк')
    const items=[...new Set(value.map(t=>t.trim()))]
    if(items.length) {
      if(other.length>=(bag?40:12)) fail('Удали один из старых списков')
      if(!bag && (!validDate(date) || !validDate(body.start) || date<body.start)) fail('Проверь дату сдачи')
      const keep=bag || current?.date===date
      other.unshift({subject,items,done:keep?items.filter(t=>current?.done.includes(t)):[],date:bag?(current?.date||''):date,
        ...(!bag?{start:body.start}:{})})
    }
  } else {
    if(!current || !current.items.includes(value) || typeof body.done!=='boolean' || !validDate(date) || (!bag && current.date!==date))
      fail('Список изменился. Открой его заново')
    const done=new Set(current.date===date?current.done:[])
    if(body.done) done.add(value)
    else done.delete(value)
    other.unshift({...current,date,done:[...done]})
  }
  return {...personal,[name]:other}
}
function validDate(date) {
  return typeof date==='string' && /^20\d\d-\d\d-\d\d$/.test(date) && Number.isFinite(Date.parse(date)) && shiftDate(date,0)===date
}

export function topicDays(plan,today) {
  if(plan.date<today) return []
  const days=Math.max(1,(Date.parse(plan.date)-Date.parse(plan.start))/86400000)
  return plan.items.flatMap((topic,i)=>{
    if(plan.done.includes(topic)) return []
    const date=shiftDate(plan.start,Math.floor(i*days/plan.items.length))
    return [{topic,date:date<today?today:date}]
  })
}

export function warningText(absent,limit) {
  if(!limit || absent<limit-1) return ''
  return absent>limit?'Сверх лимита · '+(absent-limit)+' (всего '+absent+')':absent===limit?'Личный лимит достигнут · '+absent+' из '+limit:'До лимита один пропуск · '+absent+' из '+limit
}

export function studentAlerts(data,now,absences) {
  const [day,time]=localStamp(data.timeZone,now).split(' ')
  const messages=[]
  for(const uid of Object.keys(data.members || {})) {
    const p=data.personal?.[uid]
    if(!p?.reminders || !/^u[1-9]\d*$/.test(uid)) continue
    const lines=[]
    let includesLimits=false
    let tomorrow
    for(const kind of Object.keys(reminderKinds)) {
      const at=p.reminders[kind]
      if(!at) continue
      const elapsed=(mins(time)-mins(at)+1440)%1440
      const dueDay=time<at?shiftDate(day,-1):day
      if(p.sent?.[kind]===dueDay || elapsed>=10) continue
      let line=''
      if(kind==='limits' && p.limit && data.modules?.attendance!==false) line=warningText(absences(uid),p.limit)
      if(kind==='revision') {
        const plans=(p.plans || []).filter(r=>r.date>=day && r.start<=day && r.done.length<r.items.length)
        line=plans.flatMap(r=>{
          const due=topicDays(r,day).filter(t=>t.date===day).map(t=>t.topic)
          return due.length?[r.subject+' · '+due.join(', ')]:[]
        }).join('\n')
      }
      if(kind==='bag' || kind==='tasks') {
        tomorrow ??= tomorrowPlan(data,p,data.memberSubgroups?.[uid],new Date(Number(now)-elapsed*60000))
        line=kind==='bag'?tomorrow.bags.map(r=>r.items.filter(t=>!r.done.includes(t)).join(', ')).filter(Boolean).join('\n'):
          tomorrow.tasks.map(t=>t.title).join('\n')
      }
      if(!line) continue
      if(kind==='limits')includesLimits=true
      lines.push(reminderKinds[kind]+'\n'+line.slice(0,800))
      p.sent ??= {}
      p.sent[kind]=dueDay
    }
    if(lines.length) messages.push({chat_id:uid.slice(1),text:lines.join('\n\n'),...(includesLimits?{modules:['attendance']}:{})})
  }
  return messages
}
