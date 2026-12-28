import {blocked} from './holidays.js'
export const planFormats={
  '':'Без формата', lecture:'Лекция', practice:'Практика', lab:'Лабораторная',
  seminar:'Семинар', other:'Другое', independent:'Самостоятельная работа'
}

const requireValue=(condition,message)=>{if (!condition) throw new RangeError(message)}
const activeTerm=data=>(data.terms || []).find(term=>!term.closedAt)
const isManager=(data,uid,owner)=>uid===owner || data.roles?.[uid]==='deputy'
const subjectKey=value=>value.trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru')
const matchKey=(subject,format,subgroup)=>JSON.stringify([subjectKey(subject),format || '',subgroup || ''])
const scheduleKey=(lesson,zone)=>JSON.stringify([
  lesson.date,lesson.time,lesson.endTime || '',matchKey(lesson.title,lesson.format,lesson.subgroup),zone
])
const isoDate=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0,10)===value
const inPeriod=(item,period)=>item.date>=period.from && item.date<=period.to
const endOf=lesson=>lesson.date+' '+(lesson.endTime || '23:59')
function localTime(data,now) {
  return new Intl.DateTimeFormat('sv-SE',{
    timeZone:data.timeZone || 'UTC',dateStyle:'short',timeStyle:'short',hourCycle:'h23'
  }).format(now).replace(',','')
}

export function lessonPlan(data,uid,owner,now=new Date()) {
  requireValue(Object.hasOwn(data.members,uid),'Нет доступа к группе')
  const term=activeTerm(data)
  const manager=isManager(data,uid,owner)
  if (!term) return {term:null,manager,rows:[]}
  const plan=term.lessonPlan
  const subgroup=data.memberSubgroups?.[uid] || ''
  const localNow=localTime(data,now)
  const isHeld=lesson=>plan.held?.[lesson.id]===scheduleKey(lesson,data.timeZone || 'UTC')
  const rows=(plan?.rows || []).filter(row=>manager || !row.subgroup || row.subgroup===subgroup)
  if (!rows.length) return {term:{id:term.id,name:term.name},manager,period:plan?.period,rows:[]}
  const matching=new Map()
  for (const row of rows) {
    if (row.format!=='independent') matching.set(matchKey(row.subject,row.format,row.subgroup),[])
  }
  for (const item of data.items) {
    if (item.kind==='lesson' && !item.cancelled && !blocked(data,item) && inPeriod(item,plan.period))
      matching.get(matchKey(item.title,item.format,item.subgroup))?.push(item)
  }
  return {term:{id:term.id,name:term.name},manager,period:plan.period,rows:rows.map(row=>{
    if (row.format==='independent') return row
    const planned=row.unit==='pairs'?row.amount:
      row.hoursPerPair && row.amount%row.hoursPerPair===0?row.amount/row.hoursPerPair:null
    const lessons=matching.get(matchKey(row.subject,row.format,row.subgroup))
    const finished=lessons.filter(lesson=>endOf(lesson)<=localNow)
    const completed=finished.filter(isHeld).length
    const scheduled=lessons.length-finished.length
    return {...row,planned,completed,scheduled,pending:finished.length-completed,
      remaining:planned===null?null:Math.max(0,planned-completed),
      unscheduled:planned===null?null:Math.max(0,planned-completed-scheduled),
      excess:planned===null?0:Math.max(0,completed+scheduled-planned),
      lessons:manager?finished.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
        .map(lesson=>({id:lesson.id,date:lesson.date,time:lesson.time,endTime:lesson.endTime,held:isHeld(lesson)})):undefined}
  })}
}

export function changeLessonPlan(data,body,uid,owner,now=new Date()) {
  requireValue(Object.hasOwn(data.members,uid) && isManager(data,uid,owner),'Доступно старосте и заму')
  const term=activeTerm(data)
  requireValue(term && term.id===body.term,'Откройте текущий семестр')
  const plan=term.lessonPlan
  if (body.action==='lesson_plan_period') {
    const {from,to}=body
    requireValue(isoDate(from) && isoDate(to) && to>=from,'Проверьте даты семестра')
    requireValue(Date.parse(to)-Date.parse(from)<=366*86400000,'Период семестра — до одного года')
    term.lessonPlan={...plan,rows:plan?.rows || [],period:{from,to}}
    return
  }
  requireValue(plan?.period,'Сначала укажите даты семестра')
  const row=plan.rows.find(row=>row.id===body.id)
  if (body.action==='lesson_plan_remove') {
    requireValue(row,'Строка плана не найдена')
    plan.rows=plan.rows.filter(entry=>entry!==row)
    return
  }
  if (body.action==='lesson_plan_mark') {
    const lesson=data.items.find(item=>item.id===body.lesson)
    requireValue(row && row.format!=='independent' && lesson?.kind==='lesson' && !lesson.cancelled &&
      inPeriod(lesson,plan.period) && matchKey(row.subject,row.format,row.subgroup)===
        matchKey(lesson.title,lesson.format,lesson.subgroup),'Эта пара не относится к выбранной строке плана')
    requireValue(typeof body.held==='boolean' && endOf(lesson)<=localTime(data,now),
      'Отметить проведение можно после окончания пары')
    plan.held ??= {}
    if (body.held) plan.held[lesson.id]=scheduleKey(lesson,data.timeZone || 'UTC')
    else delete plan.held[lesson.id]
    return
  }
  requireValue(body.action==='lesson_plan_save','Неизвестное действие')
  requireValue(body.id?row:plan.rows.length<150,'Строка не найдена или достигнут лимит в 150 строк')
  requireValue(typeof body.subject==='string' && body.subject.trim() && body.subject.length<=80,'Укажите предмет')
  const subject=body.subject.trim().replace(/\s+/gu,' ')
  const {format,unit,amount}=body
  const subgroup=body.subgroup || ''
  const hoursPerPair=body.hoursPerPair ?? null
  requireValue(typeof format==='string' && Object.hasOwn(planFormats,format),'Выберите вид занятия')
  requireValue(!subgroup || (data.subgroups || []).includes(subgroup),'Подгруппа недоступна')
  requireValue((unit==='hours' || unit==='pairs' && format!=='independent') &&
    Number.isInteger(amount) && amount>=1 && amount<=1000,'Введите целый объём плана от 1 до 1000')
  requireValue(hoursPerPair===null || unit==='hours' && format!=='independent' &&
    Number.isInteger(hoursPerPair) && hoursPerPair>=1 && hoursPerPair<=12,
    'Укажите от 1 до 12 академических часов на пару')
  requireValue(typeof body.source==='string' && body.source.length<=160,'Источник должен быть короче 161 символа')
  const key=matchKey(subject,format,subgroup)
  requireValue(!plan.rows.some(entry=>entry!==row && matchKey(entry.subject,entry.format,entry.subgroup)===key),
    'Для этого предмета, формата и подгруппы план уже есть')
  const entry={id:row?.id || crypto.randomUUID(),subject,format,subgroup,unit,amount,hoursPerPair,source:body.source.trim()}
  if (row) Object.assign(row,entry)
  else plan.rows.push(entry)
}
