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
    paint(mail,topic,true)
  } catch(error) {
    if (loading.isConnected) loading.textContent=error.message
  }

  function paint(mail,initialTopic,direct=false) {
    show(initialTopic?'Новое письмо':'Письма старосте',initialTopic && !direct?()=>paint(mail):back)
    content.append(node('p',mail.inbox?'Здесь личные вопросы участников группы. Ответ виден только автору.':
      'Письмо прочитает староста группы. Ответ появится здесь.'))
    if (!mail.inbox && !initialTopic) content.append(action('Написать письмо',()=>paint(mail,'other')))
    if (!mail.inbox && initialTopic) {
      composer(initialTopic)
      if(direct) content.append(action('Мои письма · '+mail.items.length,()=>paint(mail)))
      return
    }
    if (!mail.items.length) content.append(node('small',mail.inbox?'Входящих писем пока нет.':'Отправленных писем пока нет.'))
    else {
      const list=node('div','')
      list.className='study-list'
      for (const item of mail.items) {
        const button=action('',()=>{
          if (mail.inbox && !item.readAt && !item.reply) {
            request('leader_mail_read',{id:item.id}).then(()=>{item.readAt=Date.now()}).catch(error=>notice(error.message))
          }
          show(topics[item.topic] || 'Письмо',()=>paint(mail))
          const thread=node('article','')
          thread.className='mail-thread'
          thread.append(node('strong',item.name || 'Моё письмо'),node('small',shortDate(item.at)),node('p',item.body))
          content.append(thread)
          if (item.reply) {
            const answer=node('article','')
            answer.className='mail-thread answered'
            answer.append(node('strong','Ответ старосты'),node('small',shortDate(item.reply.at)),node('p',item.reply.body))
            content.append(answer)
          } else if (mail.inbox) addForm(content,'Ответ на письмо','Отправить ответ','leader_mail_reply',{id:item.id})
          else content.append(node('small','Письмо отправлено. Здесь появится ответ старосты.'))
        })
        button.className='mail-preview'
        const state=node('b',item.reply?'Есть ответ':mail.inbox && !item.readAt?'Новое':'Ждёт ответа')
        state.className=item.reply?'answered':'waiting'
        button.append(node('strong',topics[item.topic] || 'Другое'),state,node('span',item.body),
          node('small',[item.name,shortDate(item.at)].filter(Boolean).join(' · ')))
        list.append(button)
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
    input.placeholder=topicSelect?'Задай вопрос старосте…':'Напиши ответ студенту…'
    form.className='mail-form'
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
