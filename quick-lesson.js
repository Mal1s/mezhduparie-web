const timePattern=/^(?:[01]\d|2[0-3]):[0-5]\d$/

export function prepareLessonChange(lesson,{mode,date,time,endTime,room,teacher,notify,title}) {
  if (mode!=='move' && mode!==(lesson.cancelled?'restore':'cancel')) return {error:'Проверь выбранное действие.'}
  const next={...lesson,cancelled:mode==='cancel',notify:notify===true}
  if (mode==='move') {
    const parsed=new Date(date)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0,10)!==date)
      return {error:'Укажи дату пары.'}
    if (!timePattern.test(time) || !timePattern.test(endTime) || time>=endTime)
      return {error:'Укажи время начала и окончания. Окончание должно быть позже начала.'}
    if(title!==undefined){
      if(!title.trim() || title.length>80) return {error:'Укажи название предмета до 80 символов.'}
      next.title=title.trim()
    }
    if (teacher!==undefined) next.teacher=teacher.trim()
    Object.assign(next,{date,time,endTime,room:room.trim()})
  }
  if (['title','date','time','endTime','room','teacher','cancelled'].every(key=>(next[key] || '')===(lesson[key] || '')))
    return {error:'Пока ничего не изменилось.'}
  if (!next.endTime) delete next.endTime
  return {next}
}
