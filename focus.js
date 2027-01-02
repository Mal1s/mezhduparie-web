import {symbol} from './symbols.js'
export function dayLink(action,label,open){
  const button=action(label,open)
  button.className='day-link'
  const img=document.createElement('img')
  img.src='./library.jpg'
  img.alt=''
  img.onerror=()=>img.remove()
  button.prepend(img,symbol('schedule'))
  return button
}
// Only the demo uses local preferences. Real groups use their server layout.
export function focusPreview({el,action,node,t,group,render,choose,close,menu,all,tools,roleLabels}){
  let mode='simple'
  try{if(localStorage.getItem('mp-preview-82')==='full')mode='full'}catch{}
  const board=el('board')
  const root=document.documentElement
  const picker=node('div','')
  picker.id='modePicker'
  picker.setAttribute('role','group')
  picker.setAttribute('aria-label',t('Вид главной','Home layout'))
  let preview=false
  function setPreview(key){
    mode=key==='simple'?'simple':'full'
    try{localStorage.setItem('mp-preview-82',mode)}catch{}
  }
  function change(next){
    if(!preview)return
    setPreview(next)
    close()
    render()
    window.scrollTo(0,0)
    el('scheduleTab').focus({preventScroll:true})
  }
  for(const [key,title] of [['simple',t('Обычный','Standard')],['full','PRO']]){
    const button=action(title,()=>change(key))
    button.dataset.mode=key
    picker.append(button)
  }
  const reveal=action('',()=>{
    expanded=!expanded
    paintWeek()
  })
  let expanded=false
  reveal.id='weekToggle'
  reveal.setAttribute('aria-controls','weekCard')
  el('weekCard').before(reveal)
  function paintWeek(){
    const available=simple() && el('scheduleTab').getAttribute('aria-pressed')==='true'
    reveal.hidden=!available
    reveal.setAttribute('aria-expanded',String(expanded))
    board.classList.toggle('foldWeek',available&&!expanded)
    reveal.textContent=expanded?t('Скрыть неделю','Hide week'):t('Выбрать день','Choose day')
  }
  const shortcuts=node('div','')
  shortcuts.id='essentials'
  const role=node('select','')
  role.id='previewRole'
  role.setAttribute('aria-label',t('Роль в демо','Demo role'))
  for(const [id,name] of Object.entries(roleLabels))role.add(new Option(name,id))
  role.onchange=()=>{choose(role.value);render();menu();role.focus({preventScroll:true})}
  const roleField=node('label',t('Роль в демо','Demo role'))
  roleField.append(role)
  roleField.className='focus-role'
  board.querySelector('.group-bar').after(shortcuts)
  const current=()=>preview?(mode==='simple'?'simple':'pro'):group()?.groupMode||'pro'
  const simple=()=>current()==='simple' && root.classList.contains('preview82')
  function sync(active,isDemo){
    preview=isDemo
    if(!active)expanded=false
    root.classList.toggle('preview82',active)
    root.classList.toggle('essential82',simple())
    picker.hidden=roleField.hidden=!active || !preview
    paintWeek()
    shortcuts.hidden=!simple()
    if(!active)return
    for(const button of picker.children)button.setAttribute('aria-pressed',String(mode===button.dataset.mode))
    const g=group()
    role.value=g.role
    if(!simple())return
    const shortcutsOn=g.shortcuts || ['tasks','grades','attendance']
    const primary=g.manager && g.modules?.attendance!==false && shortcutsOn.includes('attendance')?[t('Пульт на сегодня','Overview'),tools.daily]:g.canEdit?[t('Расписание группы','Edit timetable'),tools.edit]:shortcutsOn.includes('tasks')?[t('Мои задачи','My tasks'),tools.tasks]:[t('Мой день','My day'),tools.day]
    const work=action(primary[0],()=>primary[1](close))
    work.className='primary'
    shortcuts.replaceChildren(work)
    if(g.modules?.grades!==false && (g.menuSections?g.menuSections.includes('subjects'):shortcutsOn.includes('grades')))shortcuts.append(action(t('Предметы','Subjects'),()=>tools.subjects(close)))
    shortcuts.append(action(t('Ещё','More'),menu))
  }
  function drawer(content){
    const g=group()
    let rows
    function section(){
      rows=node('div','')
      rows.className='focus-rows'
      content.append(rows)
    }
    function row(name,fn,key){
      const b=action(name,fn)
      b.prepend(symbol(key))
      const arrow=node('span','›')
      arrow.setAttribute('aria-hidden','true')
      b.append(arrow)
      rows.append(b)
    }
    content.append(dayLink(action,t('Мой день','My day'),()=>tools.day(menu)))
    const selected=(g.shortcuts || ['tasks','grades','attendance']).filter(id=>g.modules?.[id]!==false)
    if(g.owner || g.canEdit || (g.manager && selected.includes('attendance'))){
      section()
      rows.classList.add('leader-links')
      if(g.owner)row(t('Режим и настройки группы','Group mode and settings'),tools.settings,'settings')
      if(g.manager && !selected.includes('attendance'))row(t('Пульт на сегодня','Overview'),()=>tools.daily(menu),'tasks')
      if(g.manager && selected.includes('attendance'))row(t('Журнал последней пары','Last class register'),()=>tools.journal(menu),'tasks')
      if(g.canEdit)row(t('Рабочий стол','Workspace'),()=>tools.workspace(menu),'workspace')
    }
    section()
    rows.classList.add('study-tiles')
    for(const [label,open,key] of tools.sections())row(label,open,key)
    section()
    row(t('Моя группа','My group'),()=>tools.group(menu),'people')
    row(t('Профиль и настройки','Profile and settings'),()=>tools.profile(menu),'profile')
    const more=action(t('Открыть полное меню','Open full menu'),all)
    more.className='primary'
    const toolsRow=node('div','')
    toolsRow.className='pair-buttons'
    toolsRow.append(more,action(t('Найти функцию','Find a tool'),()=>tools.search(menu)))
    content.append(toolsRow)
    if(preview)content.append(picker,roleField)
    content.append(tools.support())
  }
  return {simple,current,setPreview,sync,drawer,paintWeek,picker,roleField}
}
