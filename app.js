import {bindAction,draftMatches,sameOrOlder} from './reliability.js'
import {symbol} from './symbols.js'
import {choiceBar} from './touch.js'
import {goalsHub} from './goals.js'
import {accountAge} from './account-age.js?v=98'
import {companionCard} from './companion.js'
import {nextClass,linkedDeadlines,deadlineMode,syncDeadlines} from './homework.js?v=91'
import {registrationFlow,inviteFields} from './registration.js?v=85'
import {modeSelector} from './group-mode.js?v=84'
import {monthScreen} from './month-ui.js?v=91'
import {periodsOn,periodLabel} from './holidays.js'
import {studentPanel} from './student-ui.js?v=79'
import {personalDay,updateHelper,tomorrowPlan,dayAction,departure,dayCue,cueText} from './my-day.js'
import {dayRhythm,validateRhythm,noticeCurrent,localStamp,scheduledDates,bellLabel,bellTemplate,protectJournal} from './rhythm.js?v=87'
import {calendarPanel,initialCalendar,decorateHoliday} from './calendar-ui.js?v=74'
import {holidayScene} from './holidays.js'
import {dayBackup,restoreDay,changeDay,blocked,datesOn,nextHolidays} from './holidays.js'
import {quickAccess} from './quick-access.js?v=77'
import {planner,dailyPanel} from './daily-ui.js?v=94'
import {gradeProgress,formatAverage} from './grade-progress.js?v=98'
import {examEvents} from './study-tools.js?v=92'
import {ruleThresholds,courseKey,saveSubject,classDefaults,courseName,personalRule,actions,checkBands} from './subjects.js?v=99'
import {groupSetupState,groupInvitationLink} from './group-setup.js'
import {showStudyFollowups} from './study-followups.js?v=54'
import {openScheduleImport} from './import-ui.js?v=89'
import {showStudy} from './study-ui.js?v=99'
import {gradePdfControls} from './grade-pdf.js?v=32'
import {freeDayState} from './free-day.js?v=40'
import {attendanceScreen,demoAttendance,saveAttendanceReport} from './attendance-ui.js?v=94'
import {showLeaderMail} from './leader-mail-ui.js?v=80'
import {showLessonPlan} from './lesson-plan-ui.js?v=25'
import {changeLessonPlan,lessonPlan} from './lesson-plan.js?v=25'
import {nextUp,lessonTiming} from './next-up.js?v=86'
import {describe,changeText,lessonClashes,reviewSchedule,hasConflict,copyLimits,previewDayCopy,previewWeekCopy,copyRecovery,recordScheduleCopy,
  restoreScheduleCopy,undoScheduleCopy,resetPlan,resetLessons,recoverLessons} from './schedule-copy.js?v=88'
import {guideRole,guideRoles,guideSteps,welcomeGuideKey} from './first-run.js?v=54'
import {timeZoneOffset,timeZoneOptions} from './time-zones.js?v=39'
import {recordEdit,historyFor,receiptAction} from './receipts.js'
import {prepareLessonChange} from './quick-lesson.js?v=65'
import {changeDemoImport,createDemoGroup,demoImportSummary,selectDemoRole} from './demo-group.js?v=99'

const el = id => document.getElementById(id)
import {languageUI,groupHelp} from './access.js?v=86'
import {focusPreview,dayLink} from './focus.js?v=88'
import {telegramBridge} from './telegram-compat.js'
const tg = window.Telegram?.WebApp
const bridge=telegramBridge(tg)
const locale=languageUI(tg)
const t=locale.t
document.documentElement.classList.toggle('telegram-app',Boolean(tg?.initData))
const hasTelegram=Boolean(tg?.initData)
const visualViewport=window.visualViewport
function syncVisibleArea() {
  const root=document.documentElement
  if (!visualViewport || Math.abs(visualViewport.scale-1)>.02) {
    root.style.removeProperty('--visual-height')
    root.style.removeProperty('--visual-top')
    return
  }
  root.style.setProperty('--visual-height',Math.floor(visualViewport.height)+'px')
  root.style.setProperty('--visual-top',Math.round(visualViewport.offsetTop)+'px')
}
let viewportFrame=0
function queueViewportUpdate() {
  if (viewportFrame) return
  viewportFrame=requestAnimationFrame(()=>{
    viewportFrame=0
    syncVisibleArea()
  })
}
visualViewport?.addEventListener('resize',queueViewportUpdate,{passive:true})
visualViewport?.addEventListener('scroll',queueViewportUpdate,{passive:true})
syncVisibleArea()
const api = 'https://ybnrwaftsqqybtbuysin.supabase.co/functions/v1/mezhduparie'
const deviceTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
function localDate(timeZone=deviceTimeZone) {
  return new Intl.DateTimeFormat('sv-SE',{timeZone}).format(new Date())
}
let today=localDate()
const offset = (date,days) => new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
const weekdays = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const monday = date => offset(date,-((new Date(date).getUTCDay()+6)%7))
const shortDate=new Intl.DateTimeFormat('ru',{day:'numeric',month:'long',timeZone:'UTC'})
const dateLabel = date => shortDate.format(new Date(date))
const fullDay = new Intl.DateTimeFormat('ru',{weekday:'long',day:'numeric',month:'long',timeZone:'UTC'})
let selected = today
let demo = false
let focusMode
let newsArchived=false
const pageMemory=new Map()
let registrationDemo=false
let group
let timer
let view=new URLSearchParams(location.search).get('screen')==='news'?'news':'schedule'
let loadAttempt=0
let loadIssue=''
let loading=false
let applicationClosed=false
let pendingRefresh, withdrawing=false
let groupRefresh, syncIssue=false, refreshAfterClose=false
let launchScreen=new URLSearchParams(location.search).get('screen')
let nextUpKey=''
const dismissedGuides=new Set()
let firstSeen=null
let telegramPhoto=''
bridge.call('ready')
bridge.call('expand')
const registration=el('registration')
const blankRegistration=registration.cloneNode(true)
let savedRegistration
const registrationName=fullNameFields()
el('registrationName').replaceWith(registrationName)
const inviteParam=tg?.initDataUnsafe?.start_param || (hasTelegram && ['create','join'].includes(launchScreen) ? launchScreen : '')
let registrationOpen=hasTelegram && ['create','join'].includes(inviteParam)
if (inviteParam==='create') registration.elements.mode.value='create'
if (/^join_[a-f0-9-]{36}_[a-f0-9-]{36}$/.test(inviteParam)) {
  registrationOpen=true
  registration.elements.invite.value=inviteParam.slice(5).replace('_','.')
}
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)')
let preferredTheme=document.documentElement.dataset.theme
function applyTheme() {
  const system=systemTheme.matches?'dark':'light'
  const theme=preferredTheme || (tg?.initData && tg.colorScheme) || system
  const dark=theme==='dark'
  document.documentElement.dataset.theme=dark?'dark':'light'
  try {document.documentElement.dataset.palette=localStorage.getItem('mp-palette') || 'mint'} catch {}
  el('theme').setAttribute('aria-checked',String(dark))
  const background=dark?'#192731':'#f4f2e7'
  document.querySelector('meta[name=theme-color]').content=background
  if (bridge.supports('6.9')) {
    bridge.call('setHeaderColor',background)
    bridge.call('setBackgroundColor',background)
  }
  if (bridge.supports('7.10')) bridge.call('setBottomBarColor',background)
}
el('theme').onclick=()=>{
  preferredTheme=document.documentElement.dataset.theme==='dark'?'light':'dark'
  try {localStorage.setItem('mezhduparie-theme',preferredTheme)} catch {}
  applyTheme()
}
bridge.call('onEvent','themeChanged',applyTheme)
if(systemTheme.addEventListener)systemTheme.addEventListener('change',applyTheme)
else systemTheme.addListener?.(applyTheme)
applyTheme()

let sample=createDemoGroup(today,deviceTimeZone)
sample.holidays=initialCalendar(today)
function demoPeriods(date){
  return [{type:'session',id:'finals',title:'Экзаменационная неделя',from:offset(date,2),to:offset(date,8),days:[1,2,3,4,5,6],time:'',endTime:'',note:'Даты сдачи смотри в предметах.',room:''},
    {type:'practice',id:'practice',title:'Учебный проект',from:offset(date,10),to:offset(date,21),days:[1,3,5],time:'14:30',endTime:'16:00',room:'Лаборатория 3',note:'Возьми ноутбук.'}]
}
sample.periods=demoPeriods(today)
const roleNames={student:'Студент',helper:'Помощник',deputy:'Заместитель'}
const groupRole=group=>group.owner?'Староста':roleNames[group.role] || 'Студент'
const newsTypes={notice:'Объявление',homework:'Домашнее задание',test:'Контрольная',project:'Проект',material:'Материалы'}
const formats={lecture:'Лекция',practice:'Практика',lab:'Лабораторная',seminar:'Семинар',other:'Другое'}
const period=item=>item.endTime ? item.time+'–'+item.endTime : item.time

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
async function request(action,fields={},expectedVersion=group?.version) {
  let response,result
  if(navigator.onLine===false)throw new Error(t('Нет сети. Проверь подключение и повтори действие.','Offline. Reconnect and try again.'))
  // Bound reads only. An interrupted write may have committed on the server.
  const controller=['load','invite_preview'].includes(action) && typeof AbortController==='function'?new AbortController():null
  const deadline=controller?setTimeout(()=>controller.abort(),15000):null
  try {
    response=await fetch(api,{method:'POST',signal:controller?.signal,headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action,...fields,group:fields.groupId || group?.id,version:expectedVersion,initData:tg.initData})})
    result=await response.json()
  } catch {
    if(controller?.signal.aborted)throw new Error(t('Сервер долго не отвечает. Проверь интернет и нажми «Повторить».','The server is taking too long. Check your connection and tap Retry.'))
    if(!controller && action!=='load')throw new Error(t('Ответ не получен. Проверь, сохранились ли изменения, прежде чем повторять.','No response. Check whether changes were saved before trying again.'))
    throw new Error(response?'Сервис временно недоступен. Попробуй ещё раз.':'Не удалось связаться с сервером. Проверь интернет и попробуй ещё раз.')
  } finally {if(deadline!==null)clearTimeout(deadline)}
  if (!response.ok) throw Object.assign(new Error(result.error || 'Сервис временно недоступен'),{code:result.code})
  if(result && result.id===group?.id && result.uid===group?.uid && action!=='load' && result.role===group?.role && group?.servicePost)
    result.servicePost=group.servicePost
  return result
}
function action(label,handler) {
  const button=node('button',t(label))
  bindAction(button,handler)
  return button
}
function badge(text,style='') {
  const element=node('span',text)
  element.className='badge '+style
  return element
}
function icon(button,name) {
  const img=node('img','')
  img.src='./'+name+'.png'
  img.alt=''
  img.width=24
  img.height=24
  button.classList.add('icon-action')
  button.prepend(img)
  return button
}
function newsCard(item) {
  const card=node('article','')
  card.className='row news-card'+(item.urgent && recentNews(item)?' urgent-card':'')
  const badges=node('div','')
  badges.className='badges'
  badges.append(badge(newsTypes[item.type] || 'Объявление'))
  if (item.urgent && recentNews(item)) badges.append(badge('Срочно','urgent-badge'))
  if (item.subgroup) badges.append(badge(item.subgroup))
  card.append(badges,node('b',item.title))
  if (newsStamp(item)) card.append(node('small',dateLabel(item.publishedAt)))
  if (item.lessonTitle) card.append(node('small',item.lessonTitle))
  card.append(node('p',item.text))
  const event=group.items.find(event=>event.id===item.eventId)
  if (event) {
    const label=event.cancelled?'Дедлайн отменён':'Сдать · '+dateLabel(event.date)+' в '+event.time
    card.append(action(label,()=>openCalendarDay(event.date)))
  }
  if (item.type==='homework' && !event?.cancelled) {
    const done=group.personal.done.includes(item.id)
    const toggle=action(done?'✓ Выполнено · вернуть':'Отметить выполненным',async()=>{
      toggle.disabled=true
      try {
        await savePersonal('homework_done',{id:item.id,done:!done})
        if(toggle.isConnected) toggle.replaceWith(newsCard(item).lastElementChild)
        render()
      } catch { /* savePersonal already shows the error. */ }
      finally {toggle.disabled=false}
    })
    card.append(toggle)
  }
  return card
}
let activeCenter
let screenTransition
let menuPosition
function show(title,back,{drawer=false}={}) {
  screenTransition?.cancel()
  activeCenter=null
  delete el('modal').dataset.module
  if(group && !group.pending) rememberSection(title)
  const heading=el('dialogTitle')
  if(el('modal').open && el('modal').classList.contains('section-drawer') && !drawer) {
    menuPosition={scroll:el('content').scrollTop,outer:el('modal').scrollTop}
  }
  el('status').hidden=true
  el('modal').classList.remove('work-dialog','academic-screen')
  el('sectionNav').hidden=true
  el('sectionMenu').hidden=true
  const switching=heading.textContent!==title
  heading.textContent=t(title)
  el('back').hidden=!back
  el('back').onclick=back || null
  el('content').replaceChildren()
  el('modal').classList.toggle('section-drawer',drawer)
  el('modal').classList.toggle('detail-screen',!drawer && !!back)
  if (hasTelegram) bridge.back('show')
  if (!el('modal').open) el('modal').showModal()
  el('modal').scrollTop=0
  el('content').scrollTop=0
  if(switching && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    screenTransition=el('content').animate?.([{opacity:.7,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:135,easing:'ease-out'})
  }
  heading.focus({preventScroll:true})
  return el('content')
}
function moduleScreen(key,open){
  return (...args)=>{
    const content=open(...args)
    el('modal').dataset.module=key
    return content
  }
}
function academicScreen(section) {
  return (title,back,tab=section)=>{
    const content=show(title,back)
    el('modal').classList.add('academic-screen')
    content.scrollTop=0
    el('modal').dataset.section=tab
    if(['grades','attendance'].includes(section))el('modal').dataset.module=section
    el('sectionNav').hidden=false
    el('sectionMenu').hidden=false
    for (const button of el('sectionNav').children) {
      if (button.dataset.page===tab) button.setAttribute('aria-current','page')
      else button.removeAttribute('aria-current')
    }
    return content
  }
}
const enabled=key=>group?.modules?.[key]!==false
function moduleWarning(key){
  notice(key==='grades'?'Староста отключил оценки и предметы.':'Староста отключил посещаемость и опросы.')
}
function studyLinks(){
  const here=studyScreen
  const allowed=id=>enabled(id) && (!focusMode?.simple() || !group.shortcuts || group.shortcuts.includes(id))
  const links=[]
  if(allowed('tasks')) links.push(['Мои задачи','Задания и личные планы',()=>openPlanner(here)])
  if(enabled('grades') && (!focusMode?.simple() || (group.menuSections?group.menuSections.includes('subjects'):allowed('grades')))){
    links.unshift(['Предметы','Мои оценки, преподаватели и зачёты',()=>openStudy({catalog:true,back:here})])
  }
  if(allowed('grades') && group.manager)links.push(['Ведомость группы','Оценки всех студентов',()=>openStudy({active:true,back:here})])
  if(allowed('grades') && group.menuSections && !group.menuSections.includes('subjects') && focusMode?.simple())
    links.push(['Оценки','Текущий семестр',()=>openStudy({personal:true,back:here})])
  if(allowed('attendance')) links.push(['Посещаемость','Отметки и журнал',()=>openAttendance(here).list()])
  if(allowed('grades')) links.push(['Архив','Завершённые семестры',()=>openStudy({archive:true,back:here})])
  return links
}
function studyScreen(){
  const page=workScreen('Учёба',()=>el('modal').close())
  taskGroup(page,'Разделы',studyLinks())
}
el('studyTab').onclick=studyScreen
el('groupTab').onclick=()=>directoryScreen(()=>el('modal').close())
function setupNavigation() {
  const home=()=>openGuideBoard('schedule')
  const routes=[
    ['home','Главная',home],
    ['grades','Оценки',()=>openStudy({active:true,back:home})],
    ['attendance','Посещаемость',()=>openAttendance(home).list()],
    ['archive','Архив',()=>openStudy({archive:true,back:home})],
    ['profile','Профиль',()=>openProfile(home)]
  ]
  const nav=el('sectionNav')
  for (const [page,label,run] of routes) {
    const button=action(label,run)
    button.dataset.page=page
    const mark=node('span','')
    mark.className='nav-mark'
    mark.setAttribute('aria-hidden','true')
    button.prepend(mark)
    nav.append(button)
  }
}
setupNavigation()
const layoutPending=new Map()
async function syncLayout(field,value) {
  const account=accountKey()
  const key=account+':'+field
  const previous=layoutPending.get(key)
  const pending=(async()=>{
    if(previous) await previous
    if(!group || group.pending || accountKey()!==account) return
    try {
      await savePersonal('layout_set',{field,value})
    } catch {
      if(group && accountKey()===account) notice('Не удалось синхронизировать. Проверь подключение и повтори выбор.')
    }
  })()
  layoutPending.set(key,pending)
  await pending
  if(layoutPending.get(key)===pending) layoutPending.delete(key)
}
function preference(key,value) {
  if(value===undefined && group?.personal?.layout && !layoutPending.has(key) && key.startsWith(accountKey()+':')) {
    const field=key.slice(accountKey().length+1)
    const setting=group.personal.layout[field]
    if(field==='favorites' && Array.isArray(setting)) return setting.join(',')
    if(typeof setting==='boolean') return setting?'on':'off'
  }
  if (value!==undefined) {
    pageMemory.set(key,value)
    if (!demo) try {localStorage.setItem(key,value)} catch {}
  }
  if (pageMemory.has(key)) return pageMemory.get(key)
  if (!demo) try {return localStorage.getItem(key)} catch {}
  return null
}
const accountKey=()=>demo?'demo':'mp:'+group.uid+':'+group.id
const newsStamp=item=>Date.parse(item.publishedAt) || 0
let newsClock=''
const recentNews=item=>noticeCurrent(item,group.items,newsClock || localStamp(group.timeZone))
const askForTelegramMessages=bridge.ask
function renderAlerts() {
  const inbox=el('urgentInbox')
  inbox.replaceChildren()
  const read=new Set(group.personal.read)
  const urgent=visibleBoardNews().filter(item=>item.urgent && recentNews(item) && !group.personal.done.includes(item.id) && !read.has('n'+item.id+item.publishedAt))
  inbox.hidden=!urgent.length || view==='news'
  inbox.dataset.event=urgent[0]?.eventId || ''
  if (!inbox.hidden) {
    const detail=node('div','')
    detail.append(node('strong','Срочные объявления · '+urgent.length),node('p',urgent[0].title))
    if(urgent[0].eventId){
      const due=group.items.find(item=>item.id===urgent[0].eventId && !item.cancelled)
      if(due)detail.append(node('small',dateLabel(due.date)+' · '+due.time))
    }
    inbox.append(detail,action('Смотреть',()=>openGuideBoard('news')))
  }
  const tab=el('newsTab')
  tab.dataset.unread=urgent.length || ''
  tab.setAttribute('aria-label',urgent.length?'Объявления, новых срочных: '+urgent.length:'Объявления')
}
function render() {
  connectionState()
  newsClock=localStamp(group?.timeZone || deviceTimeZone)
  el('startup')?.remove()
  const date=localDate(group?.timeZone || deviceTimeZone)
  if (selected === today) selected=date
  today=date
  const filling=registrationDemo || registrationOpen && hasTelegram && !group
  focusMode?.sync(!!group && !group.pending && !registrationDemo,demo)
  const nextBlock=el('nextUp')
  const urgent=el('urgentInbox')
  if(focusMode?.current()==='pro'){
    const week=el('weekCard')
    if(urgent.nextElementSibling!==week)week.before(urgent)
    if(nextBlock.nextElementSibling!==urgent)urgent.before(nextBlock)
  }else{
    const agenda=document.querySelector('.board-content > .agenda')
    if(nextBlock.nextElementSibling!==agenda)agenda.before(nextBlock)
    if(urgent.nextElementSibling!==el('holidayStrip'))el('holidayStrip').before(urgent)
  }
  el('welcomeIntro').hidden=filling
  el('registrationBack').hidden=!filling || registrationDemo && !registration.querySelector('.registration-mode').hidden
  el('welcomeGuide').hidden=filling
  if (hasTelegram && !el('modal').open) {
    bridge.back(filling?'show':'hide')
  }
  el('leaveDemo').hidden=!demo || registrationDemo
  registration.hidden=!filling
  const unavailable=!demo && (loading || !!loadIssue)
  el('loadState').hidden=!unavailable
  el('loadMessage').textContent=loading?'Загружаем группу…':loadIssue
  el('retry').hidden=loading
  el('welcome').hidden=(!!group || unavailable) && !registrationDemo
  el('applicationClosed').hidden=!applicationClosed || demo || !!group
  el('board').hidden=!group || !!group.pending || registrationDemo
  el('pending').hidden=!group?.pending
  el('profileShortcut').hidden=!group || !!group.pending || registrationDemo
  if (group && !group.pending) setAvatar(el('profileShortcut'),group.name,demo?'':telegramPhoto)
  const showTelegram=filling && hasTelegram && !demo && !unavailable && !group
  el('telegramIdentity').hidden=!showTelegram
  if (showTelegram) {
    const account=node('span','')
    account.className='profile-avatar'
    account.setAttribute('aria-hidden','true')
    setAvatar(account,'Т',telegramPhoto)
    el('telegramIdentity').replaceChildren(account,node('span',t('Вход через Telegram','Signed in via Telegram')))
  }
  el('endRegistrationDemo').hidden=!registrationDemo
  el('registrationExample').hidden=!registrationDemo
  if(!group||registrationDemo)locale.apply()
  if (group?.pending) {
    el('withdrawRequest').hidden=demo || !group.id || group.version==null
    el('withdrawRequest').textContent=t('Отменить заявку','Withdraw request')
    pendingFlag(true)
    el('waiting').textContent=t('Группа '+group.code+'. Как только староста или зам одобрит заявку, здесь откроется расписание.',group.code+' · Your timetable will open once the leader or deputy approves your request.')
    el('info').textContent=''
    return
  }
  el('info').textContent=demo && !registrationDemo ?
    'Демогруппа · Можно менять пары и добавлять события. Обновление страницы сбросит изменения.' : ''
  if (!group || unavailable) return
  if(demo && group.noticeQueue?.some(n=>n.at<=Date.now())) {
    for(const n of group.noticeQueue.filter(n=>n.at<=Date.now())) group.news.unshift({...n,type:'notice',publishedAt:new Date().toISOString()})
    group.noticeQueue=group.noticeQueue.filter(n=>n.at>Date.now())
  }
  const editable=group.canEdit
  const setupPrompt=el('setupTimetable')
  const hasUpcoming=group.items.some(i=>i.kind==='lesson' && !i.cancelled && i.date>=today && !blocked(group,i))
  const resetActive=group.owner && (demo?group.importTrash?.until:group.scheduleReset?.until)>Date.now()
  setupPrompt.hidden=!editable || view!=='schedule' || (hasUpcoming && !resetActive)
  setupPrompt.querySelector('small').textContent=resetActive?'Загрузить новое или восстановить прежнее':'Фото, PDF, Excel или вручную'
  setupPrompt.onclick=()=>scheduleWork(()=>el('modal').close())
  const canPublish=group.manager
  const boardItems=[...visibleBoardItems(),...examEvents(group,today)]
  for (const section of ['schedule','calendar','news'])
    el(section+'Tab').setAttribute('aria-pressed',String(section===view && (section!=='schedule' || selected===today)))
  el('studyTab').hidden=!studyLinks().length
  focusMode?.paintWeek()
  el('workspace').hidden=!editable
  for(const [key,selector] of [['grades','[data-page="grades"],[data-page="archive"],#deskStudy,#deskArchive'],['attendance','[data-page="attendance"],#deskAttendance']]){
    for(const button of document.querySelectorAll(selector))button.hidden=!enabled(key)
  }
  el('daily').hidden=!group.manager
  el('items').classList.toggle('dense-agenda',view==='schedule' && preference(accountKey()+':dense')==='on')
  el('myDay').onclick=()=>openMyDay()
  el('studentCoach').onclick=()=>openCoach(()=>el('modal').close())
  el('planner').hidden=group.manager
  el('planner').onclick=()=>openPlanner()
  el('daily').onclick=()=>openDaily()
  el('examples').hidden=!demo
  el('groupDetails').hidden=preference(accountKey()+':details')==='off'
  el('workspace').parentElement.classList.toggle('compact-actions',preference(accountKey()+':compact')==='on')
  const pendingCount=canReviewApplications()?Object.keys(group.requests).length:0
  el('applicationsShortcut').hidden=!pendingCount
  el('applicationsShortcut').textContent='Заявки · '+pendingCount
  group.personal ??= {read:[],tasks:[],done:[]}
  renderAlerts()
  paintFastBar()
  el('add').hidden=view==='news' ? !canPublish : !editable
  el('add').textContent={schedule:'＋ Добавить пару',calendar:'＋ Событие',news:'＋ Объявление'}[view]
  el('holidayStrip').hidden=true
  el('weekCard').hidden=view==='news'
  el('upcoming').hidden=view!=='calendar'
  el('monthAgenda').hidden=view==='news'
  el('holidays').hidden=view!=='calendar'
  el('edits').hidden=view!=='schedule'
  const changes=editList().filter(r=>r.active && r.mine && !r.seen)
  const unreadEdits=changes.length
  const alert=el('changeAlert')
  alert.hidden=!unreadEdits || view!=='schedule' || selected!==today
  if(!alert.hidden){
    const entry=changes.find(r=>r.after.date===today || r.before.date===today) || changes[0]
    const {before,after}=entry
    const room=after.room!==before.room && after.room?[before.room,after.room].filter(Boolean).join(' → '):after.room
    alert.replaceChildren(node('strong',(after.cancelled?'Отмена':'Замена')+' · '+after.title),
      node('span',[dateLabel(after.date),period(after),room].filter(Boolean).join(' · ')))
    if(unreadEdits>1) alert.append(node('small','Все замены · '+unreadEdits+' ›'))
    alert.onclick=()=>unreadEdits>1?showEdits():editDetail(entry,showEdits)
  }
  el('edits').textContent=!alert.hidden?'История замен':unreadEdits?'Замены · '+unreadEdits:'Замены'
  el('edits').classList.toggle('primary',!!unreadEdits && alert.hidden)
  el('scheduleTools').hidden=view!=='schedule' || !editable
  el('group').textContent=group.code+' · '+groupRole(group)
  el('board').classList.toggle('demo-board',demo)
  paintServicePost()
  el('groupDetails').textContent=[group.institution,group.subgroup].filter(Boolean).join(' · ')
  renderNextUp()
  if (view==='news') {
    el('heading').textContent='Объявления'
    const list=el('items')
    list.replaceChildren()
    const all=visibleBoardNews()
    const old=all.filter(item=>!recentNews(item))
    const tabs=node('div','')
    tabs.className='news-switch'
    for (const [label,archive] of [['Последние',false],['Архив ('+old.length+')',true]]) {
      const button=action(label,()=>{newsArchived=archive;render()})
      button.setAttribute('aria-pressed',String(newsArchived===archive))
      tabs.append(button)
    }
    const news=newsArchived?old:all.filter(recentNews).sort((a,b)=>Number(!!b.urgent)-Number(!!a.urgent))
    list.append(tabs)
    if (!news.length) list.append(node('p',newsArchived?'В архиве пока ничего нет.':'Актуальных объявлений нет.'))
    for (const item of news) list.append(newsCard(item))
    if (!newsArchived && news.length) {
      rememberRead(news.map(n=>'n'+n.id+n.publishedAt))
      renderAlerts()
    }
    return
  }
  const month=new Date(selected).toLocaleString(t('ru','en'),{month:'long',timeZone:'UTC'})
  el('month').textContent=month[0].toUpperCase()+month.slice(1)+' '+selected.slice(0,4)
  el('today').disabled=selected===today
  el('week').replaceChildren()
  let activeDay
  const weekStart=monday(selected)
  const byDay=new Map()
  for(const item of boardItems) {
    if(view==='calendar' && item.kind!=='event')continue
    if(!byDay.has(item.date))byDay.set(item.date,[])
    byDay.get(item.date).push(item)
  }
  weekdays.forEach((day,index)=>{
    const date=offset(weekStart,index)
    const button=action(t(day,['Mo','Tu','We','Th','Fr','Sa','Su'][index]),()=>{
      selected=date
      render()
      el('week').children[index].focus({preventScroll:true})
    })
    button.append(node('b',Number(date.slice(8))))
    const dot=node('em','')
    const entries=byDay.get(date) || []
    dot.style.opacity=entries.length?1:0
    const exams=entries.filter(item=>item.exam)
    if (exams.length) {
      dot.className=exams.some(e=>e.exam==='examDate')?'exam-dot':'retake-dot'
      button.setAttribute('aria-label',dateLabel(date)+' · '+exams.map(e=>e.title).join(', '))
    }
    button.append(dot)
    button.classList.toggle('selected',selected===date)
    if (selected===date) activeDay=button
    button.setAttribute('aria-pressed',String(selected===date))
    const holidays=datesOn(group,date)
    if(periodsOn(group,date).length) dot.style.opacity=1
    if(holidays.length) {
      button.dataset.holiday=holidays.some(h=>h.off)?'off':'study'
      dot.style.opacity=1
    }
    button.setAttribute('aria-label',[fullDay.format(new Date(date)),...exams.map(e=>e.title),...holidays.map(h=>h.title)].join(' · '))
    if (today===date) {
      button.classList.add('current-day')
      button.setAttribute('aria-current','date')
    }
    el('week').append(button)
  })
  if (activeDay && el('week').scrollWidth>el('week').clientWidth) {
    const week=el('week')
    const bounds=week.getBoundingClientRect()
    const day=activeDay.getBoundingClientRect()
    if (day.left<bounds.left) week.scrollLeft+=day.left-bounds.left-2
    if (day.right>bounds.right) week.scrollLeft+=day.right-bounds.right+2
  }
  el('heading').textContent=selected===today ? 'Сегодня, '+dateLabel(selected) : dateLabel(selected)
  const list=el('items')
  list.replaceChildren()
  const nextLessonId=selected===today ? el('nextUpItems').querySelector('[data-next-up=lesson]')?.dataset.lessonId : null
  const items=(byDay.get(selected) || [])
    .sort((a,b)=>a.time.localeCompare(b.time))
  const special=datesOn(group,selected)
  const holidayStrip=el('holidayStrip')
  holidayStrip.replaceChildren()
  const periods=periodsOn(group,selected)
  holidayStrip.hidden=!special.length && !periods.length
  for(const period of periods){
    const row=action('',openMonthAgenda)
    row.className='holiday-row'
    row.append(node('strong',periodLabel(period)),node('span',[period.time && period.time+'–'+period.endTime,period.room].filter(Boolean).join(' · ')))
    if(period.note) row.append(node('p',period.note))
    holidayStrip.append(row)
  }
  const resting=special.some(r=>r.off)
  for(const entry of special) {
    const details=()=>{
      const page=show(entry.title,()=>el('modal').close())
      const detail=node('article','')
      detail.className='holiday-row'
      detail.append(node('strong',entry.off?'День без пар':resting?'День отдыха':'По расписанию'),
        node('span',entry.from===entry.to?dateLabel(selected):dateLabel(entry.from)+' — '+dateLabel(entry.to)))
      decorateHoliday(detail,entry)
      const wish=selected===today && (entry.annual || entry.from===today) && holidayScene(entry).wish
      if(wish)detail.append(node('p',wish))
      if(entry.note)detail.append(node('p',entry.note))
      page.append(detail,action(group.owner?'Настроить праздники':'Все праздники',()=>holidaySettings(details)))
    }
    const card=action('',details)
    card.className='holiday-row'
    card.dataset.state=entry.off?'rest':'study'
    card.append(node('small',entry.off?'День без пар':resting?'Праздник в день отдыха':'Обычное расписание'),node('strong',entry.title))
    if(entry.from!==entry.to) card.append(node('span',dateLabel(entry.from)+' — '+dateLabel(entry.to)))
    if(entry.note) card.append(node('p',entry.note))
    card.append(node('span','Подробнее ›'))
    holidayStrip.append(card)
  }
  if (view==='calendar' && !items.length && !special.length && !periods.length) list.append(node('p','На этот день нет событий.'))
  if (view==='schedule') {
    const state=freeDayState({date:selected,today,items,hasSchedule:boardItems.some(item=>item.kind==='lesson')})
    if (state && !periods.length && !special.some(h=>h.off)) list.append(freeDayCard(state))
  }
  const rhythm=dayRhythm(group,items)
  for (const item of items) {
    const slot=rhythm.get(item)
    for(const pause of slot?.breaks || []) {
      const strip=node('div','')
      strip.className='study-break'+(pause.meal?' meal':'')
      const scene=node('span','')
      scene.setAttribute('aria-hidden','true')
      scene.className=pause.meal?'lunch-plate':'open-window'
      if(!pause.meal) scene.append(node('i',''))
      const copy=node('div','')
      copy.append(node('strong',pause.title+' · '+pause.minutes+' мин'),node('small',pause.start+'–'+pause.end))
      const clock=newsClock.slice(-5)
      if(selected===today && clock>=pause.start && clock<pause.end) {
        const mins=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
        copy.append(node('small','Осталось '+(mins(pause.end)-mins(clock))+' мин'))
      }
      strip.append(scene,copy)
      list.append(strip)
    }
    const row=node('button','')
    row.className='row '+(item.cancelled?'cancelled':item.kind)
    if (item.kind==='lesson' && item.id===nextLessonId) row.classList.add('next-lesson')
    const details=node('span','')
    const note=[item.cancelled?'Отменено':item.room || (item.kind==='lesson'?'Аудитория уточняется':''),item.subgroup].filter(Boolean).join(' · ')
    if(slot?.label) {
      const caption=node('small',slot.label)
      caption.className='slot-caption'
      details.append(caption)
    }
    const linked=item.kind==='lesson'?linkedNews(item).filter(recentNews):[]
    if (item.format || linked.length || item.newsType || item.urgent) {
      const tags=node('div','')
      tags.className='badges'
      if (item.format) tags.append(badge(formats[item.format]))
      if (item.newsType) tags.append(badge(newsTypes[item.newsType]))
      if (linked.length) tags.append(badge(linked.some(news=>news.type==='homework')?'Домашнее задание':'Задания'))
      if ((item.urgent && !item.cancelled && item.date+' '+item.time>newsClock) || linked.some(news=>news.urgent)) tags.append(badge('Срочно','urgent-badge'))
      details.append(tags)
    }
    details.append(node('b',item.title),node('small',note))
    if (item.description) details.append(node('small',item.description))
    if (linked.length) {
      const task=linked.find(news=>news.urgent) || linked[0]
      const deadline=group.items.find(event=>event.id===task.eventId && !event.cancelled)
      const preview=node('small',task.title+(deadline?' · сдать '+dateLabel(deadline.date)+' в '+deadline.time:'')+
        (linked.length>1?' · ещё '+(linked.length-1):''))
      preview.className='task-preview'
      details.append(preview)
    }
    const times=node('div','')
    times.className='lesson-times'
    const start=node('time',item.exam?'День':item.time)
    start.dateTime=item.time
    times.append(start)
    if (item.endTime) {
      const end=node('time',item.endTime)
      end.dateTime=item.endTime
      times.append(end)
    }
    const arrow=node('span','›')
    arrow.className='row-arrow'
    arrow.setAttribute('aria-hidden','true')
    row.append(times,details,arrow)
    if (item.exam) row.classList.add(item.exam)
    row.onclick=()=>item.exam?openStudy({courseTitle:item.course,back:()=>openCalendarDay(item.date)}):openScheduleItem(item)
    list.append(row)
  }
}
function visibleBoardItems() {
  return group.items.filter(item=>!blocked(group,item) && (!demo || group.canEdit || !item.subgroup || item.subgroup===group.subgroup))
}
function visibleBoardNews() {
  const news=group.news || []
  return !demo || group.manager ? news : news.filter(item=>!item.subgroup || item.subgroup===group.subgroup)
}
function linkedNews(item) {
  const field=item.kind==='event'?'eventId':'lessonId'
  const due=new Set(linkedDeadlines(group,item).map(i=>i.id))
  return visibleBoardNews().filter(news=>news[field]===item.id || due.has(news.eventId))
}
function openScheduleItem(item) {
  itemDetails(item,linkedNews(item),group.canEdit,group.manager)
}
function renderNextUp() {
  const section=el('nextUp')
  const later=el('laterEvent')
  if(later)later.hidden=true
  if (!group || group.pending || view!=='schedule' || selected!==today) {
    section.hidden=true
    return
  }
  const exams=enabled('grades')?examEvents(group,today):[]
  const {lesson,inProgress,deadline}=nextUp([...visibleBoardItems(),...exams],visibleBoardNews(),{
    done:group.personal.done,bellEnds:group.bellEnds,
    timeZone:group.timeZone || deviceTimeZone,subgroup:group.subgroup})
  const cards=el('nextUpItems')
  const timing=lessonTiming(lesson,group.timeZone || deviceTimeZone)
  const merged=deadline?.id && !el('urgentInbox').hidden && el('urgentInbox').dataset.event===deadline.id
  const compact=!!(focusMode?.simple() && later)
  const showDeadline=!!deadline && !merged && preference(accountKey()+':events')!=='off'
  const showLesson=!!lesson && preference(accountKey()+':timing')!=='off'
  const plan=showLesson && timing && !inProgress?myPlan():null
  const pause=plan?.pause
  if(later)later.hidden=!compact || !showDeadline
  const cue=!inProgress && !pause && preference(accountKey()+':timing')!=='off'
    ?dayCue({...group,news:visibleBoardNews()},group.personal,group.subgroup):null
  section.hidden=!cue && !showLesson && (!showDeadline || compact)
  const key=JSON.stringify([accountKey(),today,lesson,inProgress,deadline,timing,showDeadline,showLesson,compact,pause,cue,plan?.time])
  if (key===nextUpKey) return
  nextUpKey=key
  later?.replaceChildren()
  const focused=document.activeElement?.dataset.nextUp
  cards.replaceChildren()
  if(cue){
    const prepare=cue.kind==='prepare'
    const back=()=>el('modal').close()
    const shortcut=action('',()=>prepare?prepareTomorrow(back):travelSettings(back))
    shortcut.className='day-cue'
    shortcut.dataset.nextUp=cue.kind
    shortcut.append(symbol(prepare?'tasks':'schedule'),node('strong',prepare?t('На завтра','Tomorrow'):t('Дорога','Commute')),node('span',cueText(cue,t('ru','en')==='en')),node('b','›'))
    cards.append(shortcut)
    if(focused===cue.kind)shortcut.focus({preventScroll:true})
  }
  if(pause){
    const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3,5))
    const button=action('',()=>breakPlan(()=>el('modal').close()))
    button.id='liveBreak'
    button.dataset.nextUp='pause'
    button.append(node('strong',pause.title+' · ещё '+(minutes(pause.end)-minutes(plan.time))+' мин'),node('span','Что успеть до '+pause.end+' ›'))
    cards.append(button)
    if(focused==='pause')button.focus({preventScroll:true})
  }
  for (const [kind,item,label] of [['lesson',lesson,inProgress?'Пара идёт':'Следующая пара'],
    ['deadline',deadline,deadline?.newsType || deadline?.room==='Срок сдачи'?'Ближайший дедлайн':'Ближайшее событие']]) {
    if (kind==='lesson'?!showLesson:!showDeadline) continue
    const day=item.date===today?'Сегодня':item.date===offset(today,1)?'Завтра':dateLabel(item.date)
    const button=action('',()=>item.exam?openStudy({courseTitle:item.course,back:()=>el('modal').close()}):openScheduleItem(item))
    button.className='next-up-card '+kind
    button.dataset.nextUp=kind
    if (kind==='lesson') button.dataset.lessonId=item.id
    const title=node('b',item.title)
    const tag=node('span',label)
    tag.className='next-up-label'
    if (kind==='lesson' && timing) {
      tag.textContent=timing.label
      if (timing.percent!==undefined) {
        const bar=node('span','')
        bar.className='lesson-progress'
        bar.setAttribute('aria-hidden','true')
        const fill=node('span','')
        fill.style.width=timing.percent+'%'
        bar.append(fill)
        button.append(bar)
      }
    }
    if (kind==='deadline' && item.urgent) tag.append(node('span',' · Срочно'))
    const room=kind==='lesson'?item.room || 'Аудитория уточняется':''
    const meta=node('small',[day,period(item)].filter(Boolean).join(' · '))
    const place=[room,item.subgroup].filter(Boolean).join(' · ')
    if(place)meta.append(node('span',place))
    if(item.teacher)meta.append(node('span',item.teacher))
    if(kind==='lesson'){
      const image=document.createElement('img')
      image.alt=''
      image.className='class-photo'
      image.onerror=()=>image.remove()
      image.src='./auditorium.jpg'
      button.append(image)
    }
    const arrow=node('span','›')
    arrow.className='next-up-arrow'
    arrow.setAttribute('aria-hidden','true')
    button.append(tag,title,meta,arrow)
    if(compact && later && kind==='deadline')later.append(button)
    else cards.append(button)
    if (focused===kind) button.focus({preventScroll:true})
  }
}
function refreshNextUp() {
  if (document.hidden || el('board').hidden) return
  const date=localDate(group.timeZone || deviceTimeZone)
  if (date!==today && !el('modal').open) render()
  else renderNextUp()
}
function freeDayCard(state) {
  const card=node('section','')
  card.className='free-day'
  const words=node('div','')
  words.append(node('h3',state.title))
  if (state.detail) words.append(node('p',state.detail))
  card.append(words)
  if (state.picture && preference(accountKey()+':lite')!=='on') {
    const photo=node('img','')
    photo.alt=''
    photo.width=640
    photo.height=426
    photo.loading='lazy'
    photo.decoding='async'
    photo.onerror=()=>{photo.remove();card.classList.remove('has-photo')}
    photo.src=state.picture==='weekend'?'./mp-weekend.jpg':'./free-day-'+state.picture+'-v2.jpg'
    card.classList.add('has-photo')
    card.append(photo)
  }
  return card
}
function itemDetails(item,linked,editable,canPublish,returnTo=()=>el('modal').close()) {
  const content=show(item.title,returnTo)
  const back=()=>itemDetails(item,linked,editable,canPublish,returnTo)
  const lesson=item.kind==='lesson'
  const controls=lesson?node('div',''):content
  if(lesson){
    const header=node('section','')
    header.className='lesson-brief'
    header.append(node('small',[dateLabel(item.date),formats[item.format],item.subgroup].filter(Boolean).join(' · ')),
      node('strong',period(item)),node('b',item.room || 'Аудитория уточняется'))
    if(item.teacher)header.append(node('span',item.teacher))
    if(item.cancelled)header.prepend(node('strong','Пара отменена'))
    content.append(header)
    controls.className='pair-buttons'
  }else content.append(node('p',dateLabel(item.date)+' · '+period(item)),
    node('small',[formats[item.format],item.room,item.teacher,item.subgroup,item.cancelled && 'Отменено'].filter(Boolean).join(' · ')))
  if (item.description) content.append(node('p',item.description))
  if(item.kind==='lesson') {
    const saved=group.personal.notes?.find(n=>n.subject===item.title)
    const note=action(saved?'Моя заметка · изменить':'＋ Моя заметка',()=>subjectNotes(back,item.title))
    if(saved) note.append(node('small',saved.note))
    if(saved)note.className='wide'
    controls.append(note)
  }
  if (editable && item.kind==='lesson') {
    const quick=action(item.cancelled?'Восстановить пару':'Быстрая замена или отмена',()=>quickLessonChange(item,back))
    quick.className='primary wide'
    controls.prepend(quick)
  }
  if (editable && (item.newsType!=='homework' || group.manager)) controls.append(action('Изменить запись',()=>editor(item,back)))
  if (item.kind==='lesson' && canPublish) controls.append(action('Добавить задание',
    ()=>newsEditor(item,back)))
  if (enabled('attendance') && item.kind==='lesson' && (group.manager || !item.subgroup || item.subgroup===group.subgroup))
    controls.append(action('Посещаемость',()=>openAttendance().pair(item,back)))
  if(lesson)content.append(controls)
  for (const news of linked) content.append(newsCard(news))
}
function homeworkOptions(form,item,read){
  const events=linkedDeadlines(group,item)
  if(!events.length)return ()=>undefined
  const panel=node('section','')
  panel.className='due-options'
  form.querySelector('button.primary').before(panel)
  let mode=''
  function refresh(){
    const next=read()
    const state=next?deadlineMode(group,item,next):''
    if(state===mode){
      for(const select of panel.querySelectorAll('select'))select.updateHint()
      return
    }
    mode=state
    panel.hidden=!mode
    panel.replaceChildren(node('strong','Сдача к этой паре · '+events.length))
    if(!group.manager){
      panel.append(node('small','Сроки останутся прежними. Изменить их может староста или заместитель.'))
      return
    }
    for(const entry of events){
      const label=node('label',entry.title)
      const select=node('select','')
      select.dataset.event=entry.id
      select.add(new Option('Оставить · '+dateLabel(entry.date)+' в '+entry.time,'keep'))
      if(mode==='move')select.add(new Option('Перенести вместе с парой','move'))
      select.add(new Option('Отменить срок и напоминание','cancel'))
      const hint=node('small','')
      select.updateHint=()=>{
        const target=read()
        hint.textContent=select.value==='move' && target?'Новый срок · '+dateLabel(target.date)+' в '+target.time:
          select.value==='cancel'?'Задание останется в архиве. Напоминание не придёт.':'Срок останется прежним и больше не будет связан с парой.'
      }
      select.updateHint()
      label.append(select,hint)
      panel.append(label)
    }
  }
  panel.hidden=true
  form.addEventListener('input',refresh)
  form.addEventListener('change',refresh)
  refresh()
  return ()=>{
    refresh()
    if(mode && group.manager)return Object.fromEntries([...panel.querySelectorAll('select')].map(e=>[e.dataset.event,e.value]))
  }
}
function quickLessonChange(item,back,onSaved=openScheduleItem) {
  const content=show('Замена пары',back)
  const previous={...item}
  const version=group.version
  const groupId=group.id
  const isDemo=demo
  const title=node('p',item.title)
  title.className='quick-lesson-title'
  const form=node('form','')
  form.className='quick-lesson-form'
  form.innerHTML='<label>Что изменить<select name="mode"></select></label>'+
    '<div class="quick-lesson-fields"><label>Предмет<input name="subject" maxlength="80"></label><label>Дата<input name="date" type="date"></label>'+
    '<div class="time-fields"><label>Начало<input name="time" type="time"></label>'+
    '<label>Окончание<input name="endTime" type="time"></label></div>'+
    '<label>Аудитория<input name="room" maxlength="100"></label><label>Преподаватель<input name="teacher" maxlength="80"></label></div>'+
    '<div class="quick-lesson-preview"><div><strong>Было</strong><p data-preview="before"></p></div>'+
    '<div><strong>Станет</strong><p data-preview="after"></p></div></div>'+
    '<label class="attendance-opt-in"><input name="notify" type="checkbox" checked> Сообщить подписанным студентам в личку</label>'+
    '<small class="form-note" data-hint></small><button class="primary">Сохранить</button>'+
    '<small class="profile-error" role="status"></small>'
  const fields=form.elements
  const dateFields=form.querySelector('.quick-lesson-fields')
  const save=form.querySelector('button')
  const status=form.querySelector('[role=status]')
  fields.mode.add(new Option(item.cancelled?'Восстановить пару':'Изменить пару',item.cancelled?'restore':'move'))
  fields.mode.add(new Option(item.cancelled?'Перенести и восстановить':'Отменить пару',item.cancelled?'move':'cancel'))
  for (const key of ['date','time','endTime','room','teacher']) fields[key].value=item[key] || ''
  fields.subject.value=item.title
  const describe=lesson=>[lesson.title,dateLabel(lesson.date),period(lesson),lesson.room || 'Аудитория не указана',lesson.teacher,lesson.cancelled?'Отменена':'']
    .filter(Boolean).join(' · ')
  const draft=()=>prepareLessonChange(previous,{title:fields.subject.value,mode:fields.mode.value,date:fields.date.value,
    time:fields.time.value,endTime:fields.endTime.value,room:fields.room.value,teacher:fields.teacher.value,notify:fields.notify.checked})
  const choices=homeworkOptions(form,item,()=>draft().next)
  form.querySelector('[data-preview=before]').textContent=describe(previous)
  function preview() {
    const {next,error}=draft()
    dateFields.hidden=fields.mode.value!=='move'
    form.querySelector('[data-preview=after]').textContent=next?describe(next):error
    form.querySelector('[data-hint]').textContent=isDemo?'В демо сообщение не отправляется.':
      next && (previous.date!==next.date || previous.time!==next.time || previous.endTime!==next.endTime || next.cancelled)?
        'Если на эту пару открыт опрос, он закроется.':''
    const clashes=next?lessonClashes(group.items,next):[]
    status.textContent=clashes.length?'Проверь совпадения · '+clashes.map(c=>c.text).join(' · '):''
    save.disabled=!next || clashes.some(c=>c.time)
  }
  form.oninput=()=>{
    status.textContent=''
    preview()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const {next}=draft()
    if (!next || save.disabled) return
    save.disabled=true
    const controls=form.querySelectorAll('input,select')
    controls.forEach(control=>control.disabled=true)
    status.textContent=''
    try {
      if (!next.cancelled && blocked(group,next)) throw new Error('В этот день нет занятий. Выбери другую дату.')
      if (isDemo) {
        if (hasConflict(group.items,next)) throw new Error('В это время уже есть другая пара.')
        const index=group.items.findIndex(entry=>entry.id===next.id)
        if (index<0) throw new Error('Эта пара больше не найдена.')
        protectJournal(group,previous,next)
        const {notify,...updated}=next
        syncDeadlines(group,previous,updated,choices(),group.manager)
        group.items[index]=updated
        const history=demoHistoryData()
        recordEdit(history,previous,updated,group.uid)
        group.receipts=history.receipts
        demoLog("save")
        if (next.cancelled || previous.date!==next.date || previous.time!==next.time || previous.endTime!==next.endTime) {
          const record=group.demoAttendance?.[next.id]
          if (record) record.open=false
        }
      } else {
        const saved=await request('save',{...next,deadlineChoices:choices()},version)
        if (demo || group?.id!==groupId || saved.version<group.version) return
        group=saved
      }
      selected=next.date
      render()
      if (form.isConnected && el('modal').open) {
        const updated=group.items.find(entry=>entry.id===next.id)
        if (updated) onSaved(updated)
        const label=next.cancelled?'Пара отменена':previous.cancelled?'Пара восстановлена':'Замена сохранена'
        notice(deliveryStatus(label,isDemo?null:group.delivery))
      }
    } catch (error) {
      preview()
      status.textContent=error.message
      if(/изменил|обновит/i.test(error.message)){
        save.disabled=true
        form.oninput=null
        status.after(action('Проверить расписание',()=>group.manager?openDaily():el('modal').close()))
      }
    }
    finally {
      controls.forEach(control=>control.disabled=false)
    }
  }
  content.append(title,form)
  preview()
}
function openMonthAgenda(){
  const current=group
  monthScreen({show,node,action,week:(date,back)=>weekReview((Date.parse(monday(date))-Date.parse(monday(today)))/604800000,back),group:current,items:[...visibleBoardItems(),...examEvents(group,today)],selected,today,
    close:()=>el('modal').close(),open:date=>{selected=date;view='schedule';el('modal').close();render()},
    save:async periods=>{
      if(group!==current) throw new Error('Группа обновилась. Открой календарь заново.')
      if(demo) current.periods=periods
      else Object.assign(current,await request('periods_set',{periods},current.version))
      render()
    }})
}
el('monthAgenda').onclick=openMonthAgenda
function openCalendarDay(date) {
  if (el('modal').open) el('modal').close()
  view='calendar'
  selected=date
  render()
}

el('upcoming').onclick=()=>{
  const content=show('Ближайшие события')
  const limit=offset(today,30)
  const events=[...visibleBoardItems(),...examEvents(group,today)].filter(item=>item.kind==='event' && !item.cancelled &&
    item.date>=today && item.date<=limit).sort((a,b)=>
      (a.date+a.time).localeCompare(b.date+b.time))
  for(const entry of nextHolidays(group,today).filter(r=>r.date<=limit))
    events.push({date:entry.date,title:entry.title,room:entry.off?'Без пар':'По расписанию',time:''})
  events.sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
  if (!events.length) content.append(node('p','На ближайшие 30 дней событий пока нет.'))
  for (const item of events) {
    const button=action(dateLabel(item.date)+' · '+(item.time || item.room)+' · '+item.title,()=>openCalendarDay(item.date))
    button.className='upcoming-event'
    content.append(button)
  }
}
const temporaryDrafts=new Map()
function attachDraft(form,kind,names,restored=()=>{},base) {
  const key=accountKey()+':draft:'+kind
  const memory=demo
  function read(){
    try {return JSON.parse(memory?temporaryDrafts.get(key):sessionStorage.getItem(key))} catch {return null}
  }
  function clear(){
    temporaryDrafts.delete(key)
    if(!memory) try {sessionStorage.removeItem(key)} catch {}
  }
  const saved=read()
  const box=node('div','')
  box.className='resume-draft'
  const controls=names.map(name=>form.elements.namedItem(name)).filter(Boolean)
  const values=()=>Object.fromEntries(controls.map(input=>[input.name,input.value]))
  const start=JSON.stringify(values())
  function remember(){
    if(box.isConnected) return
    const fields=values()
    if(JSON.stringify(fields)===start) return clear()
    const value=JSON.stringify({fields,at:Date.now(),base})
    if(memory) temporaryDrafts.set(key,value)
    else try {sessionStorage.setItem(key,value)} catch {}
  }
  if(draftMatches(saved,base)) {
    const tools=form.previousElementSibling?.classList.contains('work-grid')?form.previousElementSibling:null
    if(tools) tools.hidden=true
    const resume=action('Продолжить',()=>{
      const target=form.elements.namedItem('subgroup')
      if(target && saved.fields.subgroup && ![...target.options].some(o=>o.value===saved.fields.subgroup)) {
        notice('Подгруппа недоступна. Проверь состав группы перед восстановлением.')
        return
      }
      for(const field of controls) {
        const value=saved.fields[field.name]
        if(typeof value==='string' && (field.tagName!=='SELECT' || [...field.options].some(o=>o.value===value))) field.value=value
      }
      if(tools) tools.hidden=false
      restored()
      box.remove()
      remember()
    })
    const discard=action('Удалить черновик',()=>{if(tools) tools.hidden=false;clear();box.remove();remember()})
    resume.type=discard.type='button'
    const caption=saved.fields.title?.trim() || 'Без названия'
    box.append(node('strong','Черновик · '+caption),node('small','Заполненные поля можно восстановить в этой вкладке.'),resume,discard)
    form.prepend(box)
  } else clear()
  form.addEventListener('input',remember)
  form.addEventListener('change',remember)
  return clear
}
function schedulePreview(form,id){
  const f=form.elements
  const skipped=new Set()
  const exceptions=document.createElement('input')
  exceptions.type='hidden'
  exceptions.name='skippedDates'
  form.append(exceptions)
  const panel=node('section','')
  panel.className='series-preview'
  const summary=node('strong','')
  summary.setAttribute('role','status')
  const rows=node('div','')
  panel.append(summary,rows)
  form.querySelector('button.primary').before(panel)
  function inspect(){
    const body={...Object.fromEntries(new FormData(form)),id,cancelled:f.cancelled.checked,weekOne:group.weekOne}
    const dates=scheduledDates(body)
    const entries=dates.map(date=>{
      const entry={...body,date}
      const problem=entry.cancelled?'':blocked(group,entry)?'Выходной':
        hasConflict(group.items,entry)?'Уже есть пара':''
      return {date,problem}
    })
    for(const date of skipped) if(!dates.includes(date)) skipped.delete(date)
    return entries
  }
  function update(){
    rows.replaceChildren()
    try {
      const entries=inspect()
      const series=entries.length>1
      panel.hidden=!series && !entries[0].problem && !f.repeat?.value
      const refresh=()=>{
        exceptions.value=[...skipped].join(',')
        const active=entries.filter(row=>!skipped.has(row.date))
        const problems=active.filter(row=>row.problem)
        summary.textContent=problems.length?'Проверь даты · '+problems.length:
          active.length?'Записей к сохранению · '+active.length:'Выбери хотя бы одну дату'
        panel.classList.toggle('has-error',!!problems.length || !active.length)
      }
      refresh()
      if(panel.hidden)return
      if(series)rows.append(node('small','Сними галочки с дат, которые нужно пропустить.'))
      for(const {date,problem} of entries){
        const row=node('label','')
        if(series){
          const check=document.createElement('input')
          check.type='checkbox'
          check.checked=!skipped.has(date)
          check.onchange=()=>{if(check.checked)skipped.delete(date);else skipped.add(date);refresh()}
          row.append(check)
        }
        row.append(node('span',dateLabel(date)))
        if(problem)row.append(node('b',problem))
        rows.append(row)
      }
    }catch(error){
      panel.hidden=false
      panel.classList.add('has-error')
      summary.textContent=error.message
    }
  }
  form.addEventListener('input',event=>{
    if(panel.contains(event.target))return
    if(['date','dates','repeat','until'].includes(event.target.name)){skipped.clear();exceptions.value=''}
    if(['date','dates','repeat','until','kind','time','endTime','subgroup','cancelled'].includes(event.target.name))update()
  })
  update()
  return {update,restore(){
    for(const date of exceptions.value.split(',').filter(Boolean))skipped.add(date)
    update()
  },apply(value){
    delete value.skippedDates
    const entries=inspect()
    value.exclude=[...skipped]
    const dates=scheduledDates({...value,weekOne:group.weekOne})
    const conflict=entries.find(row=>row.problem && dates.includes(row.date))
    if(conflict)throw new Error(dateLabel(conflict.date)+' · '+conflict.problem)
    return dates
  }}
}
function editor(item={},back,onSaved) {
  const content=workScreen(item.id?'Изменить запись':view==='calendar'?'Новое событие':'Новая пара',back || (()=>el('modal').close()))
  content.innerHTML='<form><p class="form-note">Поля со звёздочкой обязательны.</p><label>Тип записи<select name="kind"><option value="lesson">Пара</option><option value="event">Событие</option></select></label><label>Название *<input name="title" maxlength="80" required></label><label>Дата *<input type="date" name="date" required></label><div class="time-fields"><label>Начало *<input type="time" name="time" required></label><label><span id="end-label">Окончание *</span><input type="time" name="endTime"></label></div><details><summary>Дополнительно</summary><label>Аудитория или место<input name="room" maxlength="100"></label><label>Описание<textarea name="description" maxlength="1000" placeholder="Например, что взять с собой"></textarea></label><div id="lesson-fields"><label>Формат<select name="format"><option value="">Не указан</option><option value="lecture">Лекция</option><option value="practice">Практика</option><option value="lab">Лабораторная</option><option value="seminar">Семинар</option><option value="other">Другое</option></select></label><label>Преподаватель<input name="teacher" maxlength="80"></label></div></details><label><span><input name="cancelled" type="checkbox"> Отменено</span></label><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  form.className='lesson-editor'
  if(item.id)form.dataset.editing=item.id
  const fields=form.elements
  form.querySelector('details').before(fields.room.closest('label'))
  form.querySelector('summary').textContent='Преподаватель, формат и описание'
  const options=node('datalist','')
  options.id='subject-options'
  const names=new Set([...(enabled('grades')?group.subjects || []:[]),...group.items.filter(i=>i.kind==='lesson')].map(i=>courseName(group,i.title)))
  for (const name of names) options.append(new Option(name,name))
  form.append(options)
  const manual=new Set()
  for (const key of ['teacher','room']) fields[key].oninput=()=>manual.add(key)
  function suggest() {
    if (item.id) return
    const course=fields.kind.value==='lesson' && classDefaults(group,fields.title.value,fields.subgroup?.value,fields.format.value)
    for (const key of ['teacher','room']) if (!manual.has(key)) fields[key].value=course?.[key] || ''
  }
  fields.title.addEventListener('input',suggest)
  const defaults={date:selected,time:'08:30',kind:view==='calendar'?'event':'lesson'}
  for (const key of ['date','time','title','room','kind','endTime','teacher','description','format'])
    form.elements[key].value=item[key] ?? defaults[key] ?? ''
  function updateFields() {
    const lesson=form.elements.kind.value==='lesson'
    fields.title.placeholder=lesson?'Например, линейная алгебра':'Например, встреча группы'
    if (lesson) fields.title.setAttribute('list',options.id)
    else fields.title.removeAttribute('list')
    form.querySelector('summary').textContent=lesson?'Преподаватель, формат и описание':'Описание события'
    suggest()
    form.elements.endTime.required=lesson
    content.querySelector('#end-label').textContent=lesson?'Окончание *':'Окончание'
    content.querySelector('#lesson-fields').hidden=!lesson
    form.elements.teacher.disabled=form.elements.format.disabled=!lesson
  }
  form.elements.kind.onchange=updateFields
  choiceBar(form.elements.kind,'Тип записи')
  form.querySelector('.form-note').remove()
  updateFields()
  form.elements.cancelled.checked=!!item.cancelled
  fields.cancelled.closest('label').hidden=!item.id
  {
    const submit=form.querySelector('button.primary')
    const options=node('select','')
    options.name='subgroup'
    options.add(new Option('Вся группа',''))
    for (const name of group.subgroups || []) options.add(new Option(name,name))
    options.value=item.subgroup || ''
    options.onchange=fields.format.onchange=suggest
    const label=node('label','Подгруппа')
    label.append(options)
    label.hidden=options.length===1 && !item.subgroup
    submit.before(label)
    if (group.bells?.length) {
      const slots=node('select','')
      slots.add(new Option('Выбрать звонок…',''))
      group.bells.forEach(time=>slots.add(new Option(bellLabel(group.bells,group.secondShift,time)+' · '+time+(group.bellEnds?.[time]?'–'+group.bellEnds[time]:''),time)))
      slots.onchange=()=>{
        if(!slots.value) return
        form.elements.time.value=slots.value
        form.elements.endTime.value=group.bellEnds?.[slots.value] || ''
        fields.time.dispatchEvent(new Event('input',{bubbles:true}))
      }
      const slotLabel=node('label','Звонки группы')
      slotLabel.append(slots)
      form.elements.time.closest('.time-fields').before(slotLabel)
    }
    if (!item.id) {
      const series=node('details','')
      series.innerHTML='<summary>Даты и повторы</summary><label>Другие даты через пробел<input name="dates" maxlength="352" placeholder="ГГГГ-ММ-ДД"></label><label>Повтор<select name="repeat"><option value="">Без повтора</option><option value="weekly">Каждую неделю</option><option value="biweekly">Раз в две недели от даты</option><option value="monthly">Раз в месяц в это число</option><option value="odd">Числитель · нечётная неделя</option><option value="even">Знаменатель · чётная неделя</option></select></label><label>Повторять до<input name="until" type="date"></label><small>Если в месяце нет выбранного числа, этот месяц пропускается.</small>'
      series.className='series-fields'
      submit.before(series)
      const mode=fields.repeat
      const until=fields.until.closest('label'),dates=fields.dates.closest('label')
      mode.closest('label').after(until,dates)
      const sync=()=>{
        until.hidden=fields.until.disabled=!mode.value
        fields.until.required=!!mode.value
        dates.hidden=fields.dates.disabled=!!mode.value
        series.querySelector('small').hidden=mode.value!=='monthly'
      }
      mode.onchange=()=>{sync();preview.update()}
      sync()
    } else if(!demo) {
      const alert=node('label','')
      alert.innerHTML='<span><input type="checkbox" name="notify"> Сообщить подписанным студентам о замене</span>'
      submit.before(alert)
    }
  }
  const preview=schedulePreview(form,item.id)
  const clearDraft=attachDraft(form,item.id?'edit-'+item.id:'schedule-'+defaults.kind,
    ['kind','title','date','time','endTime','teacher','room','description','format','subgroup','dates','repeat','until','skippedDates'],()=>{
      manual.add('teacher')
      manual.add('room')
      updateFields()
      preview.restore()
      if(fields.repeat){fields.repeat.onchange();if(fields.repeat.value || fields.dates.value)fields.repeat.closest('details').open=true}
      preview.update()
    },item.id?JSON.stringify(item):undefined)
  const choices=homeworkOptions(form,item,()=>({...item,...Object.fromEntries(new FormData(form)),cancelled:fields.cancelled.checked}))
  form.onsubmit=async event=>{
    event.preventDefault()
    if(form.dataset.outdated || event.submitter?.disabled)return
    const value={...Object.fromEntries(new FormData(form)),id:item.id,cancelled:form.elements.cancelled.checked,
      notify:form.elements.notify?.checked===true}
    event.submitter.disabled=true
    try {
      if (!value.title.trim()) throw new Error('Введи название')
      if (value.endTime && value.endTime<=value.time) throw new Error('Окончание должно быть позже начала')
      const dates=preview.apply(value)
      if (demo) {
        const {exclude,dates:extra,repeat,until,notify,...base}=value
        if(item.id){
          const index=group.items.findIndex(i=>i.id===item.id)
          if(index<0)throw new Error('Пара больше не найдена')
          protectJournal(group,group.items[index],base)
          const updated={...group.items[index],...base}
          const history=demoHistoryData()
          syncDeadlines(group,group.items[index],updated,choices(),group.manager)
          recordEdit(history,group.items[index],updated,group.uid)
          group.receipts=history.receipts
          group.items[index]=updated
          const poll=group.demoAttendance?.[item.id]
          if(poll && (base.cancelled || ['time','date','endTime','subgroup'].some(k=>item[k]!==base[k])))poll.open=false
        }else group.items.push(...dates.map(date=>({...base,date,id:crypto.randomUUID()})))
        demoLog("save")
      } else group=await request('save',{...value,deadlineChoices:choices()})
      clearDraft()
      selected=dates[0]
      el('modal').close()
      render()
      if (onSaved) onSaved()
      if (group.delivery) notice('Сохранено. Telegram: '+group.delivery.delivered+' из '+group.delivery.total+' уведомлений')
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=!!form.dataset.outdated }
  }
}
function scheduleSettings(back=manage) {
  const go=typeof back==='function'?back:manage
  const content=show('Пары, обед и окна',go)
  content.innerHTML='<form class="bell-editor"><strong>Звонки группы</strong><small>Пары нумеруются по началу. Сохранённые занятия останутся в прежнее время. Без сетки нумерация идёт с первой пары дня.</small><section></section><button type="button" class="add-bell">＋ Добавить пару</button><label>Окно от скольких минут<input type="number" min="10" max="180" required name="gap"></label><label><span><input type="checkbox" name="meal"> Есть обеденный перерыв</span></label><div class="time-fields" hidden><label>Начало обеда<input type="time" name="lunchStart"></label><label>Конец обеда<input type="time" name="lunchEnd"></label></div><small>Обед показывается, когда он полностью помещается между занятиями. Короткие перемены не отмечаются.</small><label>Подгруппы через запятую<input name="subgroups" maxlength="400"></label><label>Понедельник первой нечётной недели<input name="weekOne" type="date"></label><p role="status"></p><button class="primary">Сохранить</button></form>'
  const form=content.firstChild, f=form.elements, list=form.querySelector('section'), plus=form.querySelector('.add-bell')
  const template=node('details','')
  template.className='series-fields'
  template.innerHTML='<summary>Составить сетку звонков</summary><small>Добавит пары в конец списка. Любое время можно поправить до сохранения.</small><div class="time-fields"><label>Начало<input type="time" value="08:30"></label><label>Пар<input type="number" value="4"></label><label>Пара, мин<input type="number" value="90"></label><label>Перемена, мин<input type="number" value="10"></label></div><p role="status"></p><button type="button">Добавить в сетку</button>'
  const shiftLabel=node('label','Начало второй смены')
  const shift=node('select','')
  shift.name='secondShift'
  shiftLabel.append(shift)
  list.before(template,shiftLabel)
  let boundaryRow=null
  shift.onchange=()=>{
    boundaryRow=list.children[Number(shift.value)] || null
    renumber()
  }
  list.addEventListener('change',renumber)
  const slotValues=()=>Array.from(list.children,row=>{
    const [start,end]=row.querySelectorAll('input')
    return {start:start.value,end:end.value,secondShift:row===boundaryRow}
  })
  template.ontoggle=()=>{
    if(!template.open)return
    const end=slotValues().at(-1)?.end
    if(!end)return
    const t=Number(end.slice(0,2))*60+Number(end.slice(3))+10
    const inputs=template.querySelectorAll('input')
    if(t<1440)inputs[0].value=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
    inputs[1].value=Math.min(4,16-list.children.length,Math.floor((1450-t)/100))
  }
  template.querySelector('button').onclick=()=>{
    const status=template.querySelector('p')
    try{
      const [start,count,duration,interval]=Array.from(template.querySelectorAll('input'),i=>i.value)
      const extra=bellTemplate(start,+count,+duration,+interval)
      validateRhythm([...slotValues(),...extra],null,45)
      for(const slot of extra)add(slot.start,slot.end)
      status.textContent=''
      template.open=false
      list.lastElementChild.scrollIntoView({block:'nearest'})
    }catch(error){status.textContent=error.message}
  }
  function renumber() {
    if(!list.contains(boundaryRow) || boundaryRow===list.firstElementChild)boundaryRow=null
    shiftLabel.hidden=list.children.length<2
    shift.replaceChildren(new Option('Одна смена','-1'))
    const boundary=Array.from(list.children).indexOf(boundaryRow)
    Array.from(list.children).forEach((row,i)=>{
      const start=row.querySelector('input').value
      if(i)shift.add(new Option(start || 'Строка '+(i+1),String(i),false,i===boundary))
      row.querySelector('strong').textContent=boundary<1?'Пара '+(i+1):i<boundary?'1 смена · Пара '+(i+1):'2 смена · Пара '+(i-boundary+1)
      row.querySelector('button').setAttribute('aria-label','Удалить пару '+(i+1))
    })
    plus.disabled=list.children.length>=16
    template.hidden=plus.disabled
  }
  function add(start='',end='') {
    const row=document.createElement('div')
    row.innerHTML='<header><strong></strong><button type="button">Убрать</button></header><div class="time-fields"><label>Начало<input required type="time"></label><label>Конец<input type="time"></label></div>'
    const [a,b]=row.querySelectorAll('input')
    if(start && group.secondShift===start && !boundaryRow)boundaryRow=row
    a.value=start;b.value=end
    b.required=!start || !!end
    row.querySelector('button').onclick=()=>{row.remove();renumber()}
    list.append(row)
    renumber()
    if(!start) a.focus()
  }
  plus.onclick=()=>add()
  for(const time of group.bells || []) add(time,group.bellEnds?.[time])
  renumber()
  f.gap.value=group.gapMinutes || 45
  f.meal.checked=!!group.lunch
  f.lunchStart.value=group.lunch?.start || ''
  f.lunchEnd.value=group.lunch?.end || ''
  f.meal.onchange=()=>{
    f.lunchStart.closest('.time-fields').hidden=!f.meal.checked
    f.lunchStart.required=f.lunchEnd.required=f.meal.checked
  }
  f.meal.onchange()
  f.subgroups.value=group.subgroups.join(', ')
  f.weekOne.value=group.weekOne || ''
  form.onsubmit=async event=>{
    event.preventDefault()
    const submit=form.querySelector('.primary')
    submit.disabled=true
    try {
      const slots=slotValues()
      if(f.weekOne.value && new Date(f.weekOne.value).getUTCDay()!==1)throw new Error('Дата начала должна быть понедельником')
      const lunch=f.meal.checked?{start:f.lunchStart.value,end:f.lunchEnd.value}:null
      const gapMinutes=Number(f.gap.value)
      const rhythm=validateRhythm(slots,lunch,gapMinutes)
      if(demo){
        const subgroups=f.subgroups.value.split(',').map(s=>s.trim()).filter(Boolean)
        if((group.subjects || []).some(s=>s.classes?.some(c=>c.subgroup && !subgroups.includes(c.subgroup))))
          throw new Error('Подгруппа используется в настройках предмета')
        Object.assign(group,rhythm,{weekOne:f.weekOne.value,subgroups})
      }
      else group=await request('schedule_settings',{slots,lunch,gapMinutes,weekOne:f.weekOne.value,subgroups:f.subgroups.value})
      render();go();notice('Звонки и перерывы сохранены')
    } catch(error) {form.querySelector(':scope > [role=status]').textContent=error.message}
    finally {submit.disabled=false}
  }
}
function settingsSignature(g){
  return JSON.stringify([g.code,g.institution,g.timeZone,g.invitesOpen,g.groupMode,g.shortcuts,g.menuSections,
    g.modules?.grades!==false,g.modules?.attendance!==false])
}
function settings() {
  const content=show('Настройки группы',manage)
  content.innerHTML='<form><label>Группа<input required maxlength="32" name="code"></label><label>Вуз или колледж<input maxlength="80" name="institution"></label><div class="time-zone-slot"></div><label><span><input type="checkbox" name="open"> Принимать заявки</span></label><small>Если закрыть приём, выданные ссылки перестанут работать. Текущие заявки можно будет проверить.</small><button class="primary">Сохранить</button></form>'
  const form=content.firstChild
  const source=group
  const saveButton=form.querySelector('button.primary')
  const conflict=node('div','')
  conflict.className='settings-conflict'
  conflict.setAttribute('role','alert')
  conflict.hidden=true
  const reset=action(t('Загрузить новые настройки','Load latest settings'),async()=>{
    reset.disabled=true
    try {
      const current=await request('load')
      if(!form.isConnected || !el('modal').open || group?.id!==source.id || demo)return
      group=current
      render()
      if(group?.id===source.id && group.owner)settings()
      else el('modal').close()
    } catch(error){notice(error.message)}
    finally{reset.disabled=false}
  })
  reset.type='button'
  const differences=node('ul','')
  conflict.append(node('strong',t('Настройки изменились на другом устройстве','Settings changed on another device')),differences,
    node('p',t('Черновик не сохранён. При загрузке он заменится настройками группы.','Your draft is unsaved. Loading the latest settings replaces it.')),reset)
  form.markStale=(fresh)=>{
    if(fresh){
      const changed=[]
      for(const [key,label] of [['grades',t('Оценки и предметы','Grades and subjects')],['attendance',t('Посещаемость и опросы','Attendance and polls')]]){
        if((source.modules?.[key]!==false)!==(fresh.modules?.[key]!==false))
          changed.push(label+' · '+(fresh.modules?.[key]===false?t('Выкл.','Off'):t('Вкл.','On')))
      }
      for(const [key,name] of [['code',t('Группа','Group')],['institution',t('Учебное заведение','Institution')],['timeZone',t('Часовой пояс','Time zone')]]){
        if(source[key]!==fresh[key])changed.push(name+' · '+(fresh[key]||'—'))
      }
      if(source.groupMode!==fresh.groupMode)changed.push(t('Режим','Mode')+' · '+(fresh.groupMode==='simple'?t('Обычный','Standard'):'PRO'))
      if(source.invitesOpen!==fresh.invitesOpen)changed.push(fresh.invitesOpen?t('Приём заявок открыт','Applications open'):t('Приём заявок закрыт','Applications closed'))
      if(JSON.stringify([source.shortcuts,source.menuSections])!==JSON.stringify([fresh.shortcuts,fresh.menuSections]))changed.push(t('Изменены быстрые разделы','Shortcuts changed'))
      differences.replaceChildren(...changed.map(line=>node('li',line)))
    }
    conflict.hidden=false
    saveButton.disabled=true
    reset.focus()
  }
  const picker=modeSelector({...group,id:'settings',groupMode:demo?focusMode?.current():group.groupMode || 'pro'},t)
  form.prepend(picker)
  saveButton.before(conflict)
  saveButton.classList.add('mode-save')
  const routes=node('nav','')
  routes.className='settings-links'
  routes.setAttribute('aria-label','Разделы настроек')
  form.before(routes)
  form.addEventListener('input',()=>{form.dataset.edited='true'})
  function route(name,icon,open){
    const button=action(name,()=>{
      if(form.dataset.edited)return notice(t('Сначала сохрани настройки группы.','Save group settings first.'))
      open()
    })
    button.prepend(symbol(icon))
    routes.append(button)
  }
  route('Настроить расписание','schedule',()=>scheduleWork(settings))
  route('Праздники и каникулы','holidays',()=>holidaySettings(settings))
  if(enabled('attendance') && group.owner){
    route(t('Опросы и журнал · режим и время','Polls and register · mode and timing'),'attendance',()=>openAttendance(settings).configure())
  }
  form.elements.code.value=group.code
  form.elements.institution.value=group.institution || ''
  form.querySelector('.time-zone-slot').replaceWith(timeZoneField(group.timeZone || deviceTimeZone))
  form.elements.open.checked=group.invitesOpen !== false
  form.onsubmit=async event=>{
    event.preventDefault()
    if(saveButton.disabled)return
    const values={...picker.read(),code:form.elements.code.value.trim(),institution:form.elements.institution.value.trim(),
      timeZone:form.elements.timeZone.value.trim(), invitesOpen:form.elements.open.checked}
    if (!values.code) return notice('Введи название группы')
    saveButton.disabled=true
    const save=version=>request('settings',values,version)
    try {
      localDate(values.timeZone)
      let saved
      try {
        saved=demo ? Object.assign(sample,values) : await save(source.version)
      } catch(error) {
        if(error.code!=='settings_changed')throw error
        const fresh=await request('load')
        if(!form.isConnected || !el('modal').open || demo || group?.id!==source.id)return
        if(!fresh?.owner || fresh.id!==source.id){
          group=fresh
          el('modal').close()
          render()
          return notice('Права доступа изменились.')
        }
        // Retry once only when the conflict came from unrelated activity.
        if(settingsSignature(fresh)!==settingsSignature(source))return form.markStale(fresh)
        saved=await save(fresh.version)
      }
      if(!form.isConnected || group?.id!==source.id)return
      group=saved
      if(demo)focusMode?.setPreview(values.groupMode)
      render()
      if(el('modal').open)manage()
    } catch (error) {
      if(error.code==='settings_changed')form.markStale()
      else notice(error.message)
    } finally { saveButton.disabled=!conflict.hidden }
  }
}
function timeZoneField(current) {
  const field=node('div','')
  field.className='time-zone-field'
  const label=node('label','Часовой пояс')
  const select=node('select','')
  select.name='timeZone'
  select.required=true
  for (const [section,zones] of timeZoneOptions(current,deviceTimeZone)) {
    const group=node('optgroup','')
    group.label=t(section,section==='Рекомендуемые'?'Suggested':zones[0]?.zone.split('/')[0]||'Other')
    for (const {zone,label} of zones) group.append(new Option(t(label,zone.replaceAll('_',' ')+(zone===deviceTimeZone?' · Device':'')),zone))
    select.append(group)
  }
  select.value=current
  const hint=node('small','')
  const updateOffset=()=>{
    const offset=timeZoneOffset(select.value)
    hint.textContent=(offset?offset+t(' сейчас · ',' now · '):'')+t('В этом поясе показываются пары и дедлайны.','Classes and deadlines use this time zone.')
  }
  select.onchange=updateOffset
  updateOffset()
  label.append(select)
  field.append(label,hint)
  return field
}
function scheduledNotices(back,source) {
  const title=source.elements.title.value, text=source.elements.text.value
  if(source.elements.type.selectedIndex>0 || source.elements.subgroup.value || source.elements.deadline.value || source.elements.priority.value==='urgent' || source.elements.postToChat.checked)
    return notice('Отложить можно обычное объявление для всей группы без срока и рассылки.')
  const exit=()=>{
    newsEditor(null,back)
    el('content').querySelector('[name=title]').value=title
    el('content').querySelector('[name=text]').value=text
  }
  const page=show('Отложенные объявления',exit)
  const form=node('form','')
  form.innerHTML='<label>Заголовок<input name="title" maxlength="80" required></label><label>Текст<textarea name="text" maxlength="1000" required></textarea></label><label>Время на устройстве<input type="datetime-local" name="when" required></label><button class="primary">Запланировать</button>'
  form.elements.title.value=title
  form.elements.text.value=text
  page.append(node('small','Только лента всей группы, без рассылки. Проверка каждые 5 минут. Часовой пояс устройства · '+deviceTimeZone),form)
  const queue=group.noticeQueue || []
  async function save(button,command,fields) {
    button.disabled=true
    try {
      if(demo) {
        group.noticeQueue=command==='queue_notice'?[...queue,{...fields,id:crypto.randomUUID()}].sort((a,b)=>a.at-b.at):queue.filter(n=>n.id!==fields.id)
      } else group=await request(command,fields)
      if(!button.isConnected || !el('modal').open) return
      if(command==='queue_notice') {source.clearDraft?.();source.elements.title.value='';source.elements.text.value=''}
      scheduledNotices(back,source)
      notice(command==='queue_notice'?'Запланировано':'Публикация отменена')
    } catch(error) {notice(error.message)} finally {button.disabled=false}
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const at=new Date(form.elements.when.value).getTime()
    if(!(at>Date.now() && at<=Date.now()+90*86400000)) return notice('Выбери будущее время в пределах 90 дней')
    const title=form.elements.title.value.trim(),text=form.elements.text.value.trim()
    if(!title || !text) return notice('Введи заголовок и текст')
    if(/: …$/m.test(text)) return notice('Заполни или удали пустые строки шаблона')
    save(form.querySelector('button'),'queue_notice',{title,text,at})
  }
  page.append(node('h3','Очередь · '+queue.length))
  for(const item of queue) {
    const card=node('article','')
    card.className='planner-card'
    const cancel=action('Отменить публикацию',()=>{
      if(confirm('Отменить «'+item.title+'»?')) save(cancel,'cancel_notice',{id:item.id})
    })
    card.append(node('small',new Date(item.at).toLocaleString('ru')),node('strong',item.title),node('p',item.text),cancel)
    page.append(card)
  }
}
function newsEditor(lesson,back) {
  const content=show(lesson?'Задание к паре':'Новое объявление',back || (()=>el('modal').close()))
  content.innerHTML='<form><p class="form-note">Поля со звёздочкой обязательны.</p><label>Вид записи<select name="type"></select></label><label>Заголовок *<input name="title" maxlength="80" required></label><label>Что нужно сделать или знать *<textarea name="text" maxlength="1000" required></textarea></label><label>Кому<select name="subgroup"><option value="">Вся группа</option></select></label><div class="time-fields"><label><span id="deadline-label">Срок сдачи</span><input name="deadline" type="date"></label><label>Время сдачи<input name="deadlineTime" type="time" value="18:00"></label></div><small id="deadline-help">Задание появится в календаре в день сдачи.</small><label>Сообщить в личку сейчас<select name="priority"><option value="normal">Без рассылки сейчас</option><option value="urgent">Срочно · уведомить подписчиков сейчас</option></select></label><label id="newsChat"><span><input name="postToChat" type="checkbox"> Опубликовать в общем чате</span></label><button class="primary">Опубликовать</button></form>'
  const form=content.firstChild
  if(!lesson) {
    const tools=node('div','')
    tools.className='work-grid'
    const templates=node('select','')
    templates.setAttribute('aria-label','Шаблоны объявлений')
    templates.add(new Option('Шаблоны объявлений',''))
    const samples=[['Перенос пары','Предмет: …\nБыло: …\nТеперь: …\nАудитория: …'],['Смена аудитории','Предмет: …\nКогда: …\nНовая аудитория: …'],['Отмена пары','Предмет: …\nДата и время: …\nОтработка: …'],['Срочная сдача','Что сдать: …\nДо какого времени: …\nКуда отправить: …'],['Замена пары','Предмет: …\nНовое время: …\nАудитория: …'],['Собрание группы','Когда: …\nГде: …\nТема: …'],['Консультация','Предмет: …\nПреподаватель: …\nВремя и место: …']]
    for(const [name] of samples) templates.add(new Option(name,name))
    templates.onchange=()=>{
      const sample=samples.find(([name])=>name===templates.value)
      if(!sample) return
      if(!form.elements.title.value || confirm('Заменить заголовок? Текст останется.')) {
        form.elements.title.value=sample[0]
        const body=form.elements.text
        if(!body.value.trim()) body.value=sample[1]
        body.focus()
        const gap=body.value.indexOf('…')
        if(gap>=0) body.setSelectionRange(gap,gap+1)
      }
      form.elements.text.dispatchEvent(new Event('input',{bubbles:true}))
      templates.value=''
    }
    const queue=action('Отложенные · '+(group.noticeQueue || []).length,()=>scheduledNotices(back,form))
    tools.append(templates,queue)
    form.prepend(node('small','Шаблон заполняет текст. Расписание и срочную рассылку меняй отдельно.'))
    form.before(tools)
  }
  const reminder=node('label','')
  reminder.innerHTML='<span><input type="checkbox" name="remind"> Напомнить подписчикам за 2 часа до сдачи</span>'
  form.querySelector('#newsChat').before(reminder)
  const shortcuts=node('div','')
  shortcuts.className='deadline-shortcuts'
  const next=lesson && nextClass(group,lesson)
  let linked=!!next
  if(next){
    form.elements.deadline.value=next.date
    form.elements.deadlineTime.value=next.time
  }
  for (const [label,date,time] of [['Сегодня',today],['Завтра',offset(today,1)],...(next?
    [['К следующей паре',next.date,next.time]]:[])]) {
    const button=action(label,()=>{
      linked=!!time
      form.elements.deadline.value=date
      if (time) form.elements.deadlineTime.value=time
      updateDeadline()
      form.dispatchEvent(new Event('input'))
    })
    button.type='button'
    shortcuts.append(button)
  }
  form.querySelector('#deadline-help').before(shortcuts)
  for (const [type,label] of Object.entries(newsTypes)) {
    if (!lesson || type!=='notice') form.elements.type.add(new Option(label,type))
  }
  for (const name of group.subgroups || []) form.elements.subgroup.add(new Option(name,name))
  if (lesson) {
    form.prepend(node('strong',lesson.title+' · '+dateLabel(lesson.date)))
    form.elements.subgroup.value=lesson.subgroup || ''
    form.elements.subgroup.disabled=true
    form.elements.type.value='homework'
  }
  function updateDeadline() {
    const required=form.elements.type.value==='homework'
    form.elements.deadline.required=required
    form.elements.deadlineTime.required=!!form.elements.deadline.value
    content.querySelector('#deadline-label').textContent=required?'Срок сдачи *':'Срок сдачи'
    reminder.hidden=!form.elements.deadline.value
    const attached=required && linked && next && form.elements.deadline.value===next.date && form.elements.deadlineTime.value===next.time
    content.querySelector('#deadline-help').textContent=attached?'К следующей паре · '+dateLabel(next.date)+' в '+next.time+'. При переносе можно изменить срок.':form.elements.deadline.value?
      'В календаре · '+dateLabel(form.elements.deadline.value)+' в '+(form.elements.deadlineTime.value || 'указанное время'):
      'Без срока срочность действует 24 часа. С дедлайном объявление уйдёт в архив в момент сдачи.'
  }
  function updateAudience(){
    const share=!!group.chatLinked && !form.elements.subgroup.value
    content.querySelector('#newsChat').hidden=!share
    if (!share) form.elements.postToChat.checked=false
  }
  form.elements.subgroup.onchange=updateAudience
  form.elements.type.onchange=updateDeadline
  form.elements.deadline.oninput=form.elements.deadlineTime.oninput=()=>{linked=false;updateDeadline()}
  form.elements.priority.onchange=updateDeadline
  updateAudience()
  updateDeadline()
  const clearDraft=attachDraft(form,'post-'+(lesson?.id || 'general'),
    ['type','title','text','subgroup','deadline','deadlineTime'],()=>{linked=false;updateAudience();updateDeadline()})
  form.clearDraft=clearDraft
  form.onsubmit=async event=>{
    event.preventDefault()
    const value=Object.fromEntries(new FormData(form))
    value.urgent=value.priority==='urgent'
    value.remind=!reminder.hidden && form.elements.remind.checked
    value.postToChat=form.elements.postToChat.checked
    if (lesson) {
      if(linked && next && value.type==='homework' && value.deadline===next.date && value.deadlineTime===next.time)value.dueLessonId=next.id
      value.lessonId=lesson.id
      value.lessonTitle=lesson.title
      value.subgroup=lesson.subgroup || ''
    }
    if (!value.title.trim() || !value.text.trim()) return notice('Введи заголовок и текст')
    if(/: …$/m.test(value.text)) return notice('Заполни или удали пустые строки шаблона')
    event.submitter.disabled=true
    try {
      if (demo) {
        const eventId=value.deadline ? crypto.randomUUID() : null
        if (eventId) group.items.push({id:eventId,date:value.deadline,time:value.deadlineTime,kind:'event',
          title:value.title,room:'Срок сдачи',subgroup:value.subgroup,dueLessonId:value.dueLessonId,urgent:value.urgent,remind:value.remind,newsType:value.type})
        group.news.unshift({...value,eventId,id:crypto.randomUUID(),publishedAt:new Date().toISOString()})
      } else group=await request('publish_news',value)
      clearDraft()
      el('modal').close()
      render()
      const result=group.newsDelivery
      if (result) notice(['Опубликовано',value.urgent && 'личка '+result.sent+' из '+result.total,
        value.remind && 'напоминание включено',
        result.chatRequested && (result.chat?'в общем чате':'общий чат недоступен')].filter(Boolean).join(' · '))
    } catch (error) { notice(error.message) }
    finally { event.submitter.disabled=false }
  }
}

function chatGuide(back){
  const content=show(t('Бот в чате группы'),back)
  groupHelp(content,t,!demo && !group?.chatLinked)
  if(group?.owner && !demo)content.append(action(t('Настроить подключение','Set up connection'),()=>chatSettings(()=>chatGuide(back))))
}
function chatSettings(back=manage){
  if(typeof back!=='function')back=manage
  const content=show('Общий чат Telegram',back)
  if(!group.chatLinked)groupHelp(content,t,true)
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

function firstGroupSteps(inviting=false){
  if(!group?.owner || group.pending)return
  const exit=()=>el('modal').close()
  const schedule=()=>firstGroupSteps(false)
  const invite=()=>firstGroupSteps(true)
  const title=inviting?t('Пригласи одногруппников','Invite classmates'):t('Группа создана','Group created')
  const page=workScreen(title,inviting?schedule:exit)
  const block=node('section','')
  block.className='entry-finish'
  block.append(node('strong',group.code+' · '+(inviting?'2 / 2':'1 / 2')))
  if(inviting){
    block.append(node('p',t('Для каждого студента нужна отдельная ссылка. Она действует 24 часа. Заявки появятся в меню группы.','Each student needs a separate link valid for 24 hours. Review applications in the group menu.')),
      action(t('Пригласить студента','Invite a student'),()=>invitation(invite)))
  }else{
    const options=node('details','')
    options.className='series-fields'
    options.append(node('summary',t('Звонки, подгруппы и каникулы','Bells, subgroups and holidays')),
      node('small',t('Есть смены, подгруппы или чередование недель? Укажи их до загрузки файла.','Set up shifts, subgroups or alternating weeks before importing.')),
      action(t('Пары, обед и окна','Classes and breaks'),()=>scheduleSettings(schedule)),
      action(t('Каникулы и выходные','Holidays and breaks'),()=>holidaySettings(schedule)))
    block.append(node('h3',t('Как заполним расписание?','Set up your schedule')),
      node('p',t('Подойдёт фото со стенда, скриншот, PDF, Excel или текст. Сначала покажем черновик. Ты решишь, какие пары сохранить.','Use a photo, screenshot, PDF, Excel or text. Check the draft before saving.')),
      action(t('Загрузить фото или файл','Upload a photo or file'),()=>scheduleImport(schedule,invite)),
      action(t('Добавить пару вручную','Add a class manually'),()=>editor({kind:'lesson'},schedule,invite)),
      options,
      action(t('Сразу к приглашениям →','Skip to invitations →'),invite))
  }
  block.querySelector('button').className='primary'
  block.append(action(inviting?t('Открыть расписание','View timetable'):t('Настроить позже','Set up later'),exit))
  if(!inviting)block.lastChild.className='defer-setup'
  page.append(block)
}
function groupSetup(back) {
  const content=show(demo?'Пробный запуск':'Первый запуск группы',typeof back==='function'?back:mainMenu)
  const resume=()=>groupSetup(back)
  if(group.owner) content.append(action('Праздники и каникулы',()=>holidaySettings(resume)))
  const state=groupSetupState(group)
  function step(index,title,description,completed=false) {
    const card=node('section','')
    card.className='pilot-step'
    const header=node('div','')
    const mark=node('span',String(index))
    mark.className='pilot-step-number'
    mark.setAttribute('aria-hidden','true')
    header.append(mark,node('h3',title))
    if (completed) {
      const done=node('small','Готово')
      done.className='pilot-step-done'
      header.append(done)
    }
    const controls=node('div','')
    controls.className='pilot-step-actions'
    card.append(header,node('p',description),controls)
    content.append(card)
    return controls
  }
  const intro=node('p',demo?'Попробуй действия на вымышленных данных. Демо не отправляет сообщения в Telegram.':
    'Для первой проверки достаточно одной пары и одного студента.')
  intro.className='pilot-intro'
  content.append(intro)
  const lessons=step(1,'Добавь расписание','Загрузи PDF, фото или таблицу. В черновике проверь время и отметь нужные строки.',!demo && state.schedule)
  if (group.canEdit) lessons.append(
    action('Открыть импорт',()=>{view='schedule';scheduleImport(resume,resume)}),
    action('Добавить пару вручную',()=>{view='schedule';editor({},resume,resume)}))
  const members=step(2,demo?'Попробуй обе роли':'Пригласи студента',demo?
    'Роль в демо · '+groupRole(group)+'.':
    state.pending?'Заявок на рассмотрении: '+state.pending+'.':'Отправь студенту одноразовую ссылку и одобри его заявку.',!demo && state.joined)
  if (demo && group.manager && state.pending) members.append(action('Открыть заявки в демо',()=>applicationInbox(resume)))
  if (demo) members.append(action(group.owner?'Посмотреть как студент':'Стать старостой',()=>{
    selectDemoRole(group,group.owner?'student':'owner')
    render()
    resume()
  }))
  else {
    if (state.pending) members.append(action('Открыть заявки',()=>applicationInbox(resume)))
    if (group.invitesOpen) members.append(action('Пригласить студента',()=>invitation(resume)))
    else members.append(action('Открыть настройки',settings))
  }
  const delivery=step(3,'Проверь личку',demo?'Посмотри, как выглядит проверка доставки.':
    'Оба участника нажимают «Старт» в чате бота и проверяют доставку каждый на своём телефоне.')
  delivery.append(action('Проверить доставку',()=>notificationTest(resume)))
  const practice=!enabled('attendance')?step(4,'Проверь замену','Измени аудиторию с уведомлением о замене.'):step(4,'Проверь замену и опрос',demo?
    'Открой ближайшую пару, измени аудиторию и попробуй опрос в обеих ролях.':
    'Измени аудиторию с уведомлением о замене. Затем открой опрос до начала пары и проверь ответ студента.')
  const next=group.items.filter(item=>item.kind==='lesson' && !item.cancelled && item.date===offset(today,1))
    .sort((a,b)=>a.time.localeCompare(b.time))[0]
  if (next && (group.manager || demo)) {
    if (group.canEdit) practice.append(action('Изменить завтрашнюю пару',()=>quickLessonChange(next,resume,resume)))
    if(enabled('attendance') && group.attendanceMode!=='journal')practice.append(action('Открыть опрос завтрашней пары',()=>openAttendance(resume).pair(next,resume)))
  }
  if (demo && group.manager) {
    const finished=group.items.filter(item=>item.kind==='lesson' && !item.cancelled && item.date<today)
      .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))[0]
    if (enabled('attendance') && group.attendanceMode!=='polls' && finished) practice.append(action('Отметить завершённую пару',()=>openAttendance(resume).pair(finished,resume)))
  }
  const files=step(5,'Открой отчёты','Проверь CSV посещаемости и PDF оценок на телефоне.')
  files.append(action('Пробные файлы CSV и PDF',()=>demoFiles(resume)))
  if (demo && enabled('attendance')) files.append(action('Моя посещаемость',()=>openAttendance(resume).report({personal:true},resume)))
}

function invitation(back) {
  const content=show('Приглашение студента',back)
  if (demo) {
    const example='12345678-1234-1234-1234-123456789abc.abcdefab-1234-1234-1234-123456789abc'
    const card=node('div','')
    card.className='pilot-step invite-code'
    card.append(node('strong','Пример кода'),node('code',example),
      node('small','В рабочей группе код действует 24 часа и подходит для одной заявки. Этот пример подходит только для просмотра.'))
    content.append(card)
    return
  }
  const status=node('small','')
  status.setAttribute('role','status')
  const issuedFor=group.id
  function revokeButton(read,onSuccess){
    const revoke=action(t('Отозвать ссылку','Revoke link'),async()=>{
      if(demo || group?.id!==issuedFor)return
      let parsed
      try {parsed=inviteFields(read())}
      catch(error){status.textContent=error.message;return}
      if(parsed.groupId!==issuedFor){
        status.textContent=t('Это ссылка другой группы.','This link belongs to another group.')
        return
      }
      if(!confirm(t('Отключить эту ссылку и код? Уже поданные заявки сохранятся.','Disable this link and code? Existing requests will remain.')))return
      revoke.disabled=true
      status.textContent=t('Отзываем ссылку…','Revoking link…')
      try {
        const updated=await request('revoke_invite',{code:parsed.code,confirmed:true})
        if(group?.id===issuedFor && updated.version>=group.version)group=updated
        onSuccess()
        status.textContent=t('Ссылка и код больше не действуют.','Link and code revoked.')
      } catch(error) {status.textContent=error.message}
      finally {revoke.disabled=false}
    })
    revoke.className='access-cancel'
    return revoke
  }
  const prior=node('details','')
  prior.className='invite-code'
  const label=node('label',t('Ссылка или код','Link or code'))
  const pasted=node('input','')
  pasted.autocomplete='off'
  pasted.spellcheck=false
  label.append(pasted)
  prior.append(node('summary',t('Отозвать отправленную ссылку','Revoke a sent link')),label,
    revokeButton(()=>pasted.value,()=>{pasted.value='';prior.open=false}))
  let link
  const generate=action('Создать одноразовую ссылку',async()=>{
    generate.disabled=true
    status.textContent=''
    try {
      group=await request('invite')
      if (!generate.isConnected || !el('modal').open) return
      link=groupInvitationLink(group.invite)
      const field=node('label','Ссылка для студента')
      const input=node('input','')
      input.readOnly=true
      input.value=link
      field.append(input)
      const copy=action('Скопировать ссылку',async()=>{
        try {await navigator.clipboard.writeText(link);notice('Ссылка скопирована')}
        catch {input.focus();input.select();notice('Скопируй выделенную ссылку')}
      })
      const code=node('details','')
      code.className='invite-code'
      const raw=group.invite
      const value=node('code','')
      for (const [index,part] of raw.split('.').entries()) value.append(node('span',part+(index===0?'.':'')))
      const copyCode=action('Скопировать код',async()=>{
        try {await navigator.clipboard.writeText(raw);notice('Код скопирован')}
        catch {
          const range=document.createRange()
          range.selectNodeContents(value)
          window.getSelection()?.removeAllRanges()
          window.getSelection()?.addRange(range)
          notice('Скопируй выделенный код')
        }
      })
      code.append(node('summary','Код для ручного ввода'),value,copyCode)
      const handoff=node('div','')
      handoff.className='invite-handoff'
      copy.className='primary'
      const revoke=revokeButton(()=>raw,()=>{handoff.replaceWith(generate);prior.hidden=false})
      prior.hidden=true
      handoff.append(field,copy,code,revoke)
      generate.replaceWith(handoff)
    } catch (error) {status.textContent=error.message}
    finally {generate.disabled=false}
  })
  content.append(node('p','Ссылка действует 24 часа и подходит для одной заявки. Передай её в личке. Доступ появится после одобрения заявки.'),
    generate,prior,status)
}

function canReviewApplications() {
  return !!group?.manager
}

function removePersonButton(id,name,back){
  const button=action('Исключить из группы',()=>{
    const page=workScreen('Исключить участника?',back)
    page.append(node('strong',name),node('p','Доступ к группе закроется. История оценок и посещаемости сохранится. Для возвращения понадобятся новая ссылка и одобрение.'))
    const confirm=action('Исключить',async()=>{
      confirm.disabled=true
      try{
        if(demo){
          if(id===group.uid || !group.owner)throw new Error('Проверь участника')
          delete group.studyMembers[id]
          group.count=Object.keys(group.studyMembers).length
        }else group=await request('remove_member',{student:id,confirmed:true})
        render()
        back()
        notice('Участник исключён')
      }catch(error){notice(error.message);confirm.disabled=false}
    })
    confirm.className='danger-action'
    page.append(action('Отмена',back),confirm)
  })
  button.className='remove-person'
  button.setAttribute('aria-label','Исключить из группы · '+name)
  return button
}

function groupConfirmation(command,back){
  if(!group.owner)return
  const erase=command==='delete_group',restore=command==='recover_schedule'
  const title=erase?'Удалить группу':restore?'Восстановить расписание':'Сбросить расписание'
  const page=workScreen(title+'?',back)
  const info=demo?resetPlan(group):group.scheduleReset
  const original=group
  const warning=erase?'Все участники потеряют доступ. Расписание, оценки, журнал и заявки этой группы удалятся без возможности восстановления. Чат в Telegram останется.':
    restore?'Вернутся пары из последнего сброса. Если время занято, сначала потребуется устранить пересечения. Опросы останутся закрытыми.':
    'Уберём пар: '+info.count+'. Сохраним пар с отметками или учебным планом: '+info.kept+'. Опросы по убранным парам закроются. Оценки, задания, события и звонки останутся. На восстановление есть 24 часа.'
  page.append(node('p',warning))
  if(demo)page.append(node('small','Демо · Действие затронет только учебный пример.'))
  const label=node('label','Для подтверждения введи название группы «'+group.code+'»')
  const field=node('input','')
  field.autocomplete='off'
  label.append(field)
  const status=node('p','')
  status.setAttribute('role','alert')
  const submit=action(title,async()=>{
    if(submit.disabled || field.value.trim()!==original.code)return
    submit.disabled=field.disabled=true
    try{
      if(group!==original || !group.owner)throw new Error('Данные изменились. Открой раздел заново.')
      if(demo){
        if(erase){
          sample=createDemoGroup(today,deviceTimeZone)
          toggleDemo()
          return
        }
        if(restore)recoverLessons(group)
        else{
          if(group.demoImports.removed?.until>Date.now())throw new Error('Сначала восстанови предыдущий импорт')
          resetLessons(group)
          group.demoImports={}
        }
      }else{
        const result=await request(command,{confirmed:true,confirmCode:field.value.trim()})
        if(erase){
          applicationClosed=false
          el('modal').close()
          await start()
          notice('Группа удалена')
          return
        }
        group=result
      }
      view='schedule'
      selected=today
      render()
      back()
      notice(restore?'Расписание восстановлено':'Расписание сброшено. Можно загрузить новое.')
    }catch(error){status.textContent=error.message;submit.disabled=field.disabled=false}
  })
  submit.disabled=true
  submit.className=restore?'primary':'danger-action'
  field.oninput=()=>submit.disabled=field.value.trim()!==original.code
  page.append(label,status,action('Отмена',back),submit)
}
function manage(back) {
  const content=workScreen('Группа · '+group.code,typeof back==='function'?back:mainMenu)
  const here=()=>manage(back)
  const members=[]
  if (canReviewApplications()) {
    const count=Object.keys(group.requests).length
    members.push(['Заявки на вступление',count?'На рассмотрении · '+count:'Новых заявок нет',()=>applicationInbox(here)])
  }
  if (group.manager && (demo || group.invitesOpen)) members.push(['Пригласить студента','Создать одноразовую ссылку',()=>invitation(here)])
  taskGroup(content,'Участники · '+group.count,members)
  if (!demo && !group.invitesOpen) content.append(node('p','Приём заявок закрыт'))
  const setup=[]
  if(group.canEdit)setup.push(['Настроить расписание','Импорт, замены и восстановление',()=>scheduleWork(here)])
  if (group.owner) setup.push(['Настройки группы','Приём заявок и функции',settings])
  if(group.owner && enabled('grades'))setup.push(['Электронный журнал','Настроить ссылку',editGradebookLink])
  if(group.owner) setup.push(['Пары, обед и окна','Время звонков и подгруппы',scheduleSettings])
  if(group.owner && !demo) setup.push(['Общий чат Telegram','Подключение бота',chatSettings])
  taskGroup(content,'Параметры',setup)
  if(group.owner){
    const danger=action('Удалить группу',()=>groupConfirmation('delete_group',here))
    danger.className='danger-action'
    content.append(danger)
  }
  if (demo) {
    const examples=[]
    if (group.manager) examples.push(['Пример общего чата','Команды и ответы бота',()=>demoCommonChat(here)])
    examples.push([group.owner?'Посмотреть как студент':'Стать старостой','Сменить роль в демо',()=>{
      selectDemoRole(group,group.owner?'student':'owner')
      el('modal').close()
      render()
    }])
    taskGroup(content,'Демо',examples)
    return
  }
  if (group.owner && group.count > 1) {
    const find=node('input','')
    find.type='search'
    find.placeholder='Найти по имени или фамилии'
    find.setAttribute('aria-label',find.placeholder)
    const empty=node('small','Совпадений нет')
    empty.hidden=true
    find.oninput=()=>{
      for (const card of content.querySelectorAll('.member-editor')) card.hidden=!card.dataset.name.includes(find.value.trim().toLowerCase())
      empty.hidden=!!content.querySelector('.member-editor:not([hidden])')
    }
    content.append(node('h3','Роли и подгруппы'),find,empty)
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
      const card=node('section','')
      card.className='member-editor'
      card.dataset.name=name.toLowerCase()
      card.append(label,removePersonButton(student,name,here))
      content.append(card)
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
        card.append(subgroup)
      }
    }
  }
}
function demoCommonChat(back) {
  const content=show('Пример общего чата',back)
  content.append(node('p','В подключённом чате команды /today и /tomorrow показывают пары всей группы. /news показывает объявления, которые староста выбрала для общего чата.'),
    node('small','Демо · Сообщения в Telegram не отправляются.'))
  const sample=visibleBoardItems().filter(item=>item.kind==='lesson' && item.date===today && !item.subgroup && !item.cancelled)
  const card=node('article','')
  card.className='study-entry'
  card.append(node('strong','Сегодня · '+group.code),
    ...sample.map(item=>node('p',period(item)+' · '+item.title+' · '+item.room)))
  content.append(card)
}

function applicationInbox(back=manage) {
  if (!canReviewApplications()) return
  const content=show('Заявки на вступление',back)
  const applicants=Object.entries(group.requests)
  const count=node('p',applicants.length?'На рассмотрении · '+applicants.length:'Новых заявок пока нет.')
  count.className='application-inbox-summary'
  content.append(count)
  if (demo) content.append(node('small','Демо · Решение применяется только к вымышленной группе.'))
  else {
    const refresh=action('Обновить список',async()=>{
      const current=group
      refresh.disabled=true
      try {
        const fresh=await request('load')
        if (demo || current.id!==group?.id || fresh?.version<group.version) return
        group=fresh
        render()
        if (!refresh.isConnected || !el('modal').open) return
        if (canReviewApplications()) applicationInbox(back)
        else el('modal').close()
      } catch(error) {notice(error.message)}
      finally {refresh.disabled=false}
    })
    content.append(refresh)
  }
  for (const [student,name] of applicants) {
    const card=node('section','')
    card.className='pilot-step'
    card.append(node('strong',name))
    const controls=node('div','')
    controls.className='application-actions'
    for (const [command,label] of [['approve','Принять'],['reject','Отклонить']]) {
      const button=action(label,async()=>{
        const buttons=[...controls.querySelectorAll('button')]
        buttons.forEach(button=>button.disabled=true)
        try {
          const current=group
          let admissionNotice
          if (demo) {
            delete group.requests[student]
            if (command==='approve') {
              group.studyMembers[student]=name
              group.count++
            }
          } else {
            const result=await request(command,{student})
            if (demo || current.id!==group?.id || result.version<group.version) return
            group=result
            admissionNotice=result.admissionNotice
          }
          render()
          if (!card.isConnected || !el('modal').open) return
          applicationInbox(back)
          if (command==='reject') notice('Заявка отклонена.')
          else if (admissionNotice===true) notice('Студент принят. Бот отправил ему сообщение.')
          else if (admissionNotice===false) notice('Студент принят. Сообщение не доставлено. В приложении расписание уже открыто.')
          else notice('Студент принят.')
        }
        catch(error) {notice(error.message)}
        finally {buttons.forEach(button=>button.disabled=false)}
      })
      if (command==='approve') button.className='primary'
      controls.append(button)
    }
    card.append(controls)
    content.append(card)
  }
}
function gradebookLink(value) {
  if (!value) return null
  let url
  try {url=new URL(value)} catch {return null}
  if (url.protocol!=='https:' || url.username || url.password) return null
  const link=node('a','')
  link.className='gradebook-link'
  link.href=url.href
  link.target='_blank'
  link.rel='noopener noreferrer'
  const arrow=node('span','↗')
  arrow.className='gradebook-arrow'
  arrow.setAttribute('aria-hidden','true')
  link.append(node('b','Электронный журнал'),node('small',url.hostname),arrow)
  return link
}
function editGradebookLink() {
  const content=show('Электронный журнал',manage)
  const form=node('form','')
  form.innerHTML='<label>Адрес журнала<input type="url" name="url" maxlength="500" inputmode="url" placeholder="https://" spellcheck="false"></label>'+
    '<p class="form-note">Укажи адрес страницы входа в журнал. Ссылку увидят только участники группы. Чтобы убрать её, очисти поле и сохрани.</p>'+
    '<button class="primary">Сохранить</button><small role="status"></small>'
  const input=form.elements.url
  input.value=group.gradebookUrl || ''
  content.append(form)
  form.onsubmit=async event=>{
    event.preventDefault()
    const url=input.value.trim()
    const status=form.querySelector('[role=status]')
    status.textContent=''
    if (url && !gradebookLink(url)) {
      status.textContent='Укажи HTTPS-адрес журнала без логина и пароля в ссылке.'
      return
    }
    const button=event.submitter
    input.disabled=button.disabled=true
    try {
      if (demo) group.gradebookUrl=url?new URL(url).href:''
      else group=await request('gradebook_link',{url})
      if (form.isConnected && el('modal').open) {
        manage()
        notice(url?'Ссылка на журнал сохранена':'Ссылка на журнал убрана')
      }
    } catch (error) {status.textContent=error.message}
    finally {input.disabled=button.disabled=false}
  }
}
function openSupport(event){
  event.preventDefault()
  const back=el('modal').open?(el('modal').classList.contains('section-drawer')?mainMenu:()=>openProfile()):()=>el('modal').close()
  const content=show(t('Связаться с администратором'),back)
  const form=node('form','')
  form.className='contact-form'
  const title=node('strong',t('Поддержка','Support'))
  title.className='support-heading'
  title.prepend(symbol('support'))
  content.append(title)
  const note=node('p',t('Опиши, что произошло и на каком экране. Администратор увидит твой Telegram ID и @username, если он есть. Не присылай пароли и коды. Ответ придёт в личный чат бота.','Tell us what happened and on which screen. Support sees your Telegram ID and username if available. Do not send passwords or codes. Replies arrive in the bot chat.'))
  const status=node('p','')
  status.setAttribute('role','status')
  const fallback=node('a',t('Открыть поддержку в Telegram','Open support in Telegram'))
  fallback.className='support-link support-fallback'
  fallback.prepend(symbol('mail'))
  fallback.href=el('supportLink').href
  fallback.target='_blank'
  fallback.rel='noopener'
  if(hasTelegram)fallback.onclick=e=>{if(bridge.call('openTelegramLink',fallback.href))e.preventDefault()}
  content.append(note)
  if(hasTelegram && !demo){
    const label=node('label',t('Твоё сообщение','Your message'))
    const text=node('textarea','')
    Object.assign(text,{required:true,minLength:3,maxLength:2000,rows:5})
    label.append(text)
    const submit=node('button',t('Отправить администратору','Send to support'))
    submit.className='primary'
    let requestId=0
    text.oninput=()=>{requestId=0}
    form.onsubmit=async e=>{
      e.preventDefault()
      if(submit.disabled)return
      if(text.value.trim().length<3){status.textContent=t('Напиши хотя бы 3 символа.','Enter at least 3 characters.');return}
      submit.disabled=text.disabled=true
      status.textContent=t('Отправляем…','Sending…')
      requestId ||= Date.now()*1000+crypto.getRandomValues(new Uint16Array(1))[0]%1000
      try{
        const result=await request('support_ticket',{requestId,text:text.value.trim()})
        form.remove()
        status.textContent=(result.delivered?t('Передано администратору','Sent to support'):t('Обращение в очереди. Ответ придёт в чат бота','Queued. Expect a reply in the bot chat'))+' · №'+result.number
      }catch(error){status.textContent=error.message;submit.disabled=text.disabled=false}
    }
    form.append(label,submit)
    content.append(form)
  }else status.textContent=t('В демо сообщения не отправляются. В чате бота нажми «Старт» или отправь /support.','The demo cannot send messages. Tap Start or send /support in the bot chat.')
  content.append(status,fallback)
}
el('supportLink').onclick=openSupport
function supportLink() {
  const support=el('supportLink').cloneNode(true)
  support.onclick=openSupport
  support.removeAttribute('id')
  return support
}
function guideSeen(key) {
  if (dismissedGuides.has(key)) return true
  try {
    if (localStorage.getItem(key)==='seen') return true
    const previous=key.replace(':v2:',':v1:')
    return Object.keys(guideRoles).some(role=>localStorage.getItem(previous+':'+role)==='seen')
  }
  catch {return false}
}
function dismissGuide() {
  const key=welcomeGuideKey(group,demo)
  if (guideSeen(key)) return
  dismissedGuides.add(key)
  try {localStorage.setItem(key,'seen')} catch { /* The guide can still be dismissed for this session. */ }

}
function openGuide(back,role=guideRole(group),index=0) {
  const steps=guideSteps(role).filter(step=>step.target==='study'?enabled('grades'):step.target!=='attendance'||enabled('attendance'))
  index=Math.min(index,steps.length-1)
  const step=steps[index]
  const content=show('Инструкция',index>0?()=>openGuide(back,role,index-1):back)
  if (group && !group.pending) dismissGuide()
  const select=node('select','')
  for (const [value,title] of Object.entries(guideRoles)) select.add(new Option(title,value))
  select.value=role
  select.onchange=()=>openGuide(back,select.value)
  const label=node('label','Инструкция для роли')
  label.append(select)
  const card=node('article','')
  card.className='guide-step'
  card.append(node('small','Шаг '+(index+1)+' из '+steps.length),node('h3',step.title),node('p',step.text))
  const screens={study:'grades',attendance:'attendance',notifications:'notifications',schedule:'schedule',calendar:'calendar',profile:'profile',setup:'workspace',import:'workspace',manage:'workspace'}
  if (screens[step.target]) {
    const picture=node('img','')
    picture.className='guide-picture'
    picture.src='./guide-'+screens[step.target]+'.png?v=54'
    picture.alt=step.title+'. '+step.text
    picture.onerror=()=>picture.remove()
    card.append(picture)
  }
  const controls=node('div','')
  controls.className='guide-actions'
  const next=action(index===steps.length-1?'Готово':'Дальше',()=>{
    if (index===steps.length-1) {
      if (back) back()
      else el('modal').close()
    } else openGuide(back,role,index+1)
  })
  next.className='primary'
  controls.append(next)
  if (group && !group.pending && !registrationDemo && role===guideRole(group)) {
    const returnTo=()=>openGuide(back,role,index)
    const routes={
      schedule:()=>openGuideBoard('schedule'),calendar:()=>openGuideBoard('calendar'),
      profile:()=>openProfile(returnTo),notifications:()=>notificationSettings(returnTo),
      import:()=>scheduleImport(returnTo),manage:()=>manage(returnTo),
      attendance:()=>openAttendance(returnTo).list(),study:()=>openStudy({back:returnTo}),setup:()=>groupSetup(returnTo)
    }
    controls.append(action(step.label,routes[step.target]))
  }
  content.append(label,card,controls)
}
function openGuideBoard(section,archive=false) {
  el('modal').close()
  endSampleForm()
  view=section
  if (section==='news') newsArchived=archive
  selected=today
  render()
  el(section+'Tab').focus()
}
const workIcons={'Добавить пару':'＋','Импорт и копирование':'↥','Объявление':'✎','Посещаемость':'✓','Внести оценки':'＋','Предметы':'▤','Оценки и архив':'▥','План занятий':'◷','Учебные долги':'!'}
function taskGroup(content,title,entries) {
  const grid=node('div','')
  grid.className='work-grid'
  if (title==='Быстрые действия') grid.classList.add('quick-work')
  for (const [label,detail,run] of entries) {
    const button=action('',run)
    button.className='work-task'
    if (Object.hasOwn(workIcons,label)) {
      const icon=node('span',workIcons[label])
      icon.className='work-icon'
      icon.setAttribute('aria-hidden','true')
      button.prepend(icon)
    }
    const name=node('strong',label)
    button.append(name)
    if (detail) button.append(node('small',detail))
    button.setAttribute('aria-label',label)
    grid.append(button)
  }
  if (grid.childElementCount) content.append(node('h3',title),grid)
}
function workScreen(title,back) {
  const content=show(title,back)
  el('modal').classList.add('work-dialog')
  return content
}
function groupReview(){
  return reviewSchedule(group.items.filter(i=>!blocked(group,i)),localDate(group.timeZone || deviceTimeZone),group.bellEnds,group.lunch)
}
function reviewWeek(back){
  if(!group.canEdit)return
  const page=workScreen('Проверка недели',back)
  const here=()=>reviewWeek(back)
  const {days,count,issues}=groupReview()
  const summary=node('section','')
  summary.className='lesson-brief'
  summary.append(node('small',dateLabel(days[0].date)+' — '+dateLabel(days[6].date)),
    node('strong','Пар · '+count),node('span',issues?'Нужно проверить · '+issues:count?'Пересечений не найдено':'На эти дни пары не добавлены'))
  page.append(summary)
  const hints=days.flatMap(day=>day.hints)
  if(hints.length){
    const details=node('details','')
    details.className='week-check'
    details.append(node('summary','Отклонения от звонков и короткие перерывы · '+hints.length))
    for(const {lesson,reason} of hints)details.append(action(dateLabel(lesson.date)+' · '+lesson.time+' · '+lesson.title+' · '+reason,()=>edit(lesson)))
    page.append(details)
  }
  const chart=node('div','')
  chart.className='week-load'
  const peak=Math.max(1,...days.map(d=>d.lessons.length))
  const dayBoxes=new Map()
  for(const day of days){
    const name=new Intl.DateTimeFormat('ru-RU',{weekday:'short',timeZone:'UTC'}).format(new Date(day.date))
    const column=action('',()=>{
      const box=dayBoxes.get(day.date)
      if(!box)return
      box.open=true
      box.querySelector('summary').focus({preventScroll:true})
      box.scrollIntoView({block:'start'})
    })
    column.disabled=!day.lessons.length
    column.setAttribute('aria-label',dateLabel(day.date)+' · пар '+day.lessons.length+' · проверить '+day.issues.length)
    column.dataset.warning=String(!!day.issues.length)
    const bar=node('span','')
    bar.style.height=Math.round(day.lessons.length/peak*42)+'px'
    column.append(node('b',String(day.lessons.length)),bar,node('small',name))
    chart.append(column)
  }
  if(count)page.append(chart)
  const edit=item=>{
    const live=group.items.find(i=>i.id===item.id)
    if(!live || live.cancelled || !group.canEdit)return notice('Пара изменилась. Открой проверку заново.')
    quickLessonChange(live,here,here)
  }
  const label=i=>[i.time,i.title,i.subgroup].filter(Boolean).join(' · ')
  for(const day of days){
    if(!day.lessons.length)continue
    const box=node('details','')
    box.className='week-check'
    dayBoxes.set(day.date,box)
    box.open=!!day.issues.length
    box.append(node('summary',dateLabel(day.date)+' · пар '+day.lessons.length+(day.issues.length?' · проверить '+day.issues.length:'')))
    for(const {lesson,other,reason} of day.issues){
      const alert=node('section','')
      alert.append(node('strong',other?'Совпадение · '+reason:reason))
      for(const item of [other,lesson].filter(Boolean))alert.append(action(label(item)+' ›',()=>edit(item)))
      box.append(alert)
    }
    const flagged=new Set(day.issues.flatMap(i=>[i.lesson.id,i.other?.id]))
    for(const item of day.lessons.filter(i=>!flagged.has(i.id)))box.append(action(label(item)+' ›',()=>edit(item)))
    page.append(box)
  }
  if(group.manager && count)page.append(action('Массовая замена',()=>bulkLessonEdit(here)))
}
function scheduleWork(back=workspacePanel) {
  if (!group.canEdit) return
  const content=workScreen('Инструменты расписания',back)
  const here=()=>scheduleWork(back)
  const source=node('section','')
  source.className='entry-finish'
  const upload=action('Загрузить фото или файл',()=>{view='schedule';scheduleImport(here)})
  upload.className='primary'
  source.append(node('h3','Импорт расписания'),node('p','Фото, скриншот, PDF, Excel или текст. Сначала проверь черновик. Существующие пары останутся, пока ты не заменишь их или не сбросишь расписание.'),upload,
    action('Добавить пару вручную',()=>{view='schedule';editor({kind:'lesson'},here)}))
  content.append(source)
  const audit=groupReview()
  content.append(action('Проверка недели'+(audit.issues?' · '+audit.issues:''),()=>reviewWeek(here)))
  if(group.owner)taskGroup(content,'Настройки',[
    ['Пары, обед и окна','Звонки, смены, подгруппы и первая неделя',()=>scheduleSettings(here)],
    ['Праздники и каникулы','Когда группа отдыхает',()=>holidaySettings(here)]
  ])
  const tasks=[]
  const hasDay=group.items.some(item=>item.date===selected && item.kind==='lesson' && !item.cancelled)
  const weekStart=monday(selected)
  const lastWeek=offset(monday(today),-7)
  if(group.items.some(i=>i.kind==='lesson' && !i.cancelled && i.date>=lastWeek && i.date<monday(today)))
    tasks.push(['Повторить прошлую неделю','Проверить пары и выходные перед копированием',()=>openScheduleCopy(true,here,lastWeek)])
  if (group.items.some(item=>item.date>=weekStart && item.date<=offset(weekStart,6) && item.kind==='lesson' && !item.cancelled))
    tasks.push(['Копировать пары','Повторить пары с сохранением оригинала',()=>openScheduleCopy(!hasDay,here)])
  if (group.manager) {
    tasks.unshift(['Перенести пары','Выбрать занятия, дату и сдвиг времени',()=>dayEditor('move',here)],
      ['Сократить пары','Изменить время окончания за день',()=>dayEditor('shorten',here)])
    if(group.dayUndo?.length) tasks.unshift(['Отменить изменение дня','Проверить и вернуть прежние дату и время',()=>undoDayEditor(here)])
    tasks.push(['Заменить сразу у нескольких пар','Аудитория или преподаватель на выбранный день',()=>bulkLessonEdit(here)])
    tasks.push(['История копирования','Отменить или вернуть последний пакет',()=>copyHistory(here)])
    tasks.push(['История импорта','Проверить или восстановить последний импорт',()=>importHistory(here)])
  }
  taskGroup(content,'Изменения и история',tasks)
  if(group.owner){
    const info=demo?{...resetPlan(group),until:group.importTrash?.until}:group.scheduleReset
    if(info?.until>Date.now()){
      const restore=action('Восстановить расписание',()=>groupConfirmation('recover_schedule',here))
      content.append(node('p','Вернуть пары можно до '+new Date(info.until).toLocaleString('ru')),restore)
    }else if(info?.count){
      const reset=action('Сбросить всё расписание',()=>groupConfirmation('reset_schedule',here))
      reset.className='danger-action'
      content.append(reset)
    }
  }
}
function workspacePanel(back=mainMenu) {
  if (!group.canEdit) return
  const content=workScreen('Рабочий стол',typeof back==='function'?back:mainMenu)
  const here=()=>workspacePanel(back)
  const quick=[
    ['Добавить пару','Выбранный день · '+dateLabel(selected),()=>{view='schedule';editor({},here)}],
    ['Импорт и копирование','Загрузить файл или повторить расписание',()=>scheduleWork(here)]
  ]
  if (group.manager) quick.unshift(['Пульт на сегодня',group.owner?'Пары, заявки и письма':'Пары и заявки',()=>openDaily(here)])
  if (group.manager) quick.push(['Объявление','Сообщить группе или поставить срок',()=>newsEditor(null,here)])
  taskGroup(content,'Быстрые действия',quick)
  if (group.manager) {
    const students=Object.keys(group.requests).length
    const learning=[
      ['Посещаемость','Опросы, отметки и отчёты',()=>openAttendance(here).list()],
      ['Предметы','Шкалы, форма сдачи и заметки',()=>openStudy({catalog:true,back:here})],
      ['Внести оценки','Ведомость текущего семестра',()=>openStudy({back:here,enterGrades:true})],
      ['Оценки и архив','Итоги, семестры и PDF',()=>openStudy({back:here})],
      ['План занятий','Проведённые пары и остаток',()=>openLessonPlan(here)]
    ]
    if (group.owner) learning.push(['Учебные долги','Открытые и закрытые работы',()=>openFollowups(here)])
    taskGroup(content,'Учёба',learning.filter((_,i)=>enabled(i===0?'attendance':'grades')))
    const groupTasks=[
      ['Заявки на вступление',students?'На рассмотрении · '+students:'Проверить новые заявки',()=>applicationInbox(here)],
      ['Управление группой','Настройки и права участников',()=>manage(here)],
      ['История действий','Что меняли староста и заместитель',()=>openActivity(here)]
    ]
    if (group.invitesOpen) groupTasks.splice(1,0,['Пригласить студента','Одноразовая ссылка и код',()=>invitation(here)])
    else if (group.owner) groupTasks.splice(1,0,['Приём заявок закрыт','Настройки приглашений',settings])
    if (group.owner) groupTasks.push(
      ['Письма старосте','Ответить на личные вопросы',()=>openLeaderMail(undefined,here)],
      [demo?'Пробный запуск':'Первый запуск группы','Расписание, приглашение и проверка лички',()=>groupSetup(here)]
    )
    taskGroup(content,'Группа',groupTasks)
  }
}
function examplePanel(back=mainMenu) {
  if (!demo) return
  const content=workScreen('Все примеры',typeof back==='function'?back:mainMenu)
  const here=()=>examplePanel(back)
  const role=node('label','Роль в демо')
  const select=node('select','')
  for (const [value,name] of Object.entries(guideRoles)) select.add(new Option(name,value))
  select.value=group.role
  select.onchange=()=>{
    selectDemoRole(group,select.value)
    render()
    here()
    notice('Роль в демо · '+groupRole(group))
  }
  role.append(select)
  content.append(role)
  taskGroup(content,'Студент',[
    ['Объявление администратора','Пример технических работ без рассылки',()=>{
      group.servicePost={created_at:new Date().toISOString(),body:'Демо · Технические работы\n\nПример сообщения. С 20:00 до 20:15 обновим импорт расписания. Остальные разделы будут доступны.'}
      openGuideBoard('schedule')
      el('servicePost').scrollIntoView({block:'center'})
    }],
    ['Расписание и замены','Пары, задания и отменённая запись',()=>openGuideBoard('schedule')],
    ['Календарь','Дедлайны, контрольная и встреча',()=>openGuideBoard('calendar')],
    ['Объявления','Задание, материалы и новости группы',()=>openGuideBoard('news')],
    ['Мои оценки','Контрольные, итоги и прошлые семестры',()=>openStudy({personal:true,back:here})],
    ['Моя посещаемость','Отметки и отчёт за период',()=>openAttendance(here).report({personal:true},here)],
    [group.owner?'Письма старосте':'Написать старосте','Вопрос и пример ответа',()=>openLeaderMail(undefined,here)]
  ])
  const practice=[
    ['Пробный запуск','Пройти смену, опрос и проверку лички',()=>groupSetup(here)],
    ['Пробные файлы','CSV посещаемости и PDF оценок',()=>demoFiles(here)],
    ['Пример регистрации','ФИО, код приглашения и создание группы',()=>{
      el('modal').close()
      toggleRegistrationDemo()
    }]
  ]
  const free=[...Array(15).keys()].map(day=>offset(today,day))
    .find(date=>!visibleBoardItems().some(item=>item.date===date))
  if (free) practice.push(['Свободный день','Как выглядит расписание без пар',()=>{
    openGuideBoard('schedule')
    selected=free
    render()
  }])
  if (group.canEdit) practice.unshift(['Рабочий стол','Инструменты текущей роли',()=>workspacePanel(here)])
  taskGroup(content,'Попробовать самому',practice)
  content.append(action('Вернуть исходные примеры',()=>{
    if (!confirm('Сбросить изменения в демогруппе?')) return
    sample=createDemoGroup(localDate(),deviceTimeZone)
    sample.holidays=initialCalendar(localDate())
    sample.periods=demoPeriods(localDate())
    group=sample
    selected=today
    render()
    here()
    notice('Примеры восстановлены')
  }))
}
function shortcuts() {
  const links=[
    ['coach','Мой помощник',back=>openCoach(back),'пропуски прогноз подъём экзамены'],
    ['bag','Что взять с собой',back=>openCoach(back,'bags'),'список вещи материалы'],
    ['revision','Подготовка к экзаменам',back=>openCoach(back,'exams'),'темы сдача'],
    ['prepare','Собраться на завтра',back=>prepareTomorrow(back),'подготовка материалы пары выход'],
    ['day','Мой день',back=>openMyDay(back),'таймер сейчас'],
    ['addTask','Добавить задачу',back=>openPlanner(back,{create:true}),'новая личная'],
    ['notes','Личные заметки',back=>subjectNotes(back),'по предмету записать'],
    ['travel','Когда выйти',back=>travelSettings(back),'дорога время напоминание'],
    ['quiet','Тихие часы',back=>quietHours(back),'ночь звук уведомления тишина'],
    ['week','Моя неделя',back=>weekReview(0,back),'нагрузка'],
    ['updates','Что нового',back=>releaseCenter(back),'обновления версии'],
    ['settings','Настройки уведомлений',back=>notificationSettings(back),'сводка подписки'],
    ['layout','Вид расписания',back=>layoutSettings(back),'плотность компактный режим'],
    ['mail',group.owner?'Входящие письма':'Написать старосте',back=>openLeaderMail(group.owner?undefined:'other',back),'связаться сообщение'],
    ['holidays','Праздники и каникулы',back=>holidaySettings(back),'выходные отдых'],
    ['tasks','Мои задачи',back=>openPlanner(back),'планировщик заметки домашнее задание'],
    ['marks','Оценки',back=>openStudy({back,personal:true}),'баллы успеваемость'],
    ['roll','Посещаемость',back=>openAttendance(back).list(),'журнал опросы'],
    ['subjects','Предметы',back=>openStudy({back,catalog:true}),'экзамены зачёты'],
    ['alerts','Уведомления',back=>center(back),'новости'],
    ['archive','Архив оценок',back=>openStudy({back,archive:true}),'семестры'],
    ['plan','План занятий',back=>openLessonPlan(back)],
    ['profile','Профиль',back=>openProfile(back),'настройки']
  ]
  if(group.canEdit) links.unshift(['work','Рабочий стол',back=>workspacePanel(back),'расписание импорт файлы'])
  if(group.manager) links.unshift(['move','Перенести пары',back=>dayEditor('move',back),'сдвиг расписание замена перенос'],['daily','Пульт дня',back=>openDaily(back),'заявки письма'],['post','Объявление',back=>newsEditor(null,back),'создать публикацию'])
  if(group.canEdit) links.push(['import','Импорт расписания',back=>scheduleImport(back),'файл фото таблица pdf'])
  if(group.owner) links.push(['bells','Пары, обед и окна',back=>scheduleSettings(back),'настройки звонки перерыв подгруппы'])
  if(canReviewApplications()) links.push(['applications','Заявки на вступление',back=>applicationInbox(back),'принять отклонить'])
  return links.filter(([id])=>!(['marks','archive','subjects'].includes(id) && !enabled('grades')) &&
    !(id==='roll' && !enabled('attendance'))).map(([id,title,open,keywords])=>({id,title,open:back=>{trackShortcut(id);open(back)},keywords,section:true}))
}
function favoriteIds(links) {
  const ids=(preference(accountKey()+':favorites') ?? (group.canEdit?'subjects,import':'subjects,day')).split(',')
  return [...new Set(ids)].filter(id=>links.some(link=>link.id===id)).slice(0,3)
}
function paintFastBar() {
  const bar=el('fastBar')
  const links=shortcuts()
  const ids=favoriteIds(links)
  el('studentCoach').hidden=group.manager || ids.includes('coach')
  const signature=JSON.stringify([accountKey(),group.role,group.owner,group.manager,group.canEdit,ids])
  if(bar.dataset.layout===signature && bar.children.length===ids.length) return
  bar.dataset.layout=signature
  bar.replaceChildren()
  bar.hidden=!ids.length
  for(const id of ids) {
    const link=links.find(item=>item.id===id)
    bar.append(action(link.title,()=>link.open(()=>el('modal').close())))
  }
}
function accessMenu(back=mainMenu,customize=false,query='',initialCount=15) {
  const sections=shortcuts()
  quickAccess({today,show,action,node,group,items:visibleBoardItems(),news:visibleBoardNews(),sections,back,customize,query,initialCount,dateLabel,
    reopen:(q,n)=>accessMenu(back,false,q,n),
    openItem:(item,go,course)=>course?openStudy({courseTitle:item.title,back:go}):itemDetails(item,linkedNews(item),group.canEdit,group.manager,go),
    openNews:(item,go)=>show('Объявление',go).append(newsCard(item)),
    openTask:(item,go)=>openPlanner(go,item),
    openNote:(name,go)=>subjectNotes(go,name),
    recent:recentSections(sections),clearRecent:()=>preference(accountKey()+':recent',''),
    favorites:favoriteIds(sections),store:ids=>{preference(accountKey()+':favorites',ids.join(','));void syncLayout('favorites',ids);paintFastBar()}})
}
function groupSections(){
  const keys=new Set([...(group.shortcuts||['tasks','grades','attendance']),...(group.menuSections||[])])
  const sections=[]
  const add=(key,ru,en,open)=>{if(keys.has(key))sections.push([t(ru,en),open,key])}
  add('calendar','Календарь','Calendar',()=>openGuideBoard('calendar'))
  add('news','Объявления','News',()=>openGuideBoard('news'))
  add('holidays','Праздники и каникулы','Holidays and breaks',()=>holidaySettings(mainMenu))
  add('homework','Домашние задания','Homework',()=>openPlanner(mainMenu,{homeworkOnly:true}))
  add('tasks','Мои задачи','My tasks',()=>openPlanner(mainMenu))
  if(enabled('grades')){
    add('subjects','Предметы','Subjects',()=>openStudy({catalog:true,back:mainMenu}))
    add('grades','Оценки и архив','Grades and archive',()=>openStudy({active:true,back:mainMenu}))
  }
  if(enabled('attendance')){
    add('attendance','Посещаемость','Attendance',()=>openAttendance(mainMenu).list())
    if(group.attendanceMode!=='journal')add('polls','Опросы по парам','Class polls',()=>openAttendance(mainMenu).list(true))
  }
  add('week','Моя неделя','My week',()=>weekReview(0,mainMenu))
  return sections
}
function mainMenu(full=false) {
  const restore=el('modal').open && !el('modal').classList.contains('section-drawer')?menuPosition:null
  menuPosition=null
  const content=show('Меню',undefined,{drawer:true})
  if(focusMode?.simple() && full!==true)return focusMode.drawer(content)
  if(demo && focusMode && group && !registrationDemo)content.append(focusMode.picker,focusMode.roleField)
  if(focusMode?.simple()){
    el('back').hidden=false
    el('back').onclick=()=>mainMenu()
  }
  const help=action('Инструкция в картинках',()=>openGuide(mainMenu))
  const files=action('Пробные файлы',()=>demoFiles(mainMenu))
  const demoMode=action(demo?'Выйти из демо':'Открыть демо',toggleDemo)
  if (!group || group.pending) {
    if (!unavailableForDemo()) {
      demoMode.className='primary'
      const preview=node('div','')
      preview.className='demo-entry'
      preview.append(node('h3','Демогруппа ИВТ-21'),node('p','Посмотри расписание, попробуй роли студента и старосты. Все данные вымышлены.'),demoMode)
      content.append(preview)
    }
    content.append(help)
    if (!group) content.append(files)
    content.append(supportLink())
    if (hasTelegram && !demo && !loading && !loadIssue) content.append(action('Участие и данные',()=>accountSettings(mainMenu)))
    return
  }
  const quick=node('div','')
  quick.className='access-tools'
  const tool=(name,key,open)=>{
    const button=action(name,open)
    button.prepend(symbol(key))
    button.classList.add('nav-tool')
    return button
  }
  const search=tool('Поиск','search',()=>accessMenu())
  search.classList.add('primary')
  quick.append(search,tool('Быстрые действия','workspace',()=>accessMenu(mainMenu,true)))
  content.append(quick)
  if(group.owner && !focusMode?.simple())content.append(tool(t('Режим и настройки группы','Group mode and settings'),'settings',settings))
  if(group.menuSections && focusMode?.current()==='pro'){
    const links=groupSections()
    if(links.length){
      const pinned=node('details','')
      pinned.className='pinned-sections'
      pinned.append(node('summary',t('Быстрые разделы','Shortcuts')+' · '+links.length))
      const list=node('div','')
      list.className='menu-links'
      for(const [label,open,key] of links){
        const button=action(label,open)
        button.prepend(symbol(key))
        list.append(button)
      }
      pinned.append(list)
      content.append(pinned)
    }
  }
  if(enabled('grades') && focusMode?.current()==='pro')content.append(tool('Мои цели','focus',()=>semesterGoals(mainMenu)))
  const updates=action(preference(accountKey()+':release')==='108'?'Что нового':'Что нового · Мой день и расписание',()=>releaseCenter(mainMenu))
  updates.className='release-entry'
  if(!demo || !focusMode)content.append(updates)
  const study=node('div','')
  study.className='menu-links'
  study.append(tool('Мой помощник','focus',()=>openCoach(mainMenu)),tool('Моя неделя','week',()=>weekReview()))
  if(enabled('grades'))study.append(tool('Предметы','subjects',()=>openStudy({catalog:true})),tool('Оценки и архив','grades',openStudy),tool('План занятий','calendar',openLessonPlan))
  if(enabled('attendance'))study.append(tool('Посещаемость','attendance',()=>openAttendance().list()))
  if (enabled('grades') && group.owner) study.append(tool('Учебные долги','homework',openFollowups))
  const groupLinks=node('div','')
  groupLinks.className='menu-links'
  groupLinks.append(tool('Моя группа','people',()=>directoryScreen()),tool('Мои задачи','tasks',()=>openPlanner(mainMenu)),tool('Центр уведомлений','news',()=>center(mainMenu)),
    tool(group.owner?'Письма старосте':'Написать старосте','mail',()=>openLeaderMail(group.owner?undefined:'other')))
  groupLinks.append(tool('Бот в чате группы','polls',()=>chatGuide(mainMenu)))
  groupLinks.append(tool('Праздники и каникулы','holidays',()=>holidaySettings(mainMenu)))
  if (group.canEdit) groupLinks.prepend(tool('Рабочий стол','workspace',()=>workspacePanel()))
  if (group.manager) groupLinks.append(tool('Управление группой','settings',manage))
  if (group.owner || demo) groupLinks.append(action(demo?'Пробный запуск':'Первый запуск группы',groupSetup))
  const profile=node('div','')
  profile.className='menu-links'
  profile.append(tool('Мой профиль','profile',()=>openProfile(mainMenu)),help)
  if (demo) profile.prepend(action('Все примеры и роли',()=>examplePanel()))
  if (demo) profile.append(action(registrationDemo?'В демогруппу':'Пример регистрации',()=>{
    el('modal').close()
    toggleRegistrationDemo()
  }),files)
  if (demo) profile.append(demoMode)
  const routes=node('nav','')
  routes.className='drawer-routes'
  routes.setAttribute('aria-label','Разделы группы')
  for (const [section,label] of [['schedule','Расписание'],['calendar','Календарь'],['news','Объявления']]) {
    const button=action(label,()=>openGuideBoard(section))
    button.prepend(symbol(section))
    if (view===section) button.setAttribute('aria-current','page')
    if (section==='news' && el('newsTab').dataset.unread) button.append(badge(el('newsTab').dataset.unread,'urgent-badge'))
    routes.append(button)
  }
  if (!guideSeen(welcomeGuideKey(group,demo))) {
    const intro=node('section','')
    intro.className='guide-intro'
    const text=node('div','')
    text.append(node('h2','Впервые здесь?'),node('p','Покажем на примерах, куда нажимать.'))
    const controls=node('div','')
    controls.className='guide-actions'
    const start=action('Показать',()=>openGuide(mainMenu))
    start.className='primary'
    controls.append(start,action('Убрать',()=>{dismissGuide();mainMenu()}))
    intro.append(text,controls)
    profile.append(intro)
  }
  study.classList.add('study-tiles')
  content.append(routes,dayLink(action,t('Мой день','My day'),()=>openMyDay(mainMenu)),node('h3','Учёба'),study,node('h3','Группа'),groupLinks,node('h3','Профиль и помощь'),profile,supportLink())
  if(restore) {
    content.scrollTop=restore.scroll
    el('modal').scrollTop=restore.outer
  }
}
function demoFiles(back) {
  const content=show('Пробные файлы',back)
  content.append(node('p','Сохрани и открой оба файла на телефоне. В примерах только вымышленные оценки и посещаемость.'))
  const csv=action('Сохранить пробный CSV',async()=>{
    csv.disabled=true
    try {
      await saveAttendanceReport({from:'2026-09-01',to:'2026-09-07',manager:false,
        totals:{present:3,late:1,absent:0,excused:1,unmarked:0}})
    } catch { notice('Не удалось сохранить CSV. Попробуй ещё раз.') }
    finally {csv.disabled=false}
  })
  const pdf=gradePdfControls({action,notice,label:'Подготовить пробный PDF',
    input:()=>({group:'Демогруппа',term:'Пробный семестр',rows:[
      {subject:'Математика',title:'Контрольная № 1',person:'Демо-студент',value:'9'},
      {subject:'Информатика',title:'Лабораторная № 2',person:'Демо-студент',value:'Зачёт'}
    ]})})
  const guide=node('small','В CSV проверь заголовок «На паре», в PDF — строки «Математика» и «Информатика».')
  content.append(csv,pdf,guide)
}
function setAvatar(container,name,photo) {
  const key=name+'|'+photo
  if (container.dataset.avatarKey===key) return
  container.dataset.avatarKey=key
  const initials=name.trim().split(/\s+/u).slice(0,2).map(part=>part.match(/\p{L}/u)?.[0] || '').join('')
  container.textContent=initials.toLocaleUpperCase('ru') || 'М'
  if (!photo) return
  const image=node('img','')
  image.alt=''
  image.hidden=true
  image.referrerPolicy='no-referrer'
  image.onload=()=>{
    if (image.parentNode!==container) return
    image.hidden=false
    container.replaceChildren(image)
  }
  image.src=photo
  container.append(image)
}
function demoLog(kind) {
  if (!demo || !group.manager || !Object.hasOwn(actions,kind)) return
  group.activity=[{kind,name:group.name,role:groupRole(group),at:Date.now()},...(group.activity || [])].slice(0,100)
}

function openActivity(back) {
  if (!group.manager) return
  const page=workScreen('История действий',back)
  const rows=group.activity || []
  page.append(node('small','Последние 100 изменений группы. Оценки и личные сообщения здесь не показываются.'))
  if (!rows.length) page.append(node('p','Здесь появятся изменения расписания, предметов и журнала.'))
  const filter=node('select','')
  filter.setAttribute('aria-label','Выбрать действие')
  filter.add(new Option('Все действия',''))
  for (const kind of new Set(rows.map(r=>r.kind))) filter.add(new Option(actions[kind],kind))
  const list=node('div','')
  list.className='activity-list'
  filter.onchange=()=>{
    list.replaceChildren()
    for(const entry of rows.filter(r=>!filter.value || filter.value===r.kind)){
      const line=node('article','')
      line.append(node('strong',actions[entry.kind]),node('span',entry.name+' · '+entry.role),
        node('small',new Date(entry.at).toLocaleString('ru',{dateStyle:'short',timeStyle:'short',timeZone:group.timeZone})))
      list.append(line)
    }
  }
  if(rows.length) {page.append(filter,list);filter.onchange()}
}

async function savePersonal(command,fields) {
  const current=group
  try {
    if (demo) {
      const personal=group.personal
      if(command==='travel_set' || command==='subject_note' || command==='quiet_set' || command==='layout_set' || command==='student_set') Object.assign(personal,updateHelper(personal,{...fields,action:command}))
      const task=personal.tasks.find(t=>t.id===fields.id)
      if (command==='task_add') personal.tasks.unshift({...fields,id:crypto.randomUUID(),done:false})
      if (command==='task_edit') Object.assign(task,fields)
      if (command==='task_delete') personal.tasks=personal.tasks.filter(t=>t!==task)
      if (command==='task_done') task.done=fields.done
      if (command==='homework_done') {
        personal.done=personal.done.filter(id=>id!==fields.id)
        if (fields.done) personal.done.push(fields.id)
      }
      if (command==='personal_read') personal.read=[...new Set([...fields.ids,...personal.read])].slice(0,1500)
    } else {
      const saved=await request(command,fields)
      if (!demo && group?.id===current.id && saved.version>=group.version) group=saved
    }
    if (group && !group.pending) {renderAlerts();renderNextUp()}
  } catch(error) {
    notice(error.message)
    throw error
  }
}
function rememberRead(ids) {
  const known=new Set(group.personal.read)
  const fresh=ids.filter(id=>!known.has(id)).slice(0,1500)
  if (fresh.length) void savePersonal('personal_read',{ids:fresh}).catch(()=>{})
}
function openPlanner(back=mainMenu,initial) {
  planner({initial,draft:attachDraft,show:academicScreen('profile'),node,action,group:()=>group,save:savePersonal,back,news:visibleBoardNews,dateLabel,today})
}
function openDaily(back=mainMenu,reloaded=false) {
  if (!group?.manager) return
  dailyPanel({show:moduleScreen('daily',workScreen),node,action,back,applications:applicationInbox,letters:here=>openLeaderMail(undefined,here),
    openLesson:(lesson,here,journal)=>openAttendance(here).pair(lesson,here,null,journal),
    replace:(lesson,here)=>{
      const item=group.items.find(row=>row.id===lesson.id)
      if(!item || item.cancelled)return notice('Пара изменилась. Обнови расписание.')
      quickLessonChange(item,here,()=>here())
    },
    debts:group.owner && enabled('grades')?openFollowups:null,
    review:reviewWeek,
    tools:[
      ['Массовая замена',bulkLessonEdit],
      ...(group.owner && enabled('grades')?[['Помощь по предметам',here=>openFollowups(here,true)]]:[]),
      ...(enabled('attendance')?[['По предметам',here=>openAttendance(here).report({courses:true,period:'month'},here)]]:[]),
      ['История действий',openActivity],
      [group.owner?'Участники и роли':'Состав группы',group.owner?manage:directoryScreen],
      ...(group.owner && !demo?[['Передача группы',accountSettings]]:[])
    ],
    openDate:date=>openCalendarDay(date),
    async load() {
      const exams=enabled('grades')?examEvents(group,today).filter(e=>e.date>=today && e.date<=offset(today,7)):[]
      const review=groupReview()
      if (!demo) {
        const current=group
        const result=await request('daily_panel')
        if(group!==current)throw new Error('Группа обновилась. Открой пульт заново.')
        if(result.version!==undefined && result.version!==current.version){
          if(reloaded){reloaded=false;throw new Error('В группе снова появились изменения. Обнови пульт.')}
          const fresh=await request('load')
          if(group!==current || fresh?.id!==current.id || !fresh.manager)throw new Error('Доступ изменился. Вернись на главную.')
          group=fresh
          render()
          if(el('modal').open && el('modal').dataset.module==='daily')openDaily(back,true)
          return
        }
        reloaded=false
        return {...result.panel,exams,review}
      }
      const lessons=visibleBoardItems().filter(i=>i.kind==='lesson' && i.date===today && !i.cancelled)
        .sort((a,b)=>a.time.localeCompare(b.time)).map(item=>{
          if(!enabled('attendance'))return item
          const report=demoAttendance('attendance_get',{lessonId:item.id},group,today).attendance
          return {...item,canOpen:report.canOpen,canRecord:report.canRecord,reminded:report.reminded,polled:report.polled,open:report.open,missing:report.students.filter(s=>!s.answer).map(s=>s.name),
            unmarked:report.students.filter(s=>!s.fact).length}
        })
      const panel={lessons,requests:Object.keys(group.requests).length,mode:enabled('attendance')?group.attendanceMode || 'both':'off',exams,review}
      if(['journal','both'].includes(panel.mode)){
        panel.previous=visibleBoardItems().filter(i=>i.kind==='lesson' && i.date===offset(today,-1) && !i.cancelled)
          .map(item=>{
            const report=demoAttendance('attendance_get',{lessonId:item.id},group,today).attendance
            return {...item,unmarked:report.canRecord?report.students.filter(s=>!s.fact).length:0}
          }).filter(i=>i.unmarked)
      }
      if(group.owner && enabled('grades'))panel.debts=(group.demoFollowups || []).filter(r=>!r.resolved && group.studyMembers[r.student]).length
      if (group.owner) panel.letters=group.demoMail.filter(m=>!m.readAt && !m.reply).length
      return panel
    }})
}
function center(back=mainMenu,selectedTab='Все',searchText='') {
  const page=academicScreen('profile')('Центр уведомлений',back)
  const here=()=>center(back,selectedTab,query.value)
  const tabs=node('div','')
  tabs.className='center-tabs'
  const list=node('div','')
  list.className='activity-list'
  const upcoming=examEvents(group,today).filter(e=>e.date>=today)
  const notices=visibleBoardNews().filter(recentNews)
  const events=visibleBoardItems().filter(i=>i.kind==='event' && !i.cancelled && i.date>=today)
  const read=new Set(group.personal.read)
  const changes=editList().map(r=>({
    id:'edit:'+r.id,category:'Замены',requiresAck:r.active && r.mine && !r.seen,
    type:!r.active?'Архив':r.mine && !r.seen?'Нужно подтвердить':r.seen?'Подтверждено':'Замена',
    label:r.after.title,detail:[dateLabel(r.after.date),r.after.time,r.after.cancelled?'Отмена':r.after.room].filter(Boolean).join(' · '),
    open:()=>editDetail(r,here)
  }))
  const tasks=group.personal.tasks.filter(t=>!t.done && t.date && t.date<=offset(today,7)).sort((a,b)=>a.date.localeCompare(b.date))
  const feed=[
    ...changes.filter(r=>r.requiresAck),
    ...tasks.map(t=>({id:'task:'+t.id+':'+t.date+':'+(t.time || '')+':'+t.title,category:'Задачи',
      type:t.date<today?'Срок прошёл':t.date===today?'Сегодня':'На неделе',label:t.title,
      detail:[dateLabel(t.date),t.time].filter(Boolean).join(' · '),open:()=>openPlanner(here,t)})),
    ...nextHolidays(group,today).filter(r=>r.lead && r.date<=offset(today,r.lead)).map(r=>({
      id:'holiday:'+r.id+':'+(r.annual?r.date:r.from),category:'Календарь',type:r.off?'День без пар':'Праздник',
      label:r.title,detail:dateLabel(r.date),open:()=>openCalendarDay(r.date)})),
    ...changes.filter(r=>!r.requiresAck),
    ...notices.map(n=>({id:'n'+n.id+n.publishedAt,category:'Новости',type:n.urgent?'Срочно':newsTypes[n.type] || 'Объявление',label:n.title,detail:dateLabel(n.publishedAt),open:()=>{
      const detail=academicScreen('profile')('Объявление',here)
      detail.append(newsCard(n))
    }})),
    ...[...events,...upcoming].sort((a,b)=>a.date.localeCompare(b.date)).map(e=>({
      id:'e'+e.id+e.date+e.time,category:'Календарь',type:e.exam?'Аттестация':'Событие',label:e.title,
      detail:dateLabel(e.date)+' · '+(e.time || e.room),open:()=>openCalendarDay(e.date)})),
    ...(enabled('grades')?group.study || []:[]).filter(t=>!t.closedAt).flatMap(t=>t.grades.filter(g=>g.student===group.uid).map(g=>({
      id:'g'+JSON.stringify([t.id,g.title,g.subject,g.value,g.recordedAt]),category:'Оценки',type:g.subject,
      label:g.title+' · '+g.value,detail:'Открыть предмет',open:()=>openStudy({courseTitle:g.subject,back:here})})))
  ]
  for(const entry of editList()) if(entry.seen) read.add('edit:'+entry.id)
  const unread=r=>r.requiresAck || !read.has(r.id)
  const visible=name=>feed.filter(r=>name==='Все' || (name==='Новые'?unread(r):name===r.category))
  const mark=action('Прочитать все',async()=>{
    mark.disabled=true
    mark.textContent='Сохраняем…'
    try {
      await savePersonal('personal_read',{ids:visible(selectedTab).filter(r=>!r.requiresAck && !read.has(r.id)).map(r=>r.id).slice(0,1500)})
      for(const id of group.personal.read) read.add(id)
    } catch { /* The list remains available for retry. */ }
    if(mark.isConnected) draw(selectedTab)
  })
  const filters=['Все','Новые','Замены','Задачи','Новости','Календарь',...(enabled('grades')?['Оценки']:[])]
  const query=node('input','')
  query.type='search'
  query.value=searchText
  query.placeholder='Поиск по уведомлениям'
  query.setAttribute('aria-label',query.placeholder)
  query.oninput=()=>draw(selectedTab)
  function draw(name) {
    selectedTab=name
    list.replaceChildren()
    for(const b of tabs.children) b.setAttribute('aria-pressed',String(b.textContent===name))
    const rows=visible(name)
    const pending=rows.filter(r=>!r.requiresAck && !read.has(r.id)).length
    mark.hidden=!pending || !!query.value.trim()
    mark.textContent=pending?'Прочитать в разделе · '+pending:rows.some(r=>r.requiresAck)?'Замены подтверждаются отдельно':'Всё прочитано'
    mark.disabled=!pending
    const search=query.value.trim().toLowerCase()
    for(const row of rows.filter(r=>[r.type,r.label,r.detail].join(' ').toLowerCase().includes(search))){
      const button=action('',()=>{if(!row.requiresAck && !read.has(row.id)) rememberRead([row.id]);row.open()})
      button.className='center-row'
      button.dataset.unread=String(unread(row))
      button.dataset.tone=row.requiresAck?'confirm':['Срочно','Срок прошёл'].includes(row.type)?'urgent':'normal'
      button.append(symbol(({'Замены':'change','Новости':'news','Задачи':'tasks','Календарь':'calendar','Оценки':'grades'})[row.category]))
      button.append(node('small',row.type+(unread(row) && !row.requiresAck?' · Новое':'')),node('strong',row.label),node('span',row.detail))
      list.append(button)
    }
    if(!list.children.length) list.append(node('p',search?'Ничего не найдено. Измени запрос.':'Здесь пока нет уведомлений.'))
  }
  for(const name of filters) tabs.append(action(name,()=>draw(name)))
  tabs.classList.add('inbox-tabs')
  page.append(query,tabs,mark,list,action('Настроить уведомления',()=>notificationSettings(here)))
  draw(selectedTab)
  activeCenter={list,refresh:()=>{
    const scroll=page.scrollTop
    here()
    page.scrollTop=scroll
  }}
}
function openProfile(back=mainMenu) {
  const content=academicScreen('profile')('Мой профиль',back)
  const returnTo=()=>openProfile(back)
  const identity=node('div','')
  identity.className='profile-identity'
  const avatar=node('span','')
  avatar.className='profile-initials profile-avatar'
  avatar.setAttribute('aria-hidden','true')
  setAvatar(avatar,group.name,demo?'':telegramPhoto)
  const person=node('div','')
  person.append(node('h3',group.name),node('small',[group.code,groupRole(group)].filter(Boolean).join(' · ')))
  const age=accountAge(demo?'2025-09-01T10:00:00':firstSeen,new Date(),t('ru','en')==='en')
  identity.append(avatar,person)
  const companion=age?companionCard({age,t,node,action,back:returnTo,show:academicScreen('profile'),
    variant:group.personal?.layout?.companion,
    save:value=>savePersonal('layout_set',{field:'companion',value})}):null
  const soon=node('div','')
  soon.className='profile-future'
  const plans=node('div','')
  soon.append(node('span',t('Скоро','Coming soon')),plans)
  plans.append(node('s',t('Ранги за стаж','Membership ranks')),
    node('s',t('Призы','Rewards')),node('s',t('Мировой рейтинг групп','Global group rankings')))
  const info=node('dl','')
  info.className='profile-facts'
  for (const [label,value] of [['Подгруппа',group.subgroup || 'Не назначена'],['Вуз или колледж',group.institution]]) {
    if (!value) continue
    const item=node('div','')
    item.append(node('dt',label),node('dd',value))
    info.append(item)
  }
  const links=node('div','')
  links.className='menu-links'
  if(enabled('grades'))links.append(action('Предметы',()=>openStudy({catalog:true,back:returnTo})),action('Мои оценки',()=>openStudy({personal:true,back:returnTo})))
  if(enabled('attendance'))links.append(action('Моя посещаемость',()=>openAttendance().report({personal:true},returnTo)))
  links.append(action('Мои уведомления',()=>notificationSettings(returnTo)))
  const quick=node('div','')
  quick.className='work-grid'
  quick.append(icon(action('Мои задачи',()=>openPlanner(returnTo)),'planner'),icon(action('Центр уведомлений',()=>center(returnTo)),'bell'),action('Как пользоваться',()=>openGuide(returnTo)))
  const theme=action('',()=>{el('theme').click();paintTheme()})
  function paintTheme(){theme.textContent=document.documentElement.dataset.theme==='dark'?'Включить светлую тему':'Включить тёмную тему'}
  paintTheme()
  if(enabled('grades'))quick.append(action('Цели на семестр',()=>semesterGoals(returnTo)))
  quick.append(action('Мои достижения',()=>personalMilestones(returnTo)),action('Быстрые действия',()=>accessMenu(returnTo,true)))
  quick.append(action('Настроить главную',()=>{
    const page=show('Настроить главную',returnTo)
    page.append(node('small','Вид главной синхронизируется в группе. Экономия трафика и вибрация зависят от устройства.'))
    for(const [key,name,defaultOn] of [['timing','Ближайшая пара и таймер',true],['events','Ближайший дедлайн или событие',true],['details','Учебное заведение и подгруппа',true],['dense','Компактное расписание',false],['compact','Компактные кнопки группы',false],['lite','Экономить трафик · без картинок свободного дня',false],['vibration','Отклик при выборе отметки в Telegram',false]]) {
      const field=node('label','')
      field.className='home-switch'
      const input=node('input','')
      input.type='checkbox'
      input.checked=(preference(accountKey()+':'+key) ?? (defaultOn?'on':'off'))==='on'
      input.onchange=()=>{
        preference(accountKey()+':'+key,input.checked?'on':'off')
        if(!['lite','vibration'].includes(key)) void syncLayout(key,input.checked)
        nextUpKey=''
        render()
      }
      field.append(input,node('span',name))
      page.append(field)
    }
  }))
  quick.append(theme,action('Цвет оформления',()=>{
    const page=show('Цвет оформления',returnTo)
    page.append(node('p','Выбери акцент для кнопок и выделений. Он сохранится в этом браузере для светлой и тёмной темы.'))
    const buttons=[]
    for(const [key,name,color] of [['mint','Мята','#299c7c'],['ocean','Океан','#448fe0'],['iris','Ирис','#9766d0'],['rose','Вишня','#cb547c']]){
      const button=action('',()=>{
        document.documentElement.dataset.palette=key
        try {localStorage.setItem('mp-palette',key)} catch {notice('Цвет включён до перезагрузки')}
        for(const b of buttons) b.setAttribute('aria-pressed',String(b===button))
      })
      button.className='palette-option'
      button.setAttribute('aria-pressed',String((document.documentElement.dataset.palette || 'mint')===key))
      const dot=node('span','')
      dot.style.backgroundColor=color
      button.append(dot,node('strong',name))
      buttons.push(button)
      page.append(button)
    }
  }),action('Изменить ФИО',()=>editProfileName(returnTo)))
  const credits=node('a','Иконки · Tama Design на Flaticon')
  credits.href='https://www.flaticon.com/authors/tama-design'
  credits.target='_blank'
  credits.rel='noopener noreferrer'
  credits.className='icon-credit'
  const languagePicker=locale.select(async language=>{
    if(!demo){
      try{group=await request('language',{language})}
      catch{notice(t('Язык изменён на этом устройстве','Language changed on this device'))}
    }
    render()
    if(languagePicker.isConnected && el('modal').open) returnTo()
  })
  content.append(identity,languagePicker,info,quick,node('h3',t('Учёба и подписки','Studies and subscriptions')),links)
  if(group.owner)identity.after(action(t('Режим и настройки группы','Group mode and settings'),settings))
  if(group.owner && !group.items.some(i=>i.kind==='lesson'))identity.after(action(t('Настроить расписание и пригласить','Set up timetable and invite'),()=>firstGroupSteps()))
  if(demo && focusMode)identity.after(focusMode.picker,focusMode.roleField)
  if(companion)identity.after(companion)
  const journal=gradebookLink(group.gradebookUrl)
  if (enabled('grades') && journal) content.append(journal)
  content.append(supportLink(),action('Участие и данные',()=>accountSettings(returnTo)),credits,soon)
}
function accountSettings(back) {
  const content=show('Участие и данные',back)
  content.append(node('p','После выхода вернуться можно по новой ссылке и после одобрения старостой.'))
  if (group?.owner && !demo) {
    const deputy=Object.keys(group.roles || {}).find(id=>group.roles[id]==='deputy' && group.members[id])
    content.append(node('p',deputy
      ? 'Передай группу заместителю, чтобы участники сохранили доступ к общим материалам.'
      : 'Назначь заместителя в управлении группой. После передачи ему группы можно выйти или удалить профиль.'))
    if (deputy) {
      const transfer=action('Передать группу · '+group.members[deputy],()=>{
        const confirmation=show('Передать группу?',()=>accountSettings(back))
        confirmation.append(node('p','Новым старостой станет '+group.members[deputy]+'. Ты останешься участником группы.'))
        const confirm=action('Подтвердить передачу',async()=>{
          confirm.disabled=true
          try {
            group=await request('transfer_owner',{student:deputy,confirmed:true})
            render()
            accountSettings(back)
            notice('Группа передана')
          } catch (error) {notice(error.message)}
          finally {confirm.disabled=false}
        })
        confirm.className='danger-action'
        confirmation.append(confirm)
      })
      content.append(transfer)
    }
    return
  }
  if (group && !group.pending) content.append(action('Выйти из группы',()=>confirmAccount(false,()=>accountSettings(back))))
  const erase=action('Удалить профиль и учебные данные',()=>confirmAccount(true,()=>accountSettings(back)))
  erase.className='danger-action'
  content.append(erase)
}
function confirmAccount(erase,back) {
  const content=show(erase?'Удалить профиль?':'Выйти из группы?',back)
  content.append(node('p',erase
    ? 'Будут удалены ФИО, заявка, персональные оценки, посещаемость и письма старосте в Междупарье. Действие необратимо. Сообщения в Telegram и обращения в поддержку сохраняются отдельно.'
    : 'Расписание, объявления и уведомления группы станут недоступны. Учебные записи сохранятся для возврата после одобрения.'))
  const button=action(demo?'Завершить демонстрацию':erase?'Удалить данные':'Подтвердить выход',async()=>{
    if (demo) return toggleDemo()
    button.disabled=true
    try {
      await request(erase?'delete_profile':'leave_group',{confirmed:true})
      if(erase)firstSeen=null
      applicationClosed=false
      el('modal').close()
      await start()
      notice(erase?'Профиль удалён':'Ты вышел из группы')
    } catch (error) {notice(error.message)}
    finally {button.disabled=false}
  })
  button.className='danger-action'
  content.append(button)
}
function fullNameFields(current='') {
  const section=node('div','')
  section.className='name-fields'
  const [family='',given='',...rest]=current.trim().split(/\s+/u)
  for (const [name,text,autocomplete,value] of [
    ['family','Фамилия','family-name',family],['given','Имя','given-name',given],
    ['patronymic','Отчество','additional-name',rest.join(' ')]
  ]) {
    const label=node('label','')
    label.className='floating-field'
    const input=node('input','')
    Object.assign(input,{name,autocomplete,value,placeholder:' ',required:true,maxLength:80})
    input.addEventListener('input',()=>input.setCustomValidity(''))
    label.append(input,node('span',text))
    section.append(label)
  }
  const patronymic=section.querySelector('[name=patronymic]')
  const label=node('label','')
  label.className='name-option'
  const noPatronymic=node('input','')
  Object.assign(noPatronymic,{type:'checkbox',name:'noPatronymic'})
  const sync=()=>{
    patronymic.disabled=noPatronymic.checked
    patronymic.required=!noPatronymic.checked
    patronymic.closest('label').hidden=noPatronymic.checked
  }
  noPatronymic.onchange=sync
  noPatronymic.checked=Boolean(family && given && !rest.length)
  sync()
  label.append(noPatronymic,node('span','У меня нет отчества'))
  section.append(label)
  return section
}
function profileName(form) {
  const fields=form.elements
  const noPatronymic=fields.noPatronymic.checked
  const inputs=[fields.family,fields.given,...(noPatronymic?[]:[fields.patronymic])]
  for (const input of inputs) {
    if (/^\p{L}[\p{L}\p{M}]*(?:[’'\p{Pd}]\p{L}[\p{L}\p{M}]*)*$/u.test(input.value.trim())) continue
    input.setCustomValidity(t('Укажи одну часть ФИО буквами. Можно использовать дефис или апостроф.'))
    input.reportValidity()
    throw new Error('Проверь поля ФИО.')
  }
  const name=inputs.map(input=>input.value.trim()).join(' ')
  if (name.length>80) throw new Error('ФИО должно быть не длиннее 80 символов.')
  return {name,noPatronymic}
}
function editProfileName(back) {
  const content=show('Изменить ФИО',back)
  const form=node('form','')
  form.append(fullNameFields(group.name),node('p','Эти данные используются в списке группы.'))
  const save=node('button','Сохранить')
  save.className='primary'
  const status=node('small','')
  status.className='profile-error'
  status.setAttribute('role','status')
  form.append(save,status)
  content.append(form)
  form.onsubmit=async event=>{
    event.preventDefault()
    save.disabled=true
    status.textContent=''
    try {
      const fields=profileName(form)
      if (demo) {
        group.name=fields.name
        group.studyMembers[group.uid]=fields.name
      } else {
        const previous=group
        const saved=await request('profile_name',fields)
        if (group?.id!==previous.id || demo) return
        if (saved.version>=group.version) group=saved
      }
      render()
      if (form.isConnected && form.closest('dialog')?.open) {
        back()
        notice('ФИО сохранено')
      }
    } catch (error) {
      status.textContent=error.message
    } finally {save.disabled=false}
  }
}
function openLessonPlan(back=mainMenu) {
  if(!enabled('grades'))return moduleWarning('grades')
  return showLessonPlan({show:moduleScreen('grades',show),node,action,back:typeof back==='function'?back:mainMenu,openStudy,group:()=>group,dateLabel,
    async request(command,fields) {
      if (!demo) return privateGroupAction(command,fields)
      const term=group.study.find(term=>!term.closedAt)
      const lesson=group.items.find(item=>item.kind==='lesson' && item.date<today && !item.cancelled)
      term.lessonPlan ??= {
        period:{from:offset(today,-30),to:offset(today,90)},
        rows:lesson?[{id:'sample-plan',subject:lesson.title,format:lesson.format,subgroup:'',
          unit:'hours',amount:32,hoursPerPair:2,source:'Пример учебного плана'}]:[]
      }
      const data={...group,terms:group.study,members:group.studyMembers,
        roles:{[group.uid]:group.role},memberSubgroups:{[group.uid]:group.subgroup}}
      const owner=group.owner?group.uid:'sample2'
      if (command!=='lesson_plan_get') changeLessonPlan(data,{...fields,action:command},group.uid,owner)
      return {plan:lessonPlan(data,group.uid,owner)}
    }})
}
function openFollowups(back=mainMenu,showHelp=false) {
  if(!enabled('grades'))return moduleWarning('grades')
  return showStudyFollowups({demo,showHelp,show:moduleScreen('grades',workScreen),node,action,notice,back:typeof back==='function'?back:mainMenu,openStudy,
    async request(command,fields) {
      if (!demo) return privateGroupAction(command,fields)
      const rows=group.demoFollowups ??= []
      const suggestion={student:'sample3',name:group.studyMembers.sample3,subject:'Информатика',work:'Лабораторная № 2'}
      if (command==='study_followup_add') rows.unshift({id:crypto.randomUUID(),student:fields.student,
        name:group.studyMembers[fields.student],subject:fields.subject,work:fields.work,resolved:false})
      if (command==='study_remind') {
        const row=rows.find(r=>r.id===fields.id && !r.resolved)
        if (!row) throw new RangeError('Работа закрыта')
        row.lastReminder=Date.now()
      }
      if (command==='study_followup_status') rows.find(row=>row.id===fields.id).resolved=fields.resolved
      return {simulated:true,followup:{term:{id:'sample-current',name:'Текущий семестр'},rows,
        suggestions:rows.some(row=>row.student===suggestion.student && row.work===suggestion.work)?[]:[suggestion],
        members:Object.entries(group.studyMembers).map(([id,name])=>({id,name}))}}
    }})
}
function openStudy({courseTitle,catalog=false,personal=false,back=mainMenu,enterGrades=false,archive=false,active=false}={}) {
  if(!enabled('grades'))return moduleWarning('grades')
  showStudy({today,savePins:focusMode?.current()==='pro'?value=>savePersonal('layout_set',{field:'pinnedCourses',value}):null,clock:localStamp(group.timeZone || deviceTimeZone).slice(-5),isDayOff:i=>blocked(group,i),courseTitle,show:academicScreen('grades'),node,action,notice,back,catalog,personal,enterGrades,archive,active,contact:openLeaderMail,gradebookLink,
    openNewsArchive:()=>openGuideBoard('news',true),
    openReport:!enabled('attendance')?null:(fields,returnTo)=>openAttendance(returnTo).report({...fields,personal:fields.personal || !group.manager},returnTo),
    group:()=>!demo ? group : {...group,studyMembers:group.manager?group.studyMembers:{},
      study:group.study.filter(term=>!term.deleteAt || term.deleteAt>Date.now())
        .map(term=>({...term,grades:term.grades.filter(row=>group.manager || row.student===group.uid)
        .map(({history,...row})=>row)}))},
    async history(fields) {
      if (!demo) return request('gradebook_history',fields)
      if (!group.manager) throw new Error('История изменений доступна старосте и заму')
      const term=group.study.find(item=>item.id===fields.term)
      return {history:term.grades.flatMap(row=>(row.history || []).map(event=>({...event,subject:row.subject,title:row.title,
        student:group.studyMembers[row.student],actor:'Демо-староста'}))).sort((a,b)=>b.at-a.at)}
    },
    async preview(fields){
      if (!demo) return request('gradebook_preview',fields)
      if (!group.manager) throw new Error('Ведомость доступна старосте и заму')
      const term=group.study.find(item=>item.id===fields.term)
      const result=fields.kind==='result'
      const title=result?'Итог по предмету':fields.title
      const entries=fields.entries.map(entry=>{
        const before=term.grades.find(row=>row.subject===fields.subject && row.title===title &&
          row.student===entry.student && (row.kind==='result')===result)
        return {...entry,previousWeight:before?.weight ?? 1,previousScale:before?.scale || 'any',name:group.studyMembers[entry.student],previous:before?.value ?? null,previousBasis:before?.basis ?? null}
      })
      return {preview:{...fields,basis:result?fields.basis:null,title,entries}}
    },
    async save(command,fields) {
      if (!demo) {
        group=await request(command,fields)
        render()
        return group
      }
      if (!group.manager) throw new Error('Доступно старосте и заму')
      const term=group.study.find(item=>item.id===fields.term)
      if (command==='grade_bands' && group.owner) {
        group.gradeBands=checkBands(fields.bands)
        demoLog(command)
        return group
      }
      if (command==='personal_rule') {
        personalRule(term,group.studyMembers,fields)
        demoLog(command)
        return group
      }
      if (command==='subject_save') {
        if(!group.owner && (fields.displayName!==undefined || fields.aliases!==undefined))throw new Error('Названия объединяет староста')
        saveSubject(group,fields)
        demoLog(command)
        render()
        return group
      }
      if (command==='grade_scale') {
        if (!group.owner) throw new Error('Шкалу группы выбирает староста')
        group.gradeScale=fields.scale
        return group
      }
      if (command==='start_term' || command==='close_term') {
        if (!group.owner) throw new Error('Семестры ведёт староста')
        if (command==='start_term') {
          if (group.study.some(value=>!value.closedAt)) throw new Error('Сначала заверши текущий семестр')
          group.study.push({id:crypto.randomUUID(),name:fields.name.trim(),createdAt:Date.now(),grades:[],automaticRules:[]})
        } else {
          if (!term || term.closedAt || fields.confirmed!==true) throw new Error('Открой текущий семестр')
          term.closedAt=Date.now()
          const archive=group.study.at(-3)
          if (archive?.closedAt && !archive.deleteAt) archive.deleteAt=term.closedAt+10*86400000
        }
        return group
      }
      if (command==='automatic_rule_remove') {
        term.automaticRules=term.automaticRules.filter(rule=>rule.id!==fields.id)
        return group
      }
      if (command==='automatic_rule_save') {
        const rules=term.automaticRules ??= []
        const normalize=value=>value.trim().normalize('NFKC').replace(/\s+/gu,' ').toLocaleLowerCase('ru')
        const subject=fields.subject.trim()
        const criteria=fields.criteria.trim()
        const source=fields.source.trim()
        const url=fields.link?new URL(fields.link):null
        if (!subject || !criteria || !source) throw new Error('Заполни предмет, условия и источник')
        if (url && (url.protocol!=='https:' || url.username || url.password))
          throw new Error('Ссылка на источник должна начинаться с https://')
        if (rules.some(rule=>rule.id!==fields.id && normalize(rule.subject)===normalize(subject)))
          throw new Error('Условия этого предмета уже добавлены. Открой их для редактирования.')
        const entry={id:fields.id || crypto.randomUUID(),subject,criteria,source,link:url?.href || ''}
        const requirements=ruleThresholds(fields,rules.find(r=>r.id===fields.id))
        if(requirements)entry.requirements=requirements
        term.automaticRules=fields.id?rules.map(rule=>rule.id===fields.id?entry:rule):[...rules,entry]
        return group
      }
      if (command!=='record_grades') throw new Error('Действие недоступно в демо')
      const gradeResult={added:0,replaced:0}
      for (const {student,value} of fields.entries) {
        const result=fields.kind==='result'
        const current=term.grades.find(row=>row.subject===fields.subject && row.title===fields.title &&
          row.student===student && (row.kind==='result')===result)
        const event={at:Date.now(),fromWeight:current?.weight ?? 1,toWeight:fields.weight ?? 1,fromScale:current?.scale || 'any',toScale:fields.scale,from:current?.value ?? null,to:value,
          fromBasis:current?.basis ?? null,toBasis:result?fields.basis:null}
        const entry={student,value,subject:fields.subject,title:fields.title,scale:fields.scale,weight:fields.weight ?? 1,
          recordedAt:current?current.recordedAt:event.at,
          ...(result?{kind:'result',basis:fields.basis}:{}),history:[...(current?.history || []),event]}
        if (current) {Object.assign(current,entry);gradeResult.replaced++}
        else {
          term.grades.push(entry)
          gradeResult.added++
        }
      }
      demoLog('grades')
      return {gradeResult}
    }})
}
async function privateGroupAction(command,fields) {
  const id=group.id
  const result=await request(command,fields)
  if (!demo && group?.id===id && result.version>group.version) {
    try {
      const fresh=await request('load')
      if (!demo && group?.id===id && fresh?.id===id && fresh.version>group.version) group=fresh
    } catch { /* The action succeeded. Keep the old snapshot until the next refresh. */ }
  }
  return result
}
function openLeaderMail(topic,back=mainMenu) {
  return showLeaderMail({show:academicScreen('profile'),node,action,notice,back,topic,
    async request(command,fields) {
      if (!demo) return privateGroupAction(command,fields)
      const items=group.demoMail ??= []
      if (command==='leader_mail_send') items.unshift({id:fields.id,topic:fields.topic,student:group.uid,
        body:fields.message.trim(),at:Date.now(),name:group.name})
      if (command==='leader_mail_read') items.find(item=>item.id===fields.id).readAt=Date.now()
      if (command==='leader_mail_reply') {
        const target=items.find(item=>item.id===fields.id)
        if (target) target.reply={body:fields.message.trim(),at:Date.now()}
      }
      return {mail:{inbox:group.owner,items:items.filter(item=>group.owner || item.student===group.uid)
        .map(item=>({...item,name:group.owner?item.name:undefined}))}}
    }})
}

function importHistory(back=mainMenu){
  const content=show('История импорта',typeof back==='function'?back:mainMenu)
  const info=demo?demoImportSummary(group):group.importRecovery
  if (info.restoreUntil) {
    const until=new Date(info.restoreUntil).toLocaleString('ru')
    content.append(node('p','Отменено изменений: '+info.removed+'. Вернуть пакет можно до '+until+'.'),
      action('Восстановить пакет',()=>run('restore_import')))
  }
  if (info.last) content.append(node('p','Последний импорт: '+info.last+' строк.'),
    action('Сбросить последний импорт',()=>{
      if(confirm('Отменить последний импорт? Прежние пары вернутся, добавленные исчезнут. Пакет можно вернуть в течение 24 часов.'))
        return run('discard_import')
    }))
  if (!info.last && !info.restoreUntil) content.append(node('p','Пакетов для сброса или восстановления пока нет.'))
  if (info.notifyLast || info.notifyRecovery) content.append(node('small',
    'Если об импорте сообщали в личку, подписчики получат уведомление и при отмене или восстановлении.'))
  async function run(command){
    const buttons=[...content.querySelectorAll('button')]
    buttons.forEach(button=>button.disabled=true)
    try {
      if(demo && group.importTrash?.until>Date.now())throw new Error('Сначала восстанови расписание в настройках или дождись окончания срока')
      if (demo) changeDemoImport(group,command==='restore_import',hasConflict)
      else group=await request(command,{confirmed:true})
      render()
      importHistory(back)
      notice(deliveryStatus(command==='restore_import'?'Пакет восстановлен':'Импорт отменён',group.delivery))
    }
    catch(error) {notice(error.message)}
    finally {buttons.forEach(button=>button.disabled=false)}
  }
}
async function copyHistory(back=mainMenu) {
  const content=show('История копирования',typeof back==='function'?back:mainMenu)
  const here=()=>copyHistory(back)
  const loading=node('p','Загружаем историю…')
  loading.setAttribute('role','status')
  content.append(loading)
  if (!demo) {
    try {
      const fresh=await request('load')
      if (!loading.isConnected || !el('modal').open) return
      if (!fresh?.manager) throw new Error('История доступна старосте и заму.')
      group=fresh
    } catch (error) {
      loading.textContent=error.message
      if (loading.isConnected) content.append(action('Обновить историю',here))
      return
    }
  }
  loading.remove()
  const {last,removed}=demo?copyRecovery(group):group.copyRecovery || {}
  const dateRange=batch=>dateLabel(batch.to)+(batch.week?' — '+dateLabel(offset(batch.to,6)):'')
  if (removed) {
    const until=new Intl.DateTimeFormat('ru',{dateStyle:'short',timeStyle:'short',
      timeZone:group.timeZone || deviceTimeZone}).format(removed.until)
    content.append(node('p','Отменённый пакет за '+dateRange(removed)+' · Пар: '+removed.count+'. Вернуть можно до '+until+'.'),
      action('Восстановить копии',()=>confirmCopyChange('restore_copy',removed,here)))
  }
  if (last) {
    content.append(node('p','Последнее копирование за '+dateRange(last)+' · Пар: '+last.count+'.'))
    if (removed) content.append(node('small','Чтобы отменить новый пакет, сначала восстанови предыдущий или дождись окончания срока.'))
    else content.append(action('Отменить последнее копирование',()=>confirmCopyChange('undo_copy',last,here)))
  }
  if (!last && !removed) content.append(node('p','После копирования дня или недели здесь появится последний пакет.'))
}
function confirmCopyChange(command,batch,back=copyHistory) {
  const undo=command==='undo_copy'
  const content=show(undo?'Отменить копирование':'Восстановить копии',back)
  const status=node('small','')
  status.setAttribute('role','status')
  const button=action(undo?'Подтвердить отмену':'Подтвердить восстановление',async()=>{
    button.disabled=true
    status.textContent=''
    try {
      if (demo) {
        if (undo) undoScheduleCopy(group,batch.id)
        else restoreScheduleCopy(group,batch.id)
      } else group=await request(command,{batch:batch.id,confirmed:true})
      render()
      if (button.isConnected && el('modal').open) {
        await back()
        notice(undo?'Копирование отменено':'Копии восстановлены')
      }
    } catch (error) {status.textContent=error.message}
    finally {button.disabled=false}
  })
  content.append(node('p',undo?
    'Из расписания исчезнут '+batch.count+' скопированных пар. Исходные пары сохранятся. Копии можно вернуть в течение 24 часов.':
    'В расписание вернутся '+batch.count+' пар, если все места ещё свободны.'),button,status)
}
let setupDates=initialCalendar(today)
function holidaySettings(back,creating=false) {
  calendarPanel({show,node,action,back,today,owner:creating || group.owner,items:creating?[]:group.items,
    read:()=>creating?setupDates:group.holidays || [],notice,
    save:async holidays=>{
      if(creating) {
        setupDates=holidays
        el('calendarHint').textContent='Включено дат и периодов · '+holidays.filter(r=>r.enabled).length
        return
      }
      if(demo) {
        group.holidays=holidays
        for(const i of group.items) if(blocked(group,i) && group.demoAttendance?.[i.id]) group.demoAttendance[i.id].open=false
      } else group=await request('calendar_set',{holidays})
      render()
    }})
}
el('initialCalendar').onclick=()=>holidaySettings(()=>el('modal').close(),true)
el('holidays').onclick=()=>holidaySettings(()=>el('modal').close())
el('entryOptions').append(locale.select(()=>{
  const zone=registration.elements.timeZone
  if(zone)zone.closest('.time-zone-field').replaceWith(timeZoneField(zone.value))
  registrationMode()
  render()
}))
el('groupIntro').onclick=()=>chatGuide(()=>el('modal').close())
function makeEntry(){
  return registrationFlow({form:registration,el,t,validateName:profileName,isDemo:()=>registrationDemo,
    preview:args=>registrationDemo?{code:'ИВТ-21',institution:t('Демогруппа','Demo group')}:request('invite_preview',args)})
}
let entry=makeEntry()
function registrationMode() {
  const create=registration.elements.mode.value==='create'
  if(create && !registration.querySelector('.group-mode')){
    const controls=modeSelector()
    controls.addEventListener('change',()=>locale.apply())
    el('entryOptionsGroup').append(controls)
  }
  if (create && el('registrationTimeZone')) el('registrationTimeZone').replaceWith(timeZoneField(deviceTimeZone))
  for (const [id,active] of [['joinFields',!create],['createFields',create]]) {
    el(id).hidden=!active
    for (const field of el(id).querySelectorAll('input, select')) field.disabled=!active
  }
  el('registerButton').textContent=t(create?'Создать группу':'Отправить заявку')
  const user=tg?.initDataUnsafe?.user
  const prefill=el('useTelegramName')
  prefill.hidden=demo || !hasTelegram || !user?.first_name
  prefill.onclick=()=>{
    for(const [name,value] of [['family',user.last_name],['given',user.first_name]]){
      const input=registration.elements[name]
      if(!input.value.trim() && value && /^\p{L}[\p{L}\p{M}’'\p{Pd}]*$/u.test(value.trim())){
        input.value=value.trim()
        input.dispatchEvent(new Event('input',{bubbles:true}))
      }
    }
    const next=[...el('entryName').querySelectorAll('input')].find(e=>e.required&&!e.disabled&&!e.value)
    next?.focus()
    notice(t('Проверь ФИО перед отправкой','Check your full name before submitting'))
  }
  entry.reset()
  locale.apply()
  el('registrationError').hidden=true
}
function endSampleForm(){
  if(!savedRegistration)return
  registration.replaceChildren(...savedRegistration.nodes)
  entry=savedRegistration.entry
  setupDates=savedRegistration.dates
  savedRegistration=null
  registrationDemo=false
}
function toggleRegistrationDemo() {
  if(registrationDemo) endSampleForm()
  else {
    savedRegistration={nodes:[...registration.childNodes],dates:setupDates,entry}
    entry=makeEntry()
    setupDates=initialCalendar(today)
    const blank=blankRegistration.cloneNode(true)
    registration.replaceChildren(...blank.childNodes)
    el('registrationName').replaceWith(fullNameFields())
    registrationDemo=true
    el('initialCalendar').onclick=()=>holidaySettings(()=>el('modal').close(),true)
    for(const mode of registration.elements.mode) mode.onchange=registrationMode
    registration.elements.invite.value=crypto.randomUUID()+'.'+crypto.randomUUID()
    registrationMode()
  }
  render()
  el(registrationDemo?'endRegistrationDemo':'menu').focus()
}
el('startDemo').onclick=toggleDemo
for (const [id,mode] of [['startCreate','create'],['startJoin','join']]) {
  if (hasTelegram) el(id).onclick=event=>{
    event.preventDefault()
    registrationOpen=true
    registration.elements.mode.value=mode
    registrationMode()
    render()
    el('registrationBack').focus()
  }
}
el('registrationBack').onclick=()=>{
  if(entry.back())return
  if(registrationDemo)return toggleRegistrationDemo()
  registrationOpen=false
  render()
  el(registration.elements.mode.value==='create'?'startCreate':'startJoin').focus()
}
el('endRegistrationDemo').onclick=toggleRegistrationDemo
for (const mode of registration.elements.mode) mode.onchange=registrationMode
registrationMode()
async function register(event) {
  event.preventDefault()
  const errorLabel=el('registrationError')
  const button=el('registerButton')
  if(button.disabled)return
  errorLabel.dataset.valid='false'
  errorLabel.setAttribute('role','alert')
  errorLabel.hidden=true
  button.disabled=true
  const attempt=loadAttempt
  const flow=entry
  const modes=[...registration.elements.mode]
  for(const field of modes)field.disabled=true
  const command=modes.find(field=>field.checked).value
  button.setAttribute('aria-busy','true')
  try {
    if(!await flow.next() || flow!==entry || attempt!==loadAttempt)return
    const values=profileName(registration)
    const fields=registration.elements
    if (command==='join') {
      Object.assign(values,inviteFields(fields.invite.value))
    } else {
      Object.assign(values,registration.querySelector('.group-mode').read())
      values.code=fields.groupCode.value
      values.institution=fields.institution.value
      values.timeZone=fields.timeZone.value
      values.holidays=setupDates
    }
    if (registrationDemo) {
      if(command==='create' && !values.code.trim()) throw new Error('Введи название группы.')
      errorLabel.hidden=false
      errorLabel.dataset.valid='true'
      errorLabel.setAttribute('role','status')
      errorLabel.textContent=command==='join'?'Демо · ФИО и формат кода проверены. Заявка не отправлена.':'Демо · Форма заполнена. Группа не создана.'
      locale.apply()
      return
    }
    const result=await request(command,{...values,language:locale.choice()})
    if (attempt===loadAttempt) {
      group=result
      clearTimeout(timer)
      el('status').hidden=true
      registrationOpen=false
      registration.reset()
      registration.elements.invite.value=''
      registration.elements.noPatronymic.onchange()
      entry=makeEntry()
      applicationClosed=false
      el('applicationStatus').hidden=true
      render()
      if(command==='create' && group.owner)firstGroupSteps()
    }
  } catch(error) {
    if (attempt===loadAttempt && flow===entry) {
      errorLabel.hidden=false
      errorLabel.textContent=t(error.message)
    }
  } finally {
    button.disabled=false
    button.removeAttribute('aria-busy')
    for(const field of modes)field.disabled=false
  }
}
registration.oninput=()=>{el('registrationError').hidden=true}
registration.onsubmit=register
el('reload').onclick=()=>refreshApplication(true)
function notificationSettings(back) {
  const content=academicScreen('profile')('Уведомления',back)
  content.append(node('p',demo?'Демо · Настройки можно менять. Сообщения не отправляются.':
    'Учебные уведомления включены по умолчанию. Чтобы получать сообщения, нажми «Старт» в личке бота.'))
  group.gradeAlerts??=true
  const quiet=group.personal.quiet
  content.append(action('Мои напоминания и пропуски',()=>openCoach(()=>notificationSettings(back),'settings')))
  content.append(action('Тихие часы · '+(quiet?quiet.start+'–'+quiet.end:'выкл.'),()=>quietHours(()=>notificationSettings(back))))
  for (const [label, setting, command] of [
    ['Замены и срочные объявления группы','alerts','schedule_alerts'],
    ['Напоминания о сроках сдачи и праздниках','deadlineAlerts','deadline_alerts'],
    [t('Изменения оценок · личная карточка','Grade changes · private card'),'gradeAlerts','grade_alerts'],
    ['Опросы перед парами','attendanceAlerts','attendance_alerts'],
    ['Итоги недели · Вс 19:00','weekly','weekly'],
    ['Утренняя сводка · 07:00','morning','morning'],
    ...(group.manager?[['Вечерний отчёт · 20:00','evening','evening']]:[]),
    ['Обновления и поздравления от создателя','productUpdates','product_updates']
  ]) {
    if(setting==='gradeAlerts' && !enabled('grades') || ['evening','attendanceAlerts'].includes(setting) && !enabled('attendance'))continue
    const button=action(label,async()=>{
      const buttons=[...content.querySelectorAll('button:enabled')]
      buttons.forEach(button=>button.disabled=true)
      try {
        if (demo) group[setting]=!group[setting]
        else group=await request(command,{enabled:!group[setting],...(command==='product_updates' && !group[setting]?{deviceZone:deviceTimeZone}:{})})
        button.setAttribute('aria-checked',String(!!group[setting]))
      } catch(error) {notice(error.message)}
      finally {buttons.forEach(button=>button.disabled=false)}
    })
    button.className='subscription-choice'
    button.setAttribute('role','switch')
    button.setAttribute('aria-checked',String(!!group[setting]))
    content.append(button)
  }
  if (!demo && !bridge.allowed()) {
    const open=node('a',t('Открыть бота и нажать «Старт»','Open bot and tap Start'))
    open.className='support-link'
    open.href='https://t.me/mezhduparie_pmr_bot?start=alerts'
    open.target='_blank'
    open.rel='noopener noreferrer'
    open.onclick=e=>{if(bridge.call('openTelegramLink',open.href))e.preventDefault()}
    if(bridge.canAsk()){
      const allow=action(t('Разрешить сообщения в Telegram','Allow Telegram messages'),async()=>{
        allow.disabled=true
        allow.textContent=t('Ждём ответа Telegram…','Waiting for Telegram…')
        const ok=await bridge.ask()
        if(!allow.isConnected)return
        allow.disabled=!!ok
        allow.textContent=ok?t('Сообщения разрешены','Messages allowed'):t('Повторить запрос','Try again')
        open.hidden=!!ok
        if(!ok)notice(t('Чтобы получать сообщения, открой бота и нажми «Старт».','Open the bot and tap Start to receive messages.'))
      })
      content.append(allow)
    }
    content.append(open)
  }
  content.append(action('Проверить доставку',()=>notificationTest(()=>notificationSettings(back))))
}
function notificationTest(back) {
  const content=academicScreen('profile')('Проверка доставки',back)
  const detail=node('p','Отправь одно пробное сообщение себе. Подписки и расписание останутся прежними.')
  const status=node('p','')
  status.className='form-note'
  status.setAttribute('role','status')
  const openChat=node('a','Открыть личку бота')
  openChat.className='support-link'
  openChat.href='https://t.me/mezhduparie_pmr_bot'
  openChat.target='_blank'
  openChat.rel='noopener noreferrer'
  const send=action('Отправить пробное сообщение',async()=>{
    if (demo) {
      status.textContent='Демо. В рабочей группе пробное сообщение пришло бы в твою личку.'
      return
    }
    send.disabled=true
    status.textContent='Отправляем пробное сообщение…'
    try {
      const result=await privateGroupAction('notification_test')
      if (result.state==='cooldown') {
        status.textContent='Следующая проверка доступна через '+result.retryAfter+' сек.'
      } else {
        status.textContent={
          sent:'Telegram принял сообщение. Открой личку бота и проверь, что оно пришло.',
          private_chat_unavailable:'Бот пока не может написать. Открой личку, нажми «Старт» или разблокируй бота и повтори проверку через минуту.',
          temporary_error:'Не удалось подтвердить отправку. Проверь личку и попробуй снова через минуту.'
        }[result.state] || 'Сервис временно недоступен. Попробуй позже.'
      }
    } catch (error) {status.textContent=error.message}
    finally {send.disabled=false}
  })
  send.className='primary'
  content.append(detail,send,openChat,status)
}
function openAttendance(back=mainMenu) {
  if(!enabled('attendance')){
    const warn=()=>moduleWarning('attendance')
    return {list:warn,pair:warn,report:warn,configure:warn}
  }
  return attendanceScreen({show:academicScreen('attendance'),node,action,notice,dateLabel,mainMenu:back,demo,contact:openLeaderMail,
    async request(command,fields) {
      if (demo) {
        const response=demoAttendance(command,fields,command==='attendance_auto_settings'?group:
          {...group,items:visibleBoardItems(),demoAttendance:group.demoAttendance ??= {}},today)
        demoLog(command)
        return response
      }
      return privateGroupAction(command,fields)
    }})
}
function deliveryStatus(text,delivery) {
  if (!delivery) return text
  return text+(delivery.total?' · Личка '+delivery.delivered+' из '+delivery.total:' · Нет подписчиков для этих изменений')
}
el('prev').onclick=()=>{selected=offset(selected,-7);render()}
el('next').onclick=()=>{selected=offset(selected,7);render()}
el('today').onclick=()=>{selected=today;render()}
function confirmJournalExit() {
  const save=el('content').querySelector('.roll-save:not(:disabled)')
  return !save || confirm('Выйти без сохранения отметок?')
}
for (const id of ['close','sectionMenu','sectionNav']) {
  el(id).addEventListener('click',event=>{
    if (event.target.closest('button') && !confirmJournalExit()) event.stopImmediatePropagation()
  },true)
}
el('modal').addEventListener('cancel',event=>{
  if (!confirmJournalExit()) event.preventDefault()
})
el('close').onclick=()=>el('modal').close()
el('modal').addEventListener('close',()=>{
  if(!el('modal').open){
    el('content').querySelector('.local-export')?.remove()
    if(refreshAfterClose){refreshAfterClose=false;void refreshGroup()}
  }
})
if (hasTelegram && bridge.supports('6.1') && tg.BackButton) {
  bridge.back('onClick',()=>{
    if (!el('modal').open) {
      if (registrationDemo) el('registrationBack').click()
      else if (registrationOpen && !group) el('registrationBack').click()
      return
    }
    if (el('back').hidden) el('modal').close()
    else el('back').click()
  })
  el('modal').addEventListener('close',()=>{
    if (!el('modal').open && !registrationDemo && !(registrationOpen && !group)) bridge.back('hide')
  })
}
el('menu').onclick=mainMenu
el('sectionMenu').onclick=mainMenu
el('deskStudy').onclick=()=>openStudy({active:true,back:()=>el('modal').close()})
el('deskArchive').onclick=()=>openStudy({archive:true,back:()=>el('modal').close()})
el('deskAttendance').onclick=()=>openAttendance(()=>el('modal').close()).list()
el('deskSettings').onclick=()=>openGuide(mainMenu)
el('welcomeGuide').onclick=()=>openGuide()
el('profileShortcut').onclick=()=>openProfile()
for (const section of ['schedule','calendar','news'])
  el(section+'Tab').onclick=()=>{
    if(section==='schedule') selected=today
    if (section==='news' && view!==section) newsArchived=false
    view=section
    render()
    window.scrollTo(0,0)
  }
el('add').onclick=()=>view==='news'?newsEditor():editor()
el('scheduleTools').onclick=()=>scheduleWork(()=>el('modal').close())
function openScheduleCopy(week,back,source) {
  const from=source || (week?monday(selected):selected)
  const earliest=week?monday(today):today
  const command=week?'copy_week':'copy_day'
  const plan=week?previewWeekCopy:previewDayCopy
  const rangeLabel=date=>dateLabel(date)+(week?' — '+dateLabel(offset(date,6)):'')
  const content=show(week?'Копировать неделю':'Копировать день',back)
  const modes=node('div','')
  modes.className='copy-modes'
  for (const [label,weekly] of [['День',false],['Неделя',true]]) {
    const option=action(label,()=>{if (weekly!==week) openScheduleCopy(weekly,back)})
    option.setAttribute('aria-pressed',String(weekly===week))
    modes.append(option)
  }
  const form=node('form','')
  const label=node('label',week?'Любая дата нужной недели':'Дата копии')
  const target=node('input','')
  target.type='date'
  target.required=true
  target.value=from<earliest?earliest:offset(from,7)
  label.append(target)
  const review=node('button',week?'Проверить неделю':'Проверить дату')
  review.type='submit'
  const preview=node('section','')
  preview.className='copy-preview'
  const status=node('small','')
  status.setAttribute('role','status')
  form.append(label,review,status)
  content.append(modes,node('p',(week?'Исходная неделя — ':'Исходный день — ')+rangeLabel(from)+
    '. В копиях сохранятся время, место, преподаватель и описание. Задания и посещаемость сохраняются в исходных записях.'),form,preview)
  target.oninput=()=>{
    status.textContent=''
    preview.replaceChildren()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const to=week?monday(target.value):target.value
    status.textContent=''
    preview.replaceChildren()
    if (to===from) {
      status.textContent=week?'Выбери другую неделю.':'Выбери другую дату.'
      return
    }
    if (week) target.value=to
    if (!demo) {
      const controls=[target,review,...modes.children]
      controls.forEach(control=>control.disabled=true)
      status.textContent='Проверяем расписание…'
      try {
        const fresh=await request('load')
        if (!form.isConnected || !el('modal').open) return
        if (!fresh?.canEdit) throw new Error('Для копирования нужны права на редактирование расписания.')
        group=fresh
        status.textContent=''
      } catch (error) {
        status.textContent=error.message
        return
      } finally {controls.forEach(control=>control.disabled=false)}
    }
    const version=group.version
    const rows=plan(group.items,from,to)
    if (!rows.length) {
      status.textContent=week?'В исходной неделе нет пар для копирования.':'В исходный день нет пар для копирования.'
      return
    }
    const heading=node('h3','Пары на '+rangeLabel(to))
    heading.tabIndex=-1
    preview.append(heading)
    const choices=[]
    let lastDate=''
    for (const {id,copy,problem:conflict} of rows) {
      const problem=conflict || (blocked(group,copy)?'День без пар · '+datesOn(group,copy.date).filter(r=>r.off).map(r=>r.title).join(', '):'')
      if (week && copy.date!==lastDate) {
        preview.append(node('h4',fullDay.format(new Date(copy.date))))
        lastDate=copy.date
      }
      const row=node('label','')
      row.className='copy-row'
      const box=node('input','')
      box.type='checkbox'
      box.disabled=!!problem
      box.checked=!problem
      const detail=node('span','')
      detail.append(node('strong',copy.title),
        node('small',[period(copy),copy.room,copy.subgroup].filter(Boolean).join(' · ')))
      if (problem) detail.append(node('small',problem))
      row.append(box,detail)
      preview.append(row)
      if (!problem) choices.push({box,id,copy})
    }
    heading.focus({preventScroll:true})
    if (!choices.length) {
      preview.append(node('p',week?'На этой неделе свободных мест для выбранных пар нет.':'На эту дату ничего добавить нельзя. Выбери другой день.'))
      return
    }
    const saveStatus=node('small','')
    saveStatus.setAttribute('role','status')
    const pick=node('select','')
    pick.setAttribute('aria-label','Выбор предмета для копирования')
    pick.add(new Option('Все предметы',''))
    for(const name of new Set(choices.map(c=>c.copy.title))) pick.add(new Option(name,name))
    const selection=node('section','')
    selection.className='copy-select'
    const count=node('strong','')
    const toggle=action('Снять выбор',()=>{
      const fill=choices.some(c=>!c.box.checked)
      choices.forEach(c=>c.box.checked=fill)
      pick.value=''
      sync()
    })
    selection.append(count,toggle,pick)
    heading.after(selection)
    function sync(){
      const chosen=choices.filter(c=>c.box.checked)
      count.textContent='Выбрано · '+chosen.length+' из '+choices.length
      toggle.textContent=choices.length===chosen.length?'Снять выбор':'Выбрать все'
      save.disabled=!chosen.length || chosen.length>copyLimits[command]
      const now=chosen.map(c=>c.copy)
      const warnings=new Set()
      for(const row of now) for(const problem of lessonClashes([...group.items,...now],row))
        warnings.add(row.title+' и '+problem.text)
      saveStatus.textContent=warnings.size?'Проверь совпадения · '+[...warnings].join(' · '):''
    }
    pick.onchange=()=>{choices.forEach(c=>c.box.checked=!pick.value || c.copy.title===pick.value);sync()}
    for(const c of choices) c.box.onchange=sync
    const save=action('Скопировать выбранные пары',async()=>{
      const chosen=choices.filter(choice=>choice.box.checked)
      if (!chosen.length || chosen.length>copyLimits[command]) {
        saveStatus.textContent='Выбери от 1 до '+copyLimits[command]+' пар.'
        return
      }
      saveStatus.textContent=''
      const controls=[save,target,review,pick,toggle,...modes.children,...choices.map(choice=>choice.box)]
      controls.forEach(control=>control.disabled=true)
      try {
        if (demo) {
          const current=new Map(plan(group.items,from,to).map(row=>[row.id,row]))
          if (chosen.some(choice=>!current.has(choice.id) || current.get(choice.id).problem))
            throw new Error('Расписание изменилось. Проверь дату заново.')
          const copies=chosen.map(choice=>({...current.get(choice.id).copy,id:crypto.randomUUID()}))
          recordScheduleCopy(group,copies,to,week)
          group.items.push(...copies)
        } else group=await request(command,{from,to,ids:chosen.map(choice=>choice.id),previewVersion:version})
        if (!save.isConnected || !el('modal').open) return
        selected=week?chosen[0].copy.date:to
        el('modal').close()
        render()
        notice('Скопировано пар: '+chosen.length+
          (group.manager || demo && group.owner?'. Отмена — в истории копирования.':''))
      } catch (error) {saveStatus.textContent=error.message}
      finally {controls.forEach(control=>control.disabled=false)}
    })
    save.className='primary'
    preview.append(saveStatus,save)
    sync()
  }
}
function bulkLessonEdit(back) {
  const page=workScreen('Замена у нескольких пар',back)
  const version=group.version
  const stamp=localStamp(group.timeZone)
  const candidates=group.items.filter(i=>i.kind==='lesson' && !i.cancelled && !blocked(group,i) && i.date+' '+i.time>stamp)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))
  if(!candidates.length) {page.append(node('p','В расписании нет предстоящих пар.'));return}
  page.innerHTML='<form class="bulk-slots"><label>Учебный день<select name="date"></select></label><label>Что изменить<select name="field"><option value="room">Аудиторию</option><option value="teacher">Преподавателя</option></select></label><label>Новое значение<input required name="value" maxlength="80"></label><button type="button">Выбрать все пары дня</button><section></section><small>Проверь замены. Их можно отменить в истории импорта вместо предыдущего пакета.</small><label><span><input type="checkbox" name="notify"> Уведомить подписчиков</span></label><button class="primary" disabled>Сохранить</button></form>'
  const form=page.firstChild,f=form.elements,list=form.querySelector('section'),all=form.querySelector('button'),save=form.querySelector('.primary')
  for(const date of new Set(candidates.map(i=>i.date))) f.date.add(new Option(dateLabel(date),date))
  if(candidates.some(i=>i.date===selected)) f.date.value=selected
  if(demo) f.notify.closest('label').hidden=true
  let entries=[],rows=[]
  const audience=node('section','')
  list.after(audience)
  const preview=()=>{
    rows=[]
    for(const {item,box,hint} of entries) {
      const field=f.field.value,next=f.value.value.trim()
      box.disabled=!!next && item[field]===next
      hint.textContent=(item[field] || 'Не указано')+(box.disabled?' · без изменений':box.checked && next?' → '+next:'')
      if(box.checked && !box.disabled && next) rows.push({targetId:item.id,title:item.title,date:item.date,time:item.time,endTime:item.endTime,subgroup:item.subgroup,room:item.room,teacher:item.teacher,[field]:next})
    }
    audience.replaceChildren()
    if(rows.length) {
      const pairs=rows.map(r=>{
        const item=candidates.find(i=>i.id===r.targetId)
        return [item,{...item,...r}]
      })
      const changed=new Map(pairs.map(([a,b])=>[a.id,b]))
      const items=group.items.map(i=>changed.get(i.id)||i)
      const warnings=pairs.flatMap(([,i])=>lessonClashes(items,i).map(c=>i.title+' и '+c.text))
      audience.append(studentChanges(pairs,warnings))
    }
    const checked=entries.every(r=>r.box.checked || r.box.disabled)
    all.textContent=checked?'Снять выбор':'Выбрать все пары дня'
    save.disabled=!rows.length || rows.length>32
    save.textContent=rows.length>32?'Выбери до 32 пар':'Сохранить замены · '+rows.length
  }
  function load() {
    list.replaceChildren()
    entries=candidates.filter(i=>i.date===f.date.value).map(item=>{
      const label=node('label',''),box=document.createElement('input'),hint=node('small','')
      box.type='checkbox'
      label.append(box,node('strong',[item.time,item.title,item.subgroup].filter(Boolean).join(' · ')),hint)
      list.append(label)
      return {box,item,hint}
    })
    preview()
  }
  f.date.onchange=load
  f.field.onchange=()=>{f.value.value='';load()}
  form.oninput=preview
  all.onclick=()=>{
    const checked=entries.every(r=>r.box.checked || r.box.disabled)
    for(const entry of entries) entry.box.checked=!checked
    preview()
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    if(save.disabled || form.inert) return
    form.inert=true
    try {await commitSchedule(rows,f.notify.checked,back,null,version)}
    catch(error) {notice(error.message)}
    finally {form.inert=false}
  }
  load()
}
function scheduleImport(back,onSaved) { return openScheduleImport({
  content:workScreen('Импорт расписания',back),groupCode:group.code,bellEnds:group.bellEnds,day:selected,weekOne:group.weekOne,subgroups:group.subgroups || [],
  example:demo?'19:00–20:30 Проектная практика ауд. 101\n20:40–21:25 Консультация ауд. 204':'',
  lessons:group.items.filter(item=>item.kind==='lesson'),
  offDays:date=>datesOn(group,date).filter(r=>r.off).map(r=>r.title),
  checkRow:(item,items)=>blocked(group,item)?'День отдыха. Выбери другую дату или исключи строку.':
    hasConflict(items,item)?'В это время уже есть пара. Проверь подгруппу и время.':'',
  commit:(rows,notify)=>commitSchedule(rows,notify,back,onSaved)
}) }
async function commitSchedule(rows,notify,back,onSaved,version=group.version) {
    const newDate=rows[0].date || group.items.find(item=>item.id===rows[0].targetId)?.date || selected
    if (demo) {
      const ids=rows.map(row=>row.targetId).filter(Boolean)
      if (new Set(ids).size!==ids.length) throw new Error('Одна пара выбрана несколько раз.')
      const before=group.items.filter(item=>ids.includes(item.id))
      const items=group.items.filter(item=>!ids.includes(item.id))
      const after=[]
      for (const [index,row] of rows.entries()) {
        const previous=group.items.find(item=>item.id===row.targetId)
        const next=row.cancelled ? {...previous,cancelled:true} :
          {...previous,...row,id:previous?.id || crypto.randomUUID(),kind:'lesson',cancelled:false}
        protectJournal(group,previous,next)
        if (hasConflict(items,next)) throw new Error('Строка '+(index+1)+': пересечение с парой в деморасписании.')
        items.push(next)
        after.push({...next})
      }
      group.items=items
      group.demoImports.last={before:before.map(item=>({...item})),after}
    } else group=await request('import_schedule',{rows,notify},version)
    selected=newDate
    el('modal').close()
    render()
    if (onSaved) onSaved()
    notice(deliveryStatus('Обновлено пар · '+rows.length,demo ? null : group.delivery))
    if(!group.manager) return
    const history=action('История импорта',()=>{el('status').hidden=true;importHistory(back)})
    history.classList.add('import-undo')
    el('status').append(history)
    clearTimeout(timer)
    timer=setTimeout(()=>el('status').hidden=true,9000)
 }
el('workspace').onclick=()=>workspacePanel()
el('examples').onclick=()=>examplePanel()
el('applicationsShortcut').onclick=()=>applicationInbox()
async function start() {
  const attempt=++loadAttempt
  loadIssue=''
  loading=!demo && hasTelegram
  if (demo) {
    group=sample
    render()
    return
  }
  group=undefined
  render()
  if (!hasTelegram) return
  try {
    const result=await request('load',{includeProfile:true,deviceZone:deviceTimeZone})
    if (attempt===loadAttempt) {
      group=result.group
      locale.restore(group?.language)
      firstSeen=result.firstSeen || null
      telegramPhoto=result.photo || ''
    }
  } catch(error) {
    if (attempt===loadAttempt) loadIssue=error.message || 'Не удалось загрузить группу'
  } finally {
    if (attempt===loadAttempt) {
      loading=false
      render()
      if (launchScreen==='demo' && !loadIssue) {
        launchScreen=null
        if (!inviteParam && !unavailableForDemo()) return toggleDemo()
      }
      if(!loadIssue && !group?.pending && pendingFlag()){
        pendingFlag(false)
        if(group && !group.owner && !launchScreen)approvalWelcome()
      }
      if (group && !group.pending && !loadIssue) {
        if (launchScreen==='changes') showEdits()
        if (launchScreen==='holidays') holidaySettings(mainMenu)
        if (launchScreen==='daily' && group.manager) openDaily(mainMenu)
        if (launchScreen==='weekcheck' && group.canEdit) reviewWeek(mainMenu)
        if (launchScreen==='planner') openPlanner(mainMenu)
        if (launchScreen==='myday') openMyDay()
        if (launchScreen==='prepare') prepareTomorrow(mainMenu)
        if (launchScreen==='coach') openCoach(mainMenu)
        if (launchScreen==='bags') openCoach(mainMenu,'bags')
        if(launchScreen==='editlesson' && group.manager){
          const args=new URLSearchParams(location.search)
          const lesson=group.id===args.get('group') && group.items.find(i=>i.kind==='lesson' && i.id===args.get('lesson') && !i.cancelled && !blocked(group,i))
          const returnToDay=()=>openDaily(mainMenu)
          if(lesson)quickLessonChange(lesson,returnToDay,returnToDay)
          else {returnToDay();notice('Пара недоступна. Выбери актуальную запись в расписании.')}
        }
        if (launchScreen==='pair' && group.manager) {
          const id=new URLSearchParams(location.search).get('lesson')
          const lesson=visibleBoardItems().find(l=>l.id===id && l.kind==='lesson' && !l.cancelled)
          if(lesson) openAttendance(openDaily).pair(lesson,()=>openDaily())
          else notice('Пара недоступна. Проверь расписание.')
        }
        if (launchScreen==='newTask') openPlanner(openMyDay,{create:true})
        if (launchScreen==='myNotes') subjectNotes(openMyDay)
        if (launchScreen==='quiet') quietHours(mainMenu)
        if (launchScreen==='travel') travelSettings(openMyDay)
        if (launchScreen==='workspace' && group.canEdit) workspacePanel(mainMenu)
        if (launchScreen==='import' && group.canEdit) scheduleImport(mainMenu)
        if (launchScreen==='journal' && group.manager) openAttendance(mainMenu).report({period:'month',roster:true})
        if (launchScreen==='gradeEntry' && group.manager) openStudy({enterGrades:true})
        if (launchScreen==='subjects') openStudy({catalog:true})
        if (launchScreen==='grades') openStudy({personal:true})
        if (launchScreen==='attendance') openAttendance().report({personal:true})
        if (launchScreen==='applications' && canReviewApplications()) applicationInbox(mainMenu)
        if (launchScreen==='notifications') notificationSettings(mainMenu)
        launchScreen=null
      }
    }
  }
}
el('retry').onclick=start
function unavailableForDemo() {
  return !!group || loading || !!loadIssue || el('registerButton').disabled
}
function toggleDemo() {
  if (!demo && unavailableForDemo()) return
  el('modal').close()
  endSampleForm()
  newsArchived=false
  view='schedule'
  temporaryDrafts.clear()
  demo=!demo
  start()
}
el('leaveDemo').onclick=toggleDemo
const previewEnabled=!hasTelegram && (document.documentElement.hasAttribute('data-preview82') || new URLSearchParams(location.search).get('preview')==='82')
// Both the public demo and Telegram need the same menu. Only previews auto-start.
{
  const choose=role=>selectDemoRole(sample,role)
  if(previewEnabled)choose('student')
  const later=node('section','')
  later.id='laterEvent'
  later.hidden=true
  el('items').after(later)
  focusMode=focusPreview({el,action,node,t,group:()=>group,render,choose,close:()=>el('modal').close(),
    menu:()=>mainMenu(),all:()=>mainMenu(true),roleLabels:guideRoles,
    tools:{settings,daily:openDaily,edit:scheduleWork,tasks:openPlanner,day:openMyDay,workspace:workspacePanel,
      subjects:back=>openStudy({catalog:true,back}),grades:back=>openStudy({back}),attendance:back=>openAttendance(back).list(),group:directoryScreen,
      journal:back=>{
        const last=visibleBoardItems().filter(i=>i.kind==='lesson'&&!i.cancelled&&i.date+' '+(i.endTime||i.time)<=newsClock)
          .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))[0]
        if(last)openAttendance(back).pair(last,back,null,true)
        else openAttendance(back).list()
      },
      profile:openProfile,search:accessMenu,support:supportLink,sections:groupSections}})
  demo=previewEnabled && document.documentElement.dataset.preview82!=='welcome'
}
// Remember only the fact that this Telegram user was waiting. Never store an invite or a name.
function pendingFlag(value){
  const id=tg?.initDataUnsafe?.user?.id
  if(!id || demo)return false
  const key='mp:pending:'+id
  try{
    if(value===undefined)return localStorage.getItem(key)==='yes'
    if(value)localStorage.setItem(key,'yes')
    else localStorage.removeItem(key)
  }catch{ /* Approval is still detected in an open session. */ }
}
function approvalWelcome(){
  if(group && !el('modal').open){
    const key=welcomeGuideKey(group,false)
    if(!guideSeen(key)){
      const finish=()=>{dismissGuide();el('modal').close()}
      const page=workScreen(t('Заявка одобрена','Request approved'),finish)
      const panel=node('section','')
      panel.className='entry-finish'
      const schedule=action(t('Открыть расписание','View timetable'),finish)
      schedule.className='primary'
      panel.append(node('strong',group.code),node('p',t('На главной видны ближайшие пары и объявления. В меню можно настроить уведомления и написать старосте.','Check your classes and news on the home screen. Open the menu to manage notifications or contact the group leader.')),
        schedule,action(t('Показать инструкцию','Show guide'),()=>openGuide(finish)))
      page.append(panel)
    }else notice(t('Заявка одобрена. Расписание открыто.','Approved. Your timetable is ready.'))
  }
}
start()
el('withdrawRequest').onclick=async()=>{
  if(demo || !group?.pending || withdrawing || !confirm(t('Отменить заявку в «'+group.code+'»? Для повторного входа понадобится новая ссылка.','Withdraw your request to '+group.code+'? You will need a new link.')))return
  const current=group
  const status=el('applicationStatus')
  withdrawing=true
  el('withdrawRequest').disabled=el('reload').disabled=true
  status.hidden=false
  status.textContent=t('Отменяем заявку…','Withdrawing request…')
  let failed=false
  try {
    const result=await request('withdraw_request',{confirmed:true})
    if(group!==current)return
    if(!result.withdrawn)throw new Error(t('Проверь статус заявки.','Check your request status.'))
    group=null
    pendingFlag(false)
    registration.elements.invite.value=''
    applicationClosed=false
    status.hidden=true
    render()
    notice(t('Заявка отменена. Для входа нужна новая ссылка.','Request withdrawn. Use a new invitation to join.'))
  } catch(error) {
    failed=true
    status.textContent=error.message
  } finally {
    withdrawing=false
    el('withdrawRequest').disabled=el('reload').disabled=false
  }
  if(failed && current===group)await refreshApplication()
}
async function refreshApplication(manual=false) {
  if(withdrawing)return
  if(navigator.onLine===false){
    if(manual)notice(t('Нет сети. Проверим заявку при подключении.','Offline. We will check when you reconnect.'))
    return
  }
  if (demo || !group?.pending || document.hidden && !manual) return
  const current=group
  const status=el('applicationStatus')
  if (manual) {
    status.hidden=false
    status.textContent='Проверяем заявку…'
    el('reload').disabled=true
  }
  pendingRefresh ??= request('load',{includeProfile:true,deviceZone:deviceTimeZone}).finally(()=>pendingRefresh=undefined)
  connectionState()
  try {
    const result=await pendingRefresh
    syncIssue=false
    if (demo || withdrawing || group!==current) return
    if (result.group?.pending) {
      if(result.group.id!==current.id){group=result.group;render()}
      else current.version=result.group.version
      if (manual) status.textContent='Заявка ещё на рассмотрении.'
      return
    }
    group=result.group
    firstSeen=result.firstSeen || null
    telegramPhoto=result.photo || ''
    applicationClosed=!group
    status.hidden=true
    render()
    pendingFlag(false)
    approvalWelcome()
  } catch (error) {
    if(group===current)syncIssue=true
    if (manual && group===current) status.textContent=error.message
  } finally {if (manual) el('reload').disabled=false;connectionState()}
}
function connectionState(){
  const offline=navigator.onLine===false
  el('connection').hidden=demo || !hasTelegram || !group || (!offline && !syncIssue)
  if(el('connection').hidden)return
  el('connectionText').textContent=offline
    ?t('Нет сети. Данные могут устареть. При подключении проверим их снова.','Offline. Data may be outdated. We will check when you reconnect.')
    :t('Не удалось проверить обновления. Показаны последние данные.','Could not check for updates. Showing the last known data.')
  el('syncRetry').hidden=offline
  el('syncRetry').disabled=!!(groupRefresh || pendingRefresh)
  el('syncRetry').textContent=t('Обновить','Refresh')
}
function reconnect(){
  connectionState()
  if(demo || !hasTelegram || document.hidden || navigator.onLine===false)return
  if(loadIssue && !loading)return start()
  if(group?.pending)return refreshApplication(true)
  return refreshGroup()
}
el('syncRetry').onclick=reconnect
window.addEventListener('offline',connectionState)
window.addEventListener('online',reconnect)
window.addEventListener('pageshow',event=>{if(event.persisted)reconnect()})
async function refreshGroup() {
  const modal=el('modal')
  const opened=modal.open && activeCenter?.list.isConnected ? activeCenter : null
  if (demo || document.hidden || !group || group.pending || groupRefresh || navigator.onLine===false) return
  const form=modal.open && modal.querySelector('.group-mode')?.closest('form')
  const currentPage=el('content').firstElementChild
  const current=group
  groupRefresh=request('load')
  connectionState()
  try {
    const latest=await groupRefresh
    if (demo || group!==current)return
    syncIssue=false
    if(sameOrOlder(current,latest))return
    if(modal.open)refreshAfterClose=true
    if(modal.open){
      const lostAccess=latest?.id!==current.id || latest?.role!==current.role
      const changed=!lostAccess && settingsSignature(latest)!==settingsSignature(current)
      const section=modal.dataset.module
      const revoked=section && latest?.modules?.[section]===false
      if(!lostAccess && section==='daily' && currentPage===el('content').firstElementChild && !el('content').querySelector('form') && changed){
        group=latest
        render()
        openDaily()
        return
      }
      if(!lostAccess && form?.isConnected && form.markStale){
        if(changed && !form.querySelector('button.primary').disabled)form.markStale(latest)
        return
      }
      if(lostAccess || revoked || changed && modal.classList.contains('section-drawer')){
        modal.close()
        el('content').replaceChildren()
        group=latest
        render()
        return notice(lostAccess?'Права доступа изменились.':'Староста изменил доступные разделы. Меню обновлено.')
      }
      const editing=modal.querySelector('.lesson-editor[data-editing]')
      if(editing && !editing.dataset.outdated){
        const id=editing.dataset.editing
        const remote=latest.items.find(i=>i.id===id)
        const original=current.items.find(i=>i.id===id)
        if(!remote || JSON.stringify(remote)!==JSON.stringify(original)){
          editing.dataset.outdated='true'
          const save=editing.querySelector('button.primary')
          save.disabled=true
          const note=node('div','')
          note.className='revision-warning'
          note.setAttribute('role','alert')
          const message=remote
            ?t('Запись изменили. Сейчас в расписании','Entry updated. Current timetable')+' · '+[remote.title,remote.date,period(remote),remote.room].filter(Boolean).join(' · ')
            :t('Эту запись уже удалили.','This entry has been deleted.')
          note.append(node('strong',message),node('span',t('Скопируй нужные правки и закрой окно, чтобы обновить расписание.','Copy any edits you need and close this window to refresh.')))
          save.before(note)
        }
      }
      if(!opened || !opened.list.isConnected || currentPage!==el('content').firstElementChild)return
    }
    refreshAfterClose=false
    group=latest
    if (modal.open && (!group || group.pending)) modal.close()
    render()
    if (modal.open && opened) opened.refresh()
  } catch {if(group===current && !demo)syncIssue=true}
  finally {groupRefresh=undefined;connectionState()}
}
document.addEventListener('click',event=>{
  if(!event.target.closest('.roll-choices button,.score-chart button,.roll-scroll button') || !group || preference(accountKey()+':vibration')!=='on') return
  try {if(tg?.isVersionAtLeast?.('6.1')) tg.HapticFeedback?.selectionChanged()} catch {}
},true)
function refreshVisible() {
  const panel=el('content').querySelector('.my-day,.break-plan')
  if(panel && !document.hidden && el('modal').open) panel.tick?.()
  if(group && !group.pending && !document.hidden && !el('modal').open && newsClock!==localStamp(group.timeZone || deviceTimeZone)) render()
  if(demo && group?.noticeQueue?.some(n=>n.at<=Date.now()) && !el('modal').open) render()
  refreshNextUp()
  void refreshApplication()
  void refreshGroup()
}
document.addEventListener('visibilitychange',refreshVisible)
setInterval(refreshVisible,30000)

function dayEditor(mode,back) {
  const move=mode==='move'
  const page=workScreen(move?'Перенести пары':'Сократить пары',back)
  const version=group.version
  const days=[...new Set(group.items.filter(i=>i.kind==='lesson' && !i.cancelled && i.date>=today).map(i=>i.date))].sort()
  if(!days.length) {page.append(node('p','Впереди пока нет пар. Сначала добавь расписание.'));return}
  const fields=node('div','')
  fields.className='day-fields'
  fields.innerHTML='<label>Учебный день<select name="from"></select></label>'+(move?
    '<label>Новая дата<input type="date" name="to" required></label>':
    '<label>Убрать минут с каждой пары<input name="minutes" type="number" min="1" max="120" value="10" inputmode="numeric"></label>')
  const [from,value]=fields.querySelectorAll('select,input')
  const compact=node('label','')
  compact.className='home-switch'
  compact.innerHTML='<input name="compact" type="checkbox">Сдвинуть пары раньше и сохранить перемены'
  const explanation=node('small','')
  for(const date of days) from.add(new Option(date.split('-').reverse().join('.')+(datesOn(group,date).some(h=>h.off)?' · выходной':''),date))
  if(days.includes(selected)) from.value=selected
  const picker=node('section','')
  picker.className='move-picker'
  const shiftBy=node('input','')
  shiftBy.type='number'
  shiftBy.min='-720'
  shiftBy.max='720'
  shiftBy.value='0'
  const shiftLabel=node('label','Сдвиг в минутах')
  shiftLabel.append(shiftBy)
  const presets=node('div','')
  presets.className='shift-options'
  for(const n of [-30,-15,0,15,30]) {
    const b=action(n===0?'Без сдвига':(n>0?'+':'')+n,()=>{shiftBy.value=n;update()})
    b.value=n
    presets.append(b)
  }
  let choices=[]
  const selectLessons=()=>{
    picker.replaceChildren()
    const stamp=localStamp(group.timeZone)
    const all=action('Выбрать все',()=>{
      const check=choices.some(b=>!b.checked)
      choices.forEach(b=>b.checked=check)
      update()
    })
    all.className='select-lessons'
    picker.append(all)
    let started=0
    choices=[]
    for(const item of group.items.filter(i=>i.kind==='lesson' && !i.cancelled && i.date===from.value).sort((a,b)=>a.time.localeCompare(b.time))) {
      const row=node('label',''),box=node('input',''),words=node('span','')
      box.type='checkbox'
      box.value=item.id
      if(item.date+' '+item.time<=stamp) {started++;continue}
      choices.push(box)
      box.checked=true
      words.append(node('strong',item.title),node('small',[period(item),item.subgroup,item.room].filter(Boolean).join(' · ')))
      row.append(box,words)
      picker.append(row)
    }
    if(started) picker.append(node('small','Уже начались и не переносятся · '+started))
    all.disabled=!choices.length
  }
  if(move) {
    value.min=today
    value.value=from.value
    selectLessons()
    from.onchange=()=>{value.value=from.value;selectLessons();update()}
    picker.onchange=shiftBy.oninput=()=>update()
  }
  const preview=node('div','')
  preview.className='day-preview'
  preview.setAttribute('aria-live','polite')
  const alerts=node('label','')
  alerts.className='home-switch'
  alerts.innerHTML='<input type="checkbox">Уведомить подписчиков в Telegram'
  const apply=action(move?'Подтвердить перенос':'Применить сокращение',async()=>{
    if(!plan || apply.disabled) return
    const target=move?plan.to:plan.from
    apply.disabled=from.disabled=value.disabled=true
    const locking=[fields,picker,presets,shiftLabel,compact,alerts]
    locking.forEach(e=>e.inert=true)
    const label=apply.textContent
    apply.textContent='Сохраняем…'
    try {
      if(demo) {
        const result=changeDay(group,plan)
        group.dayUndo=dayBackup(result)
        group.items=result.items
        recordDemoMoves(result)
        for(const [item,next] of result.rows) if(group.demoAttendance?.[item.id] && (item.date!==next.date || item.time!==next.time)) group.demoAttendance[item.id].open=false
      } else group=await request('change_day',{...plan,notify:alerts.firstChild.checked},version)
      selected=target
      view='schedule'
      el('modal').close()
      render()
      notice(deliveryStatus(move?'Пары перенесены на '+dateLabel(target):'Время пар обновлено',demo?null:group.delivery))
    } catch(error) {
      notice(error.message)
      apply.disabled=from.disabled=value.disabled=false
      apply.textContent=label
    } finally {locking.forEach(e=>e.inert=false)}
  })
  apply.className='primary'
  page.append(node('p',move?'Выбери пары одного дня. Можно оставить дату и сдвинуть только время.':'Укажи, на сколько минут сократить каждую пару.'),fields,...(move?[picker,shiftLabel,presets]:[compact,explanation]),preview,
    node('small','Отменить можно только последнее изменение дня до начала занятий.'),
    node('small','События и сроки сдачи останутся на месте. При смене даты или начала пары опрос закроется.'),
    demo?node('small','Демо · Сообщения не отправляются'):alerts,apply)
  let plan
  function update(){
    apply.disabled=true
    preview.replaceChildren()
    plan=null
    if(move) {
      const count=choices.filter(b=>b.checked).length
      picker.firstChild.textContent=!choices.length?'Все пары уже начались':count===choices.length?'Снять выбор · '+count:'Выбрать все · '+choices.length
      for(const b of presets.children) b.setAttribute('aria-pressed',String(b.value===shiftBy.value))
      if(!count) {preview.append(node('p','Выбери предстоящие пары.'));return}
      if(!shiftBy.value || !shiftBy.checkValidity()) {preview.append(node('p','Укажи целое число от −720 до 720.'));return}
    }
    if(move && (!value.value || value.value===from.value && Number(shiftBy.value)===0)) {preview.append(node('p','Выбери другую дату или сдвиг времени.'));return}
    const shift=!move && compact.firstChild.checked
    explanation.textContent=shift?'Первая пара начнётся как обычно. Остальные начнутся раньше.':'Начало пар останется прежним. Перемены станут длиннее.'
    const input={mode,compact:shift,from:from.value,...(move?{to:value.value,ids:choices.filter(b=>b.checked).map(b=>b.value),delta:Number(shiftBy.value)}:{minutes:Number(value.value)})}
    try {
      const {rows,warnings}=changeDay(group,input)
      preview.append(node('strong','Пар в расписании · '+rows.length))
      for(const [before,after] of rows){
        const line=node('div','')
        line.append(node('span',[before.title,before.subgroup].filter(Boolean).join(' · ')),
          node('b',period(before)+' → '+(move && before.date!==after.date?dateLabel(after.date)+' · ':'')+period(after)))
        preview.append(line)
      }
      preview.append(studentChanges(rows,warnings))
      plan=input
      apply.disabled=false
    } catch(error) {preview.append(node('p',error.message))}
  }
  fields.oninput=compact.onchange=update
  update()
}

function recordDemoMoves(result) {
  const history=demoHistoryData()
  for(const [a,b] of result.rows) recordEdit(history,a,b,group.uid)
  group.receipts=history.receipts
}
function undoDayEditor(back){
  const page=show('Отменить изменение дня',back)
  const version=group.version
  let result
  try {result=restoreDay(group)} catch(error){page.append(node('p',error.message));return}
  const target=result.rows[0][1].date
  const label=i=>[i.date.split('-').reverse().join('.'),[i.time,i.endTime].filter(Boolean).join('–')].join(' · ')
  const preview=node('div','')
  preview.className='day-preview'
  for(const [a,b] of result.rows){
    const row=node('div','')
    row.append(node('strong',[a.title,a.subgroup].filter(Boolean).join(' · ')),node('span','Сейчас '+label(a)),node('b','Вернётся '+label(b)))
    preview.append(row)
  }
  const alerts=node('label','')
  alerts.className='home-switch'
  alerts.innerHTML='<input type="checkbox">Уведомить подписчиков в Telegram'
  const apply=action('Вернуть расписание',async()=>{
    if(apply.disabled) return
    apply.disabled=true
    apply.textContent='Возвращаем…'
    try {
      if(demo){
        const restored=restoreDay(group)
        group.items=restored.items
        recordDemoMoves(restored)
        delete group.dayUndo
        for(const [item,next] of result.rows) if(group.demoAttendance?.[item.id] && (item.date!==next.date || item.time!==next.time)) group.demoAttendance[item.id].open=false
      } else group=await request('undo_day',{notify:alerts.firstChild.checked},version)
      selected=target
      view='schedule'
      el('modal').close()
      render()
      notice('Расписание восстановлено')
    } catch(error){notice(error.message);apply.disabled=false;apply.textContent='Вернуть расписание'}
  })
  apply.className='primary'
  page.append(node('p','Вернутся только дата и время. Закрытые опросы не откроются заново.'),preview,studentChanges(result.rows))
  if(blocked(group,result.rows[0][1])) page.append(node('strong','На исходную дату назначен выходной. Пары останутся скрытыми.'))
  if(!demo) page.append(alerts)
  page.append(apply)
}

function demoHistoryData(){
  if(!group.receipts){
    group.receipts=[]
    const lesson=group.items.find(i=>i.kind==='lesson' && i.date>today && !i.cancelled && !i.subgroup && !blocked(group,i))
    if(lesson) {
      const sampleData={...group,members:group.studyMembers}
      recordEdit(sampleData,{...lesson,room:'Ауд. 115'},lesson,'sample2')
      group.receipts=sampleData.receipts
    }
  }
  return {...group,members:group.studyMembers,scheduleAlerts:Object.fromEntries(Object.keys(group.studyMembers).map(id=>[id,true]))}
}
function editList(){
  return demo?historyFor(demoHistoryData(),group.uid,group.manager):group.editHistory || []
}
el('edits').onclick=()=>showEdits()
function showEdits(){
  const back=()=>el('modal').close()
  const page=show('Замены пар',back)
  const entries=editList()
  page.append(node('small','Последние изменения отдельных пар. Подтверждение означает, что ты увидел замену.'))
  if(!entries.length) page.append(node('p','Замен пока нет.'))
  for(const entry of entries){
    const row=action('',()=>editDetail(entry))
    row.className='holiday-row'
    row.dataset.state=!entry.active?'disabled':entry.mine && !entry.seen?'rest':'study'
    row.append(node('small',dateLabel(entry.after.date)+' · '+entry.after.time),node('strong',entry.after.title),
      node('span',!entry.active?'Устарела':entry.after.cancelled?'Пара отменена':entry.mine?entry.seen?'Подтверждено':'Подтвердить просмотр':'Посмотреть изменения'))
    if(group.manager && entry.active) row.append(node('small','Подтвердили · '+(entry.total-entry.pending.length)+' из '+entry.total))
    page.append(row)
  }
}
function editDetail(entry,back=showEdits){
  const page=show('Что изменилось',back)
  const block=node('div','')
  block.className='quick-lesson-preview'
  for(const [key,label] of [['before','Было'],['after','Стало']]){
    const card=node('div',''),i=entry[key]
    card.append(node('strong',label))
    const lines=i=>[i.title,i.date.split('-').reverse().join('.'),period(i),i.cancelled?'Пара отменена':i.room,i.teacher,i.subgroup]
    const before=lines(entry.before)
    lines(i).forEach((text,n)=>{
      if(!text && !(key==='after' && before[n])) return
      const line=node('p',text || (n===3?'Аудитория не указана':'Преподаватель не указан'))
      if(key==='after' && before[n]!==text) line.style.fontWeight='800'
      card.append(line)
    })
    block.append(card)
  }
  page.append(block)
  if(!entry.active){page.append(node('p','Эта версия устарела. Сверься с расписанием.'));return}
  const version=group.version
  const buttons=[]
  function button(label,command){
    const b=action(label,async()=>{
      if(command==='remind_edit' && !confirm('Отправить одно напоминание подписчикам без подтверждения? Получателей · '+entry.eligible)) return
      buttons.forEach(x=>x.disabled=true)
      const fields={receipt:entry.id}
      try {
        if(demo) receiptAction(demoHistoryData(),{...fields,action:command},group.uid,group.manager)
        else group=await request(command,fields,version)
        render()
        back()
        notice(command==='ack_edit'?'Просмотр подтверждён':demo?'Демо · Сообщения не отправлены':deliveryStatus('Напоминание',group.delivery))
      } catch(error){notice(error.message);buttons.forEach(x=>x.disabled=false)}
    })
    b.className='primary'
    buttons.push(b)
    page.append(b)
  }
  if(entry.mine && !entry.seen) button('Подтвердить просмотр','ack_edit')
  if(group.manager){
    page.append(node('h3','Без подтверждения · '+entry.pending.length))
    for(const name of entry.pending) page.append(node('span',name))
    if(entry.eligible && !entry.reminded) {
      button('Напомнить подписчикам · '+entry.eligible,'remind_edit')
      if(entry.mine && !entry.seen) buttons.at(-1).className=''
    }
    else page.append(node('small',entry.reminded?'Повторное напоминание уже использовано.':'Нет подписчиков без подтверждения.'))
  }
}

function weekReview(delta=0,returnTo=mainMenu){
  const first=offset(monday(today),delta*7)
  const last=offset(first,6)
  const inWeek=d=>d>=first && d<=last
  const back=()=>weekReview(delta,returnTo)
  const page=show('Моя неделя',returnTo)
  const nav=node('div','')
  nav.className='month-tools'
  nav.className='month-nav'
  const prev=action('‹',()=>weekReview(delta-1,returnTo))
  const next=action('›',()=>weekReview(delta+1,returnTo))
  prev.disabled=first<='2000-01-01'
  next.disabled=last>='2099-12-31'
  prev.setAttribute('aria-label','Предыдущая неделя')
  next.setAttribute('aria-label','Следующая неделя')
  nav.append(prev,node('strong',['Прошлая неделя','Эта неделя','Следующая неделя'][delta+1] || 'Неделя · '+first.slice(0,4)),next)
  const lessons=visibleBoardItems().filter(i=>i.kind==='lesson' && !i.cancelled && inWeek(i.date) && (!i.subgroup || i.subgroup===group.subgroup))
  const tasks=group.personal.tasks.filter(t=>inWeek(t.date))
  const due=visibleBoardItems().filter(i=>i.kind==='event' && !i.cancelled && inWeek(i.date) && (!i.subgroup || i.subgroup===group.subgroup))
  const deadlines=[...tasks.map(t=>({...t,private:true})),...due,...examEvents(group,today).filter(i=>inWeek(i.date))]
    .sort((a,b)=>(a.date+(a.time || '')).localeCompare(b.date+(b.time || '')))
  const stamp=new Intl.DateTimeFormat('sv-SE',{timeZone:group.timeZone || deviceTimeZone})
  const marks=(enabled('grades')?group.study || []:[]).filter(t=>!t.deleteAt || t.deleteAt>Date.now()).flatMap(t=>t.grades)
    .filter(g=>g.student===group.uid && g.recordedAt && Number.isFinite(new Date(g.recordedAt).getTime()) && inWeek(stamp.format(new Date(g.recordedAt))))
    .sort((a,b)=>b.recordedAt-a.recordedAt)
  page.append(nav,node('strong',dateLabel(first)+' — '+dateLabel(last)),node('h3','Пар в расписании · '+lessons.length))
  const homework=visibleBoardNews().filter(n=>n.type==='homework' && due.some(i=>i.id===n.eventId))
  const done=tasks.filter(t=>t.done).length+homework.filter(n=>group.personal.done.includes(n.id)).length
  page.append(node('small','Выполнено задач и ДЗ · '+done+' из '+(tasks.length+homework.length)))
  const bars=node('div','')
  bars.className='week-load'
  const counts=weekdays.map((_,n)=>lessons.filter(i=>i.date===offset(first,n)).length)
  const max=Math.max(1,...counts)
  weekdays.forEach((name,n)=>{
    const date=offset(first,n)
    const b=action('',()=>{selected=date;view='schedule';el('modal').close();render()})
    const bar=node('span','')
    bar.style.height=(3+65*counts[n]/max)+'px'
    b.append(node('b',counts[n]),bar,node('small',name))
    b.setAttribute('aria-label',dateLabel(date)+' · пар '+counts[n])
    if(date===today) b.setAttribute('aria-current','date')
    bars.append(b)
  })
  page.append(bars,node('small','Нажми на день, чтобы открыть расписание.'))
  const work=new Map(homework.map(n=>[n.eventId,n]))
  const pending=homework.filter(n=>!group.personal.done.includes(n.id)).length
  page.append(node('h3','Что сдать за неделю · '+pending))
  if(!homework.length)page.append(node('small','На эту неделю домашних заданий нет.'))
  else if(!pending)page.append(node('small','Все задания выполнены.'))
  const now=localStamp(group.timeZone)
  for(const d of deadlines.filter(d=>!d.private && work.has(d.id))){
    const n=work.get(d.id)
    const completed=group.personal.done.includes(n.id)
    const late=d.date+' '+d.time<=now
    const row=action('',()=>{
      const detail=show('Домашнее задание',back)
      detail.append(newsCard(n))
    })
    row.className='due-row'
    row.dataset.state=completed?'done':late?'late':n.urgent?'urgent':'open'
    row.append(node('small',dateLabel(d.date)+' · '+d.time),node('b',n.title),
      node('span',completed?'✓ Выполнено':late?'Срок прошёл':n.urgent?'Срочно':'К сдаче'))
    if(n.lessonTitle)row.append(node('small',n.lessonTitle))
    page.append(row)
  }
  const other=deadlines.filter(d=>d.private || !work.has(d.id))
  if(enabled('grades') && focusMode?.current()==='pro' && marks.length){
    const summary=node('div','')
    summary.className='goal-list'
    const subjects=new Map()
    for(const g of marks){
      const key=courseKey(group,g.subject)
      if(!subjects.has(key))subjects.set(key,[])
      subjects.get(key).push(g)
    }
    for(const rows of subjects.values()){
      const parts=gradeProgress(rows).byScale
      if(!parts.length)continue
      const title=rows[0].subject
      const button=action('',()=>openStudy({courseTitle:title,back}))
      button.className='goal-route'
      button.append(node('strong',courseName(group,title)),node('b','›'),
        node('small',parts.map(s=>formatAverage(s.average,s.scale,group.gradeBands)+' из '+s.scale+' · работ '+s.total).join(' · ')))
      summary.append(button)
    }
    if(summary.children.length)page.append(node('h3','Средний балл за неделю'),summary)
  }
  if(enabled('grades'))page.append(action('Цели на семестр',()=>semesterGoals(back)))
  page.append(action('Подписка на итоги недели',()=>notificationSettings(back)))
  if(enabled('attendance') && delta>=-1 && delta<=0) page.append(action('Посещаемость за неделю',()=>openAttendance(back).report({period:delta?'lastWeek':'week',personal:true},back)))
  page.append(node('h3','События и планы · '+other.length))
  if(!other.length) page.append(node('small','Других событий на неделе нет.'))
  for(const d of other){
    const button=action('',()=>d.private?openPlanner(back,d):openCalendarDay(d.date))
    button.className='center-row'
    button.append(node('small',[dateLabel(d.date),d.time,d.done?'Выполнено':''].filter(Boolean).join(' · ')),node('strong',d.title))
    page.append(button)
  }
  if(delta<=0){
    page.append(node('h3','Новые оценки · '+marks.length))
    if(!marks.length) page.append(node('small','За неделю нет оценок с датой записи.'))
    for(const g of marks){
      const b=action('',()=>openStudy({courseTitle:g.subject,back}))
      b.className='center-row'
      b.append(node('strong',g.subject+' · '+g.value+(['5','10','100'].includes(g.scale)?' / '+g.scale:'')),node('small',g.title))
      page.append(b)
    }
  }
}

function paintServicePost(){
  const area=el('servicePost')
  area.replaceChildren()
  const post=group.servicePost
  area.hidden=true
  if(!post || Date.parse(post.created_at)+48*3600000<=Date.now()) return
  const [title,...lines]=post.body.split('\n')
  const box=node('details','')
  box.open=preference(accountKey()+':post')!==post.created_at
  box.append(node('summary',title.replace('Междупарье · Сервис · ','')),node('p',lines.join('\n').trim()))
  box.ontoggle=()=>{if(box.isConnected) preference(accountKey()+':post',box.open?'':post.created_at)}
  area.append(node('small','От администратора Междупарья'),box)
  area.hidden=false
}
function directoryScreen(back=mainMenu){
  const page=show('Моя группа',typeof back==='function'?back:mainMenu)
  const people=demo?Object.entries(group.studyMembers).map(([id,name])=>{
    const roles={sample1:'owner',sample2:'deputy',sample3:'helper',sample5:'student'}
    const swap=Object.keys(roles).find(k=>roles[k]===group.role)
    return {id,name,me:id===group.uid,role:id===group.uid?group.role:id===swap?'owner':roles[id]}
  }):group.directory || []
  const labels={owner:'Староста',deputy:'Заместитель',helper:'Помощник',student:'Студент'}
  const priority=Object.keys(labels)
  people.sort((a,b)=>priority.indexOf(a.role)-priority.indexOf(b.role) || a.name.localeCompare(b.name,'ru'))
  page.append(node('h3',group.code+' · Участников '+people.length))
  const search=node('input','')
  search.type='search'
  search.placeholder='Найти по ФИО или роли'
  search.setAttribute('aria-label',search.placeholder)
  const list=node('div','')
  list.className='directory'
  if(group.canEdit)page.append(action('Настроить расписание',()=>scheduleWork(()=>directoryScreen(back))))
  if(group.manager && enabled('grades'))page.append(action('Ведомость группы',()=>openStudy({active:true,back:()=>directoryScreen(back)})))
  page.append(search,list)
  function draw(){
    list.replaceChildren()
    const terms=search.value.toLowerCase().trim().split(/\s+/)
    for(const person of people){
      const label=labels[person.role] || labels.student
      if(!terms.every(q=>(person.name+' '+label).toLowerCase().includes(q))) continue
      const item=node('article','')
      item.dataset.rank=person.role
      const letters=person.name.trim().split(/\s+/).slice(0,2).map(s=>s[0]).join('')
      const content=node('div','')
      content.append(node('strong',person.name),node('small',label+(person.me?' · Это ты':'')))
      item.append(node('b',letters),content)
      if(group.owner && !person.me && person.id){
        const more=action('•••',()=>{
          const here=()=>directoryScreen(back)
          const profile=workScreen('Участник группы',here)
          profile.append(node('strong',person.name),node('p',label),removePersonButton(person.id,person.name,here))
        })
        more.className='member-options'
        more.setAttribute('aria-label','Управление · '+person.name)
        item.append(more)
      }
      list.append(item)
    }
    if(!list.children.length) list.append(node('p',people.length?'Никого не нашли. Попробуй другую фамилию.':'Обнови приложение, чтобы загрузить список.'))
  }
  search.oninput=draw
  draw()
  if(group.owner) page.append(action('Управление группой',()=>manage(directoryScreen)))
  else page.append(action('Написать старосте',()=>openLeaderMail('other',()=>directoryScreen(back))))
}
function personalMilestones(back){
  const page=show('Мои достижения',back)
  const p=group.personal
  const done=p.tasks.filter(t=>t.done).length
  const homework=new Set(visibleBoardNews().filter(n=>n.type==='homework' && p.done.includes(n.id)).map(n=>n.id)).size
  const marks=(enabled('grades')?group.study || []:[]).filter(t=>!t.closedAt).flatMap(t=>t.grades.filter(g=>g.student===group.uid && g.kind!=='result'))
  const subjects=new Set(marks.map(g=>g.subject)).size
  const rows=[['Первый шаг','Заверши личную задачу',done,1],['По плану','Выполненные личные задачи',done,5],
    ['Домашнее задание','Отметь задания группы выполненными',homework,3],['Кругозор','Предметы с оценками в текущем семестре',subjects,3]]
  page.append(node('small','Видишь только ты. Прогресс зависит от сохранённых задач, заданий и оценок.'))
  for(const [title,detail,count,max] of rows){
    const card=node('article','')
    card.className='holiday-row'
    card.dataset.state=count>=max?'rest':'study'
    const progress=node('progress','')
    progress.max=max
    progress.value=Math.min(count,max)
    progress.setAttribute('aria-label',title)
    card.append(node('strong',(count>=max?'✓ ':'')+title),node('small',detail+' · '+Math.min(count,max)+'\u00a0из\u00a0'+max),progress)
    page.append(card)
  }
  page.append(action('Мои задачи',()=>openPlanner(()=>personalMilestones(back))))
}

function semesterGoals(back){
  if(!enabled('grades'))return moduleWarning('grades')
  if(focusMode?.current()==='pro'){
    const owner=group.uid,groupId=group.id
    return goalsHub({getGroup:()=>group,show:academicScreen('grades'),node,action,back,notice,
      weekly:returnTo=>weekReview(0,returnTo),
      course:(courseTitle,returnTo)=>openStudy({courseTitle,back:returnTo}),
      remaining:key=>visibleBoardItems().filter(i=>i.kind==='lesson' && !i.cancelled && !blocked(group,i) &&
        (!i.subgroup || i.subgroup===group.subgroup) && courseKey(group,i.title)===key &&
        i.date+' '+i.time>localStamp(group.timeZone || deviceTimeZone)).length,
      load:enabled('attendance') && group.attendanceMode!=='polls'?async term=>{
        if(!Number.isFinite(term.createdAt))throw Error('Не указано начало семестра')
        const fields={period:term.id,personal:true}
        const result=demo?demoAttendance('attendance_report',fields,{...group,items:visibleBoardItems()},today):await request('attendance_report',fields)
        return result.attendance
      }:null,
      save:async body=>{
        if(group?.uid!==owner || group.id!==groupId)throw Error('Открой цели заново.')
        if(demo){
          const goals=(group.semesterGoals || []).filter(g=>g.term===body.term && !(courseKey(group,g.subject)===courseKey(group,body.subject) && g.scale===body.scale))
          group.semesterGoals=body.remove?goals:[...goals,body]
        }else{
          const saved=await request('semester_goal',body)
          if(group?.uid===owner && group.id===groupId && saved.version>=group.version)group=saved
        }
      }})
  }
  const page=show('Цели на семестр',back)
  const term=group.study?.find(t=>!t.closedAt)
  const grades=(term?.grades || []).filter(g=>g.student===group.uid)
  const choices=[...new Set(grades.map(g=>courseName(group,g.subject)))].flatMap(subject=>
    gradeProgress(grades.filter(g=>courseKey(group,g.subject)===courseKey(group,subject))).byScale.map(r=>({...r,subject})))
  if(!choices.length){
    page.append(node('p','Цели появятся, когда в текущем семестре будет хотя бы одна числовая оценка за работу.'))
    return
  }
  const here=()=>semesterGoals(back)
  const fmt=n=>n.toLocaleString('ru',{maximumFractionDigits:2})
  const goals=(group.semesterGoals || []).filter(g=>g.term===term.id)
  const match=(a,b)=>courseKey(group,a.subject)===courseKey(group,b.subject) && a.scale===b.scale
  const form=node('form','')
  form.className='goal-form'
  form.innerHTML='<label>Предмет и шкала<select name="course"></select></label><small></small><label>Желаемый средний балл<input type="number" name="score" min="0.01" step="0.01" required inputmode="decimal"></label><button class="primary">Сохранить цель</button>'
  const {course,score}=form.elements
  choices.forEach((g,i)=>course.add(new Option(g.subject+' · до '+g.scale,String(i))))
  course.onchange=()=>{
    const r=choices[Number(course.value)]
    score.max=r.scale
    score.value=goals.find(g=>match(g,r))?.target ?? Number(r.scale)*0.8
    form.querySelector('small').textContent='Сейчас · '+fmt(r.average)+' из '+r.scale+' · Работ '+r.total
  }
  course.onchange()
  let busy=false
  async function save(r,remove){
    if(busy) return
    const body={term:term.id,subject:r.subject,scale:r.scale,target:score.valueAsNumber,remove}
    busy=true
    for(const b of page.querySelectorAll('button')) b.disabled=true
    try {
      if(demo) group.semesterGoals=goals.filter(g=>!match(g,r)).concat(remove?[]:[body])
      else group=await request('semester_goal',body)
      if(form.isConnected){here();notice(remove?'Цель удалена':'Цель сохранена')}
    }catch(error){
      notice(error.message)
      busy=false
      for(const b of page.querySelectorAll('button')) b.disabled=false
    }
  }
  form.onsubmit=e=>{e.preventDefault();save(choices[Number(course.value)],false)}
  page.append(node('small',term.name+' · Только для тебя. Каждая шкала считается отдельно.'),form)
  for(const g of goals){
    const row=choices.find(r=>match(g,r))
    const hit=row && row.average+1e-10>=g.target
    const card=node('article','')
    card.className='holiday-row'
    card.dataset.state=hit?'rest':'study'
    card.append(node('strong',g.subject+' · до\u00a0'+g.scale))
    if(row){
      const bar=node('progress','')
      bar.max=g.target
      bar.value=Math.min(g.target,row.average)
      bar.setAttribute('aria-label',g.subject)
      card.append(node('span','Средний · '+fmt(row.average)+' / Цель · '+fmt(g.target)+(hit?' · Цель достигнута':'')),bar,
        action('Изменить цель',()=>{course.value=String(choices.indexOf(row));course.onchange();score.focus()}),
        action('Прогноз по предмету',()=>openStudy({courseTitle:g.subject,back:here})))
    }else card.append(node('small','Оценок по этой шкале больше нет.'))
    card.append(action('Удалить цель',()=>{if(confirm('Удалить цель по предмету «'+g.subject+'»?')) save(g,true)}))
    page.append(card)
  }
}

function myPlan() {
  return personalDay({...group,news:visibleBoardNews()},group.personal,group.subgroup)
}
const dayIcons={
  task:'M12 5v14M5 12h14',notes:'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3',
  time:'M12 3a9 9 0 1 0 .01 0M12 7v5l3 2',
  poll:'M4 13l5 5L20 6',week:'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16M8 15h3m2 0h3',
  list:'M4 6h1m4 0h11M4 12h1m4 0h11M4 18h1m4 0h11'
}
function openMyDay(back=()=>el('modal').close()) {
  const page=workScreen('Мой день',back)
  const here=()=>openMyDay(back)
  const panel=node('div','')
  panel.className='my-day'
  const head=node('section',''),actions=node('div',''),todo=node('section','')
  head.className='day-overview'
  actions.className='day-shortcuts'
  todo.className='day-todo'
  const contextual=node('div','')
  contextual.className='day-context'
  panel.append(head,actions,contextual,todo)
  page.append(panel)
  function shortcut(name,title,go) {
    const b=action('',go)
    b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+dayIcons[name]+'"/></svg>'
    b.append(node('span',title))
    actions.append(b)
    return b
  }
  let plan,key
  shortcut('task','Добавить задачу',()=>openPlanner(here,{create:true}))
  shortcut('notes','Заметки',()=>subjectNotes(here,plan.focus?.title))
  shortcut('time','Когда выйти',()=>travelSettings(here))
  shortcut('list','Все задачи',()=>openPlanner(here))
  let openPoll
  const poll=shortcut('poll','Опросы',()=>openPoll?openAttendance(here).pair(openPoll,here):openAttendance(here).list())
  poll.hidden=!enabled('attendance') || group.attendanceMode==='journal'
  shortcut('week','Неделя',()=>weekReview(0,here))
  panel.tick=()=>{
    const next=myPlan()
    openPoll=enabled('attendance') && visibleBoardItems().filter(i=>i.kind==='lesson' && !i.cancelled && (!i.subgroup || i.subgroup===group.subgroup)
      && i.date+' '+i.time>next.date+' '+next.time && (demo?group.demoAttendance?.[i.id]?.open:group.openPolls?.includes(i.id)))
      .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time))[0]
    const signature=JSON.stringify([next,openPoll?.id])
    if(key===signature) return
    key=signature
    plan=next
    const {lessons,finished,focus,status,date,suggestions,overdue,depart}=plan
    poll.querySelector('span').textContent=openPoll?'Ответить на опрос':'Посещаемость'
    poll.classList.toggle('has-poll',!!openPoll)
    const mode=dayAction(plan,openPoll)
    const tomorrow=action('Собраться на завтра  ›',()=>prepareTomorrow(here))
    contextual.replaceChildren(tomorrow,action('Мой помощник  ›',()=>openCoach(here)))
    if(mode==='poll') contextual.prepend(action('Ответить · '+openPoll.title,()=>poll.click()))
    if(mode==='note') contextual.prepend(action('Заметка к паре',()=>subjectNotes(here,focus.title)))
    if(mode==='break') contextual.prepend(action('Что успеть до '+plan.pause.end,()=>breakPlan(here)))
    if(mode==='travel' && !group.personal.travel) contextual.prepend(action('Рассчитать выход',()=>travelSettings(here)))
    contextual.firstChild.className='primary'
    const duplicate={poll:4,note:1,travel:2}[mode]
    Array.from(actions.children).forEach((button,i)=>button.hidden=i===duplicate && contextual.children.length>2)
    const label=node('div','')
    label.append(node('span',dateLabel(date)),node('span',lessons.length?'Прошло пар · '+finished+' из '+lessons.length:''))
    head.replaceChildren(label,node('h3',status))
    if(lessons.length) {
      const meter=node('div','')
      meter.className='day-meter'
      lessons.forEach((l,i)=>{
        const part=node('span','')
        if(i<finished) part.className='complete'
        if(l===focus && plan.current) part.className='running'
        meter.append(part)
      })
      head.append(meter)
    }
    if(focus) {
      const card=action('',()=>itemDetails(focus,linkedNews(focus).filter(recentNews),group.canEdit,group.manager,here))
      card.append(node('b',focus.title+' ›'),node('small',[focus.date!==date?dateLabel(focus.date):'',period(focus),focus.room || 'Аудитория уточняется'].filter(Boolean).join(' · ')))
      head.append(card)
    }
    if(depart) head.append(node('small',depart.date+' '+depart.time<=date+' '+plan.time?'Время выходить · '+depart.time:'Выход · '+(depart.date===date?'сегодня':dateLabel(depart.date))+' в '+depart.time))
    todo.replaceChildren(node('h3','В первую очередь'))
    if(!suggestions.length) todo.append(node('p','На ближайшие дни открытых задач нет.'))
    for(const t of suggestions.slice(0,3)) {
      const row=node('div','')
      const detail=action('',()=>openPlanner(here,{title:t.title}))
      const due=t.date==='9999-12-31'?'Без срока':t.date===date?'Сегодня':t.date===offset(date,1)?'Завтра':dateLabel(t.date)
      detail.append(node('b',t.title),node('small',due+(t.type==='homework'?' · ДЗ к '+t.time:'')))
      const done=action('✓',async()=>{
        done.disabled=true
        try {
          await savePersonal(t.type==='homework'?'homework_done':'task_done',{id:t.id,done:true})
          if(panel.isConnected) {
            panel.tick()
            undoCompleted(todo,t,()=>panel.tick())
          }
        } catch {done.disabled=false}
      })
      done.setAttribute('aria-label','Выполнено · '+t.title)
      row.append(detail,done)
      todo.append(row)
    }
    if(overdue) todo.append(action('Срок прошёл · '+overdue+' ›',()=>openPlanner(here)))
  }
  panel.tick()
}

function openCoach(back=mainMenu,initial) {
  const attendance=async()=>{
    const fields={period:'month',personal:true}
    const result=demo?demoAttendance('attendance_report',fields,{...group,items:visibleBoardItems()},today):await request('attendance_report',fields)
    return result.attendance.totals
  }
  studentPanel({show:workScreen,node,action,back,read:()=>group,save:fields=>savePersonal('student_set',fields),
    attendance,travel:travelSettings,tomorrow:prepareTomorrow,notice,today,dateLabel,initial,
    ask:async()=>demo || await askForTelegramMessages()!==false})
}

function travelSettings(back,tomorrow=false) {
  const page=workScreen('Когда выйти',back)
  page.innerHTML='<form class="travel-form"><p>Бот напомнит о подъёме и выходе перед первой парой твоей подгруппы.</p><label>Дорога, мин<input type="number" min="5" max="240" step="5" required name="minutes"></label><div></div><label>Сборы, мин<input name="prep" type="number" min="0" max="180" required step="5"></label><small>0 — без сообщения о подъёме. Старую настройку времени при необходимости раздели на дорогу и сборы.</small><strong aria-live="polite"></strong><small>Проверка каждые 5 минут по времени группы. В выходные без пар сообщений не будет. Это напоминание, оно не заменяет будильник телефона.</small><button class="primary">Включить напоминание</button></form>'
  const form=page.firstChild, field=form.elements.minutes
  const prep=form.elements.prep
  prep.value=group.personal.prep ?? (group.personal.travel?0:30)
  field.value=group.personal.travel || 30
  if(group.personal.travel) form.querySelector('.primary').textContent='Сохранить время'
  const preview=()=>{
    const minutes=Number(field.value)
    const options={travel:field.validity.valid?minutes:0}
    const {depart}=tomorrow?tomorrowPlan(group,options,group.subgroup):personalDay(group,options,group.subgroup)
    const date=localDate(group.timeZone || deviceTimeZone)
    form.querySelector('strong').textContent=!field.validity.valid?'Выбери от 5 до 240 минут с шагом 5':depart?'Расчётное время выхода · '+(depart.date===date?'сегодня':dateLabel(depart.date))+' в '+depart.time:'В расписании пока нет следующего учебного дня.'
    if(!prep.validity.valid) form.querySelector('strong').textContent='Укажи от 0 до 180 минут с шагом 5'
    else if(depart && prep.valueAsNumber) {
      const wake=departure(depart,prep.valueAsNumber)
      form.querySelector('strong').textContent='Подъём · '+(wake.date===date?'сегодня':dateLabel(wake.date))+' в '+wake.time+'\nВыход · '+(depart.date===date?'сегодня':dateLabel(depart.date))+' в '+depart.time
    }
    for(const b of form.querySelectorAll('div button')) b.setAttribute('aria-pressed',String(Number(b.value)===minutes))
  }
  for(const n of [15,30,45,60]){
    const b=action(n+' мин',()=>{field.value=n;preview()})
    b.type='button';b.value=n
    form.querySelector('div').append(b)
  }
  prep.oninput=field.oninput=preview
  preview()
  async function save(minutes) {
    if(form.inert) return
    form.inert=true
    try {
      if(minutes && !demo && await askForTelegramMessages()===false) {notice('Разреши сообщения от бота, чтобы получать напоминания.');return}
      await savePersonal('travel_set',{minutes,prep:minutes?prep.valueAsNumber:0})
      if(form.isConnected) {back();notice(demo?'Демо · Сообщения не отправляются':minutes?'Напоминание включено':'Напоминание выключено')}
    } catch { /* savePersonal reports the reason */ }
    finally {form.inert=false}
  }
  form.onsubmit=e=>{e.preventDefault();save(Number(field.value))}
  if(group.personal.travel) {
    const off=action('Выключить напоминание',()=>save(0))
    off.type='button';form.append(off)
  }
}

function subjectNotes(back,subject) {
  const page=workScreen('Личные заметки',back)
  const notes=group.personal.notes || []
  const names=new Set([subject,...notes.map(n=>n.subject),...group.items.filter(i=>i.kind==='lesson').map(i=>i.title),...(group.subjects || []).map(s=>s.title)].filter(Boolean))
  if(!names.size) {page.append(node('p','Сначала добавь предмет или пару в расписание.'),action('Создать личную задачу',()=>openPlanner(back,{create:true})));return}
  page.innerHTML='<form><label>Предмет<select name="subject"></select></label><label>Заметка<textarea name="note" rows="7" maxlength="1200" placeholder="Например, что повторить перед семинаром"></textarea></label><small>Только для тебя. На один предмет можно сохранить одну заметку.</small><button class="primary">Сохранить</button></form>'
  const form=page.firstChild,field=form.elements.note,select=form.elements.subject
  let current
  for(const name of names) select.add(new Option(name,name))
  const load=()=>{current=select.value;field.value=notes.find(n=>n.subject===current)?.note || '';field.defaultValue=field.value}
  load()
  select.onchange=()=>{
    if(field.defaultValue!==field.value && !confirm('Сменить предмет без сохранения изменений?')) {select.value=current;return}
    load()
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(!field.value.trim() && field.defaultValue && !confirm('Удалить заметку по предмету?')) return
    if(!field.value.trim() && !field.defaultValue) {notice('Сначала напиши заметку.');return}
    form.inert=true
    try {
      await savePersonal('subject_note',{subject:current,note:field.value})
      if(form.isConnected) {back();notice(field.value.trim()?'Заметка сохранена':'Заметка удалена')}
    } catch {form.inert=false}
  }
}

function trackShortcut(id) {
  const key=accountKey()+':recent'
  const ids=(preference(key)||'').split(',').filter(Boolean)
  preference(key,[...new Set([id,...ids])].slice(0,4).join(','))
}
function rememberSection(title) {
  const ids={'Мой помощник':'coach','Подготовка к экзаменам':'revision','Что взять с собой':'bag','Собраться на завтра':'prepare','Мой день':'day','Моя неделя':'week','Мои задачи':'tasks','Пульт на сегодня':'daily',
    'Центр уведомлений':'alerts','Мой профиль':'profile','Пары, обед и окна':'bells','Личные заметки':'notes',
    'Когда выйти':'travel','Праздники и каникулы':'holidays','Рабочий стол':'work','Заявки на вступление':'applications',
    'Посещаемость':'roll','Предметы':'subjects','Импорт расписания':'import','Тихие часы':'quiet',
    'Что нового':'updates','Вид расписания':'layout','Уведомления':'settings','Архив оценок':'archive'}
  if(Object.hasOwn(ids,title)) trackShortcut(ids[title])
}
function recentSections(sections) {
  return (preference(accountKey()+':recent')||'').split(',').map(id=>sections.find(s=>s.id===id)).filter(Boolean)
}
function layoutSettings(back) {
  const page=workScreen('Вид расписания',back)
  const key=accountKey()+':dense'
  const row=node('div','')
  row.className='center-tabs'
  const info=node('p','')
  const sync=()=>{
    const dense=preference(key)==='on'
    Array.from(row.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===Number(dense))))
    info.textContent=dense?'Меньше отступов между парами. Время и аудитория остаются на виду.':'Обычные отступы между парами и подробности занятий.'
  }
  for(const [label,value] of [['Обычный','off'],['Компактный','on']]) row.append(action(label,()=>{
    preference(key,value)
    void syncLayout('dense',value==='on')
    sync()
    render()
  }))
  sync()
  page.append(row,info,action('Настроить быстрые кнопки',()=>accessMenu(()=>layoutSettings(back),true)))
}
function releaseCenter(back) {
  const page=workScreen('Что нового',back)
  preference(accountKey()+':release','108')
  const here=()=>releaseCenter(back)
  if(group.canEdit)page.append(node('h3','Проверка недели'),node('p','Посмотри нагрузку на семь дней и совпадения по времени, преподавателю и аудитории.'),action('Проверить расписание',()=>reviewWeek(here)))
  page.append(node('h3','Мой день'),node('p','Перед первой парой появится время выхода, если указать дорогу. После занятий можно посмотреть задания на завтра.'),action('Настроить время в пути',()=>travelSettings(here)))
  page.append(node('h3','Меню и профиль'),node('p','В профиле нажми на карточку стажа, чтобы увидеть все 16 этапов. В уведомлениях замены, которые нужно подтвердить, выделены жёлтым, срочные сообщения — красным.'),
    action('Открыть профиль',()=>openProfile(here)),action('Центр уведомлений',()=>center(here)))
  if(group.owner)page.append(node('p','В настройках группы можно выбрать готовый набор быстрых кнопок или собрать свой.'),action('Режим и настройки группы',settings))
  page.append(node('h3','80 · Навигация и вход'),node('p','В демо можно проверить форму на вымышленном коде. Из нового письма стрелка возвращает туда, откуда ты его открыл.'))
  page.append(node('h3','79 · Мой помощник'),node('p','Рассчитай подъём, собери вещи и составь личный план к экзамену.'),action('Открыть помощника',()=>openCoach(here)))
  page.append(node('h3','78 · Переносы и замены'),node('p','Теперь можно перенести часть учебного дня. В уведомлении видны старые и новые время и дата.'))
  if(group.manager) page.append(action('Перенести пары',()=>dayEditor('move',here)))
  page.append(node('h3','77 · Помощник дня'),node('p','На завтра собраны пары, записи и сроки. Порядок быстрых кнопок и вид главной теперь доступны на других устройствах.'),
    action('Собраться на завтра',()=>prepareTomorrow(here)),node('h3','76 · Настрой под себя'),node('p','Меняй порядок трёх любимых кнопок. В поиске появились недавние разделы и личные заметки.'),
    action('Расставить кнопки',()=>accessMenu(here,true)),action('Выбрать вид расписания',()=>layoutSettings(here)),
    action('Настроить тихие часы',()=>quietHours(here)))
  if(group.manager) page.append(node('p','В пульте можно проверить заявки и изменить расписание.'),action('Открыть пульт дня',()=>openDaily(here)))
  page.append(node('h3','Мой день'),node('p','Посмотри ближайшую пару и узнай, когда выходить из дома.'),action('Открыть мой день',()=>openMyDay(here)))
}
function quietHours(back) {
  const page=workScreen('Тихие часы',back)
  const range=group.personal.quiet
  const form=node('form','')
  form.className='quiet-form'
  const fields=node('div','')
  const inputs=[]
  for(const [title,value] of [['Начало',range?.start||'22:00'],['Конец',range?.end||'08:00']]) {
    const label=node('label',title)
    const input=node('input','')
    input.type='time'
    input.required=true
    input.value=value
    inputs.push(input)
    label.append(input)
    fields.append(label)
  }
  const [start,end]=inputs
  const presets=node('div','')
  for(const [a,b] of [['22:00','08:00'],['23:00','07:00']]) {
    const button=action(a+' – '+b,()=>{start.value=a;end.value=b;start.setCustomValidity('')})
    button.type='button'
    presets.append(button)
  }
  async function save(enabled) {
    if(form.inert) return
    form.inert=true
    form.setAttribute('aria-busy','true')
    try {
      await savePersonal('quiet_set',{enabled,start:start.value,end:end.value})
      if(form.isConnected) {back();notice(enabled?'Тихие часы сохранены':'Тихие часы отключены')}
    } catch {} finally {form.inert=false;form.removeAttribute('aria-busy')}
  }
  form.oninput=()=>start.setCustomValidity('')
  form.onsubmit=e=>{
    e.preventDefault()
    if(start.value===end.value) {
      start.setCustomValidity('Начало и конец должны отличаться')
      start.reportValidity()
      return
    }
    void save(true)
  }
  const submit=node('button',range?'Сохранить время':'Включить тихие часы')
  submit.type='submit'
  submit.className='primary'
  form.append(fields,presets,submit)
  if(range) {
    const off=action('Отключить тихие часы',()=>save(false))
    off.type='button'
    form.append(off)
  }
  page.append(node('strong',range?range.start+' – '+range.end:'Сейчас выключены'),
    node('p','Учебные уведомления в личке придут сразу, но без звука. Это касается и срочных замен, и напоминаний о выходе.'),
    node('small','Каждый день по времени группы · '+(group.timeZone||'UTC')),form)
}

function undoCompleted(container,t,refresh) {
  container.querySelector('.task-revert')?.remove()
  const revert=action('Отменить выполнение · '+t.title,async()=>{
    revert.disabled=true
    try {
      await savePersonal(t.type==='homework'?'homework_done':'task_done',{id:t.id,done:false})
      if(revert.isConnected) {revert.remove();refresh()}
    } catch {revert.disabled=false}
  })
  revert.className='task-revert'
  container.prepend(revert)
}

function prepareTomorrow(back=mainMenu) {
  const page=workScreen('Собраться на завтра',back)
  const here=()=>prepareTomorrow(back)
  const panel=node('section','')
  panel.className='prep-list'
  page.append(panel)
  function paint() {
    const {lessons,tasks,events,notes,date,depart,wake,bags}=tomorrowPlan({...group,news:visibleBoardNews()},group.personal,group.subgroup)
    const head=node('section','')
    head.className='day-overview'
    head.append(node('small',dateLabel(date)),node('h3',lessons.length?'Первая пара в '+lessons[0].time:'Пар в расписании нет'))
    if(wake)head.append(node('strong','Подъём '+(wake.date===date?'завтра':'сегодня')+' в '+wake.time))
    if(lessons.length) head.append(action(depart?'Выход '+(depart.date===date?'завтра':'сегодня')+' в '+depart.time+'  ›':'Рассчитать время выхода  ›',()=>travelSettings(here,true)))
    panel.replaceChildren(head)
    if(lessons.length) panel.append(action('Что взять с собой'+(bags.length?' · осталось '+bags.reduce((n,r)=>n+r.items.length-r.done.length,0):'')+'  ›',()=>openCoach(here,'bags')))
    panel.append(node('h3','Подготовить · '+tasks.length))
    if(!tasks.length) panel.append(node('small','На завтра открытых задач нет.'))
    for(const t of tasks) {
      const row=node('div','')
      row.className='prep-task'
      const info=action('',()=>openPlanner(here,{title:t.title}))
      info.append(node('strong',(t.time?t.time+' · ':'')+t.title))
      if(t.note) info.append(node('small',t.note))
      const done=action('✓',async()=>{
        done.disabled=true
        try {
          await savePersonal(t.type==='homework'?'homework_done':'task_done',{id:t.id,done:true})
          if(panel.isConnected) {paint();undoCompleted(panel,t,paint)}
        } catch {done.disabled=false}
      })
      done.setAttribute('aria-label','Выполнено · '+t.title)
      row.append(info,done)
      panel.append(row)
    }
    const items=[...lessons,...events].sort((a,b)=>a.time.localeCompare(b.time))
    if(items.length) panel.append(node('h3','Расписание · '+items.length))
    for(const item of items) {
      const button=action('',()=>itemDetails(item,linkedNews(item),group.canEdit,group.manager,here))
      button.append(node('small',[period(item),item.room].filter(Boolean).join(' · ')),node('strong',item.title+'  ›'))
      if(item.description) button.append(node('small',item.description))
      panel.append(button)
    }
    if(notes.length) panel.append(node('h3','Мои записи по предметам'))
    for(const n of notes) {
      const button=action('',()=>subjectNotes(here,n.subject))
      button.append(node('strong',n.subject+'  ›'),node('small',n.note))
      panel.append(button)
    }
    panel.append(action('Мои задачи',()=>openPlanner(here)))
  }
  paint()
}

function breakPlan(back) {
  const {pause,focus,suggestions}=myPlan()
  if(!pause) {back();notice('Перерыв закончился');return}
  const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3))
  const page=workScreen('Что успеть',back)
  const here=()=>breakPlan(back)
  const panel=node('section','')
  panel.className='prep-list'
  const head=node('section','')
  head.className='day-overview'
  const counter=node('h3','')
  panel.classList.add('break-plan')
  panel.tick=()=>{
    const now=myPlan()
    if(!now.pause || now.pause.end!==pause.end) {back();return}
    const left=minutes(pause.end)-minutes(now.time)
    counter.textContent='Осталось '+[left>=60?Math.floor(left/60)+' ч':'',left%60?left%60+' мин':''].filter(Boolean).join(' ')
  }
  panel.tick()
  head.append(node('small',pause.title+' до '+pause.end),counter)
  if(focus) head.append(action([focus.time,focus.title,focus.room].filter(Boolean).join(' · ')+'  ›',()=>itemDetails(focus,linkedNews(focus),group.canEdit,group.manager,here)))
  panel.append(head)
  if(focus) panel.append(action('Открыть записи · '+focus.title,()=>subjectNotes(here,focus.title)))
  if(suggestions.length) panel.append(node('h3','Ближайшие задачи'))
  else panel.append(node('p','Срочных дел нет. Можно передохнуть.'))
  for(const t of suggestions.slice(0,3)) {
    const button=action('',()=>openPlanner(here,{title:t.title}))
    button.append(node('strong',t.title+'  ›'),node('small',t.date==='9999-12-31'?'Без срока':dateLabel(t.date)+(t.type==='homework'?' · '+t.time:'')))
    panel.append(button)
  }
  panel.append(action('Добавить задачу',()=>openPlanner(here,{create:true})))
  page.append(panel)
}

function studentChanges(rows,warnings=[]) {
  const box=node('section','')
  box.className='student-preview'
  for(const text of new Set(warnings)) box.append(node('p','Проверь совпадение · '+text))
  const details=node('details','')
  details.append(node('summary','Как увидит студент'))
  const groups=[...new Set(rows.map(([,i])=>i.subgroup).filter(Boolean))]
  const select=node('select','')
  select.setAttribute('aria-label','Подгруппа для просмотра')
  for(const name of groups) select.add(new Option(name,name))
  if(groups.length && rows.some(([,i])=>!i.subgroup)) select.add(new Option('Без подгруппы',''))
  if(select.length>1) details.append(select)
  const text=node('p','')
  select.onchange=()=>{
    const lines=[]
    for(const [a,b] of rows) {
      if(b.subgroup && b.subgroup!==select.value) continue
      const before=!blocked(group,a),after=!blocked(group,b)
      if(before && after) lines.push('Было · '+describe(a)+'\nТеперь · '+describe(b))
      else if(before) lines.push('Убрана из твоего расписания · '+describe(a))
      else if(after) lines.push('Добавлена в твоё расписание · '+describe(b))
    }
    text.textContent=lines.length?changeText(group.code,lines):'Нет видимых изменений'
  }
  select.onchange()
  details.append(text,node('small',demo?'Пример сообщения. В демо рассылка отключена.':'Личное сообщение получат подписчики, если включить уведомление перед сохранением.'))
  box.append(details)
  return box
}
