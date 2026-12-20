function localClock(timeZone,now) {
  const parts=new Intl.DateTimeFormat('sv-SE',{
    timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
  }).formatToParts(now)
  const fields=Object.fromEntries(parts.map(({type,value})=>[type,value]))
  return fields.year+'-'+fields.month+'-'+fields.day+'T'+fields.hour+':'+fields.minute
}

export function nextUp(items,news,{timeZone,subgroup='',now=new Date()}) {
  const clock=localClock(timeZone,now)
  const visible=item=>!item.subgroup || item.subgroup===subgroup
  const deadlines=new Set(news.filter(item=>item.eventId && visible(item)).map(item=>item.eventId))
  const start=item=>item.date+'T'+item.time
  const earlier=(item,previous)=>!previous || start(item)<start(previous)
  let current,next,deadline
  for (const item of items) {
    if (item.cancelled || !visible(item)) continue
    const starts=start(item)
    if (item.kind==='lesson') {
      if (starts<=clock && item.endTime && clock<item.date+'T'+item.endTime) {
        if (earlier(item,current)) current=item
      } else if (starts>=clock && earlier(item,next)) next=item
    } else if (item.kind==='event' && deadlines.has(item.id) && starts>=clock && earlier(item,deadline)) {
      deadline=item
    }
  }
  return {lesson:current || next,inProgress:!!current,deadline}
}
