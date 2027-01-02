export async function showStudyFollowups({demo,show,node,action,request,notice,back,openStudy,showHelp=false}) {
  const content=show('Учебные долги',back)
  let subject=''
  const status=node('p','Загружаем список…')
  content.append(status)
  const visible=element=>element.isConnected && content.closest('dialog')?.open
  try {
    const {followup}=await request('study_followup_get')
    if (visible(status)) paint(followup)
  } catch(error) {if (visible(status)) status.textContent=error.message}

  function paint(value,draft) {
    content.replaceChildren(node('p','Личный список старосты. Отметь долг по предмету и закрой после сдачи.'))
    if (!value.term) {
      content.append(node('p','Учебные долги ведутся в текущем семестре.'),action('Открыть учёбу и архив',openStudy))
      return
    }
    content.append(node('strong',value.term.name))
    if (draft) addForm(value,draft)
    else content.append(action('Отметить долг',()=>paint(value,{})))
    const subjects=[...new Set([...value.rows,...value.suggestions].map(r=>r.subject))]
    const select=node('select','')
    select.setAttribute('aria-label','Фильтр по предмету')
    select.add(new Option('Все предметы',''))
    for(const name of subjects) select.add(new Option(name,name))
    select.value=subjects.includes(subject)?subject:''
    subject=select.value
    select.onchange=()=>{subject=select.value;paint(value)}
    if(subjects.length) content.append(select)
    const matches=row=>!subject || subject===row.subject
    const suggested=value.suggestions.filter(matches)
    const open=value.rows.filter(row=>!row.resolved && matches(row))
    const resolved=value.rows.filter(row=>row.resolved && matches(row))
    content.append(node('h3','Открытые долги · '+open.length))
    if (!open.length) content.append(node('small','Открытых долгов пока нет.'))
    for (const row of open) content.append(card(value,row))
    if (suggested.length) {
      const suggestions=node('details','')
      suggestions.open=showHelp && !draft
      suggestions.append(node('summary','Кому нужна помощь · '+suggested.length),
        node('p','Низкие оценки и незачёты. Запись станет долгом только после твоего подтверждения.'))
      for (const item of suggested)
        suggestions.append(action([item.name,item.subject,item.work,item.value].filter(Boolean).join(' · '),()=>paint(value,item)))
      content.append(suggestions)
    }
    if (resolved.length) {
      const history=node('details','')
      history.append(node('summary','Закрытые долги · '+resolved.length))
      for (const row of resolved) history.append(card(value,row))
      content.append(history)
    }
  }

  async function save(button,command,fields) {
    button.disabled=true
    try {
      const {followup,delivered,simulated}=await request(command,fields)
      if (command==='study_remind') notice(simulated?'Демо · Сообщение не отправлено':delivered?'Напоминание отправлено':'Доставка не подтверждена. Повтор через сутки.')
      if (visible(button)) paint(followup)
    } catch(error) {notice(error.message)}
    finally {button.disabled=false}
  }

  function card(value,row) {
    const item=node('article','')
    item.className='study-entry followup-card'+(row.resolved?'':' followup-open')
    const button=action(row.resolved?'Открыть снова':'Отметить как закрытый',()=>
      save(button,'study_followup_status',{term:value.term.id,id:row.id,resolved:!row.resolved}))
    item.append(node('strong',row.name),node('p',row.subject+' · '+row.work),button)
    if (!row.resolved) {
      const limited=Date.now()-row.lastReminder<86400000
      const remind=action(limited?'Повтор после '+new Date(row.lastReminder+86400000).toLocaleString('ru',{dateStyle:'short',timeStyle:'short'}):'Напомнить лично',()=>{
        if (confirm((demo?'Демо · Без отправки. ':'')+'Напомнить лично?\n'+row.name+'\n'+row.subject+' · '+row.work))
          save(remind,'study_remind',{id:row.id,term:value.term.id,confirmed:true})
      })
      remind.disabled=limited
      item.append(remind)
    }
    return item
  }

  function addForm(value,draft) {
    const form=node('form','')
    const person=node('label','Студент')
    const select=node('select','')
    select.name='student'
    select.required=true
    select.add(new Option('Выбери студента',''))
    for (const member of value.members) select.add(new Option(member.name,member.id))
    select.value=draft.student || ''
    person.append(select)
    form.append(person)
    for (const [name,text,max] of [['subject','Предмет',80],['work','Что нужно закрыть',100]]) {
      const label=node('label',text)
      const input=node('input','')
      input.name=name
      input.maxLength=max
      input.required=true
      input.value=draft[name] || ''
      label.append(input)
      form.append(label)
    }
    const submit=node('button','Сохранить отметку')
    submit.className='primary'
    form.append(submit)
    form.onsubmit=event=>{
      event.preventDefault()
      return save(submit,'study_followup_add',{...Object.fromEntries(new FormData(form)),term:value.term.id})
    }
    content.append(form)
  }
}
