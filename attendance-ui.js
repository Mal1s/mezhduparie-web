import {saveFile} from './save-file.js?v=32'
import {scoreTone} from './grade-progress.js?v=54'

const answerLabels={yes:'Буду',late:'Опоздаю',no:'Не буду'}
const factLabels={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Уважительная причина'}
const reportLabels={present:'На паре',late:'Опоздания',absent:'Пропуски',excused:'Уважительная причина',unmarked:'Без отметки'}
const offsets={0:'Выключен',15:'За 15 минут',30:'За 30 минут',60:'За час'}
const reportDate=date=>date.split('-').reverse().join('.')

export function attendanceRate({present,late,absent}) {
  const recorded=present+late+absent
  if (!recorded) return {rate:null,tone:'unknown',recorded}
  const attended=present+late
  const rate=Math.floor(100*attended/recorded)
  return {rate,tone:scoreTone(rate),recorded}
}

export function attendanceCsv(report) {
  const marks=Object.keys(reportLabels)
  const people=report.manager ? report.rows : [{name:report.studentName || 'Мои итоги',...report.totals}]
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

      const routes=node('section','')
      routes.className='academic-section'
      function route(icon,title,description,handler) {
        const button=action('',handler)
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',title),node('small',description))
        button.append(node('span',icon),copy,node('span','›'))
        routes.append(button)
      }
      if (value.manager) route('☷','Журнал студентов','ФИО и посещаемость по предметам',()=>report({period:'month',roster:true}))
      route('◉','Моя посещаемость','Процент, предметы и история',()=>report({personal:true}))
      if (value.manager) route('▥','Сводка по группе','Общий процент, фильтры и CSV',()=>report())
      if (value.automatic?.canEdit) route('◷','Автозапуск',offsets[value.automatic.lead],()=>settings(value.automatic))
      content.append(routes,node('h3','Пары и отметки'))
      if (!value.lessons.length) content.append(node('small','Опросов и отметок пока нет.'))
      const lessons=[...value.lessons].sort((a,b)=>Number(b.open)-Number(a.open) || b.date.localeCompare(a.date) || a.time.localeCompare(b.time))
      for (const lesson of lessons) {
        const status=lesson.open?'Опрос открыт':factLabels[lesson.fact] || answerLabels[lesson.answer]
        const button=action('',()=>pair(lesson,list))
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',lesson.title),node('small',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')))
        if (status) copy.append(node('small',lesson.open?'Опрос открыт':lesson.fact?'Журнал · '+status:'Ответ · '+status))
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
    const {roster:directRoster,...query}=fields
    const change=updates=>report({...query,period,subject,subgroup,...updates},back)
    const returnTo=(fields.student || personal) && subject?()=>change({subject:''}):back
    return load(fields.student?'По студенту':personal?'Моя посещаемость':'Сводка по группе',returnTo,'attendance_report',
      {...query,period,subject,subgroup},(content,value)=>{
      if (value.studentName) content.append(node('h3',value.studentName))
      if (value.subject) content.append(node('strong',value.subject))
      const filters=node('div','')
      filters.className='attendance-filters'
      const label=node('label','Период')
      const select=node('select','')
      for (const [id,text] of [['week','Эта неделя'],['lastWeek','Прошлая неделя'],['month','Этот месяц'],['lastMonth','Прошлый месяц'],
        ...value.terms.map(term=>[term.id,term.id===value.terms.find(row=>row.closed)?.id && !/прошлый семестр/i.test(term.name)?
          'Прошлый семестр · '+term.name:term.name]),
        ['custom','Свои даты']]) select.add(new Option(text,id))
      select.value=value.period
      select.onchange=()=>change({period:select.value,from:value.from,to:value.to})
      label.append(select)
      filters.append(label)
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
      dates.hidden=value.period!=='custom'
      filters.append(dates)
      if (value.subjects.length) filters.append(filter('Предмет','Все предметы',value.subjects,value.subject,
        selection=>change({subject:selection})))
      if (value.subgroups.length) filters.append(filter('Подгруппа','Вся группа',value.subgroups,value.subgroup,
        selection=>change({subgroup:selection})))
      const periodTitle=reportDate(value.from)+' — '+reportDate(value.to)+' · Пар: '+value.lessons
      if (value.studentName && value.lessons) {
        const options=node('details','')
        options.append(node('summary',periodTitle),filters)
        content.append(options)
      } else content.append(filters,node('small',periodTitle))
      if (demo) content.append(node('small','Демо · Данные вымышлены.'))
      if (!value.lessons) {
        content.append(node('small','По выбранным условиям завершённых пар пока нет.'))
        return
      }
      const hero=rateCard(value.manager?'Посещаемость группы':value.studentName?'Итого':'Моя посещаемость',attendanceRate(value.totals),value.totals)
      hero.classList.add('academic-attendance-hero')
      content.append(hero)
      const summary=node('dl','')
      summary.className='attendance-totals'
      for (const [status,text] of Object.entries(reportLabels)) {
        const item=node('div','')
        item.className=status
        item.append(node('dt',text),node('dd',value.totals[status]))
        summary.append(item)
      }
      hero.append(summary)
      const explanation=node('details','')
      explanation.className='rate-rule'
      explanation.append(node('summary','Как считается процент'),node('p','Посещения и опоздания делим на сумму посещений, опозданий и пропусков. Уважительные причины и пары без отметки исключаем. Процент округляем вниз.'))
      const legend=node('div','')
      legend.className='score-legend'
      for (const [level,label] of [['low','До 60%'],['medium','60–79%'],['high','80–89%'],['full','90–100%']]) {
        const item=node('strong',label)
        item.dataset.level=level
        legend.append(item)
      }
      explanation.append(legend)
      content.append(explanation)
      if (!value.manager) drawPersonal(content,value,change,hero)
      if (value.rows.length) {
        let lastSearch='',lastThreshold='0'
        const roster=()=>{
          const page=show('Журнал студентов',directRoster?back:()=>report(query,back))
          const wrap=node('div','')
          wrap.className='academic-table-wrap'
          const find=node('input','')
          find.type='search'
          find.placeholder='Поиск по фамилии'
          find.setAttribute('aria-label','Найти студента')
          const empty=node('p','Студент не найден')
          empty.hidden=true
          page.append(node('small',reportDate(value.from)+' — '+reportDate(value.to)))
          if (directRoster) page.append(action('Изменить период и фильтры',()=>report(query,back)))
          const threshold=node('select','')
          threshold.setAttribute('aria-label','Количество пропусков за период')
          threshold.add(new Option('Все студенты','0'))
          for (const count of [1,2,3,5,10]) threshold.add(new Option('Пропуски · от '+count,String(count)))
          page.append(find,threshold)
          const table=node('table','')
          table.className='academic-table'
          const head=node('thead',''), heading=node('tr','')
          const columns=['Студент','На паре','Опозд.','Проп.','Уваж.','Без отметки','%']
          for (const title of columns) heading.append(node('th',title))
          head.append(heading)
          const body=node('tbody','')
          for (const row of value.rows) {
            const tr=node('tr',''), {rate,tone}=attendanceRate(row)
            tr.dataset.absent=String(row.absent)
            const name=node('th','')
            const open=action(row.name,()=>report({...query,period,subject,subgroup,student:row.id},roster))
            open.className='student-name'
            open.setAttribute('aria-label','Посещаемость · '+row.name)
            name.append(open)
            name.scope='row'
            tr.append(name)
            const values=[row.present,row.late,row.absent,row.excused,row.unmarked,rate===null?'—':rate+'%']
            for (const [index,cell] of values.entries()) {
              const td=node('td',String(cell))
              td.dataset.label=columns[index+1]
              if (index===values.length-1) td.dataset.level=tone
              tr.append(td)
            }
            body.append(tr)
          }
          table.append(head,body)
          wrap.append(table)
          find.oninput=()=>{
            lastSearch=find.value
            lastThreshold=threshold.value
            const search=find.value.trim().toLocaleLowerCase('ru')
            for (const row of body.rows) row.hidden=Number(row.dataset.absent)<Number(threshold.value) ||
              !row.cells[0].textContent.toLocaleLowerCase('ru').includes(search)
            empty.hidden=Array.from(body.rows).some(row=>!row.hidden)
          }
          threshold.onchange=find.oninput
          find.value=lastSearch
          threshold.value=lastThreshold
          find.oninput()
          page.append(wrap,empty)
        }
        if (directRoster) return roster()
        const journalButton=action('Журнал студентов · '+value.rows.length,roster)
        journalButton.className='primary'
        hero.after(journalButton)
      }
      content.append(action('Скачать сводку в CSV',async()=>{
        try { await saveAttendanceReport(value) }
        catch { notice('Файл не удалось открыть. Попробуй скачать сводку в браузере.') }
      }),node('small',value.studentName?'В файле будут итоги выбранного студента.':value.manager?'В файле будут итоги каждого студента за выбранный период.':
        'В файле будут твои итоги за выбранный период.'))
    })
  }

  function drawPersonal(content,value,change,hero) {
    const tabs=node('div','')
    tabs.className='attendance-tabs'
    const body=node('section','')
    const views=[['По предметам',()=>subjects(body,value,change)],['По датам',()=>history(body,value)],['Календарь',()=>calendar(body,value)]]
    for (const [label,draw] of views) {
      const button=action(label,()=>{
        for (const other of tabs.children) other.setAttribute('aria-pressed',String(other===button))
        body.replaceChildren()
        draw()
      })
      tabs.append(button)
    }
    content.append(tabs,body)
    const circle=hero.querySelector('.attendance-ring')
    const shortcut=action(circle.textContent,()=>{
      tabs.children[1].click()
      tabs.scrollIntoView({block:'start'})
      tabs.children[1].focus({preventScroll:true})
    })
    shortcut.className=circle.className
    shortcut.dataset.level=circle.dataset.level
    shortcut.style.cssText=circle.style.cssText
    shortcut.setAttribute('aria-label','Посещаемость '+circle.textContent+' · Показать по датам')
    circle.replaceWith(shortcut)
    tabs.children[value.subject?1:0].click()
  }

  function subjects(content,value,change) {
    if (value.subject) content.append(action('Все предметы',()=>change({subject:''})))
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
          const card=rateCard(row.title,progress,row)
          const details=node('small','На паре '+row.present+' · Опоздания '+row.late+' · Пропуски '+row.absent)
          card.lastChild.append(details)
          button.append(card)
          return button
        }))
      }
      select.onchange=draw
      draw()
      content.append(label,list)
    }
    if (value.subject) content.append(rateCard(value.subject,attendanceRate(value.totals),value.totals))
  }

  function history(content,value,day) {
    const entries=(value.journal || []).filter(entry=>!day || entry.date===day)
    if (!entries.length) content.append(node('p','За этот период нет записей по датам.'))
    for (const entry of entries) {
      const row=node('div','')
      row.className='history-line'
      const info=node('div','')
      info.append(node('strong',entry.title || value.subject),node('small',reportDate(entry.date)+' · '+entry.time))
      const status=node('span',factLabels[entry.status] || 'Без отметки')
      status.className='history-status '+entry.status
      row.append(info,status)
      content.append(row)
    }
    if (value.journalTruncated) content.append(node('small','Показаны последние 60 занятий. Выбери более короткий период для подробностей.'))
  }

  function calendar(content,value) {
    const entries=value.journal || []
    const months=[...new Set(entries.map(entry=>entry.date.slice(0,7)))].sort().reverse()
    if (!months.length) return history(content,value)
    const label=node('label','Месяц')
    const select=node('select','')
    const monthName=new Intl.DateTimeFormat('ru',{month:'long',year:'numeric',timeZone:'UTC'})
    for (const month of months) select.add(new Option(monthName.format(new Date(month+'-01')),month))
    label.append(select)
    const grid=node('div','')
    grid.className='academic-calendar'
    const details=node('div','')
    function draw() {
      grid.replaceChildren()
      details.replaceChildren()
      for (const day of ['Пн','Вт','Ср','Чт','Пт','Сб','Вс']) grid.append(node('small',day))
      const start=new Date(select.value+'-01')
      for (let i=0;i<(start.getUTCDay()+6)%7;i++) grid.append(node('span',''))
      const days=new Date(Date.UTC(start.getUTCFullYear(),start.getUTCMonth()+1,0)).getUTCDate()
      for (let day=1;day<=days;day++) {
        const date=select.value+'-'+String(day).padStart(2,'0')
        const records=entries.filter(row=>row.date===date)
        const button=action(String(day),()=>{
          for (const other of grid.querySelectorAll('button')) other.setAttribute('aria-pressed',String(other===button))
          details.replaceChildren()
          history(details,value,date)
        })
        button.disabled=!records.length
        button.setAttribute('aria-label',reportDate(date)+' · Пар: '+records.length)
        if (records.length) button.className=records.some(row=>row.status==='absent')?'absent':records.some(row=>row.status==='late')?'late':'recorded'
        if (date===value.today) button.setAttribute('aria-current','date')
        grid.append(button)
      }
      const latest=entries.find(row=>row.date.startsWith(select.value))
      if (latest) grid.querySelector('[aria-label^="'+reportDate(latest.date)+'"]').click()
    }
    select.onchange=draw
    content.append(label,grid,details)
    draw()
  }

  function rateCard(title,{rate,tone,recorded},totals) {
    const card=node('div','')
    card.className='attendance-rate'
    const circle=node('span',rate===null?'—':rate+'%')
    circle.className='attendance-ring'
    circle.dataset.level=tone
    circle.style.setProperty('--arc',(rate || 0)+'%')
    if (rate===0) circle.style.background='var(--level-line)'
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
      const header=node('section','')
      header.className='lesson-summary'
      header.append(node('small',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')),node('h3',lesson.title))
      if (demo) header.append(node('small','Демо · Без отправки сообщений'))
      content.replaceChildren(header)
      function badge(status,label) {
        const tag=node('span',label)
        tag.className='roll-status'
        tag.dataset.status=status || 'none'
        return tag
      }
      if (member || fact) {
        const personal=node('div','')
        personal.className='roll-personal'
        const response=node('div','')
        const actual=node('div','')
        response.append(node('small','Твой ответ'),badge(answer?.status,answerLabels[answer?.status] || 'Нет ответа'))
        actual.append(node('small','В журнале'),badge(fact,factLabels[fact] || 'Нет отметки'))
        personal.append(response,actual)
        content.append(personal)
      }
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
        if (!manager && !open && !lesson.cancelled) content.append(node('small',value.polled?'Опрос завершён.':'Опрос пока не открыт.'))
      }

      if (!manager && fact && contact) content.append(action('Задать вопрос об отметке',()=>contact('attendance',()=>pair(lesson,back))))
      if (!manager) return
      const poll=node('section','')
      poll.className='roll-poll'
      const heading=node('div','')
      heading.className='roll-heading'
      heading.append(node('h3','Опрос группы'),badge(open?'yes':'none',open?'Открыт':value.polled?'Завершён':'Не открыт'))
      poll.append(heading)
      content.append(poll)
      if (open) poll.append(action('Обновить ответы',()=>pair(lesson,back)),
        action('Закрыть опрос',()=>execute('attendance_close',{pollId:value.pollId})))
      else if (value.canOpen) {
        const label=node('label','Сообщить подписчикам в личке бота')
        const checkbox=node('input','')
        checkbox.type='checkbox'
        checkbox.checked=true
        label.prepend(checkbox)
        label.className='attendance-opt-in'
        poll.append(label,action(value.polled?'Открыть новый опрос':'Открыть опрос',()=>{
          if (value.polled && !confirm('Открыть новый опрос? Прежние ответы на эту пару будут сброшены.')) return
          return execute('attendance_open',{notify:checkbox.checked})
        }))
      } else if (!value.polled && !value.canRecord && !lesson.cancelled) poll.append(node('small','Опрос доступен до начала пары на сегодня или завтра.'))
      if (value.open || value.polled) {
        const counts=students.reduce((total,student)=>{
          total[student.answer?.status || 'none']++
          return total
        },{yes:0,late:0,no:0,none:0})
        const summary=node('div','')
        summary.className='roll-counts'
        const options={yes:'Будут',late:'Опоздают',no:'Не будут',none:'Без ответа'}
        function responses(filter='') {
          const page=show('Ответы группы',()=>pair(lesson,back))
          page.append(node('h3',lesson.title),node('small',dateOf(lesson)))
          const select=node('select','')
          select.setAttribute('aria-label','Фильтр ответов')
          select.add(new Option('Все ответы',''))
          for (const [id,label] of Object.entries(options)) select.add(new Option(label+' · '+counts[id],id))
          select.value=filter
          const list=node('div','')
          list.className='roll-list'
          select.onchange=()=>{
            list.replaceChildren()
            for (const student of students) {
              const status=student.answer?.status || 'none'
              if (select.value && select.value!==status) continue
              const line=node('div','')
              line.className='roll-response'
              line.append(node('strong',student.name),badge(status,answerLabels[status] || 'Без ответа'))
              if (student.answer?.comment) line.append(node('p',student.answer.comment))
              list.append(line)
            }
            if (!list.childElementCount) list.append(node('p','Таких ответов пока нет.'))
          }
          select.onchange()
          page.append(select,list)
        }
        for (const [id,label] of Object.entries(options)) {
          const button=action('',()=>responses(id))
          button.dataset.status=id
          button.append(node('strong',counts[id]),node('small',label))
          button.disabled=!counts[id]
          summary.append(button)
        }
        poll.append(summary,action('Все ответы и комментарии ›',()=>responses()))
      }
      if (!value.canRecord) {
        if (!lesson.cancelled) content.append(node('small','Журнал откроется после окончания пары.'))
        return
      }
      const journal=action('',editJournal)
      journal.className='roll-open'
      const marked=students.filter(student=>student.fact).length
      journal.append(node('strong','Журнал посещаемости'),node('small','Отмечено '+marked+' из '+students.length),node('span','›'))
      header.after(journal)

      function editJournal() {
        const edits=new Map()
        const entries=[]
        const batch=new Set()
        const page=show('Журнал пары',()=>{
          if (!edits.size || confirm('Выйти без сохранения отметок?')) pair(lesson,back)
        })
        page.append(node('h3',lesson.title),node('small',dateOf(lesson)))
        const search=node('input','')
        search.type='search'
        search.placeholder='Найти по ФИО'
        search.setAttribute('aria-label',search.placeholder)
        const list=node('div','')
        list.className='roll-list'
        const save=action('',async()=>{
          if (!edits.size) return
          const controls=page.querySelectorAll('button:enabled,input:enabled')
          controls.forEach(control=>control.disabled=true)
          try {
            const result=await request('attendance_record',{lessonId:lesson.id,entries:Object.fromEntries(edits),revision:value.revision})
            if (!save.isConnected || !page.closest('dialog')?.open) return
            paint(show('Посещаемость',back),result.attendance)
            notice('Журнал сохранён')
          } catch(error) {
            controls.forEach(control=>control.disabled=false)
            notice(error.message)
          }
        })
        save.className='primary roll-save'
        const fill=action('',()=>{
          const missing=entries.filter(entry=>!entry.status)
          for (const entry of missing) {
            entry.choose('present')
            batch.add(entry)
          }
          sync()
        })
        const undo=action('Отменить заполнение',()=>{
          for (const entry of [...batch]) entry.choose('')
          batch.clear()
          sync()
        })
        const bulk=node('div','')
        bulk.className='roll-bulk'
        bulk.append(fill,undo)
        function sync() {
          const missing=entries.filter(entry=>!entry.status).length
          fill.disabled=!missing || !!search.value.trim()
          fill.textContent=search.value.trim()?'Очисти поиск для общей отметки':missing?'Остальные на паре · '+missing:'Все отмечены'
          undo.hidden=!batch.size
          save.disabled=!edits.size
          save.textContent=edits.size?'Сохранить изменения · '+edits.size:'Нет изменений'
        }
        for (const student of students) {
          const line=node('section','')
          const name=node('strong',student.name)
          const choices=node('div','')
          choices.className='roll-choices'
          choices.setAttribute('role','group')
          choices.setAttribute('aria-label',student.name)
          const reset=action('Снять отметку',()=>choose(''))
          reset.className='roll-reset'
          const entry={status:student.fact,choose}
          entries.push(entry)
          function choose(status) {
            batch.delete(entry)
            entry.status=status
            if (status===student.fact) edits.delete(student.id)
            else edits.set(student.id,status)
            for (const button of choices.children)
              button.setAttribute('aria-pressed',String(button.dataset.status===status))
            reset.textContent=status?'Снять отметку':'Без отметки'
            reset.disabled=!status
            sync()
          }
          for (const [id,label] of Object.entries({present:'На паре',late:'Опоздание',absent:'Пропуск',excused:'Уваж. причина'})) {
            const button=action(label,()=>choose(id))
            button.dataset.status=id
            choices.append(button)
          }
          choose(student.fact)
          line.append(name,choices,reset)
          list.append(line)
        }
        sync()
        const empty=node('p','Студент не найден')
        empty.hidden=true
        search.oninput=()=>{
          sync()
          for (const row of list.children) row.hidden=!row.firstChild.textContent.toLowerCase().includes(search.value.trim().toLowerCase())
          empty.hidden=!!list.querySelector('section:not([hidden])')
        }
        page.append(search,bulk,list,empty,save)
      }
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
  const automatic={canEdit:group.owner,lead:group.attendanceLead || 0}
  if (action==='attendance_auto_settings') {
    if (!group.owner) throw new Error('Автозапуск настраивает староста')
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
    const from=start.toISOString().slice(0,10)
    const to=end.toISOString().slice(0,10)
    const groupAccess=canManage && fields.personal!==true
    if (fields.student && (!groupAccess || !Object.hasOwn(people,fields.student))) throw new Error('Студент недоступен')
    const manager=groupAccess && !fields.student
    const subject=fields.subject || ''
    const subgroup=groupAccess?fields.subgroup || '':''
    const blank=()=>({present:0,late:0,absent:0,excused:0,unmarked:0})
    const rows=roster.map(person=>({...person,...blank()}))
    const bySubject=new Map()
    const journal=[]
    const lessons=(group.items || []).filter(item=>item.kind==='lesson' && !item.cancelled && canSee(item))
    const subjects=[...new Set(lessons.map(item=>item.title))].sort((a,b)=>a.localeCompare(b,'ru'))
    let lessonCount=0
    for (const lesson of lessons) {
      if (lesson.date<from || lesson.date>to || subject && lesson.title!==subject) continue
      const facts=examples[lesson.id]?.facts || {}
      if (lesson.date===today && !Object.keys(facts).length && now<today+' '+(lesson.endTime || lesson.time)) continue
      const eligible=rows.filter(row=>{
        if (!manager && row.id!==(fields.student || 'sample1')) return false
        const memberGroup=group.memberSubgroups?.[row.id] || group.subgroup || ''
        return (!lesson.subgroup || lesson.subgroup===memberGroup) && (!subgroup || subgroup===memberGroup)
      })
      if (!eligible.length) continue
      lessonCount++
      for (const row of eligible) {
        const status=Object.hasOwn(factLabels,facts[row.id])?facts[row.id]:'unmarked'
        row[status]++
        if (!manager) {
          if (!bySubject.has(lesson.title)) bySubject.set(lesson.title,{title:lesson.title,...blank()})
          bySubject.get(lesson.title)[status]++
          journal.push({title:lesson.title,date:lesson.date,time:lesson.time,status})
        }
      }
    }
    const totals=blank()
    for (const row of rows) for (const key of Object.keys(totals)) totals[key]+=row[key]
    return {attendance:{from,to,period,today,studentName:fields.student?people[fields.student]:'',lessons:lessonCount,subjects,subgroups:groupAccess?group.subgroups || []:[],
      subject,subgroup,terms:[{id:'sample-term',name:'Прошлый семестр',closed:true}],totals,manager,
      rows:manager?rows.filter(row=>Object.keys(totals).some(key=>row[key])):[],
      breakdown:[...bySubject.values()].sort((a,b)=>a.title.localeCompare(b.title,'ru')),
      journal:journal.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,60),
      journalTruncated:journal.length>60}}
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
    students:canManage?roster.filter(student=>!lesson.subgroup || group.memberSubgroups?.[student.id]===lesson.subgroup).map(student=>({...student,answer:student.id==='sample1'?example.answer:example.answers[student.id],
      fact:example.facts[student.id] || ''})):[]}}
}
