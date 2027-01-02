export function planner({initial,draft,show,node,action,group,save,back,news,dateLabel,today}) {
  let lastChange
  let completed=!!initial?.done
  let query=initial?.title || ''
  let homeworkOnly=!!initial?.homeworkOnly
  const here=()=>{
    const page=show('Мои задачи',back)
    const personal=group().personal
    const tasks=personal.tasks.map(t=>({...t,private:true}))
    for (const n of news()) {
      if (n.type!=='homework') continue
      const event=group().items.find(i=>i.id===n.eventId)
      tasks.push({...n,note:n.text,done:personal.done.includes(n.id),date:event && !event.cancelled?event.date:'',time:event && !event.cancelled?event.time:undefined})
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
    if(lastChange) {
      const {command,id,done}=lastChange
      const changed=tasks.find(t=>t.id===id && !!t.private===(command==='task_done'))
      if (changed && changed.done===done) {
        const notice=node('div','')
        notice.className='task-feedback'
        notice.setAttribute('role','status')
        const undo=action('Отменить',()=>submit(undo,command,{id,done:!done},true))
        notice.append(node('span',(done?'Готово · ':'Снова в работе · ')+changed.title),undo)
        page.append(notice)
      }
    }
    const tools=node('div','')
    tools.className='planner-tools'
    const search=node('input','')
    search.type='search'
    search.placeholder='Найти задачу'
    search.setAttribute('aria-label','Поиск по задачам и заметкам')
    search.value=query
    const only=action('Только ДЗ',()=>{
      homeworkOnly=!homeworkOnly
      filter()
    })
    tools.append(search,only)
    const empty=node('p','По этому фильтру задач нет.')
    const list=node('div','')
    list.className='daily-list'
    const rows=tasks.filter(t=>t.done===completed).sort((a,b)=>
      ((a.date || 'z')+(a.time || '23:59')).localeCompare((b.date || 'z')+(b.time || '23:59')))
    if(rows.length) page.append(tools,list,empty)
    function filter() {
      query=search.value
      only.setAttribute('aria-pressed',String(homeworkOnly))
      let visible=0
      for(const [index,task] of rows.entries()) {
        const match=[task.title,task.note].join(' ').toLowerCase().includes(query.trim().toLowerCase())
        const hidden=!match || (homeworkOnly && task.private)
        list.children[index].hidden=!!hidden
        if(!hidden) visible++
      }
      empty.hidden=visible>0
    }
    search.oninput=filter
    if (!rows.length) page.append(node('p',completed?'Здесь появятся выполненные задания.':'Задач в работе нет.'))
    const clock=new Intl.DateTimeFormat('sv-SE',{timeZone:group().timeZone,hourCycle:'h23',hour:'2-digit',minute:'2-digit'}).format(new Date())
    for(const task of rows) {
      const card=node('article','')
      card.className='planner-card'
      const when=task.date?[dateLabel(task.date),task.time].filter(Boolean).join(' · '):'Без срока'
      const type=task.private?'Личная задача':'Домашнее задание'
      const label=node('small',type+' · '+when)
      if (!completed && task.date && (task.date<today || task.date===today && task.time && task.time<clock)) {
        label.textContent+=' · Срок прошёл'
        card.dataset.due='late'
      } else if(!completed && task.date===today) card.dataset.due='today'
      const toggle=action(completed?'Вернуть в работу':'Отметить выполненным',()=>submit(toggle,task.private?'task_done':'homework_done',{id:task.id,done:!completed}))
      card.append(label,node('strong',task.title))
      if (task.note) card.append(node('p',task.note))
      const buttons=node('div','')
      buttons.className='work-grid'
      toggle.className='task-toggle'
      buttons.append(toggle)
      if (task.private) buttons.append(action('Изменить',()=>edit(task)))
      card.append(buttons)
      list.append(card)
    }
    filter()
  }
  async function submit(button,command,fields,undo=false) {
    button.disabled=true
    try {
      await save(command,fields)
      if(command==='task_add') button.form?.clearDraft?.()
      lastChange=!undo && command.endsWith('_done')?{command,...fields}:null
      if (command==='task_add' || command==='task_edit') {
        query=''
        homeworkOnly=false
        if (command==='task_add') completed=false
      }
      if (button.isConnected && button.closest('dialog')?.open) here()
    } catch {
      // savePersonal displays the error and keeps the editor open.
    } finally {button.disabled=false}
  }
  function edit(task) {
    const page=show(task?'Изменить задачу':'Новая задача',here)
    const form=node('form','')
    form.innerHTML='<label>Название<input name="title" maxlength="100" required></label><label>Срок (необязательно)<input type="date" name="date"></label><label>Личная заметка<textarea name="note" rows="4" maxlength="800"></textarea></label><button class="primary">Сохранить</button>'
    for(const key of ['title','date','note']) form.elements[key].value=task?.[key] || ''
    if(!task && draft) form.clearDraft=draft(form,'task',['title','date','note'])
    form.onsubmit=e=>{
      e.preventDefault()
      if(!form.elements.title.value.trim()) {
        form.elements.title.setCustomValidity('Введи название задачи')
        form.elements.title.reportValidity()
        form.elements.title.oninput=()=>form.elements.title.setCustomValidity('')
        return
      }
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
  if(initial?.create) edit()
  else here()
}

export async function dailyPanel(options) {
  const {show,node,action,back,load,openLesson,applications,letters,replace,debts,tools=[],openDate}=options
  const page=show('Пульт на сегодня',back)

  const status=node('p','Проверяем расписание и открытые дела…')
  page.append(status)
  let active=options.active || 'Все'
  const here=()=>dailyPanel({...options,active})
  try {
    const panel=await load()
    if(!status.isConnected || !panel) return
    const polls=panel.mode!=='off' && panel.mode!=='journal',journalOn=panel.mode!=='off' && panel.mode!=='polls'
    const top=node('div','')
    top.className='leader-next'
    const ready=panel.lessons.filter(l=>journalOn && l.canRecord)
    const next=ready.find(l=>l.unmarked)
    const steps=pendingSteps(panel).filter(s=>s.kind!=='journal' || s.lesson!==next)
    if(steps.length || !next)top.append(node('h3',steps.length?'Что сделать':'На сейчас всё готово'))
    const limit=globalThis.matchMedia?.("(min-width:740px)").matches?4:3
    const extra=node('details','')
    if(steps.length>limit) extra.append(node('summary','Ещё действий · '+(steps.length-limit)))
    steps.forEach(({title,lesson,kind},i)=>{
      const button=action('',()=>kind==='requests'?applications(here):kind==='letters'?letters(here):kind==='debts'?debts(here):openLesson(lesson,here,kind==='journal'))
      button.dataset.kind=kind
      const symbol=node('b',({requests:'＋',letters:'✉',journal:'✓',answers:'…',poll:'?',debts:'!'})[kind])
      symbol.setAttribute('aria-hidden','true')
      const label=node('span','')
      label.append(node('strong',title))
      if(lesson) label.append(node('small',[lesson.time,lesson.title,lesson.subgroup].filter(Boolean).join(' · ')))
      button.append(symbol,label,node('span','›'))
      ;(i<limit?top:extra).append(button)
    })
    if(steps.length>limit) top.append(extra)
    const routes=node('div','')
    routes.className='leader-routes'
    for(const [label,go] of tools)routes.append(action(label,()=>go(here)))
    page.replaceChildren(top)
    if(options.review && panel.review){
      const {count,issues}=panel.review
      const check=action('',()=>options.review(here))
      check.className='week-link'
      check.dataset.warning=String(issues>0)
      check.append(node('strong','Проверка недели'),node('span',issues?'Проверить · '+issues:'Пар · '+count),node('b','›'))
      if(issues)page.prepend(check)
      else page.append(check)
    }
    if(panel.exams?.length){
      const exams=node('details','')
      exams.className='leader-exams'
      exams.append(node('summary','Сдачи на ближайшие дни · '+panel.exams.length))
      for(const event of panel.exams){
        const link=action('',()=>openDate(event.date))
        link.append(node('strong',event.title),node('small',event.date.split('-').reverse().join('.')+' · '+event.room))
        exams.append(link)
      }
      page.append(exams)
    }
    page.append(node('h3','Пары сегодня · '+panel.lessons.length))
    if(!panel.lessons.length) page.append(node('p','Сегодня нет занятий.'))
    const list=node('div','')
    list.className='daily-list'
    const total=panel.lessons.length
    if(total){
      const completed=ready.filter(l=>!l.unmarked).length
      const meter=node('progress','')
      meter.max=ready.length || 1
      meter.value=completed
      meter.setAttribute('aria-label','Заполнено журналов')
      const filters=node('div','')
      filters.className='center-tabs inbox-tabs'
      const groups=[['Все',()=>true],['Неполные журналы',l=>journalOn && l.canRecord && l.unmarked>0],['Ждём ответ',l=>polls && l.open && l.missing.length],['Можно опросить',l=>polls && l.canOpen && !l.polled]]
      if(!groups.some(([label,test])=>label===active && panel.lessons.some(test)))active='Все'
      for(const [label,test] of groups){
        const count=panel.lessons.filter(test).length
        if(!count) continue
        const button=action(label+' · '+count,()=>{
          active=label
          for(const b of filters.children) b.setAttribute('aria-pressed',String(button===b))
          panel.lessons.forEach((lesson,i)=>list.children[i].hidden=!test(lesson))
        })
        button.setAttribute('aria-pressed',String(label===active))
        filters.append(button)
      }
      if(ready.length){
        const progress=next?action('',()=>openLesson(next,here,true)):node('section','')
        progress.className='journal-progress'
        progress.append(node('strong',next?'Осталось заполнить '+journals(ready.length-completed):'Все журналы заполнены'),meter)
        if(next)progress.append(node('span',next.time+' · '+next.title+' · '+unmarked(next.unmarked)+' ›'))
        top.before(progress)
      }
      if(filters.childElementCount>1)page.append(filters)
    }
    page.append(list)
    for(const lesson of panel.lessons) {
      const card=node('article','')
      card.className='planner-card'
      const heading=node('div','')
      heading.className='daily-heading'
      heading.append(node('small',[lesson.time,lesson.endTime].filter(Boolean).join('–')),node('strong',lesson.title))
      card.append(heading)
      const room=lesson.room && (/^[0-9]/.test(lesson.room)?'Ауд. '+lesson.room:lesson.room)
      const details=[lesson.subgroup,room,lesson.teacher].filter(Boolean)
      if(details.length)card.append(node('small',details.join(' · ')))
      const status=lesson.polled?(lesson.open?'Опрос открыт':'Опрос завершён'):'Опрос не запускали'
      const facts=node('div','')
      facts.className='daily-status'
      const journal=node('span',!lesson.canRecord?'Журнал после пары':lesson.unmarked?unmarked(lesson.unmarked):'Журнал заполнен')
      journal.className=!lesson.canRecord?'':lesson.unmarked?'pending':'complete'
      if(polls)facts.append(node('span',status))
      if(journalOn)facts.append(journal)
      if(facts.childElementCount)card.append(facts)
      if (polls && lesson.open && lesson.missing.length) {
        const list=node('details','')
        list.append(node('summary','Без ответа · '+lesson.missing.length))
        for (const name of lesson.missing) list.append(node('p',name))
        card.append(list)
      } else if (polls && lesson.open) card.append(node('small','Все ответили'))
      const controls=node('div','')
      controls.className='lesson-controls'
      if(journalOn && lesson.canRecord || polls && (lesson.open || lesson.canOpen || lesson.polled)){
        const record=journalOn && lesson.canRecord
        const button=action(record?'Журнал':lesson.open || lesson.polled?'Ответы':'Опрос',()=>openLesson(lesson,here,record))
        button.className='primary'
        controls.append(button)
      }
      if(replace)controls.append(action('Изменить пару',()=>replace(lesson,here)))
      card.append(controls)
      list.append(card)
    }
    if(active!=='Все')page.querySelector('.inbox-tabs [aria-pressed=true]')?.click()
    if(routes.childElementCount)page.append(routes)
    page.append(action('Обновить',here))
  } catch(error) {
    if (status.isConnected) {status.textContent=error.message;page.append(action('Повторить',here))}
  }
}

function counted(n,one,few,many){
  return n+' '+(n%100>=11 && n%100<=14?many:n%10===1?one:n%10>=2 && n%10<=4?few:many)
}
const journals=n=>counted(n,'журнал','журнала','журналов')
const unmarked=n=>counted(n,'студент','студента','студентов')+' без отметки'
export function pendingSteps(panel) {
  const steps=[]
  if(panel.requests) steps.push({kind:'requests',title:'Проверить заявки · '+panel.requests})
  if(panel.letters) steps.push({kind:'letters',title:'Прочитать письма · '+panel.letters})
  for(const lesson of panel.lessons) {
    if(panel.mode==='off')break
    if(panel.mode!=='polls' && lesson.canRecord && lesson.unmarked) steps.push({kind:'journal',lesson,title:unmarked(lesson.unmarked)})
    else if(panel.mode!=='journal' && lesson.open && lesson.missing.length && !lesson.reminded) steps.push({kind:'answers',lesson,title:'Проверить ответы · ждём '+lesson.missing.length})
    else if(panel.mode!=='journal' && lesson.canOpen && !lesson.polled) steps.push({kind:'poll',lesson,title:'Открыть опрос'})
  }
  if(['both','journal'].includes(panel.mode))for(const lesson of panel.previous || []){
    if(lesson.unmarked)steps.push({kind:'journal',lesson,title:'Вчера · '+unmarked(lesson.unmarked)})
  }
  if(panel.debts)steps.push({kind:'debts',title:'Открытые долги · '+panel.debts})
  return steps
}
