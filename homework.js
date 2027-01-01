import {courseKey} from './subjects.js'
import {blocked} from './holidays.js'
import {localStamp} from './rhythm.js'

const stamp=i=>i.date+' '+i.time
export function nextClass(group,source,now=Date.now()){
  const current=localStamp(group.timeZone,now)
  const key=courseKey(group,source.title)
  return group.items.filter(i=>i.kind==='lesson' && i.id!==source.id && !i.cancelled &&
    stamp(i)>current && stamp(i)>stamp(source) && (!i.subgroup || i.subgroup===source.subgroup) &&
    !blocked(group,i) && courseKey(group,i.title)===key)
    .sort((a,b)=>stamp(a).localeCompare(stamp(b)))[0]
}

export function linkDeadline(group,source,event,targetId){
  if(!targetId)return
  const target=source && nextClass(group,source)
  if(!target || target.id!==targetId || event?.newsType!=='homework' || stamp(event)!==stamp(target))
    throw new RangeError('Расписание изменилось. Открой задание заново и проверь срок.')
  event.dueLessonId=target.id
}

export function linkedDeadlines(group,lesson){
  if(lesson?.kind!=='lesson' || !lesson.id)return []
  return group.items.filter(i=>i.kind==='event' && i.newsType==='homework' && !i.cancelled &&
    i.dueLessonId===lesson.id && stamp(i)===stamp(lesson))
}
export function deadlineMode(group,before,after){
  if(after.cancelled || after.kind!=='lesson' || (after.subgroup||'')!==(before.subgroup||'') ||
    courseKey(group,before.title)!==courseKey(group,after.title))return 'detach'
  return stamp(before)!==stamp(after)?'move':''
}

// Validate every choice before mutating any calendar record.
export function syncDeadlines(group,before,after,choices,manager){
  if(!before)return
  if(before.dueLessonId && (after.cancelled || after.kind!=='event' || stamp(before)!==stamp(after)))
    delete after.dueLessonId
  const rows=linkedDeadlines(group,before)
  if(!rows.length)return
  const mode=deadlineMode(group,before,after)
  if(!mode)return
  if(!manager && choices && Object.keys(choices).length)throw new RangeError('Сроки меняет староста или заместитель')
  const changes=rows.map(event=>{
    const value=choices && Object.hasOwn(choices,event.id)?choices[event.id]:'keep'
    if(value!=='keep' && value!=='cancel' && !(mode==='move' && value==='move'))
      throw new RangeError('Проверь действие для задания')
    return {event,value}
  })
  for(const {event,value} of changes){
    if(value==='move')Object.assign(event,{date:after.date,time:after.time})
    else {
      delete event.dueLessonId
      if(value==='cancel')event.cancelled=true
    }
  }
}

export function reminderCurrent(data,row,now=Date.now()){
  if(!data?.members?.[row.uid] || data.code!==row.code || !data.deadlineAlerts?.[row.uid])return false
  const clock=localStamp(data.timeZone,now)
  return data.items.some(i=>i.kind==='event' && i.remind && !i.cancelled && i.date===row.deadline_date &&
    i.time===row.deadline_time && i.title===row.title && stamp(i)>clock &&
    (!i.subgroup || i.subgroup===data.memberSubgroups?.[row.uid]) &&
    !(data.news||[]).some(n=>n.eventId===i.id && data.personal?.[row.uid]?.done?.includes(n.id)))
}
