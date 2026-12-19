const answerLabels={yes:'Буду',late:'Опоздаю',no:'Не буду'}
const factLabels={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Уважительная причина'}

export function attendanceScreen({show,node,action,request,notice,dateLabel,mainMenu,demo}) {
  const dateOf=lesson=>dateLabel(lesson.date)+' · '+lesson.time

  async function load(title,back,lessonId,draw) {
    const content=show(title,back)
    const pending=node('p','Загружаем…')
    pending.setAttribute('role','status')
    content.append(pending)
    try {
      const {attendance}=await request('attendance_get',lessonId===undefined?{}:{lessonId})
      if (!pending.isConnected) return
      pending.remove()
      draw(content,attendance)
    } catch (error) {
      if (pending.isConnected) pending.textContent=error.message
    }
  }

  function list() {
    return load('Посещаемость',mainMenu,undefined,(content,value)=>{
      content.append(node('p',value.manager
        ? 'Открой пару, чтобы запустить опрос или заполнить журнал. Другую дату можно выбрать в расписании.'
        : 'Здесь видны твои ответы на опросы и отметки старосты после пары.'))
      if (!value.lessons.length) content.append(node('small','Опросов и отметок пока нет.'))
      for (const lesson of value.lessons) {
        const status=lesson.open?'Опрос открыт':factLabels[lesson.fact] || answerLabels[lesson.answer]
        content.append(action([dateOf(lesson),lesson.title,status].filter(Boolean).join(' · '),()=>pair(lesson,list)))
      }
    })
  }

  function pair(lesson,back) {
    return load('Посещаемость',back,lesson.id,paint)
    function paint(content,value) {
      const {lesson,open,answer,fact,manager,member,students=[]}=value
      content.replaceChildren(node('h3',lesson.title),node('p',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')))
      if (demo) content.append(node('small','Демо · Данные вымышлены, сообщения в Telegram не отправляются.'))
      if (lesson.cancelled) content.append(node('p','Пара отменена.'))
      const execute=async (command,fields={})=>{
        const buttons=[...content.querySelectorAll('button')]
        buttons.forEach(button=>button.disabled=true)
        try {
          const result=await request(command,{lessonId:lesson.id,...fields})
          if (!buttons.some(button=>button.isConnected)) return
          paint(content,result.attendance)
          if (result.delivery) {
            const {delivered,total}=result.delivery
            notice(total?'Опрос открыт · Личка '+delivered+' из '+total:'Опрос открыт · Нет подписчиков для рассылки')
          } else if (command==='attendance_record') notice('Журнал сохранён')
          else if (command==='attendance_comment') notice('Комментарий сохранён')
        } catch(error) {notice(error.message)}
        finally {buttons.forEach(button=>button.disabled=false)}
      }
      if (member) {
        content.append(node('strong','Твой ответ'),node('small',answerLabels[answer?.status] || 'Ответа пока нет'))
        if (open) {
          const choices=node('div','')
          choices.className='attendance-options'
          for (const [status,text] of Object.entries(answerLabels)) {
            const button=action(text,()=>execute('attendance_answer',{status,pollId:value.pollId}))
            button.setAttribute('aria-pressed',String(answer?.status===status))
            choices.append(button)
          }
          content.append(choices)
          if (answer) {
            const label=node('label','Комментарий к ответу · необязательно')
            const input=node('textarea','')
            input.maxLength=280
            input.value=answer.comment || ''
            input.placeholder='Увидят только староста и заместитель'
            label.append(input)
            content.append(label,action('Сохранить комментарий',()=>execute('attendance_comment',
              {comment:input.value,pollId:value.pollId})))
          }
        } else if (answer?.comment) content.append(node('small',answer.comment))
        content.append(node('small','Отметка в журнале · '+(factLabels[fact] || 'Пока нет')))
      }
      if (!manager) return
      content.append(node('h3','Опрос группы'))
      if (open) content.append(action('Закрыть опрос',()=>execute('attendance_close',{pollId:value.pollId})))
      else if (value.canOpen) {
        const label=node('label','Сообщить подписчикам в личке бота')
        const checkbox=node('input','')
        checkbox.type='checkbox'
        checkbox.checked=true
        label.prepend(checkbox)
        label.className='attendance-opt-in'
        content.append(label,action(value.polled?'Открыть новый опрос':'Открыть опрос',()=>{
          if (value.polled && !confirm('Открыть новый опрос? Прежние ответы на эту пару будут сброшены.')) return
          return execute('attendance_open',{notify:checkbox.checked})
        }))
      } else content.append(node('small','Опрос открывают до начала пары на сегодня или завтра.'))
      if (value.open || value.polled) {
        const counts=students.reduce((total,student)=>{
          total[student.answer?.status || 'none']++
          return total
        },{yes:0,late:0,no:0,none:0})
        content.append(node('small','Будут: '+counts.yes+' · Опоздают: '+counts.late+
          ' · Не будут: '+counts.no+' · Без ответа: '+counts.none))
        const details=node('details','')
        details.append(node('summary','Ответы по списку'))
        for (const student of students) {
          const line=node('p',student.name+' · '+(answerLabels[student.answer?.status] || 'Без ответа'))
          if (student.answer?.comment) line.append(node('small',' · '+student.answer.comment))
          details.append(line)
        }
        content.append(details)
      }
      content.append(node('h3','Журнал посещаемости'))
      if (!value.canRecord) {
        content.append(node('small','Фактические отметки можно поставить после окончания пары.'))
        return
      }
      const edits=new Map()
      for (const student of students) {
        const label=node('label',student.name)
        const select=node('select','')
        select.add(new Option('Без отметки',''))
        for (const [status,text] of Object.entries(factLabels)) select.add(new Option(text,status))
        select.value=student.fact
        edits.set(student.id,{select,before:student.fact})
        label.append(select)
        content.append(label)
      }
      content.append(action('Сохранить журнал',()=>{
        const entries=Object.fromEntries([...edits].filter(([,entry])=>entry.select.value!==entry.before)
          .map(([uid,{select}])=>[uid,select.value]))
        if (!Object.keys(entries).length) return notice('Изменений нет')
        return execute('attendance_record',{entries,revision:value.revision})
      }))
    }
  }

  return {list,pair}
}

export function demoAttendance(action,fields,group,today) {
  const examples=group.demoAttendance ??= {}
  const roster=[{id:'sample1',name:'Ты'},{id:'sample2',name:'Даша Орлова'},{id:'sample3',name:'Артём Ким'}]
  const now=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(new Date())
  if (!fields.lessonId) return {attendance:{manager:group.owner,lessons:group.items
    .filter(item=>item.kind==='lesson' && item.date===today).map(item=>({...item,open:!!examples[item.id]?.open,
      fact:examples[item.id]?.facts.sample1,answer:examples[item.id]?.answer?.status}))}}
  const lesson=group.items.find(item=>item.id===fields.lessonId)
  const example=examples[lesson.id] ??= {answers:{},facts:{},open:false,polled:false}
  if (action==='attendance_open') Object.assign(example,{open:true,polled:true,answer:null})
  if (action==='attendance_close') example.open=false
  if (action==='attendance_answer') example.answer={...example.answer,status:fields.status}
  if (action==='attendance_comment') example.answer={...example.answer,comment:fields.comment.trim()}
  if (action==='attendance_record') Object.assign(example.facts,fields.entries)
  return {attendance:{lesson,manager:group.owner,member:true,...example,fact:example.facts.sample1,
    canOpen:!lesson.cancelled && !example.open && now<lesson.date+' '+lesson.time,revision:0,
    canRecord:!lesson.cancelled && now>=lesson.date+' '+(lesson.endTime || lesson.time),
    students:roster.map(student=>({...student,answer:student.id==='sample1'?example.answer:example.answers[student.id],
      fact:example.facts[student.id] || ''}))}}
}
