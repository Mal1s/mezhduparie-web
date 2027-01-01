import {tomorrowPlan,topicDays,warningText,reminderKinds} from './my-day.js'
import {calculator,examEvents,countdown} from './study-tools.js'
import {gradeProgress} from './grade-progress.js'
import {subjectKey} from './subjects.js'

export function studentPanel({show,node,action,back,read,save,attendance,travel,tomorrow,notice,today,dateLabel,ask,initial}) {
  const panel=(name,go)=>{
    const page=show(name,go)
    const body=node('section','')
    body.className='coach'
    page.append(body)
    return body
  }
  const link=(title,detail,go)=>{
    const b=action('',go)
    b.className='coach-link'
    const words=node('span','')
    words.append(node('strong',title),node('small',detail))
    const paths={
      'Подъём и выход':'M12 6a8 8 0 1 0 .01 0M12 10v4l3 2M3 6l4-4M17 2l4 4',
      'Что взять с собой':'M5 8a7 6 0 0 1 14 0v12H5zM8 20v-7h8v7M10 8h4',
      'Подготовка к экзаменам':'M3 5q5-2 9 1q4-3 9-1v14q-5-2-9 1q-4-3-9-1zM12 6v14',
      'Прогноз оценок':'M3 3v17h18M6 15l5-6 4 3 6-7M15 5h6v6',
      'Пропуски и напоминания':'M5 17v-6a7 7 0 0 1 14 0v6l2 1H3zM10 21h4'
    }
    if(Object.hasOwn(paths,title)){
      const icon=node('span','')
      icon.className='coach-icon'
      icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[title]+'"/></svg>'
      b.append(icon)
    }
    b.append(words,node('span','›'))
    return b
  }
  const field=(title,control)=>{
    const label=node('label',title)
    label.append(control)
    return label
  }
  const submit=(label,fn)=>{
    const b=action(label,async()=>{
      if(b.disabled)return
      b.disabled=true
      try {await fn()}catch(error){notice(error.message)}finally{b.disabled=false}
    })
    b.className='primary'
    b.type='button'
    return b
  }
  const personal=()=>read().personal
  const getPlan=()=>tomorrowPlan(read(),personal(),read().subgroup)
  function home(){
    const body=panel('Мой помощник',back)
    const p=personal(), plan=getPlan()
    const info=node('section','')
    info.className='day-overview'
    info.append(node('small','Завтра · '+dateLabel(plan.date)),node('h3',plan.lessons.length?'Первая пара в '+plan.lessons[0].time:'Пар в расписании нет'))
    if(plan.depart) info.append(node('strong',[plan.wake && 'Подъём '+clock(plan.wake,plan.date),'Выход '+clock(plan.depart,plan.date)].filter(Boolean).join(' · ')))
    info.append(action('Собраться на завтра  ›',()=>tomorrow(home)))
    const bag=plan.bags.flatMap(r=>r.items.filter(t=>!r.done.includes(t)))
    const active=(p.plans||[]).filter(r=>r.date>=today)
    const pending=active.flatMap(r=>topicDays(r,today).filter(t=>t.date===today))
    const limits=link('Пропуски и напоминания',p.limit?'Лимит за месяц · '+p.limit:'Выбрать личный лимит и время',settings)
    body.append(info,
      link('Подъём и выход',p.travel?'Сборы · '+(p.prep||0)+' мин  /  Дорога · '+p.travel+' мин':'Настроить время сборов и дороги',()=>travel(home)),
      link('Что взять с собой',bag.length?'Осталось собрать · '+bag.length:'Личные списки по предметам',bags),
      link('Подготовка к экзаменам',pending.length?'Тем на сегодня · '+pending.length:'Разбить темы по дням',exams),
      link('Прогноз оценок','Как изменится мой средний балл',forecast),limits)
    if(p.limit) void attendance().then(t=>{
      if(!limits.isConnected)return
      const w=warningText(t.absent,p.limit)
      limits.querySelector('small').textContent=w || 'В этом месяце · '+t.absent+' из '+p.limit
      limits.classList.toggle('near-limit',!!w)
    }).catch(()=>{limits.querySelector('small').textContent='Не удалось загрузить журнал · повторить'})
  }
  function clock(event,date){return (event.date===date?'':'сегодня ')+event.time}
  function bags(){
    const body=panel('Что взять с собой',home)
    const plan=getPlan(), p=personal()
    const names=new Set([...plan.lessons.map(i=>i.title),...(p.bags||[]).map(r=>r.subject),...(read().subjects||[]).map(i=>i.title),...read().items.filter(i=>i.kind==='lesson').map(i=>i.title)])
    body.append(node('small','Список хранится по предмету. Отметки сбрасываются для нового учебного дня.'))
    if(!names.size) body.append(node('p','Добавь предмет в расписание, чтобы составить список.'))
    const selector=node('select','')
    selector.add(new Option('Выбрать предмет…',''))
    for(const name of names) selector.add(new Option(name,name))
    selector.onchange=()=>{if(selector.value) edit('bag',selector.value,bags)}
    if(names.size) body.append(field('Изменить список',selector))
    body.append(node('h3','На завтра · '+dateLabel(plan.date)))
    if(!plan.lessons.length) body.append(node('p','На завтра нет пар. Списки можно подготовить заранее.'))
    for(const subject of new Set(plan.lessons.map(l=>l.title))){
      const row=plan.bags.find(r=>r.subject===subject)
      const block=node('section','')
      block.append(link(subject,row?'Собрано · '+row.done.length+' из '+row.items.length:'Добавить вещи',()=>edit('bag',subject,bags)))
      if(row) for(const item of row.items) block.append(check(row,item,'packed',plan.date,bags))
      const course=read().subjects?.find(c=>subjectKey(c.title)===subjectKey(subject))
      if(course?.materials) block.append(node('p','Материалы · '+course.materials))
      body.append(block)
    }
  }
  function check(row,item,fieldName,date,refresh){
    const box=node('input','')
    box.type='checkbox'
    box.checked=row.done.includes(item)
    const label=node('label','')
    label.className='coach-check'
    label.append(box,node('span',item))
    box.onchange=async()=>{
      const section=label.closest('.coach')
      section.inert=true
      const scroll=section.parentElement.scrollTop
      try {
        await save({field:fieldName,value:item,subject:row.subject,date,done:box.checked})
        if(label.isConnected){const parent=section.parentElement;refresh();parent.scrollTop=scroll}
      } catch {box.checked=!box.checked}
      finally {section.inert=false}
    }
    return label
  }
  function edit(kind,subject,go,date=''){
    const bag=kind==='bag'
    const row=(personal()[bag?'bags':'plans']||[]).find(r=>r.subject===subject)
    const body=panel(bag?'Список вещей':'Темы к сдаче',go)
    const input=node('textarea','')
    input.rows=7
    input.value=row?.items.join('\n')||''
    input.placeholder=bag?'Тетрадь\nКалькулятор':'Матрицы\nОпределители\nСистемы уравнений'
    const due=node('input','')
    due.type='date';due.min=today;due.value=date||row?.date||''
    body.append(node('h3',subject))
    if(!bag) body.append(field('Дата сдачи',due),node('small','Один план на предмет. Если изменить дату, отметки тем сбросятся.'))
    body.append(field(bag?'По одной вещи на строку':'По одной теме на строку',input),
      node('small','До '+(bag?20:80)+' строк по 100 символов. Видно только тебе.'),
      submit('Сохранить',async()=>{
        const value=input.value.split('\n').map(t=>t.trim()).filter(Boolean)
        if(!value.length) {notice('Добавь хотя бы одну строку');return}
        if(!bag && (!due.value || !due.checkValidity())) {notice('Укажи сегодняшнюю или будущую дату');return}
        await save({field:kind,subject,date:due.value,start:today,value})
        if(body.isConnected) go()
      }))
    if(row)body.append(action('Удалить список',async()=>{
      if(!confirm('Удалить список и все отметки?'))return
      try{await save({field:kind,subject,value:[]});if(body.isConnected)go()} catch{}
    }))
  }
  function exams(){
    const body=panel('Подготовка к экзаменам',home)
    const plans=personal().plans||[]
    const events=examEvents(read(),today).filter(e=>e.date>=today)
    const select=node('select','')
    select.add(new Option('Выбрать предмет…',''))
    for(const name of new Set([...(read().subjects||[]).map(c=>c.title),...read().items.filter(i=>i.kind==='lesson').map(i=>i.title)])) select.add(new Option(name,name))
    select.onchange=()=>{if(select.value) edit('studyPlan',select.value,exams)}
    body.append(field('Составить личный план',select),node('small','Темы распределены до дня сдачи. Незакрытые темы прошлых дней появятся в разделе «Сегодня».'))
    for(const row of plans){
      const section=node('section','')
      section.append(link(row.subject,dateLabel(row.date)+' · '+countdown(row.date,today)+' · '+row.done.length+' из '+row.items.length,()=>edit('studyPlan',row.subject,exams)))
      const meter=node('progress','')
      meter.max=row.items.length;meter.value=row.done.length
      meter.setAttribute('aria-label','Выучено тем · '+row.subject)
      section.append(meter)
      let last=''
      if(row.date<today)section.append(node('p','Срок прошёл. Измени дату для пересдачи.'))
      else for(const task of topicDays(row,today)){
        if(last!==task.date) section.append(node('strong',task.date===today?'Сегодня':dateLabel(task.date)))
        last=task.date
        section.append(check(row,task.topic,'learned',row.date,exams))
      }
      if(row.done.length){
        const completed=node('details','')
        completed.append(node('summary','Выучено · '+row.done.length))
        for(const t of row.done) completed.append(check(row,t,'learned',row.date,exams))
        section.append(completed)
      }
      body.append(section)
    }
    if(events.length)body.append(node('h3','По календарю группы'))
    for(const e of events)body.append(link(e.title,dateLabel(e.date)+' · '+countdown(e.date,today),()=>edit('studyPlan',e.course,exams,e.date)))
    if(!plans.length && !events.length) body.append(node('p','Пока нет дат сдачи. Выбери предмет выше и укажи свою дату.'))
  }
  function forecast(){
    const body=panel('Прогноз оценок',home)
    const grades=read().modules?.grades===false?[]:read().study?.find(t=>!t.closedAt && !t.deleted)?.grades.filter(g=>g.student===read().uid)||[]
    body.append(node('small','Только твои оценки за текущий семестр. Шкалы считаются отдельно.'))
    for(const title of new Set(grades.map(g=>g.subject))){
      const series=gradeProgress(grades.filter(g=>g.subject===title)).byScale
      if(series.length)body.append(link(title,series.map(s=>s.average.toLocaleString('ru',{maximumFractionDigits:2})+' из '+s.scale).join(' · '),()=>calculator({show,node,back:forecast,series,title})))
    }
    if(body.children.length===1) body.append(node('p','Прогноз появится после первой числовой оценки.'))
  }
  function settings(){
    const body=panel('Пропуски и напоминания',home)
    const p=personal(),limit=node('input','')
    limit.type='number';limit.min=0;limit.max=100;limit.value=p.limit||0
    const status=node('small','Проверяем журнал…')
    const attendanceOn=read().modules?.attendance!==false
    if(attendanceOn)body.append(field('Лимит пропусков за месяц',limit),status,node('small','0 отключает контроль. Уважительные причины и опоздания исключены. Это личная цель.'))
    if(attendanceOn)void attendance().then(t=>{
      const sync=()=>{status.textContent=warningText(t.absent,Number(limit.value)) || 'За этот месяц · '+t.absent}
      limit.oninput=sync;sync()
    }).catch(()=>status.textContent='Не удалось загрузить журнал')
    const inputs={}
    body.append(node('h3','Личные сообщения'),node('small','По времени группы · '+(read().timeZone||'UTC')+'. Если дел нет, сообщения не будет.'))
    for(const [key,name] of Object.entries(reminderKinds)){
      const row=node('div','')
      row.className='coach-reminder'
      if(!attendanceOn && key==='limits')row.hidden=true
      const toggle=node('input',''),time=node('input','')
      toggle.type='checkbox';toggle.checked=!!p.reminders?.[key]
      time.type='time';time.value=p.reminders?.[key]||({bag:'20:00',tasks:'18:00',revision:'17:00',limits:'19:00'})[key]
      time.disabled=!toggle.checked
      time.setAttribute('aria-label',name+' · время')
      toggle.onchange=()=>time.disabled=!toggle.checked
      const caption=node('label','')
      caption.append(toggle,node('span',name))
      row.append(caption,time)
      inputs[key]=time
      body.append(row)
    }
    body.append(submit('Сохранить',async()=>{
      const reminders={}
      for(const [key,t] of Object.entries(inputs)){
        if(!t.disabled && !t.value) {notice('Укажи время напоминания');return}
        reminders[key]=t.disabled?'':t.value
      }
      if(reminders.limits && !Number(limit.value)){notice('Задай лимит пропусков');return}
      if(Object.values(reminders).some(Boolean) && !await ask()) return
      await save({field:'preferences',limit:limit.valueAsNumber,reminders})
      if(body.isConnected) home()
    }))
  }
  if(initial==='bags') bags()
  else if(initial==='exams') exams()
  else if(initial==='settings') settings()
  else home()
}
