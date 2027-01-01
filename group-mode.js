const modeCopy={
  'Календарь':'Calendar','Объявления':'News','Праздники и каникулы':'Holidays and breaks',
  'Предметы':'Subjects','Домашние задания':'Homework','Опросы по парам':'Class polls','Моя неделя':'My week',
  'Расписание и новости':'Schedule and news',
  'Быстрый доступ':'Quick access',
  'Расписание':'Schedule',
  'Быстрые кнопки не меняют права, подписки и доступ к полному меню.':'Shortcuts do not change permissions, subscriptions or full menu access.',
  'Настройте режим опросов в разделе посещаемости.':'Set the poll mode in Attendance.',
  'Модули группы':'Group modules',
  'Вкл.':'On',
  'Выкл.':'Off',
  'Оценки и предметы':'Grades and subjects',
  'Посещаемость и опросы':'Attendance and polls',
  'Без этого модуля скрыты предметы, оценки, архив, долги и план занятий. Уведомления об оценках остановятся.':'Turning this off hides subjects, grades, archives, follow-ups and lesson plans. Grade alerts stop.',
  'Без этого модуля недоступны журнал, опросы, пульт дня и отчёты. Автоопросы и напоминания о пропусках остановятся.':'Turning this off stops the register, polls, daily overview, reports and absence alerts.',
  'Для всей группы, включая старосту. Отключение не удаляет записи. Сроки хранения остаются прежними.':'Applies to everyone, including the leader. Turning a module off keeps existing records under the usual retention policy.',
  'Включены оба':'Both enabled',
  'Только оценки':'Grades only',
  'Только посещаемость':'Attendance only',
  'Оба отключены':'Both disabled',
  'Некоторые разделы отключены в модулях группы.':'Some shortcuts are unavailable in group modules.',
  'Бесплатно':'Free',
  'Режим группы':'Group mode',
  'Чем отличаются режимы?':'Compare modes',
  'Обычный':'Standard',
  'Рекомендуем':'Recommended',
  'Пары, календарь и объявления. Выбери, что ещё показать в меню.':'Classes, calendar and news. Choose extra shortcuts.',
  'Полное меню и отчёты. Оценки и посещаемость включаются отдельно в «Модулях группы».':'Full menu and reports. Turn on grades and attendance separately in Group modules.',
  'Оценки и посещаемость выключены':'Grades and attendance off',
  'Оценки и посещаемость включены':'Grades and attendance on',
  'Обычный подходит для старта. Редкие действия доступны через «Ещё» → «Открыть полное меню».':'Start with Standard. Find occasional tools under More → Open full menu.',
  'PRO удобен, если вы каждый день ведёте оценки и посещаемость. Права участников остаются прежними.':'Use PRO for daily grading and attendance. Member permissions stay the same.',
  'Староста может сменить режим для всей группы без потери данных.':'The group leader can switch modes without losing data.',
  'Быстрые разделы':'Shortcuts',
  'Набор разделов':'Preset',
  'Только расписание':'Timetable only',
  'Учебная группа':'Study group',
  'Полный журнал':'Full register',
  'Свой вариант':'Custom',
  'Мои задачи':'My tasks',
  'Оценки и архив':'Grades and archive',
  'Посещаемость':'Attendance',
  'Скрытые здесь разделы остаются в полном меню.':'Hidden shortcuts are still available in the full menu.'
}
export function modeSelector(initial={},t=x=>x){
  const box=document.createElement('fieldset')
  box.className='group-mode'
  const label=ru=>t(ru,modeCopy[ru])
  const text=(tag,ru)=>{const n=document.createElement(tag);n.textContent=label(ru);return n}
  const header=text('legend','Режим группы')
  const info=document.createElement('button')
  info.type='button'
  info.textContent='!'
  info.setAttribute('aria-label',label('Чем отличаются режимы?'))
  const details=document.createElement('div')
  details.className='mode-help'
  details.hidden=true
  details.id=initial.id?'settings-mode-help':'registration-mode-help'
  info.setAttribute('aria-controls',details.id)
  info.setAttribute('aria-expanded','false')
  info.onclick=()=>{
    details.hidden=!details.hidden
    info.setAttribute('aria-expanded',String(!details.hidden))
  }
  header.append(info)
  details.append(text('p','Обычный подходит для старта. Редкие действия доступны через «Ещё» → «Открыть полное меню».'),
    text('p','PRO удобен, если вы каждый день ведёте оценки и посещаемость. Права участников остаются прежними.'))
  box.append(header,details)
  const extra=document.createElement('details')
  for(const [key,name,hint] of [
    ['simple','Обычный','Пары, календарь и объявления. Выбери, что ещё показать в меню.'],
    ['pro','PRO','Полное меню и отчёты. Оценки и посещаемость включаются отдельно в «Модулях группы».']
  ]){
    const row=document.createElement('label')
    row.className='mode-option'
    const radio=document.createElement('input')
    radio.type='radio'
    radio.name='groupMode'
    radio.value=key
    radio.checked=key===(initial.groupMode||'simple')
    const title=text('strong',name)
    if(key==='simple')title.append(text('span','Рекомендуем'))
    const price=text('span','Бесплатно')
    price.className='mode-price'
    row.append(radio,title,text('small',hint),price)
    box.append(row)
  }
  extra.className='section-picker'
  const summary=text('summary','Быстрые разделы')
  const active=document.createElement('span')
  summary.append(active)
  const preset=document.createElement('select')
  const selectLabel=text('label','Набор разделов')
  selectLabel.append(preset)
  const basic=['tasks','grades','attendance']
  const sectionNames={calendar:'Календарь',news:'Объявления',holidays:'Праздники и каникулы',homework:'Домашние задания',
    tasks:'Мои задачи',subjects:'Предметы',grades:'Оценки и архив',attendance:'Посещаемость',polls:'Опросы по парам',week:'Моя неделя'}
  const sets=[[],['tasks','grades','subjects','homework'],Object.keys(sectionNames),['calendar','news','holidays']]
  for(const name of ['Только расписание','Учебная группа','Полный журнал','Расписание и новости','Свой вариант']){
    const option=text('option',name)
    option.value=String(preset.length)
    preset.append(option)
  }
  extra.append(summary,selectLabel)
  const preview=text('div','')
  preview.className='menu-preview'
  preview.setAttribute('aria-live','polite')
  extra.append(preview,text('small','Быстрые кнопки не меняют права, подписки и доступ к полному меню.'))
  const grid=document.createElement('div')
  grid.className='menu-picks'
  extra.append(grid)
  const original=initial.shortcuts??['tasks','grades']
  const additional=initial.menuSections??[...(original.includes('grades')?['subjects']:[]),...(!initial.id?['homework']:[])]
  let custom=initial.menuSections!==undefined || !initial.id
  const inputs=Object.entries(sectionNames).map(([key,title])=>{
    const row=text('label',title)
    const check=document.createElement('input')
    check.name=basic.includes(key)?'shortcuts':'menuSections'
    check.value=key
    check.type='checkbox'
    check.checked=original.includes(key)||additional.includes(key)
    check.onchange=()=>{custom=true;sync()}
    row.prepend(check)
    grid.append(row)
    return check
  })
  const values=()=>inputs.filter(x=>x.checked).map(x=>x.value)
  preset.onchange=()=>{
    const set=sets[preset.value]
    if(!set)return
    custom=true
    for(const check of inputs)check.checked=set.includes(check.value)
    sync()
  }
  if(initial.attendanceMode==='journal')extra.append(text('small','Настройте режим опросов в разделе посещаемости.'))
  const modules=document.createElement('details')
  const heading=text('summary','Модули группы')
  const status=document.createElement('span')
  status.setAttribute('aria-live','polite')
  heading.append(status)
  modules.append(heading,text('p','Для всей группы, включая старосту. Отключение не удаляет записи. Сроки хранения остаются прежними.'))
  const limited=text('small','Некоторые разделы отключены в модулях группы.')
  extra.append(limited)
  const switches={}
  function sync(){
    const {grades,attendance}=switches
    status.textContent=label(grades.checked?(attendance.checked?'Оценки и посещаемость включены':'Только оценки'):(attendance.checked?'Только посещаемость':'Оценки и посещаемость выключены'))
    for(const input of Object.values(switches))input.parentElement.querySelector('span').textContent=label(input.checked?'Вкл.':'Выкл.')
    limited.hidden=grades.checked && attendance.checked
    const selected=values()
    const match=sets.findIndex(set=>set.length===selected.length && set.every(key=>selected.includes(key)))
    preset.value=String(match<0?sets.length:match)
    preview.replaceChildren(text('strong','Быстрый доступ'),text('span','Расписание'))
    let count=0
    for(const input of inputs){
      const key=input.value
      input.disabled=(!grades.checked && ['grades','subjects'].includes(key)) ||
        (!attendance.checked && ['attendance','polls'].includes(key)) || (key==='polls' && initial.attendanceMode==='journal')
      if(input.checked && !input.disabled){
        preview.append(text('span',sectionNames[key]))
        count++
      }
    }
    active.textContent=(count===selected.length?preset.selectedOptions[0].textContent:label('Свой вариант'))+' · '+(count+1)
  }
  for(const [key,name,hint] of [
    ['grades','Оценки и предметы','Без этого модуля скрыты предметы, оценки, архив, долги и план занятий. Уведомления об оценках остановятся.'],
    ['attendance','Посещаемость и опросы','Без этого модуля недоступны журнал, опросы, пульт дня и отчёты. Автоопросы и напоминания о пропусках остановятся.']
  ]){
    const row=text('label',name)
    const control=document.createElement('input')
    control.type='checkbox'
    control.setAttribute('role','switch')
    control.name='module_'+key
    control.checked=initial.modules?.[key]!==false
    switches[key]=control
    control.onchange=sync
    row.className='module-toggle'
    const state=document.createElement('span')
    state.setAttribute('aria-hidden','true')
    const description=text('small',hint)
    description.id=details.id+'-'+key
    control.setAttribute('aria-describedby',description.id)
    row.append(state,control)
    modules.append(row,description)
  }
  sync()
  box.append(extra,modules,text('small','Староста может сменить режим для всей группы без потери данных.'))
  box.read=()=>({groupMode:box.querySelector(':checked[type=radio]').value,shortcuts:values().filter(k=>basic.includes(k)),
    ...(custom?{menuSections:values().filter(k=>!basic.includes(k))}:{}),
    modules:{grades:switches.grades.checked,attendance:switches.attendance.checked}})
  return box
}
export {modeCopy}
