const answerLabels={yes:'Буду',late:'Опоздаю',no:'Не буду'}
const factLabels={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Уважительная причина'}
const reportLabels={present:'На паре',late:'Опоздания',absent:'Пропуски',excused:'Уважительная причина',unmarked:'Без отметки'}
const offsets={0:'Выключен',15:'За 15 минут',30:'За 30 минут',60:'За час'}
const reportDate=date=>date.split('-').reverse().join('.')

export function attendanceCsv(report) {
  const marks=Object.keys(reportLabels)
  const people=report.manager ? report.rows : [{name:'Мои итоги',...report.totals}]
  const filters=Object.entries({Предмет:report.subject,Подгруппа:report.subgroup}).filter(([,value])=>value)
  const rows=[
    ['Студент','Период с','Период по',...filters.map(([label])=>label),...Object.values(reportLabels)],
    ...people.map(row=>[row.name,reportDate(report.from),reportDate(report.to),...filters.map(([,value])=>value),
      ...marks.map(mark=>row[mark])])
  ]
  const cell=value=>{
    const text=String(value)
    const literal=/^\s*[=+\-@]|^[\t\r\n]/u.test(text) ? "'"+text : text
    return '"'+literal.replaceAll('"','""')+'"'
  }
  return '\uFEFF'+rows.map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n'
}

async function saveAttendanceReport(report) {
  const name='Посещаемость '+report.from+' — '+report.to+'.csv'
  const file=new File([attendanceCsv(report)],name,{type:'text/csv;charset=utf-8'})
  if (navigator.canShare?.({files:[file]})) {
    try { await navigator.share({files:[file],title:'Сводка посещаемости'});return }
    catch(error) { if (error.name==='AbortError') return }
  }
  const url=URL.createObjectURL(file)
  const link=document.createElement('a')
  link.download=name
  link.href=url
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),1500)
}

export function attendanceScreen({show,node,action,request,notice,dateLabel,mainMenu,demo,contact}) {
  const dateOf=lesson=>dateLabel(lesson.date)+' · '+lesson.time

  async function load(title,back,command,fields,draw) {
    const content=show(title,back)
    const pending=node('p','Загружаем…')
    pending.setAttribute('role','status')
    content.append(pending)
    try {
      const {attendance}=await request(command,fields)
      if (!pending.isConnected) return
      pending.remove()
      draw(content,attendance)
    } catch (error) {
      if (pending.isConnected) pending.textContent=error.message
    }
  }

  function list() {
    return load('Посещаемость',mainMenu,'attendance_get',{},(content,value)=>{
      content.append(node('p',value.manager
        ? 'Открой пару, чтобы запустить опрос или заполнить журнал. Другую дату можно выбрать в расписании.'
        : 'Здесь видны твои ответы на опросы и отметки старосты после пары.'))
      content.append(action('Сводка посещаемости',()=>report()))
      if (value.automatic?.canEdit) content.append(action('Автозапуск · '+offsets[value.automatic.lead],()=>settings(value.automatic)))
      if (!value.lessons.length) content.append(node('small','Опросов и отметок пока нет.'))
      for (const lesson of value.lessons) {
        const status=lesson.open?'Опрос открыт':factLabels[lesson.fact] || answerLabels[lesson.answer]
        content.append(action([dateOf(lesson),lesson.title,status].filter(Boolean).join(' · '),()=>pair(lesson,list)))
      }
    })
  }

  function settings(automatic) {
    const content=show('Автозапуск опросов',list)
    const label=node('label','Когда открыть опрос перед парой')
    const select=node('select','')
    for (const [lead,text] of Object.entries(offsets)) select.add(new Option(text,lead))
    select.value=String(automatic.lead)
    label.append(select)
    const save=action('Сохранить',async()=>{
      select.disabled=save.disabled=true
      try {
        const {attendance}=await request('attendance_auto_settings',{lead:Number(select.value)})
        if (save.isConnected) {
          settings(attendance.automatic)
          notice('Настройка сохранена')
        }
      } catch(error) {notice(error.message)}
      finally {select.disabled=save.disabled=false}
    })
    content.append(label,node('small',
      'Проверка идёт каждые 5 минут по времени группы. В личку опрос приходит только подписчикам, которых касается пара.'),
      save)
  }

  function report(period='week',subject='',subgroup='') {
    return load('Сводка посещаемости',list,'attendance_report',{period,subject,subgroup},(content,value)=>{
      const label=node('label','Период')
      const select=node('select','')
      for (const [id,text] of [['week','Эта неделя'],['lastWeek','Прошлая неделя'],['month','Этот месяц'],['lastMonth','Прошлый месяц'],
        ...value.terms.map(term=>[term.id,term.name])]) select.add(new Option(text,id))
      select.value=value.period
      select.onchange=()=>report(select.value,value.subject,value.subgroup)
      label.append(select)
      content.append(label)
      if (value.subjects.length) content.append(filter('Предмет','Все предметы',value.subjects,value.subject,
        selection=>report(value.period,selection,value.subgroup)))
      if (value.subgroups.length) content.append(filter('Подгруппа','Вся группа',value.subgroups,value.subgroup,
        selection=>report(value.period,value.subject,selection)))
      content.append(node('p',reportDate(value.from)+' — '+reportDate(value.to)+' · Пар: '+value.lessons))
      if (demo) content.append(node('small','Демо · Данные вымышлены.'))
      if (!value.lessons) {
        content.append(node('small','По выбранным условиям завершённых пар пока нет.'))
        return
      }
      if (value.manager) content.append(node('small','Итого по отметкам студентов.'))
      const summary=node('dl','')
      summary.className='attendance-totals'
      for (const [status,text] of Object.entries(reportLabels)) {
        const item=node('div','')
        item.className=status
        item.append(node('dt',text),node('dd',value.totals[status]))
        summary.append(item)
      }
      content.append(summary)
      if (value.totals.unmarked) content.append(node('small','«Без отметки» означает, что запись в журнале пока пустая. В пропуски входят только отметки об отсутствии.'))
      if (value.rows.length) {
        const details=node('details','')
        details.append(node('summary','По студентам'))
        for (const row of value.rows) {
          const entry=node('div','')
          entry.className='study-entry'
          entry.append(node('strong',row.name),node('p',Object.entries(reportLabels)
            .filter(([status])=>row[status]).map(([status,text])=>text+' '+row[status]).join(' · ')))
          details.append(entry)
        }
        content.append(details)
      }
      content.append(action('Скачать сводку в CSV',async()=>{
        try { await saveAttendanceReport(value) }
        catch { notice('Файл не удалось открыть. Попробуй скачать сводку в браузере.') }
      }),node('small',value.manager?'В файле будут итоги каждого студента за выбранный период.':
        'В файле будут твои итоги за выбранный период.'))
    })
  }

  function filter(label,all,options,value,selectValue) {
    const field=node('label',label)
    const select=node('select','')
    select.add(new Option(all,''))
    for (const item of options) select.add(new Option(item,item))
    select.value=value
    select.onchange=()=>selectValue(select.value)
    field.append(select)
    return field
  }

  function pair(lesson,back) {
    return load('Посещаемость',back,'attendance_get',{lessonId:lesson.id},paint)
    function paint(content,value) {
      const {lesson,open,answer,fact,manager,member,students=[]}=value
      content.replaceChildren(node('h3',lesson.title),node('p',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')))
      if (demo) content.append(node('small','Демо · Данные вымышлены, сообщения в Telegram не отправляются.'))
      if (lesson.cancelled) content.append(node('p','Пара отменена.'))
      const execute=async (command,fields={})=>{
        const buttons=[...content.querySelectorAll('button')]
        buttons.forEach(button=>button.disabled=true)
        try {
          const result=await request(command,{lessonId:lesson.id,...fields})
          if (!buttons.some(button=>button.isConnected)) return
          paint(content,result.attendance)
          if (result.delivery) {
            const {delivered,total}=result.delivery
            notice(total?'Опрос открыт · Личка '+delivered+' из '+total:'Опрос открыт · Нет подписчиков для рассылки')
          } else if (command==='attendance_record') notice('Журнал сохранён')
          else if (command==='attendance_comment') notice('Комментарий сохранён')
        } catch(error) {notice(error.message)}
        finally {buttons.forEach(button=>button.disabled=false)}
      }
      if (member) {
        content.append(node('strong','Твой ответ'),node('small',answerLabels[answer?.status] || 'Ответа пока нет'))
        if (open) {
          const choices=node('div','')
          choices.className='attendance-options'
          for (const [status,text] of Object.entries(answerLabels)) {
            const button=action(text,()=>execute('attendance_answer',{status,pollId:value.pollId}))
            button.setAttribute('aria-pressed',String(answer?.status===status))
            choices.append(button)
          }
          content.append(choices)
          if (answer) {
            const label=node('label','Комментарий к ответу · необязательно')
            const input=node('textarea','')
            input.maxLength=280
            input.value=answer.comment || ''
            input.placeholder='Увидят только староста и заместитель'
            label.append(input)
            content.append(label,action('Сохранить комментарий',()=>execute('attendance_comment',
              {comment:input.value,pollId:value.pollId})))
          }
        } else if (answer?.comment) content.append(node('small',answer.comment))
        if (!open && !lesson.cancelled) content.append(node('small',value.polled?'Опрос завершён.':'Опрос пока не открыт.'))
      }
      if (member || fact) content.append(node('small','Отметка в журнале · '+(factLabels[fact] || 'Пока нет')))
      if (!manager && fact && contact) content.append(action('Задать вопрос об отметке',()=>contact('attendance',()=>pair(lesson,back))))
      if (!manager) return
      content.append(node('h3','Опрос группы'))
      if (open) content.append(action('Обновить ответы',()=>pair(lesson,back)),
        action('Закрыть опрос',()=>execute('attendance_close',{pollId:value.pollId})))
      else if (value.canOpen) {
        const label=node('label','Сообщить подписчикам в личке бота')
        const checkbox=node('input','')
        checkbox.type='checkbox'
        checkbox.checked=true
        label.prepend(checkbox)
        label.className='attendance-opt-in'
        content.append(label,action(value.polled?'Открыть новый опрос':'Открыть опрос',()=>{
          if (value.polled && !confirm('Открыть новый опрос? Прежние ответы на эту пару будут сброшены.')) return
          return execute('attendance_open',{notify:checkbox.checked})
        }))
      } else content.append(node('small','Опрос открывают до начала пары на сегодня или завтра.'))
      if (value.open || value.polled) {
        const counts=students.reduce((total,student)=>{
          total[student.answer?.status || 'none']++
          return total
        },{yes:0,late:0,no:0,none:0})
        content.append(node('small','Будут: '+counts.yes+' · Опоздают: '+counts.late+
          ' · Не будут: '+counts.no+' · Без ответа: '+counts.none))
        const details=node('details','')
        details.append(node('summary','Ответы по списку'))
        for (const student of students) {
          const line=node('p',student.name+' · '+(answerLabels[student.answer?.status] || 'Без ответа'))
          if (student.answer?.comment) line.append(node('small',' · '+student.answer.comment))
          details.append(line)
        }
        content.append(details)
      }
      content.append(node('h3','Журнал посещаемости'))
      if (!value.canRecord) {
        content.append(node('small','Фактические отметки можно поставить после окончания пары.'))
        return
      }
      const edits=new Map()
      for (const student of students) {
        const label=node('label',student.name)
        const select=node('select','')
        select.add(new Option('Без отметки',''))
        for (const [status,text] of Object.entries(factLabels)) select.add(new Option(text,status))
        select.value=student.fact
        edits.set(student.id,{select,before:student.fact})
        label.append(select)
        content.append(label)
      }
      content.append(action('Сохранить журнал',()=>{
        const entries=Object.fromEntries([...edits].filter(([,entry])=>entry.select.value!==entry.before)
          .map(([uid,{select}])=>[uid,select.value]))
        if (!Object.keys(entries).length) return notice('Изменений нет')
        return execute('attendance_record',{entries,revision:value.revision})
      }))
    }
  }

  return {list,pair}
}

export function demoAttendance(action,fields,group,today) {
  const examples=group.demoAttendance ??= {}
  const roster=[{id:'sample1',name:'Ты'},{id:'sample2',name:'Даша Орлова'},{id:'sample3',name:'Артём Ким'}]
  const now=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',hourCycle:'h23'}).format(new Date())
  const automatic={canEdit:group.owner,lead:group.attendanceLead || 0}
  if (action==='attendance_auto_settings') {
    group.attendanceLead=fields.lead
    return {attendance:{automatic:{...automatic,lead:fields.lead}}}
  }
  if (action==='attendance_report') {
    const period=fields.period || 'week'
    const end=new Date(today)
    const start=new Date(end)
    if (period==='sample-term') start.setUTCDate(start.getUTCDate()-30)
    else if (period==='month') start.setUTCDate(1)
    else if (period==='lastMonth') {end.setUTCDate(0);start.setTime(end.getTime());start.setUTCDate(1)}
    else {
      start.setUTCDate(start.getUTCDate()-((start.getUTCDay()+6)%7))
      if (period==='lastWeek') {
        end.setTime(start.getTime())
        end.setUTCDate(end.getUTCDate()-1)
        start.setUTCDate(start.getUTCDate()-7)
      }
    }
    const scale=period==='sample-term'?5:['month','lastMonth'].includes(period)?4:period==='lastWeek'?2:1
    const rows=[
      {name:'Ты',present:6,late:1,absent:0,excused:1,unmarked:1},
      {name:'Даша Орлова',present:7,late:1,absent:1,excused:0,unmarked:0},
      {name:'Артём Ким',present:5,late:1,absent:2,excused:0,unmarked:1}
    ].map(({name,...counts})=>({name,...Object.fromEntries(Object.entries(counts).map(([mark,value])=>[mark,value*scale]))}))
    const selected=group.owner?rows:[rows[0]]
    const people=fields.subgroup==='Подгруппа 1'?selected.slice(0,2):fields.subgroup==='Подгруппа 2'?selected.slice(-1):selected
    const filtered=fields.subject?people.map(row=>({...row,late:0,absent:Math.min(row.absent,1),present:Math.min(row.present,3)})):people
    const totals=Object.fromEntries(Object.keys(reportLabels).map(key=>[key,filtered.reduce((sum,row)=>sum+row[key],0)]))
    return {attendance:{from:start.toISOString().slice(0,10),to:end.toISOString().slice(0,10),period,
      lessons:fields.subject?3:9*scale,subjects:['Информатика','Математика'],subgroups:group.owner?['Подгруппа 1','Подгруппа 2']:[],
      subject:fields.subject || '',subgroup:fields.subgroup || '',
      terms:[{id:'sample-term',name:'Прошлый семестр'}],totals,manager:group.owner,rows:group.owner?filtered:[]}}
  }
  if (!fields.lessonId) return {attendance:{manager:group.owner,automatic,lessons:group.items
    .filter(item=>item.kind==='lesson' && item.date===today).map(item=>({...item,open:!!examples[item.id]?.open,
      fact:examples[item.id]?.facts.sample1,answer:examples[item.id]?.answer?.status}))}}
  const lesson=group.items.find(item=>item.id===fields.lessonId)
  const example=examples[lesson.id] ??= {answers:{},facts:{},open:false,polled:false}
  if (action==='attendance_open') Object.assign(example,{open:true,polled:true,answer:null})
  if (action==='attendance_close') example.open=false
  if (action==='attendance_answer') example.answer={...example.answer,status:fields.status}
  if (action==='attendance_comment') example.answer={...example.answer,comment:fields.comment.trim()}
  if (action==='attendance_record') Object.assign(example.facts,fields.entries)
  return {attendance:{lesson,manager:group.owner,member:true,...example,fact:example.facts.sample1,
    canOpen:!lesson.cancelled && !example.open && now<lesson.date+' '+lesson.time,revision:0,
    canRecord:!lesson.cancelled && now>=lesson.date+' '+(lesson.endTime || lesson.time),
    students:roster.map(student=>({...student,answer:student.id==='sample1'?example.answer:example.answers[student.id],
      fact:example.facts[student.id] || ''}))}}
}
