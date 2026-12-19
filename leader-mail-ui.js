const topics={schedule:'Расписание',attendance:'Посещаемость',grades:'Оценки',other:'Другое'}
const shortDate=value=>new Intl.DateTimeFormat('ru',{dateStyle:'short',timeStyle:'short'}).format(value)

export async function showLeaderMail({show,node,action,request,notice,back,topic}) {
  const content=show('Письма старосте',back)
  const loading=node('p','Загружаем письма…')
  loading.setAttribute('role','status')
  content.append(loading)
  try {
    const {mail}=await request('leader_mail_get')
    if (!loading.isConnected || !content.closest('dialog')?.open) return
    paint(mail,topic)
  } catch(error) {
    if (loading.isConnected) loading.textContent=error.message
  }

  function paint(mail,initialTopic) {
    content.replaceChildren()
    content.append(node('p',mail.inbox?'Здесь личные вопросы участников группы. Ответ виден только автору.':
      'Письмо прочитает староста группы. Ответ появится здесь.'))
    if (!mail.inbox && !initialTopic) content.append(action('Написать письмо',()=>paint(mail,'other')))
    if (!mail.inbox && initialTopic) composer(initialTopic)
    if (!mail.items.length) content.append(node('small',mail.inbox?'Входящих писем пока нет.':'Отправленных писем пока нет.'))
    else {
      const list=node('div','')
      list.className='study-list'
      for (const item of mail.items) {
        const details=node('details','')
        details.className='study-entry leader-letter'
        const state=item.reply?'Ответ получен':mail.inbox?'Ждёт ответа':'Ждёт ответа старосты'
        details.append(node('summary',[topics[item.topic],item.name,state].filter(Boolean).join(' · ')),
          node('small',shortDate(item.at)),node('p',item.body))
        if (item.reply) details.append(node('strong','Ответ старосты'),node('p',item.reply.body),
          node('small',shortDate(item.reply.at)))
        else if (mail.inbox) addForm(details,'Ответ на письмо','Отправить ответ','leader_mail_reply',{id:item.id})
        list.append(details)
      }
      content.append(list)
    }
  }

  function composer(initialTopic) {
    const label=node('label','Тема письма')
    const select=node('select','')
    for (const [value,name] of Object.entries(topics)) select.add(new Option(name,value))
    select.value=Object.hasOwn(topics,initialTopic)?initialTopic:'other'
    label.append(select)
    const form=addForm(content,'Вопрос или сообщение','Отправить старосте','leader_mail_send',{id:crypto.randomUUID()},select)
    form.prepend(label)
  }

  function addForm(parent,label,buttonText,command,fields,topicSelect) {
    const form=node('form','')
    const input=node('textarea','')
    input.required=true
    input.maxLength=800
    input.rows=3
    const field=node('label',label)
    field.append(input)
    const feedback=node('small','')
    feedback.setAttribute('role','status')
    const button=node('button',buttonText)
    button.className='primary'
    form.append(field,button,feedback)
    parent.append(form)
    form.onsubmit=async event=>{
      event.preventDefault()
      if (!input.value.trim()) {feedback.textContent='Введи сообщение.';return}
      button.disabled=input.disabled=true
      if (topicSelect) topicSelect.disabled=true
      try {
        const result=await request(command,{...fields,message:input.value,...(topicSelect?{topic:topicSelect.value}:{})})
        if (form.isConnected && content.closest('dialog')?.open) {
          paint(result.mail)
          notice(command==='leader_mail_reply'?'Ответ сохранён':'Письмо сохранено')
        }
      } catch(error) {feedback.textContent=error.message}
      finally {
        button.disabled=input.disabled=false
        if (topicSelect) topicSelect.disabled=false
      }
    }
    return form
  }
}
