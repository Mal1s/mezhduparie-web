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
const dateLabel = date => new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',timeZone:'UTC'}).format(new Date(date))
let selected = today
let demo = !tg?.initData
let group
let timer
let view='schedule'
let loadAttempt=0
let loadIssue=''
let loading=false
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
  return {code:'ИВТ-21',owner:true,items,requests:{},count:24,
    news:[{title:'Лабораторная № 3',text:'Загрузи работу в личный кабинет до 16:00.',urgent:false,eventId:'due'}]}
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
  if (!el('modal').open) el('modal').showModal()
  return el('content')
}
function render() {
  const date=localDate(group?.timeZone || deviceTimeZone)
  if (selected === today) selected=date
  today=date
  el('mode').textContent=demo ? (tg?.initData ? 'Выйти из демо' : 'Демо') : 'Демо'
  const unavailable=!demo && (loading || !!loadIssue)
  el('loadState').hidden=!unavailable
  el('loadMessage').textContent=loading?'Загружаем группу…':loadIssue
  el('retry').hidden=loading
  el('welcome').hidden=!!group || unavailable
  el('board').hidden=!group || !!group.pending
  el('pending').hidden=!group?.pending
  if (group?.pending) {
    el('waiting').textContent='Группа '+group.code+'. Староста или зам проверит заявку. После подтверждения здесь появится расписание.'
    el('info').textContent=''
    return
  }
  el('info').textContent=demo ? 'Демогруппа · Можно менять пары и добавлять события. Обновление страницы сбросит изменения.' : ''
  if (!group || unavailable) return
  const editable=demo ? group.owner : group.canEdit
  for (const section of ['schedule','calendar','news'])
    el(section+'Tab').setAttribute('aria-pressed',String(section===view))
  el('manage').hidden=!group.manager && !demo
  el('alerts').hidden=demo
  el('alerts').textContent='Уведомления группы'
  el('add').hidden=view==='news' ? !(demo ? group.owner : group.manager) : !editable
  el('add').textContent={schedule:'＋ Добавить',calendar:'＋ Событие',news:'＋ Объявление'}[view]
  el('weekHeader').hidden=el('week').hidden=view==='news'
  el('upcoming').hidden=view!=='calendar'
  el('group').textContent=[group.institution,group.code,
    group.owner?'Староста':roleNames[group.role] || 'Студент',group.subgroup].filter(Boolean).join(' · ')
  if (view==='news') {
    el('heading').textContent='Объявления'
    const list=el('items')
    list.replaceChildren()
    if (!group.news?.length) list.append(node('p','Объявлений пока нет.'))
    for (const item of group.news || []) {
      const card=node('article','')
      card.className='row news-card'
      card.append(node('b',(item.urgent?'Срочно · ':'')+item.title),node('p',item.text))
      const event=group.items.find(event=>event.id===item.eventId)
      if (item.subgroup) card.append(node('small',item.subgroup))
      if (event) {
        const label=event.cancelled?'Дедлайн отменён':'Срок сдачи · '+dateLabel(event.date)+' в '+event.time
        card.append(action(label,()=>openCalendarDay(event.date)))
      }
      list.append(card)
    }
    return
  }
  const month=new Date(selected).toLocaleString('ru',{month:'long',timeZone:'UTC'})
  el('month').textContent=month[0].toUpperCase()+month.slice(1)
  el('week').replaceChildren()
  weekdays.forEach((day,index)=>{
    const date=offset(monday(selected),index)
    const button=action(day,()=>{selected=date;render()})
    button.append(node('b',Number(date.slice(8))))
    const dot=node('em','')
    dot.style.opacity=group.items.some(item=>item.date===date && (view!=='calendar' || item.kind==='event'))?1:0
    button.append(dot)
    button.classList.toggle('selected',selected===date)
    if (selected===date) button.setAttribute('aria-current','date')
    el('week').append(button)
  })
  el('heading').textContent=selected===today ? 'Сегодня' : dateLabel(selected)
  const list=el('items')
  list.replaceChildren()
  const items=group.items.filter(item=>item.date===selected && (view!=='calendar' || item.kind==='event'))
    .sort((a,b)=>a.time.localeCompare(b.time))
  if (!items.length) list.append(node('p',view==='calendar'?'На этот день нет событий.':'На этот день нет записей в расписании.'))
  for (const item of items) {
    const row=node(editable?'button':'article','')
    row.className='row '+(item.cancelled?'cancelled':item.kind)
    const details=node('span','')
    const note=[item.cancelled?'Отменено':item.room,item.subgroup].filter(Boolean).join(' · ')
    details.append(node('b',item.title),node('small',note))
    row.append(node('time',item.time),details)
    if (editable) {
      row.append(node('span-icon','›'))
      row.onclick=()=>editor(item)
    }
    list.append(row)
  }
}
function openCalendarDay(date) {
  if (el('modal').open) el('modal').close()
  view='calendar'
  selected=date
  render()
}

el('upcoming').onclick=()=>{
  const content=show('Ближайшие события')
  const limit=offset(today,30)
  const events=group.items.filter(item=>item.kind==='event' && !item.cancelled &&
    item.date>=today && item.date<=limit).sort((a,b)=>
      (a.date+a.time).localeCompare(b.date+b.time))
  if (!events.length) content.append(node('p','На ближайшие 30 дней событий пока нет.'))
  for (const item of events) {
    const button=action(dateLabel(item.date)+' · '+item.time+' · '+item.title,()=>openCalendarDay(item.date))
    button.className='upcoming-event'
    content.append(button)
  }
}
function editor(item={}) {
  const content=show(item.id?'Изменить запись':'Новая запись')
  content.innerHTML='<form><select name="kind" aria-label="Тип"><option value="lesson">Пара</option><option value="event">Событие</option></select><label>Название<input name="title" maxlength="80" required></label><label>Дата<input type="date" name="date" required></label><label>Начало<input type="time" name="time" required></label><label>Аудитория или детали<input name="room" required maxlength="100"></label><label><span><input name="cancelled" type="checkbox"> Отменено</span></label><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  for (const key of ['date','time','title','room','kind']) form.elements[key].value=item[key]??({date:selected,time:'08:30',kind:view==='calendar'?'event':'lesson'}[key]||'')
  form.elements.cancelled.checked=!!item.cancelled
  if (!demo) {
    const submit=form.querySelector('button')
    const options=node('select','')
    options.name='subgroup'
    options.add(new Option('Вся группа',''))
    for (const name of group.subgroups) options.add(new Option(name,name))
    options.value=item.subgroup || ''
    const label=node('label','Подгруппа')
    label.append(options)
    submit.before(label)
    if (group.bells.length) {
      const slots=node('select','')
      slots.add(new Option('Выбрать звонок…',''))
      group.bells.forEach((time,i)=>slots.add(new Option((i+1)+'-я пара · '+time,time)))
      slots.onchange=()=>{if(slots.value)form.elements.time.value=slots.value}
      const slotLabel=node('label','Звонки группы')
      slotLabel.append(slots)
      form.elements.time.closest('label').before(slotLabel)
    }
    if (!item.id) {
      const series=node('details','')
      series.innerHTML='<summary>Добавить на несколько дат</summary><label>Другие даты через пробел (ГГГГ-ММ-ДД)<input name="dates" maxlength="352"></label><label>Повтор<select name="repeat"><option value="">Без повтора</option><option value="weekly">Каждую неделю</option><option value="odd">Нечётные недели</option><option value="even">Чётные недели</option></select></label><label>Повторять до<input name="until" type="date"></label><small>Пары добавятся в выбранный день недели. Первую нечётную неделю задаёт староста.</small>'
      submit.before(series)
    } else {
      const alert=node('label','')
      alert.innerHTML='<span><input type="checkbox" name="notify"> Сообщить подписанным студентам о замене</span>'
      submit.before(alert)
    }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const value={...Object.fromEntries(new FormData(form)),id:item.id,cancelled:form.elements.cancelled.checked,
      notify:form.elements.notify?.checked===true}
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
      if (group.delivery) notice('Сохранено. Telegram: '+group.delivery.delivered+' из '+group.delivery.total+' уведомлений')
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=false }
  }
}
function scheduleSettings() {
  const content=show('Настройки расписания')
  content.innerHTML='<form><label>Подгруппы через запятую<input name="subgroups" maxlength="400"></label><label>Время звонков через пробел<input name="bells" maxlength="100" placeholder="08:30 10:10 12:00"></label><label>Понедельник первой нечётной недели<input name="weekOne" type="date"></label><small>Эта дата нужна только для чётных и нечётных повторов.</small><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  form.elements.subgroups.value=group.subgroups.join(', ')
  form.elements.bells.value=group.bells.join(' ')
  form.elements.weekOne.value=group.weekOne
  form.onsubmit=async event=>{
    event.preventDefault()
    event.submitter.disabled=true
    try {group=await request('schedule_settings',Object.fromEntries(new FormData(form)));render();manage()}
    catch(error) {notice(error.message)}
    finally {event.submitter.disabled=false}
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
function newsEditor() {
  const content=show('Новое объявление')
  content.innerHTML='<form><label>Заголовок<input name="title" maxlength="80" required></label><label>Сообщение<textarea name="text" maxlength="1000" required></textarea></label><label>Кому<select name="subgroup"><option value="">Вся группа</option></select></label><label>Срок сдачи<input name="deadline" type="date"></label><label>Время сдачи<input name="deadlineTime" type="time" value="18:00" required></label><small>Если указать дату, дедлайн появится в календаре.</small><label><span><input name="urgent" type="checkbox"> Срочно · уведомить подписчиков</span></label><label id="newsChat"><span><input name="postToChat" type="checkbox"> Опубликовать в общем чате</span></label><button class="primary">Опубликовать</button></form>'
  const form=content.firstChild
  for (const name of group.subgroups || []) form.elements.subgroup.add(new Option(name,name))
  function updateAudience(){
    const share=!!group.chatLinked && !form.elements.subgroup.value
    content.querySelector('#newsChat').hidden=!share
    if (!share) form.elements.postToChat.checked=false
  }
  form.elements.subgroup.onchange=updateAudience
  updateAudience()
  form.onsubmit=async event=>{
    event.preventDefault()
    const value=Object.fromEntries(new FormData(form))
    value.urgent=form.elements.urgent.checked
    value.postToChat=form.elements.postToChat.checked
    if (!value.title.trim() || !value.text.trim()) return notice('Введи заголовок и текст')
    event.submitter.disabled=true
    try {
      if (demo) {
        const eventId=value.deadline ? crypto.randomUUID() : null
        if (eventId) group.items.push({id:eventId,date:value.deadline,time:value.deadlineTime,kind:'event',
          title:value.title,room:'Срок сдачи'})
        group.news.unshift({...value,eventId})
      } else group=await request('publish_news',value)
      el('modal').close()
      render()
      const result=group.newsDelivery
      if (result) notice(['Опубликовано',value.urgent && 'личка '+result.sent+' из '+result.total,
        result.chatRequested && (result.chat?'в общем чате':'общий чат недоступен')].filter(Boolean).join(' · '))
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=false }
  }
}

function chatSettings(){
  const content=show('Общий чат Telegram')
  content.append(node('p',group.chatLinked ? 'Отсюда можно отключить чат. Команды и публикации в чате остановятся.' :
    'Добавь бота в чат группы. Затем отправь туда команду подключения от своего аккаунта администратора чата. Команда действует 10 минут. Чат сможет запрашивать общие записи расписания.'))
  const label=group.chatLinked?'Отключить чат':'Получить команду'
  content.append(action(label,async event=>{
    event.target.disabled=true
    try {
      group=await request(group.chatLinked?'chat_disconnect':'chat_code')
      if (!group.chatCommand) return chatSettings()
      const field=node('input','')
      field.readOnly=true
      field.value=group.chatCommand
      field.setAttribute('aria-label','Команда подключения')
      content.append(field,action('Скопировать команду',async()=>{
        try {await navigator.clipboard.writeText(field.value);notice('Команда скопирована')}
        catch {field.select();notice('Скопируй выделенную команду')}
      }),action('Проверить подключение',async()=>{
        try {group=await request('load');chatSettings()} catch(error){notice(error.message)}
      }))
    } catch (error){notice(error.message)}
    finally {event.target.disabled=false}
  }))
}

function manage() {
  const content=show('Группа · '+group.code)
  content.append(node('p','Участников · '+group.count))
  if (group.owner) content.append(action('Настройки группы',settings))
  if (group.owner && !demo) content.append(action('Подгруппы и звонки',scheduleSettings))
  if (group.owner && !demo) content.append(action('Общий чат Telegram',chatSettings))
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
      if (group.subgroups.length) {
        const subgroup=node('select','')
        subgroup.setAttribute('aria-label','Подгруппа · '+name)
        subgroup.add(new Option('Без подгруппы',''))
        for (const name of group.subgroups) subgroup.add(new Option(name,name))
        subgroup.value=group.memberSubgroups[student] || ''
        subgroup.onchange=async()=>{
          subgroup.disabled=true
          try {group=await request('member_subgroup',{student,subgroup:subgroup.value});manage()}
          catch(error) {subgroup.value=group.memberSubgroups[student] || '';notice(error.message)}
          finally {subgroup.disabled=false}
        }
        content.append(subgroup)
      }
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
  const attempt=loadAttempt
  try {
    const result=await request(command,values)
    if (attempt===loadAttempt) {
      group=result
      render()
    }
  } catch(error) {if (attempt===loadAttempt) notice(error.message)}
  finally {event.submitter.disabled=false}
}
el('signup').onsubmit=register
el('create').onsubmit=register
el('reload').onclick=start
el('alerts').onclick=()=>{
  const content=show('Уведомления группы')
  content.append(node('p','Для доставки в личку сначала нажми «Старт» в чате бота.'))
  for (const [label, setting, command] of [
    ['Замены и срочные объявления группы','alerts','schedule_alerts'],
    ['Обновления Междупарья','productUpdates','product_updates']
  ]) {
    const text=()=>label+' · '+(group[setting]?'включено':'выключено')
    content.append(action(text(),async event=>{
      const buttons=[...content.querySelectorAll('button')]
      buttons.forEach(button=>button.disabled=true)
      try {
        group=await request(command,{enabled:!group[setting]})
        event.target.textContent=text()
      } catch(error) {notice(error.message)}
      finally {buttons.forEach(button=>button.disabled=false)}
    }))
  }
}
el('prev').onclick=()=>{selected=offset(selected,-7);render()}
el('next').onclick=()=>{selected=offset(selected,7);render()}
el('today').onclick=()=>{selected=today;render()}
el('close').onclick=()=>el('modal').close()
for (const section of ['schedule','calendar','news'])
  el(section+'Tab').onclick=()=>{view=section;render()}
el('add').onclick=()=>view==='news'?newsEditor():editor()
el('manage').onclick=manage
async function start() {
  const attempt=++loadAttempt
  loadIssue=''
  loading=!demo
  if (demo) {
    group=sample
    render()
    return
  }
  group=undefined
  render()
  try {
    const result=await request('load')
    if (attempt===loadAttempt) group=result
  } catch(error) {
    if (attempt===loadAttempt) loadIssue=error.message || 'Не удалось загрузить группу'
  } finally {
    if (attempt===loadAttempt) {
      loading=false
      render()
    }
  }
}
el('retry').onclick=start
el('mode').onclick=()=>{
  if (!tg?.initData) return manage()
  demo=!demo
  start()
}
start()
