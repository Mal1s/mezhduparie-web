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
  for(const uid of Object.keys(data.members || {})) {
    const settings=data.personal?.[uid]
    if(!settings?.travel || !/^u[1-9]\d*$/.test(uid)) continue
    const subgroup=data.memberSubgroups?.[uid]
    for(const day of [date,shiftDate(date,1)]) {
      if(settings.lastDeparture===day) continue
      const first=data.items.filter(i=>i.date===day && i.kind==='lesson' && !i.cancelled &&
        visible(i,subgroup) && !blocked(data,i)).sort(order)[0]
      if(!first || first.date+' '+first.time<=stamp) continue
      const due=departure(first,settings.travel)
      if(due.date!==date || mins(time)<mins(due.time) || mins(time)-mins(due.time)>=10) continue
      messages.push({chat_id:uid.slice(1),text:['Пора выходить · '+(day===date?'сегодня':'завтра')+' к '+first.time,
        first.title,first.room,first.teacher].filter(Boolean).join('\n')})
      settings.lastDeparture=day
    }
  }
  return messages
}

export function updateHelper(personal,body) {
  if(body.action==='layout_set') {
    const {field,value}=body
    const valid=['dense','compact','timing','events','details'].includes(field) ? typeof value==='boolean' : field==='favorites' &&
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
    return {...personal,travel:body.minutes}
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
  return {date,lessons,tasks,events,notes,depart:departure(lessons[0],personal.travel)}
}

export function dayAction(plan,poll) {
  if(poll && poll.date===plan.date && !plan.current && !plan.pause) return 'poll'
  if(plan.pause) return 'break'
  if(plan.current) return 'note'
  if(plan.finished===plan.lessons.length || plan.time>='18:00') return 'prepare'
  return 'travel'
}
