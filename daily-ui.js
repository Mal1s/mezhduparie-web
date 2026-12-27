export function planner({show,node,action,group,save,back,news,dateLabel,today}) {
  let completed=false
  const here=()=>{
    const page=show('Мои задачи',back)
    const personal=group().personal
    const tasks=personal.tasks.map(t=>({...t,private:true}))
    for (const n of news()) {
      if (n.type!=='homework') continue
      const event=group().items.find(i=>i.id===n.eventId)
      tasks.push({...n,note:n.text,done:personal.done.includes(n.id),date:event?.date || '',time:event?.time})
    }
    const add=action('＋ Новая задача',()=>edit())
    add.className='primary'
    const filters=node('div','')
    filters.className='center-tabs'
    for (const done of [false,true]) {
      const button=action((done?'Выполнено':'В работе')+' · '+tasks.filter(t=>t.done===done).length,()=>{
        completed=done
        here()
      })
      button.setAttribute('aria-pressed',String(done===completed))
      filters.append(button)
    }
    page.append(add,filters)
    const rows=tasks.filter(t=>t.done===completed).sort((a,b)=>(a.date || 'z').localeCompare(b.date || 'z'))
    if (!rows.length) page.append(node('p',completed?'Здесь появятся выполненные задания.':'Задач в работе нет.'))
    for(const task of rows) {
      const card=node('article','')
      card.className='planner-card'
      const when=task.date?[dateLabel(task.date),task.time].filter(Boolean).join(' · '):'Без срока'
      const type=task.private?'Личная задача':'Домашнее задание'
      const label=node('small',type+' · '+when)
      if (!completed && task.date && task.date<today) label.textContent+=' · Срок прошёл'
      const toggle=action(completed?'Вернуть в работу':'✓ Выполнено',()=>submit(toggle,task.private?'task_done':'homework_done',{id:task.id,done:!completed}))
      card.append(label,node('strong',task.title))
      if (task.note) card.append(node('p',task.note))
      const buttons=node('div','')
      buttons.className='work-grid'
      buttons.append(toggle)
      if (task.private) buttons.append(action('Изменить',()=>edit(task)))
      card.append(buttons)
      page.append(card)
    }
  }
  async function submit(button,command,fields) {
    button.disabled=true
    try {
      await save(command,fields)
      if (button.isConnected) here()
    } catch {
      // savePersonal displays the error and keeps the editor open.
    } finally {button.disabled=false}
  }
  function edit(task) {
    const page=show(task?'Изменить задачу':'Новая задача',here)
    const form=node('form','')
    form.innerHTML='<label>Название<input name="title" maxlength="100" required></label><label>Срок (необязательно)<input type="date" name="date"></label><label>Личная заметка<textarea name="note" rows="4" maxlength="800"></textarea></label><button class="primary">Сохранить</button>'
    for(const key of ['title','date','note']) form.elements[key].value=task?.[key] || ''
    form.onsubmit=e=>{
      e.preventDefault()
      submit(form.querySelector('button'),task?'task_edit':'task_add',{...Object.fromEntries(new FormData(form)),id:task?.id})
    }
    page.append(form)
    if(task) {
      const remove=action('Удалить задачу',()=>{
        if(confirm('Удалить «'+task.title+'»?')) submit(remove,'task_delete',{id:task.id})
      })
      page.append(remove)
    }
  }
  here()
}

export async function dailyPanel({show,node,action,back,load,openLesson,applications,letters}) {
  const page=show('Пульт на сегодня',back)
  const status=node('p','Загружаем пары…')
  page.append(status)
  const here=()=>dailyPanel({show,node,action,back,load,openLesson,applications,letters})
  try {
    const panel=await load()
    if(!status.isConnected) return
    const top=node('div','')
    top.className='work-grid'
    top.append(action('Заявки · '+panel.requests,()=>applications(here)))
    if(panel.letters!==undefined) top.append(action('Новые письма · '+panel.letters,()=>letters(here)))
    page.replaceChildren(top,node('h3','Пары сегодня · '+panel.lessons.length))
    if(!panel.lessons.length) page.append(node('p','Сегодня нет занятий.'))
    for(const lesson of panel.lessons) {
      const card=node('article','')
      card.className='planner-card'
      card.append(node('small',[lesson.time+'–'+lesson.endTime,lesson.subgroup].filter(Boolean).join(' · ')),node('strong',lesson.title))
      const status=lesson.polled?(lesson.open?'Опрос открыт':'Опрос завершён'):'Опрос не запускали'
      card.append(node('span',status),node('small',lesson.unmarked?'Без отметки в журнале · '+lesson.unmarked:'Журнал заполнен'))
      if (lesson.polled && lesson.missing.length) {
        const list=node('details','')
        list.append(node('summary','Без ответа · '+lesson.missing.length))
        for (const name of lesson.missing) list.append(node('p',name))
        card.append(list)
      } else if (lesson.polled) card.append(node('small','Все ответили'))
      card.append(action('Открыть журнал и опрос',()=>openLesson(lesson,here)))
      page.append(card)
    }
    page.append(action('Обновить',here))
  } catch(error) {
    if (status.isConnected) {status.textContent=error.message;page.append(action('Повторить',here))}
  }
}
