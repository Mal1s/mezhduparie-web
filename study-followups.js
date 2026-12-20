export async function showStudyFollowups({show,node,action,request,notice,back,openStudy}) {
  const content=show('Учебные долги',back)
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
    const open=value.rows.filter(row=>!row.resolved)
    const resolved=value.rows.filter(row=>row.resolved)
    content.append(node('h3','Открытые долги · '+open.length))
    if (!open.length) content.append(node('small','Открытых долгов пока нет.'))
    for (const row of open) content.append(card(value,row))
    if (value.suggestions.length) {
      const suggestions=node('details','')
      suggestions.append(node('summary','Проверить незачёты · '+value.suggestions.length),
        node('p','Это оценки «Незачёт» из ведомости. Отметь долг, если работа ещё не закрыта.'))
      for (const item of value.suggestions)
        suggestions.append(action([item.name,item.subject,item.work].join(' · '),()=>paint(value,item)))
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
      const {followup}=await request(command,fields)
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
