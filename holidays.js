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
