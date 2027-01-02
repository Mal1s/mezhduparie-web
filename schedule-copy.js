export const copyLimits={copy_day:32,copy_week:128}

export function hasConflict(items,entry) {
  return entry.kind==='lesson' && !entry.cancelled && items.some(item=>
    item.id!==entry.id && item.date===entry.date && item.kind==='lesson' && !item.cancelled &&
    (item.time===entry.time || (item.time<entry.time && item.endTime>entry.time) ||
      (entry.time<item.time && entry.endTime>item.time)) &&
    (!item.subgroup || !entry.subgroup || item.subgroup===entry.subgroup))
}

export function previewDayCopy(items,from,to) {
  const destination=items.filter(item=>item.date===to)
  return items.filter(item=>item.date===from && item.kind==='lesson' && !item.cancelled)
    .sort((a,b)=>a.time.localeCompare(b.time) || a.title.localeCompare(b.title,'ru'))
    .map(item=>{
      const {id,title,room,description,teacher,format,subgroup,time,endTime}=item
      const copy={date:to,kind:'lesson',title,room,description,teacher,format,subgroup,time,endTime}
      const problem=!endTime || endTime<=time?'У исходной пары нет корректного времени окончания':
        hasConflict(destination,copy)?'Пересечение с расписанием на эту дату':''
      return {id,copy,problem}
    })
}
export function previewWeekCopy(items,from,to) {
  const dateAt=(start,days)=>new Date(Date.parse(start)+days*86400000).toISOString().slice(0,10)
  return Array.from({length:7},(_,index)=>
    previewDayCopy(items,dateAt(from,index),dateAt(to,index))).flat()
}

export function recordScheduleCopy(data,items,to,week) {
  data.copyBatch={id:crypto.randomUUID(),items:items.map(item=>({...item})),to,week}
}

export function copyRecovery(data,now=Date.now()) {
  const summary=batch=>batch && {id:batch.id,count:batch.items.length,to:batch.to,week:batch.week}
  const trash=data.copyTrash
  return {last:summary(data.copyBatch),
    removed:trash?.until>now?{...summary(trash.batch),until:trash.until}:undefined}
}

const requireCopy=(condition,message)=>{if (!condition) throw new RangeError(message)}
const canonical=item=>JSON.stringify(Object.fromEntries(Object.entries(item).sort(([a],[b])=>a.localeCompare(b))))

export function undoScheduleCopy(data,id,now=Date.now()) {
  const batch=data.copyBatch
  requireCopy(batch && batch.id===id,'Последнее копирование изменилось. Обнови историю.')
  requireCopy(!data.copyTrash || data.copyTrash.until<=now,'Сначала восстанови предыдущий пакет или дождись окончания срока.')
  const ids=new Set(batch.items.map(item=>item.id))
  const current=new Map(data.items.filter(item=>ids.has(item.id)).map(item=>[item.id,item]))
  requireCopy(batch.items.every(item=>current.has(item.id) && canonical(item)===canonical(current.get(item.id))),
    'После копирования одну из пар изменили. Копии остаются в расписании.')
  requireCopy(!(data.news || []).some(item=>ids.has(item.lessonId)),'К одной из копий уже привязано задание.')
  requireCopy(![...ids].some(id=>Object.hasOwn(data.attendance || {},id) || data.demoAttendance?.[id]?.polled ||
    Object.values(data.demoAttendance?.[id]?.facts || {}).some(Boolean)),'У одной из копий есть опрос или журнал.')
  requireCopy(!(data.terms || data.study || []).some(term=>[...ids].some(id=>Object.hasOwn(term.lessonPlan?.held || {},id))),
    'Одна из копий отмечена проведённой в плане занятий.')
  data.items=data.items.filter(item=>!ids.has(item.id))
  data.copyTrash={batch,until:now+86400000}
  delete data.copyBatch
}

export function restoreScheduleCopy(data,id,now=Date.now()) {
  const trash=data.copyTrash
  requireCopy(trash?.until>now,'Срок восстановления истёк.')
  requireCopy(trash.batch.id===id,'Пакет изменился. Обнови историю.')
  const draft=[...data.items]
  for (const item of trash.batch.items) {
    requireCopy(!item.subgroup || (data.subgroups || []).includes(item.subgroup),'Подгруппа пары больше недоступна.')
    requireCopy(!draft.some(existing=>existing.id===item.id) && !hasConflict(draft,item),
      'Место в расписании занято. Пакет остаётся в истории.')
    draft.push({...item})
  }
  data.items=draft
  data.copyBatch ??= trash.batch
  delete data.copyTrash
}

const resourceKey=value=>String(value || '').toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/\s+/g,' ').trim()
export function lessonClashes(items,entry) {
  if(entry.kind!=='lesson' || entry.cancelled) return []
  const result=[]
  for(const other of items) {
    if(other===entry || (entry.id && other.id===entry.id) || other.date!==entry.date ||
       other.kind!=='lesson' || other.cancelled || !(entry.time===other.time ||
       (entry.time<other.time?entry.endTime>other.time:other.endTime>entry.time))) continue
    const time=!entry.subgroup || !other.subgroup || other.subgroup===entry.subgroup
    const room=resourceKey(entry.room).replace(/^(аудитория|ауд)\.?\s*/,'')
    const reasons=[]
    if(time) reasons.push('время')
    if(room && room===resourceKey(other.room).replace(/^(аудитория|ауд)\.?\s*/,'')) reasons.push('аудитория')
    if(resourceKey(entry.teacher) && resourceKey(entry.teacher)===resourceKey(other.teacher)) reasons.push('преподаватель')
    if(reasons.length) result.push({time,other,reason:reasons.join(', '),text:other.time+' · '+other.title+' — '+reasons.join(', ')})
  }
  return result
}

// Callers pass only the group's active, visible rows. Count each pair of lessons once.
export function reviewSchedule(items,start,bellEnds={},lunch=null){
  const minute=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
  const days=Array.from({length:7},(_,i)=>({
    date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),lessons:[],issues:[],hints:[]
  }))
  const byDate=new Map(days.map(d=>[d.date,d]))
  for(const item of items){
    const day=byDate.get(item.date)
    if(day && item.kind==='lesson' && !item.cancelled)day.lessons.push(item)
  }
  let count=0,issues=0
  for(const day of days){
    day.lessons.sort((a,b)=>a.time.localeCompare(b.time))
    const earlier=[]
    for(const lesson of day.lessons){
      const endTime=lesson.endTime || bellEnds[lesson.time]
      const entry={...lesson,endTime}
      const planned=bellEnds[lesson.time]
      if(planned && lesson.endTime && lesson.endTime>lesson.time && planned!==lesson.endTime){
        day.hints.push({lesson,reason:'По звонкам до '+planned+', в расписании до '+lesson.endTime})
      }
      const prev=earlier.findLast(i=>i.endTime && i.endTime<=lesson.time && (!i.subgroup || !lesson.subgroup || i.subgroup===lesson.subgroup))
      if(prev && !(lunch && prev.endTime<=lunch.start && lesson.time>=lunch.end)){
        const gap=minute(lesson.time)-minute(prev.endTime)
        if(gap>=0 && gap<5 && (!bellEnds[lesson.time] || bellEnds[prev.time]!==prev.endTime))
          day.hints.push({lesson,reason:'Перерыв после «'+prev.title+'» · '+gap+' мин'})
      }
      if(!endTime || endTime<=lesson.time)day.issues.push({lesson,reason:'Не указано корректное окончание'})
      for(const clash of lessonClashes(earlier,entry)){
        day.issues.push({lesson,other:clash.other,reason:clash.reason})
      }
      earlier.push(entry)
    }
    count+=day.lessons.length
    issues+=day.issues.length
  }
  return {days,count,issues}
}

export function changeText(code,lines) {
  let text='Изменения расписания · '+code
  for(const [index,line] of lines.entries()) {
    if(text.length+line.length>3600) return text+'\n\nЕщё изменений: '+(lines.length-index)+'. Полный список в расписании.'
    text+='\n\n'+line
  }
  return text
}

export const describe=item=>[item.title,item.date?.split('-').reverse().join('.'),
  item.time && [item.time,item.endTime].filter(Boolean).join('–'),
  item.cancelled?'Отменена':item.room,item.cancelled?'':item.teacher].filter(Boolean).join(' · ')

// Preserve marked lessons and the references needed for historical reports.
export function resetPlan(data){
  const held=new Set((data.terms || data.study || []).flatMap(t=>Object.keys(t.lessonPlan?.held || {})))
  const items=data.items.filter(i=>i.kind==='lesson')
  const removable=items.filter(i=>!held.has(i.id) &&
    !Object.values((data.attendance || data.demoAttendance)?.[i.id]?.facts || {}).some(Boolean))
  return {count:removable.length,kept:items.length-removable.length,removable}
}

export function resetLessons(data,now=Date.now()){
  requireCopy(!(data.importTrash?.until>now),'Сначала восстанови предыдущий сброс или дождись окончания срока')
  const {removable}=resetPlan(data)
  requireCopy(removable.length,'Нет пар без отметок для сброса')
  const ids=new Set(removable.map(i=>i.id))
  data.importTrash={reset:true,until:now+86400000,items:removable,before:[]}
  data.items=data.items.filter(i=>!ids.has(i.id))
  for(const id of ids){
    const record=(data.attendance || data.demoAttendance)?.[id]
    if(record?.poll && !record.poll.closed) record.poll.closed='changed'
    if(record?.open)record.open=false
  }
  delete data.importBatch
  delete data.copyBatch
  delete data.dayUndo
}

export function recoverLessons(data,now=Date.now()){
  const trash=data.importTrash
  requireCopy(trash?.reset && trash.until>now,'Срок восстановления истёк')
  const draft=[...data.items]
  for(const item of trash.items){
    requireCopy(!item.subgroup || data.subgroups?.includes(item.subgroup),'Верни подгруппу «'+item.subgroup+'» в настройках')
    requireCopy(!draft.some(i=>i.id===item.id) && !hasConflict(draft,item),'Сначала устрани пересечение · '+item.date+' '+item.time)
    draft.push(item)
  }
  data.items=draft
  delete data.importTrash
}
