const hhmm=/^([01]\d|2[0-3]):[0-5]\d$/
const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
export function validateRhythm(slots,lunch,gap) {
  if(!Array.isArray(slots) || slots.length>16) throw new RangeError('Можно настроить до 16 пар')
  const bells=[],bellEnds={}
  let secondShift=''
  for(const slot of slots) {
    if(!slot || !hhmm.test(slot.start) || (slot.end && (!hhmm.test(slot.end) || slot.end<=slot.start)))
      throw new RangeError('Проверь начало и окончание каждой пары')
    const last=bells.at(-1)
    if(last && (slot.start<=last || slot.start<bellEnds[last])) throw new RangeError('Укажи пары по порядку, без пересечений')
    if(slot.secondShift===true){
      if(!last || secondShift) throw new RangeError('Отметь начало второй смены один раз после первой пары')
      secondShift=slot.start
    }
    bells.push(slot.start)
    if(slot.end) bellEnds[slot.start]=slot.end
  }
  if(!Number.isInteger(gap) || gap<10 || gap>180) throw new RangeError('Окно должно начинаться с 10–180 минут')
  if(lunch && (!hhmm.test(lunch.start) || !hhmm.test(lunch.end) || lunch.start>=lunch.end ||
    bells.some(t=>t<lunch.end && (bellEnds[t] || t)>lunch.start || t===lunch.start)))
    throw new RangeError('Проверь время обеда. Он не должен совпадать с парами.')
  return {bells,bellEnds,secondShift,gapMinutes:gap,lunch:lunch?{start:lunch.start,end:lunch.end}:null}
}

export function bellLabel(slots,secondShift,time) {
  const index=slots.indexOf(time),boundary=slots.indexOf(secondShift)
  if(index<0) return 'Вне сетки'
  if(boundary<1) return 'Пара '+(index+1)
  return index<boundary?'1 смена · Пара '+(index+1):'2 смена · Пара '+(index-boundary+1)
}

export function protectJournal(data,previous,next){
  if(!previous) return
  const record=(data.attendance || data.demoAttendance)?.[previous.id]
  if(!Object.values(record?.facts || {}).some(Boolean)) return
  const changed=['date','time','endTime','kind','title','subgroup','cancelled'].some(key=>
    (previous[key] || '')!==(next?.[key] || ''))
  if(!next || changed) throw new RangeError('В журнале уже есть отметки. Создай отдельную пару, чтобы сохранить историю.')
}

export function dayRhythm(data,items) {
  const result=new Map(),slots=[...new Set((data.bells || []).filter(t=>hhmm.test(t)))].sort()
  const lessons=items.filter(i=>i.kind==='lesson' && !i.cancelled && hhmm.test(i.time)).sort((a,b)=>a.time.localeCompare(b.time))
  const starts=[...new Set(lessons.map(i=>i.time))]
  const events=items.filter(i=>i.kind==='event' && !i.cancelled && hhmm.test(i.time) && hhmm.test(i.endTime) && i.endTime>i.time)
  let end=''
  for(const item of lessons) {
    const name=bellLabel(slots.length?slots:starts,data.secondShift,item.time)
    const to=item.endTime || data.bellEnds?.[item.time]
    const duration=hhmm.test(to) && to>item.time?minute(to)-minute(item.time):0
    const label=name+(duration?' · '+duration+' мин':'')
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

const isDate = value => /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0,10) === value
const dayMs = 86400000

export function scheduledDates(body) {
  const check=(ok,message)=>{if(!ok) throw new RangeError(message)}
  const {date, until, repeat} = body
  check(isDate(date),'Укажите дату')
  const exclude=dates=>{
    const skipped=body.exclude || []
    check(Array.isArray(skipped) && skipped.length<=32 && skipped.every(d=>dates.includes(d)),'Проверь исключения из расписания')
    const result=dates.filter(d=>!skipped.includes(d))
    check(result.length,'Выбери хотя бы одну дату')
    return result
  }
  if (!repeat) {
    const dates = [date,...(body.dates || '').split(/[\s,]+/).filter(Boolean)]
    check(dates.length<=32 && dates.every(isDate),'Укажите до 32 дат в формате ГГГГ-ММ-ДД')
    return exclude([...new Set(dates)])
  }
  check(!body.dates?.trim(),'Выберите повтор или список дат')
  check(['weekly','biweekly','monthly','odd','even'].includes(repeat) && isDate(until),'Укажите дату окончания')
  const start = Date.parse(date)
  const end = Date.parse(until)
  const anchor = Date.parse(body.weekOne)
  check(end>=start && end-start<=182*dayMs,'Период повтора — до 26 недель')
  if (repeat==='odd' || repeat==='even') {
    check(isDate(body.weekOne) && new Date(anchor).getUTCDay()===1 && start>=anchor,
      'Укажите понедельник первой нечётной недели в настройках')
  }
  const dates=[]
  if (repeat==='monthly') {
    const [year,month,day]=date.split('-').map(Number)
    for (let i=0;i<7;i++) {
      const current=new Date(Date.UTC(year,month-1+i,day))
      if (current.getTime()>end) break
      if (current.getUTCDate()===day) dates.push(current.toISOString().slice(0,10))
    }
  } else {
    const step=repeat==='biweekly'?14:7
    for (let d=start;d<=end;d+=step*dayMs) {
      const week=Math.floor((d-anchor)/(7*dayMs))
      if (repeat==='weekly' || repeat==='biweekly' || week%2===(repeat==='odd'?0:1))
        dates.push(new Date(d).toISOString().slice(0,10))
    }
  }
  check(dates.length,'Нет подходящих дат в указанном периоде')
  return exclude(dates)
}


export function bellTemplate(start,count,duration,interval){
  if(!hhmm.test(start) || !Number.isInteger(count) || count<1 || count>16 ||
    !Number.isInteger(duration) || duration<1 || duration>240 ||
    !Number.isInteger(interval) || interval<0 || interval>180)
    throw new RangeError('Проверь начало, количество пар, длительность и перемену')
  const clock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
  return Array.from({length:count},(_,i)=>{
    const from=minute(start)+i*(duration+interval)
    if(from+duration>=1440)throw new RangeError('Пары должны закончиться до полуночи')
    return {start:clock(from),end:clock(from+duration)}
  })
}
