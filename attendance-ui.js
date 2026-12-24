import {saveFile} from './save-file.js?v=32'

const answerLabels={yes:'Буду',late:'Опоздаю',no:'Не буду'}
const factLabels={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Уважительная причина'}
const reportLabels={present:'На паре',late:'Опоздания',absent:'Пропуски',excused:'Уважительная причина',unmarked:'Без отметки'}
const offsets={0:'Выключен',15:'За 15 минут',30:'За 30 минут',60:'За час'}
const reportDate=date=>date.split('-').reverse().join('.')

export function attendanceRate({present,late,absent}) {
  const recorded=present+late+absent
  if (!recorded) return {rate:null,tone:'unknown',recorded}
  const attended=present+late
  const rate=attended===recorded?100:attended?Math.max(1,Math.min(99,Math.round(100*attended/recorded))):0
  const tone=rate===100?'full':rate>=75?'high':rate>=60?'yellow':rate>=40?'medium':rate>0?'low':'zero'
  return {rate,tone,recorded}
}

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

export function saveAttendanceReport(report) {
  const name='Посещаемость '+report.from+' — '+report.to+'.csv'
  const file=new File([attendanceCsv(report)],name,{type:'text/csv;charset=utf-8'})
  return saveFile(file,'Сводка посещаемости')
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
      if (!pending.isConnected || !content.closest('dialog')?.open) return
      draw(content,attendance)
      pending.remove()
    } catch (error) {
      if (pending.isConnected) pending.textContent=error.message
    }
  }

  function list() {
    return load('Посещаемость',mainMenu,'attendance_get',{},(content,value)=>{
      content.append(node('p',value.manager
        ? 'Открой пару, чтобы запустить опрос или заполнить журнал. Другую дату можно выбрать в расписании.'
        : 'Здесь видны твои ответы на опросы и отметки старосты после пары.'))
      const routes=node('section','')
      routes.className='academic-section'
      routes.append(node('h3','Статистика и управление'))
      function route(icon,title,description,handler) {
        const button=action('',handler)
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',title),node('small',description))
        button.append(node('span',icon),copy,node('span','›'))
        routes.append(button)
      }
      route('◉','Моя посещаемость','Процент, предметы и история',()=>report({personal:true}))
      if (value.manager) route('▥','Сводка по группе','Журнал и статистика студентов',()=>report())
      if (value.automatic?.canEdit) route('◷','Автозапуск',offsets[value.automatic.lead],()=>settings(value.automatic))
      content.append(routes,node('h3','Пары и отметки'))
      if (!value.lessons.length) content.append(node('small','Опросов и отметок пока нет.'))
      for (const lesson of value.lessons) {
        const status=lesson.open?'Опрос открыт':factLabels[lesson.fact] || answerLabels[lesson.answer]
        const button=action('',()=>pair(lesson,list))
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',lesson.title),node('small',dateOf(lesson)))
        if (status) copy.append(node('small',status))
        button.append(node('span','▤'),copy,node('span','›'))
        content.append(button)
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

  function report(fields={},back=list) {
    const {period='week',subject='',subgroup='',personal=false}=fields
    const change=updates=>report({...fields,period,subject,subgroup,...updates},back)
    return load(personal?'Моя посещаемость':'Сводка по группе',back,'attendance_report',
      {...fields,period,subject,subgroup},(content,value)=>{
      const label=node('label','Период')
      const select=node('select','')
      for (const [id,text] of [['week','Эта неделя'],['lastWeek','Прошлая неделя'],['month','Этот месяц'],['lastMonth','Прошлый месяц'],
        ...value.terms.map(term=>[term.id,term.id===value.terms.find(row=>row.closed)?.id && !/прошлый семестр/i.test(term.name)?
          'Прошлый семестр · '+term.name:term.name]),
        ['custom','Свои даты']]) select.add(new Option(text,id))
      select.value=value.period
      select.onchange=()=>change({period:select.value,from:value.from,to:value.to})
      label.append(select)
      content.append(label)
      const dates=node('form','')
      dates.className='attendance-dates'
      const inputs=['С какого числа','По какое число'].map((text,index)=>{
        const label=node('label',text)
        const input=node('input','')
        input.type='date'
        input.required=true
        input.max=value.today
        input.value=index?value.to:value.from
        label.append(input)
        dates.append(label)
        return input
      })
      const apply=node('button','Показать за эти даты')
      apply.type='submit'
      dates.append(apply)
      dates.onsubmit=event=>{
        event.preventDefault()
        if (inputs[0].value>inputs[1].value) return notice('Начальная дата должна быть раньше конечной или совпадать с ней.')
        change({period:'custom',from:inputs[0].value,to:inputs[1].value})
      }
      content.append(dates)
      if (value.subjects.length) content.append(filter('Предмет','Все предметы',value.subjects,value.subject,
        selection=>change({subject:selection})))
      if (value.subgroups.length) content.append(filter('Подгруппа','Вся группа',value.subgroups,value.subgroup,
        selection=>change({subgroup:selection})))
      content.append(node('p',reportDate(value.from)+' — '+reportDate(value.to)+' · Пар: '+value.lessons))
      if (demo) content.append(node('small','Демо · Данные вымышлены.'))
      if (!value.lessons) {
        content.append(node('small','По выбранным условиям завершённых пар пока нет.'))
        return
      }
      if (value.manager) {
        const hero=rateCard('Посещаемость группы',attendanceRate(value.totals),value.totals)
        hero.classList.add('academic-attendance-hero')
        content.append(hero,node('small','Опоздания входят в посещения. Уважительные причины и отсутствие отметки не учитываются в проценте.'))
      } else drawPersonal(content,value,change)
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
        content.append(action('Журнал студентов · '+value.rows.length,()=>{
          const page=show('Журнал студентов',()=>report(fields,back))
          const wrap=node('div','')
          wrap.className='academic-table-wrap'
          const table=node('table','')
          table.className='academic-table'
          const head=node('thead',''), heading=node('tr','')
          for (const title of ['Студент','На паре','Опозд.','Проп.','Уваж.','Без отметки','%']) heading.append(node('th',title))
          head.append(heading)
          const body=node('tbody','')
          for (const row of value.rows) {
            const tr=node('tr',''), rate=attendanceRate(row).rate
            for (const cell of [row.name,row.present,row.late,row.absent,row.excused,row.unmarked,rate===null?'—':rate+'%']) tr.append(node('td',String(cell)))
            body.append(tr)
          }
          table.append(head,body)
          wrap.append(table)
          page.append(wrap)
        }))
      }
      content.append(action('Скачать сводку в CSV',async()=>{
        try { await saveAttendanceReport(value) }
        catch { notice('Файл не удалось открыть. Попробуй скачать сводку в браузере.') }
      }),node('small',value.manager?'В файле будут итоги каждого студента за выбранный период.':
        'В файле будут твои итоги за выбранный период.'))
    })
  }

  function drawPersonal(content,value,change) {
    const total=attendanceRate(value.totals)
    const counts=node('p','')
    counts.className='attendance-rate-detail'
    counts.hidden=true
    counts.textContent=Object.entries(reportLabels).map(([status,label])=>label+': '+value.totals[status]).join(' · ')
    const totalButton=action('',()=>{
      counts.hidden=!counts.hidden
      hint.textContent=counts.hidden?'Показать разбивку':'Скрыть разбивку'
      totalButton.setAttribute('aria-expanded',String(!counts.hidden))
    })
    totalButton.type='button'
    totalButton.className='attendance-subject-link academic-attendance-hero'
    totalButton.setAttribute('aria-expanded','false')
    totalButton.setAttribute('aria-controls','attendance-rate-detail')
    counts.id='attendance-rate-detail'
    const chart=rateCard('За выбранный период',total,value.totals)
    const hint=node('small','Показать разбивку')
    chart.lastElementChild.append(hint)
    totalButton.append(chart)
    content.append(totalButton,counts)
    content.append(node('small','Опоздание считается посещением. Пропуски по уважительной причине и пары без отметки в процент не входят.'))
    if (!value.subject && value.breakdown?.length) {
      const list=node('div','')
      list.className='study-list'
      const label=node('label','Сортировка предметов')
      const select=node('select','')
      for (const [value,label] of [['name','По названию'],['low','Сначала низкая посещаемость'],
        ['high','Сначала высокая посещаемость']]) select.add(new Option(label,value))
      label.append(select)
      function draw() {
        const rows=value.breakdown.map(row=>({row,progress:attendanceRate(row)}))
        if (select.value!=='name') rows.sort((a,b)=>{
          if (a.progress.rate===null || b.progress.rate===null)
            return Number(a.progress.rate===null)-Number(b.progress.rate===null)
          return select.value==='low'?a.progress.rate-b.progress.rate:b.progress.rate-a.progress.rate
        })
        list.replaceChildren(...rows.map(({row,progress})=>{
          const button=action('',()=>change({subject:row.title}))
          button.className='attendance-subject-link'
          button.append(rateCard(row.title,progress,row))
          return button
        }))
      }
      select.onchange=draw
      draw()
      content.append(label,list)
    }
    if (value.journal?.length) {
      const details=node('details','')
      details.append(node('summary','Отметки по датам'))
      for (const entry of value.journal) details.append(node('p',reportDate(entry.date)+' · '+entry.time+' · '+
        (factLabels[entry.status] || 'Без отметки')))
      content.append(details)
    }
  }

  function rateCard(title,{rate,tone,recorded},totals) {
    const card=node('div','')
    card.className='attendance-rate'
    const circle=node('span',rate===null?'—':rate+'%')
    circle.className='attendance-ring '+tone
    circle.style.setProperty('--arc',(rate || 0)+'%')
    const words=node('span','')
    words.append(node('strong',title),node('small',recorded?
      'Посещено '+(totals.present+totals.late)+' из '+recorded:'Пока нет отметок для расчёта'))
    card.append(circle,words)
    return card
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

  return {list,pair,report}
}

export function demoAttendance(action,fields,group,today) {
  const examples=group.demoAttendance ??= {}
  const canManage=group.manager ?? group.owner
  const people=group.studyMembers || {sample1:'Ты',sample2:'Даша Орлова',sample3:'Артём Ким'}
  const roster=Object.entries(people).map(([id,name])=>({id,name}))
  const canSee=lesson=>canManage || !lesson.subgroup || lesson.subgroup===group.subgroup
  const now=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',hourCycle:'h23',
    timeZone:group.timeZone}).format(new Date())
  const automatic={canEdit:canManage,lead:group.attendanceLead || 0}
  if (action==='attendance_auto_settings') {
    group.attendanceLead=fields.lead
    return {attendance:{automatic:{...automatic,lead:fields.lead}}}
  }
  if (action==='attendance_report') {
    const period=fields.period || 'week'
    const end=new Date(today)
    const start=new Date(end)
    if (period==='custom') {
      start.setTime(Date.parse(fields.from))
      end.setTime(Date.parse(fields.to))
    } else if (period==='sample-term') start.setUTCDate(start.getUTCDate()-30)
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
    const from=start.toISOString().slice(0,10)
    const to=end.toISOString().slice(0,10)
    const seed=[
      {present:6,late:1,absent:0,excused:1,unmarked:1},
      {present:7,late:1,absent:1,excused:0,unmarked:0},
      {present:5,late:1,absent:2,excused:0,unmarked:1}
    ]
    const rows=roster.map(({id,name},index)=>({id,name,
      ...Object.fromEntries(Object.entries(seed[index%seed.length]).map(([mark,value])=>[mark,value*scale]))}))
    const manager=canManage && fields.personal!==true
    const selected=manager?rows:[rows[0]]
    const people=fields.subgroup==='Подгруппа 1'?selected.slice(0,2):fields.subgroup==='Подгруппа 2'?selected.slice(-1):selected
    const filtered=fields.subject?people.map(row=>({...row,late:0,absent:Math.min(row.absent,1),present:Math.min(row.present,3)})):people
    const subjects=[
      {title:'Информатика',present:3*scale,late:1*scale,absent:0,excused:1*scale,unmarked:0},
      {title:'Математика',present:2*scale,late:0,absent:2*scale,excused:0,unmarked:scale}
    ]
    const journal=[]
    let markedLessons=0
    for (const lesson of group.items || []) {
      if (lesson.cancelled || !canSee(lesson) || lesson.date<from || lesson.date>to) continue
      const facts=examples[lesson.id]?.facts
      if (!facts || !Object.values(facts).some(Boolean)) continue
      const status=facts.sample1
      if (status || manager) {
        let subject=subjects.find(row=>row.title===lesson.title)
        if (!subject) {
          subject={title:lesson.title,present:0,late:0,absent:0,excused:0,unmarked:0}
          subjects.push(subject)
        }
        if (status) subject[status]++
      }
      if (fields.subject && lesson.title!==fields.subject) continue
      markedLessons++
      if (manager) for (const row of filtered) {
        const mark=facts[row.id]
        if (mark) row[mark]++
      }
      else if (status) journal.push({date:lesson.date,time:lesson.time,status})
    }
    const breakdown=subjects.filter(row=>!fields.subject || row.title===fields.subject)
    const records=manager?filtered:breakdown
    const totals=Object.fromEntries(Object.keys(reportLabels).map(key=>[key,records.reduce((sum,row)=>sum+row[key],0)]))
    return {attendance:{from,to,period,today,
      lessons:manager?(fields.subject?3:9*scale)+markedLessons:Object.values(totals).reduce((a,b)=>a+b,0),
      subjects:subjects.map(row=>row.title),subgroups:manager?['Подгруппа 1','Подгруппа 2']:[],
      subject:fields.subject || '',subgroup:fields.subgroup || '',
      terms:[{id:'sample-term',name:'Прошлый семестр',closed:true}],totals,manager,rows:manager?filtered:[],
      breakdown:manager?[]:breakdown,journal:!manager && fields.subject?
        (journal.length?journal:['Математика','Информатика'].includes(fields.subject)?
          [{date:to,time:'10:15',status:fields.subject==='Математика'?'absent':'present'}]:[]):[]}}
  }
  if (!fields.lessonId) return {attendance:{manager:canManage,automatic,lessons:group.items
    .filter(item=>canSee(item) && item.kind==='lesson' && (item.date===today || examples[item.id]?.polled))
    .sort((a,b)=>a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map(item=>({...item,open:!!examples[item.id]?.open,
      fact:examples[item.id]?.facts.sample1,answer:examples[item.id]?.answer?.status}))}}
  const lesson=group.items.find(item=>item.id===fields.lessonId)
  if (!lesson || !canSee(lesson)) throw new Error('Пара недоступна')
  const example=examples[lesson.id] ??= {answers:{},facts:{},open:false,polled:false}
  if (action==='attendance_open') Object.assign(example,{open:true,polled:true,answer:null})
  if (action==='attendance_close') example.open=false
  if (action==='attendance_answer') example.answer={...example.answer,status:fields.status}
  if (action==='attendance_comment') example.answer={...example.answer,comment:fields.comment.trim()}
  if (action==='attendance_record') Object.assign(example.facts,fields.entries)
  return {attendance:{lesson,manager:canManage,member:!lesson.subgroup || lesson.subgroup===group.subgroup,
    open:example.open,polled:example.polled,answer:example.answer,fact:example.facts.sample1,
    canOpen:!lesson.cancelled && !example.open && now<lesson.date+' '+lesson.time,revision:0,
    canRecord:!lesson.cancelled && now>=lesson.date+' '+(lesson.endTime || lesson.time),
    students:canManage?roster.map(student=>({...student,answer:student.id==='sample1'?example.answer:example.answers[student.id],
      fact:example.facts[student.id] || ''})):[]}}
}
