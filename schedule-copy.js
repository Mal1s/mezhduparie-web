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
