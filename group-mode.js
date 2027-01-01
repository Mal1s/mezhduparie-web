const modeCopy={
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
    radio.onchange=()=>{extra.hidden=key==='pro'}
    const title=text('strong',name)
    if(key==='simple')title.append(text('span','Рекомендуем'))
    const price=text('span','Бесплатно')
    price.className='mode-price'
    row.append(radio,title,text('small',hint),price)
    box.append(row)
  }
  extra.hidden=initial.groupMode==='pro'
  const summary=text('summary','Быстрые разделы')
  const active=document.createElement('span')
  summary.append(active)
  const preset=document.createElement('select')
  const selectLabel=text('label','Набор разделов')
  selectLabel.append(preset)
  const sets=[[],['tasks','grades'],['tasks','grades','attendance']]
  for(const name of ['Только расписание','Учебная группа','Полный журнал','Свой вариант']){
    const option=text('option',name)
    option.value=String(preset.length)
    preset.append(option)
  }
  extra.append(summary,selectLabel)
  const showPreset=()=>active.textContent=preset.selectedOptions[0].textContent
  const inputs=['tasks','grades','attendance'].map((key,i)=>{
    const row=text('label',['Мои задачи','Оценки и архив','Посещаемость'][i])
    const check=document.createElement('input')
    check.name='shortcuts'
    check.value=key
    check.type='checkbox'
    check.checked=(initial.shortcuts??sets[1]).includes(key)
    check.onchange=()=>{preset.value='3';showPreset()}
    row.prepend(check)
    extra.append(row)
    return check
  })
  const values=()=>inputs.filter(x=>x.checked).map(x=>x.value)
  const match=sets.findIndex(set=>set.join()===values().join())
  preset.value=String(match<0?3:match)
  showPreset()
  preset.onchange=()=>{
    showPreset()
    const set=sets[preset.value]
    if(set)for(const check of inputs)check.checked=set.includes(check.value)
  }
  extra.append(text('small','Скрытые здесь разделы остаются в полном меню.'))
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
    for(const input of inputs)input.parentElement.hidden=switches[input.value]?.checked===false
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
  box.read=()=>({groupMode:box.querySelector(':checked[type=radio]').value,shortcuts:values(),modules:{grades:switches.grades.checked,attendance:switches.attendance.checked}})
  return box
}
export {modeCopy}
