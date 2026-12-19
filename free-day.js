export function freeDayState({date,today,items,hasSchedule}) {
  const lessons=items.filter(item=>item.kind==='lesson')
  if (lessons.some(item=>!item.cancelled)) return null
  const events=items.some(item=>item.kind==='event' && !item.cancelled)
  if (lessons.length) return {
    title:date===today?'Сегодня пары отменены':'Пары на этот день отменены',
    detail:events?'События и сроки сдачи остаются в списке ниже.':'Отменённые пары видны в расписании ниже.'
  }
  if (!hasSchedule) return {
    title:'Расписание пар пока пустое',
    detail:events?'События на этот день видны ниже.':'Пары появятся здесь, когда староста добавит расписание.'
  }
  if (date<today) return {title:'На этот день в расписании нет пар',detail:''}
  if (events) return {
    title:date===today?'Сегодня без пар 🙂':'День без пар 🙂',
    detail:'События и сроки сдачи видны ниже.'
  }
  const day=new Date(date+'T00:00:00Z').getUTCDay()
  if (day===6 || day===0) return {
    title:date===today?'Ура, сегодня без пар! 🙂':'Выходной без пар 😄',
    detail:'Можно поспать подольше или встретиться с друзьями.',picture:'weekend'
  }
  if (day===5) return {
    title:date===today?'Пятница без пар! 😄':'В пятницу пар нет 🙂',
    detail:'Можно начать выходные чуть раньше.',picture:'friday'
  }
  return {
    title:date===today?'Ура, сегодня без пар! 🙂':'В расписании на этот день пар нет 🙂',
    detail:date===today?'Можно выдохнуть и найти время для себя.':'Хороший повод запланировать что-нибудь приятное.',picture:'weekday'
  }
}
