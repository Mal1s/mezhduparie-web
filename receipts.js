const fields=['title','room','teacher','date','time','endTime','cancelled','subgroup']
const summary=i=>Object.fromEntries(fields.map(k=>[k,i[k] || '']))
const same=(i,j)=>fields.every(k=>(i[k] || '')===(j[k] || ''))
const audience=(data,r)=>r.people.filter(id=>Object.hasOwn(data.members,id) &&
  (!r.after.subgroup || data.memberSubgroups?.[id]===r.after.subgroup))
import {blocked} from './holidays.js'
const current=(data,r)=>r.after.date>=new Intl.DateTimeFormat('sv-SE',{timeZone:data.timeZone || 'UTC'}).format(new Date()) &&
  !blocked(data,{kind:'lesson',date:r.after.date}) && data.items.some(i=>i.kind==='lesson' && i.id===r.lesson && same(i,r.after)) &&
  data.receipts.find(x=>x.lesson===r.lesson)===r
export function recordEdit(data,before,after,actor){
  if(before?.kind!=='lesson' || after?.kind!=='lesson' || same(before,after) || (before.subgroup||'')!==(after.subgroup||'')) return
  const r={id:crypto.randomUUID(),lesson:after.id,at:Date.now(),before:summary(before),after:summary(after),
    people:Object.keys(data.members).filter(id=>id!==actor),seen:[]}
  r.people=audience(data,r)
  data.receipts=[r,...(data.receipts || [])].slice(0,20)
}
export function historyFor(data,uid,manager){
  return (data.receipts || []).flatMap(r=>{
    const people=audience(data,r)
    const mine=people.includes(uid)
    if(!manager && !mine) return []
    const pending=people.filter(id=>!r.seen.includes(id))
    const subscribed=pending.filter(id=>data.scheduleAlerts?.[id]===true)
    return [{id:r.id,at:r.at,before:r.before,after:r.after,active:current(data,r),mine,seen:r.seen.includes(uid),
      ...(manager?{total:people.length,pending:pending.map(id=>data.members[id]),eligible:subscribed.length,reminded:!!r.reminded}:{})}]
  })
}
export function receiptAction(data,body,uid,manager){
  const r=data.receipts?.find(x=>x.id===body.receipt)
  if(!r || !current(data,r)) throw new RangeError('Замена устарела. Проверь расписание')
  const people=audience(data,r)
  if(body.action==='ack_edit'){
    if(!people.includes(uid)) throw new RangeError('Нет доступа к этой замене')
    if(!r.seen.includes(uid)) r.seen.push(uid)
    return
  }
  if(!manager || r.reminded) throw new RangeError('Напоминание недоступно')
  const ids=people.filter(id=>!r.seen.includes(id) && data.scheduleAlerts?.[id]===true)
  if(!ids.length) throw new RangeError('Нет подписчиков без подтверждения')
  r.reminded=true
  return ids.map(id=>({chat_id:id.slice(1),text:'Подтверди замену в расписании · '+r.after.title+' · '+r.after.date.split('-').reverse().join('.')+' '+r.after.time+(r.after.cancelled?' · Отменена':'')}))
}
