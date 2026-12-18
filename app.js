const el = id => document.getElementById(id)
const tg = window.Telegram?.WebApp
const api = 'https://ybnrwaftsqqybtbuysin.supabase.co/functions/v1/mezhduparie'
const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
function localDate(timeZone=deviceTimeZone) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone}).format(new Date())
}
let today=localDate()
const offset = (date,days) => new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const monday = date => offset(date,-((new Date(date).getUTCDay()+6)%7))
let selected = today
let demo = !tg?.initData
let group
let timer
tg?.ready()
tg?.expand()
el('create').elements.timeZone.value=deviceTimeZone
const inviteParam=tg?.initDataUnsafe?.start_param || ''
if (/^join_[a-f0-9-]{36}_[a-f0-9-]{36}$/.test(inviteParam)) {
  el('signup').elements.code.value=inviteParam.slice(5).replace('_','.')
  el('joinForm').open=true
}

function example() {
  const items = []
  const subjects = ['Линейная алгебра','История','Информатика','Английский язык','Экономика']
  for (let day=-7;day<=7;day++) {
    const date=offset(today,day)
    if (new Date(date).getUTCDay() === 0 && day !== 0) continue
    for (let index=0;index<3;index++) {
      items.push({id:date+index,date,kind:'lesson',time:['08:30','10:10','12:00'][index],
        title:subjects[(day+10+index)%5],room:['Ауд. 312 · Лекция','Ауд. 204 · Практика','Корпус Б · 105'][index],
        cancelled:day===1 && index===1})
    }
  }
  items.push({id:'due',date:today,time:'16:00',kind:'event',title:'Сдать лабораторную № 3',room:'Информатика · до 16:00'})
  return {code:'ИВТ-21',owner:true,items,requests:{},count:24}
}
const sample = example()
const roleNames={student:'Студент',helper:'Помощник',deputy:'Заместитель'}

function node(tag,text) {
  const element=document.createElement(tag)
  element.textContent=text
  return element
}
function notice(text) {
  clearTimeout(timer)
  const status=el('status')
  ;(el('modal').open ? el('modal') : document.body).append(status)
  status.textContent=text
  status.hidden=false
  timer=setTimeout(()=>status.hidden=true,4500)
}
async function request(action,fields={}) {
  const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action,...fields,group:fields.groupId || group?.id,version:group?.version,initData:tg.initData})})
  const result=await response.json()
  if (!response.ok) throw new Error(result.error || 'Сервис временно недоступен')
  return result
}
function action(label,handler) {
  const button=node('button',label)
  button.onclick=handler
  return button
}
function show(title) {
  el('dialogTitle').textContent=title
  el('content').replaceChildren()
  el('modal').showModal()
  return el('content')
}
function render() {
  const date=localDate(group?.timeZone || deviceTimeZone)
  if (selected === today) selected=date
  today=date
  el('mode').textContent=demo ? (tg?.initData ? 'Выйти из демо' : 'Демо') : 'Демо'
  el('welcome').hidden=!!group
  el('board').hidden=!group || !!group.pending
  el('pending').hidden=!group?.pending
  if (group?.pending) {
    el('waiting').textContent='Группа '+group.code+'. Староста или зам проверит заявку. После подтверждения здесь появится расписание.'
    el('info').textContent=''
    return
  }
  el('info').textContent=demo ? 'Демогруппа · Можно менять пары и добавлять события. Обновление страницы сбросит изменения.' : ''
  if (!group) return
  const editable=demo ? group.owner : group.canEdit
  el('manage').hidden=!group.manager && !demo
  el('add').hidden=!editable
  el('group').textContent=group.code+' · '+(group.owner?'Староста':roleNames[group.role] || 'Студент')
  const month=new Date(selected).toLocaleString('ru',{month:'long',timeZone:'UTC'})
  if (group.institution) el('group').textContent=group.institution+' · '+el('group').textContent
  el('month').textContent=month[0].toUpperCase()+month.slice(1)
  el('week').replaceChildren()
  weekdays.forEach((day,index)=>{
    const date=offset(monday(selected),index)
    const button=action(day,()=>{selected=date;render()})
    button.append(node('b',Number(date.slice(8))))
    const dot=node('em','')
    dot.style.opacity=group.items.some(item=>item.date===date)?1:0
    button.append(dot)
    button.classList.toggle('selected',selected===date)
    el('week').append(button)
  })
  el('heading').textContent=selected===today ? 'Сегодня' : new Date(selected).toLocaleDateString('ru',{day:'numeric',month:'long',timeZone:'UTC'})
  const list=el('items')
  list.replaceChildren()
  const items=group.items.filter(item=>item.date===selected).sort((a,b)=>a.time.localeCompare(b.time))
  if (!items.length) list.append(node('p','На этот день записей пока нет.'))
  for (const item of items) {
    const row=node(editable?'button':'article','')
    row.className='row '+(item.cancelled?'cancelled':item.kind)
    const details=node('span','')
    details.append(node('b',item.title),node('small',item.cancelled?'Отменено':item.room))
    row.append(node('time',item.time),details)
    if (editable) {
      row.append(node('span-icon','›'))
      row.onclick=()=>editor(item)
    }
    list.append(row)
  }
}
function editor(item={}) {
  const content=show(item.id?'Изменить запись':'Новая запись')
  content.innerHTML='<form><select name="kind" aria-label="Тип"><option value="lesson">Пара</option><option value="event">Событие</option></select><label>Название<input name="title" maxlength="80" required></label><label>Дата<input type="date" name="date" required></label><label>Начало<input type="time" name="time" required></label><label>Аудитория или детали<input name="room" required maxlength="100"></label><label><span><input name="cancelled" type="checkbox"> Отменено</span></label><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  for (const key of ['date','time','title','room','kind']) form.elements[key].value=item[key]??({date:selected,time:'08:30',kind:'lesson'}[key]||'')
  form.elements.cancelled.checked=!!item.cancelled
  form.onsubmit=async event=>{
    event.preventDefault()
    const value={...Object.fromEntries(new FormData(form)),id:item.id,cancelled:form.elements.cancelled.checked}
    event.submitter.disabled=true
    try {
      if (!value.title.trim() || !value.room.trim()) throw new Error('Заполните название и детали')
      if (demo) {
        if (group.items.some(other=>other.id!==value.id && other.date===value.date && other.time===value.time &&
          other.kind==='lesson' && value.kind==='lesson' && !other.cancelled && !value.cancelled)) throw new Error('На это время уже есть пара')
        if (item.id) Object.assign(item,value)
        else group.items.push({...value,id:crypto.randomUUID()})
      } else group=await request('save',value)
      selected=value.date
      el('modal').close()
      render()
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=false }
  }
}
function settings() {
  const content=show('Настройки группы')
  content.innerHTML='<form><label>Группа<input required maxlength="32" name="code"></label><label>Вуз или колледж<input maxlength="80" name="institution"></label><label>Часовой пояс<input required maxlength="80" name="timeZone" spellcheck="false"></label><label><span><input type="checkbox" name="open"> Принимать заявки</span></label><small>Если закрыть приём, выданные ссылки перестанут работать. Текущие заявки можно будет проверить.</small><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  form.elements.code.value=group.code
  form.elements.institution.value=group.institution || ''
  form.elements.timeZone.value=group.timeZone || deviceTimeZone
  form.elements.open.checked=group.invitesOpen !== false
  form.onsubmit=async event=>{
    event.preventDefault()
    const values={code:form.elements.code.value.trim(),institution:form.elements.institution.value.trim(),
      timeZone:form.elements.timeZone.value.trim(), invitesOpen:form.elements.open.checked}
    if (!values.code) return notice('Введи название группы')
    event.submitter.disabled=true
    try {
      localDate(values.timeZone)
      group=demo ? Object.assign(sample,values) : await request('settings',values)
      render()
      manage()
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=false }
  }
}
function manage() {
  const content=show('Группа · '+group.code)
  content.append(node('p','Участников · '+group.count))
  if (group.owner) content.append(action('Настройки группы',settings))
  if (demo) {
    content.append(action(group.owner?'Посмотреть как студент':'Стать старостой',()=>{
      group.owner=!group.owner
      el('modal').close()
      render()
    }))
    return
  }
  content.append(action('Обновить заявки',async()=>{
    try {
      group=await request('load')
      render()
      if (group?.manager) manage()
      else el('modal').close()
    } catch(error) {notice(error.message)}
  }))
  if (!group.invitesOpen) content.append(node('p','Приём заявок закрыт'))
  else content.append(action('Пригласить студента',async event=>{
    event.target.disabled=true
    try {
      group=await request('invite')
      const input=node('input','')
      input.readOnly=true
      const code=group.invite
      input.value='https://t.me/mezhduparie_pmr_bot?startapp=join_'+code.replace('.','_')
      content.append(node('small','На 24 часа · передай одному студенту в личке'),input,
        action('Скопировать ссылку',async()=>{
          try {await navigator.clipboard.writeText(input.value);notice('Ссылка скопирована')}
          catch {input.select();notice('Скопируй выделенную ссылку')}
        }),node('small','Код для ручного ввода'),node('code',code))
      input.select()
    } catch(error) {notice(error.message)}
    finally {event.target.disabled=false}
  }))
  if (group.owner && group.count > 1) {
    content.append(node('small','Помощник редактирует пары и события. Зам также принимает заявки и выдаёт коды.'))
    for (const [student,name] of Object.entries(group.members)) {
      if (student === group.uid) continue
      const label=node('label',name)
      const select=node('select','')
      for (const [key,title] of Object.entries(roleNames)) select.add(new Option(title,key))
      const previous=group.roles[student] || 'student'
      select.value=previous
      select.onchange=async()=>{
        if (select.value==='deputy' && Object.values(group.roles).includes('deputy') &&
            !confirm('Предыдущий зам станет студентом. Назначить нового?')) {
          select.value=previous
          return
        }
        select.disabled=true
        try {
          group=await request('role',{student,role:select.value})
          manage()
        } catch(error) {
          select.value=previous
          select.disabled=false
          notice(error.message)
        }
      }
      label.append(select)
      content.append(label)
    }
  }
  for (const [student,name] of Object.entries(group.requests)) {
    content.append(node('b',name))
    for (const [command,label] of [['approve','Принять'],['reject','Отклонить']]) {
      content.append(action(label,async()=>{
        try {group=await request(command,{student});manage()}
        catch(error) {notice(error.message)}
      }))
    }
  }
}
async function register(event) {
  event.preventDefault()
  const values=Object.fromEntries(new FormData(event.target))
  const command=event.submitter.value
  if (command==='join') {
    const raw=values.code.trim().replace(/^https:\/\/t\.me\/mezhduparie_pmr_bot\?startapp=join_/,'').replace('_','.')
    if (!/^[a-f0-9-]{36}\.[a-f0-9-]{36}$/.test(raw)) return notice('Вставь код или ссылку от старосты целиком')
    ;[values.groupId,values.code]=raw.split('.')
  }
  event.submitter.disabled=true
  try {
    const result=await request(command,values)
    group=result
    render()
  } catch(error) {notice(error.message)}
  finally {event.submitter.disabled=false}
}
el('signup').onsubmit=register
el('create').onsubmit=register
el('reload').onclick=start
el('prev').onclick=()=>{selected=offset(selected,-7);render()}
el('next').onclick=()=>{selected=offset(selected,7);render()}
el('today').onclick=()=>{selected=today;render()}
el('close').onclick=()=>el('modal').close()
el('add').onclick=()=>editor()
el('manage').onclick=manage
async function start() {
  try {group=demo?sample:await request('load')}
  catch(error) {demo=true;group=sample;notice(error.message)}
  render()
}
el('mode').onclick=()=>{
  if (!tg?.initData) return manage()
  demo=!demo
  start()
}
start()

