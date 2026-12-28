const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/
const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
export function validateRhythm(slots,lunch,gap) {
  if(!Array.isArray(slots) || slots.length>16) throw new RangeError('Можно настроить до 16 пар')
  const bells=[],bellEnds={}
  for(const slot of slots) {
    if(!slot || !hhmm.test(slot.start) || (slot.end && (!hhmm.test(slot.end) || slot.end<=slot.start)))
      throw new RangeError('Проверь начало и окончание каждой пары')
    const last=bells.at(-1)
    if(last && (slot.start<=last || slot.start<bellEnds[last])) throw new RangeError('Укажи пары по порядку, без пересечений')
    bells.push(slot.start)
    if(slot.end) bellEnds[slot.start]=slot.end
  }
  if(!Number.isInteger(gap) || gap<10 || gap>180) throw new RangeError('Окно должно начинаться с 10–180 минут')
  if(lunch && (!hhmm.test(lunch.start) || !hhmm.test(lunch.end) || lunch.start>=lunch.end ||
    bells.some(t=>t<lunch.end && (bellEnds[t] || t)>lunch.start || t===lunch.start)))
    throw new RangeError('Проверь время обеда. Он не должен совпадать с парами.')
  return {bells,bellEnds,gapMinutes:gap,lunch:lunch?{start:lunch.start,end:lunch.end}:null}
}

export function dayRhythm(data,items) {
  const result=new Map(),slots=[...new Set((data.bells || []).filter(t=>hhmm.test(t)))].sort()
  const lessons=items.filter(i=>i.kind==='lesson' && !i.cancelled && hhmm.test(i.time)).sort((a,b)=>a.time.localeCompare(b.time))
  const starts=[...new Set(lessons.map(i=>i.time))]
  const events=items.filter(i=>i.kind==='event' && !i.cancelled && hhmm.test(i.time) && hhmm.test(i.endTime) && i.endTime>i.time)
  let end=''
  for(const item of lessons) {
    const number=slots.length?slots.indexOf(item.time)+1:starts.indexOf(item.time)+1
    const to=item.endTime || data.bellEnds?.[item.time]
    const duration=hhmm.test(to) && to>item.time?minute(to)-minute(item.time):0
    const label=(number?'Пара '+number:'Вне сетки')+(duration?' · '+duration+' мин':'')
    const breaks=[]
    if(end && end<item.time) {
      let anchor=item
      const insert=(start,finish,meal=false)=>{
        const minutes=minute(finish)-minute(start)
        if(minutes>0 && (meal || minutes>=(data.gapMinutes || 45)))
          (anchor===item?breaks:result.get(anchor).breaks).push({start,end:finish,minutes,meal,title:meal?'Обед':'Окно'})
      }
      const free=(start,finish)=>{
        const lunch=data.lunch
        if(lunch && start<=lunch.start && lunch.end<=finish) {
          insert(start,lunch.start)
          insert(lunch.start,lunch.end,true)
          insert(lunch.end,finish)
        } else insert(start,finish)
      }
      let cursor=end
      for(const event of events.filter(e=>e.time<item.time && e.endTime>end).sort((a,b)=>a.time.localeCompare(b.time))) {
        anchor=event
        if(!result.has(event)) result.set(event,{breaks:[]})
        if(cursor<event.time) free(cursor,event.time)
        if(event.endTime>cursor) cursor=event.endTime
      }
      anchor=item
      if(cursor<item.time) free(cursor,item.time)
    }
    result.set(item,{label,breaks})
    if(duration && to>end) end=to
    else if(!duration && end<=item.time) end=''
  }
  return result
}

export function localStamp(zone,now=Date.now()) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone:zone || 'UTC',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(now)
}

export function noticeCurrent(n,items,stamp,now=Date.now()) {
  const ref=n.eventId || (n.urgent && n.lessonId)
  if(ref) {
    const item=items.find(i=>i.id===ref)
    if(!item || item.cancelled) return false
    const time=n.eventId?item.time:item.endTime || item.time
    return item.date+' '+(time || '23:59')>stamp
  }
  return !n.publishedAt || Date.parse(n.publishedAt)>Number(now)-(n.urgent?1:14)*86400000
}
