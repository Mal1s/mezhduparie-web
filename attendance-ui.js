import {symbol} from './symbols.js'
import {attendanceReport,attendanceChange,attendanceLeads} from './attendance.js?v=94'
import {saveFile} from './save-file.js?v=32'

const answerLabels={yes:'Буду',late:'Опоздаю',no:'Не буду'}
const factLabels={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Уважительная причина'}
const reportLabels={present:'На паре',late:'Опоздания',absent:'Пропуски',excused:'Уважительная причина',unmarked:'Без отметки'}
const modeNames={both:'Опросы и журнал',polls:'Только опросы',journal:'Только журнал'}
const offsets={0:'Выключен',15:'За 15 минут',30:'За 30 минут',60:'За час'}
const reportDate=date=>date.split('-').reverse().join('.')

export function attendanceRate({present,late,absent}) {
  const recorded=present+late+absent
  if (!recorded) return {rate:null,tone:'unknown',recorded}
  const attended=present+late
  const rate=Math.floor(100*attended/recorded)
  return {rate,tone:rate===100?'full':rate>=75?'high':rate>=50?'medium':'low',recorded}
}

export function attendanceGoal(totals,threshold,left){
  if(!Number.isInteger(threshold) || threshold<1 || threshold>100 || !Number.isInteger(left) || left<1 || left>500) return null
  const attended=totals.present+totals.late
  const count=attended+totals.absent+left
  const required=Math.max(0,Math.ceil(count*threshold/100)-attended)
  return {required,margin:left-required,best:Math.floor(100*(attended+left)/count)}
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

  function list(pollsOnly=false) {
    pollsOnly=pollsOnly===true
    return load(pollsOnly?'Опросы по парам':'Посещаемость',mainMenu,'attendance_get',{},(content,value)=>{

      const routes=node('section','')
      routes.className='academic-section'
      function route(icon,title,description,handler) {
        const button=action('',handler)
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',title),node('small',description))
        const mark=node('span','')
        mark.append(symbol(icon))
        button.append(mark,copy,node('span','›'))
        routes.append(button)
      }
      const mode=value.automatic?.mode || 'both'
      route('subjects','По предметам',value.manager?'Процент группы по каждой дисциплине':'Мои посещения, пропуски и даты',()=>report({period:'month',courses:true}))
      if (value.manager && mode!=='polls') route('people','Журнал студентов','Посещения по каждому студенту',()=>report({period:'month',roster:true}))
      route('attendance',mode==='polls'?'Архив отметок':'Моя посещаемость','Мой процент и история по датам',()=>report({personal:true}))
      if (value.manager) route('grades',mode==='polls'?'Архив группы':'Сводка по группе','Общий процент, фильтры и CSV',()=>report())
      if (value.automatic?.canEdit) route('settings','Режим посещаемости',modeNames[mode],()=>settings(value.automatic))
      if(pollsOnly && mode==='journal')return content.append(node('p','Опросы отключены. Группа ведёт только журнал.'))
      if(!pollsOnly)content.append(routes,node('h3',mode==='polls'?'Опросы по парам':mode==='journal'?'Журнал по парам':'Пары и отметки'))
      if (!value.lessons.length) content.append(node('small','Опросов и отметок пока нет.'))
      const lessons=[...value.lessons].sort((a,b)=>Number(b.open)-Number(a.open) || b.date.localeCompare(a.date) || a.time.localeCompare(b.time))
      for (const lesson of lessons) {
        const status=lesson.open?'Опрос открыт':factLabels[lesson.fact] || (mode!=='journal' && answerLabels[lesson.answer])
        const button=action('',()=>pair(lesson,()=>list(pollsOnly)))
        button.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',lesson.title),node('small',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')))
        if (status) copy.append(node('small',lesson.open?'Опрос открыт':lesson.fact?'Журнал · '+status:'Ответ · '+status))
        const mark=node('span','')
        mark.append(symbol(lesson.open?'polls':'calendar'))
        button.dataset.pollOpen=String(!!lesson.open)
        button.append(mark,copy,node('span','›'))
        content.append(button)
      }
    })
  }

  function configure(){
    return load('Режим посещаемости',mainMenu,'attendance_get',{},(content,value)=>{
      if(value.automatic?.canEdit)settings(value.automatic,mainMenu)
      else content.append(node('p','Только староста может выбрать режим посещаемости.'))
    })
  }
  function settings(automatic,returnTo=list) {
    const content=show('Режим посещаемости',returnTo)
    const mode=node('select','')
    mode.name='attendanceMode'
    for(const [id,title] of Object.entries(modeNames))mode.add(new Option(title,id))
    mode.value=automatic.mode || 'both'
    const modeLabel=node('label','Что использует группа')
    modeLabel.append(mode)
    const info=node('small','')
    content.append(modeLabel,info)
    const label=node('label','Когда открыть опрос перед парой')
    const select=node('select','')
    for (const [lead,text] of Object.entries(offsets)) select.add(new Option(text,lead))
    select.value=String(automatic.lead)
    label.append(select)
    const save=action('Сохранить',async()=>{
      if(mode.value==='journal' && automatic.mode!=='journal' && !confirm('Закрыть открытые опросы и отключить автозапуск? Прежние отметки сохранятся.'))return
      select.disabled=mode.disabled=save.disabled=true
      try {
        const {attendance}=await request('attendance_auto_settings',{lead:mode.value==='journal'?0:Number(select.value),mode:mode.value})
        if (save.isConnected) {
          returnTo()
          notice('Настройка сохранена')
        }
      } catch(error) {notice(error.message)}
      finally {select.disabled=mode.disabled=save.disabled=false}
    })
    const help=node('small','Проверка каждые 5 минут. Опрос приходит подписчикам своей подгруппы.')
    mode.onchange=()=>{
      label.hidden=help.hidden=mode.value==='journal'
      info.textContent=mode.value==='journal'?'После пары староста или заместитель отмечает присутствующих. Опросы закроются.':
        mode.value==='polls'?'Студенты отвечают до пары. Новые отметки отключены, прежние доступны для просмотра.':
        'До пары студенты сообщают о планах. После пары староста или заместитель отдельно подтверждает явку.'
    }
    mode.onchange()
    save.className='primary'
    content.append(label,help,node('small','Полностью отключить посещаемость можно в настройках модулей группы.'),save)
  }

  function report(fields={},back=list) {
    const {period='week',subject='',subgroup='',personal=false}=fields
    const {courses=false,courseOrigin=false,roster:directRoster,search,threshold,gridMode:initialMode,gridOffset,...query}=fields
    const change=updates=>report({...query,courses,courseOrigin,period,subject,subgroup,...updates},back)
    const returnTo=!courseOrigin && (fields.student || personal) && subject?()=>change({subject:''}):back
    return load(courses?'По предметам':fields.student?'По студенту':personal?'Моя посещаемость':'Сводка по группе',returnTo,'attendance_report',
      {...query,period,subject,subgroup},(content,value)=>{
      if(value.readOnly)content.append(node('small','Архив · Новые отметки отключены. Ответы на опросы не влияют на процент.'))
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
      if (!courses && value.subjects.length) filters.append(filter('Предмет','Все предметы',value.subjects,value.subject,
        selection=>change({subject:selection})))
      if (value.subgroups.length) filters.append(filter('Подгруппа','Вся группа',value.subgroups,value.subgroup,
        selection=>change({subgroup:selection})))
      const periodTitle=reportDate(value.from)+' — '+reportDate(value.to)+' · Пар: '+value.lessons
      if(courses){
        const options=node('details','')
        options.className='course-period'
        options.open=value.period==='custom'
        const summary=node('summary','')
        summary.append(node('strong',select.selectedOptions[0].text+(value.subgroup?' · '+value.subgroup:'')),node('small',periodTitle))
        options.append(summary,filters)
        content.append(options)
      } else if (value.studentName && value.lessons) {
        const options=node('details','')
        options.append(node('summary',periodTitle),filters)
        content.append(options)
      } else content.append(filters,node('small',periodTitle))
      if (demo) content.append(node('small','Демо · Данные вымышлены.'))
      if(courses){
        const scope=node('div','')
        scope.className='course-scope'
        if(value.manager || personal && fields.switchScope){
          for(const [label,isPersonal] of [['Вся группа',false],['Только я',true]]){
            const tab=action(label,()=>change({personal:isPersonal,subgroup:'',switchScope:true}))
            tab.setAttribute('aria-pressed',String(personal===isPersonal))
            tab.disabled=personal===isPersonal
            scope.append(tab)
          }
          content.append(scope)
        }
        if(!value.subjects.length)content.append(node('p','Здесь появятся предметы из расписания и каталога.'))
        else subjects(content,value,updates=>{
          const next={...query,period,subgroup,...updates}
          report({...next,courseOrigin:true,roster:value.manager},()=>report(fields,back))
        })
        return
      }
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
      if(!value.manager && !fields.student){
        const plan=node('details','')
        plan.className='forecast'
        plan.innerHTML='<summary>План посещаемости</summary><p>Используем отметки за выбранный период. Добавь число будущих пар для расчёта.</p><div class="day-fields"><label>Моя цель, %<input name="percent" type="number" min="1" max="100" value="80"></label><label>Осталось пар<input name="remaining" type="number" min="1" max="500" placeholder="Например, 12"></label></div><output aria-live="polite"></output><small>Это личная цель. Правила допуска уточни у преподавателя.</small>'
        const [goal,left]=plan.querySelectorAll('input')
        const result=plan.querySelector('output')
        plan.oninput=()=>{
          const p=attendanceGoal(value.totals,goal.valueAsNumber,left.valueAsNumber)
          result.replaceChildren()
          if(!p){result.textContent='Введи целые числа от 1 до 100% и от 1 до 500 пар.';return}
          result.append(node('strong',p.margin<0?'Цель недостижима':'Посетить минимум '+p.required+' из '+left.value),
            node('span',p.margin<0?'Даже при посещении всех пар получится '+p.best+'%':'Допустимо пропусков · '+p.margin+'. Максимум · '+p.best+'%'))
        }
        content.append(plan)
      }
      const explanation=node('details','')
      explanation.className='rate-rule'
      explanation.append(node('summary','Как считается процент'),node('p','Посещения и опоздания делим на сумму посещений, опозданий и пропусков. Уважительные причины и пары без отметки исключаем. Процент округляем вниз.'))
      const legend=node('div','')
      legend.className='score-legend'
      for (const [level,label] of [['low','До 50%'],['medium','50–74%'],['high','75–99%'],['full','100%']]) {
        const item=node('strong',label)
        item.dataset.level=level
        legend.append(item)
      }
      explanation.append(legend)
      content.append(explanation)
      if (!value.manager) drawPersonal(content,value,change,hero)
      else if(!value.subject && !directRoster)content.append(action('Сравнить предметы',()=>change({courses:true})))
      if (value.rows.length) {
        let lastSearch=fields.search || '',lastThreshold=fields.threshold || '0'
        let order='name'
        let gridMode=!!fields.gridMode,offset=fields.gridOffset || 0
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
          if(value.subject)page.append(node('h3',value.subject))
          page.append(node('small',reportDate(value.from)+' — '+reportDate(value.to)))
          if (directRoster) page.append(action('Изменить период и фильтры',()=>report(query,back)))
          const threshold=node('select','')
          threshold.setAttribute('aria-label','Количество пропусков за период')
          threshold.add(new Option('Все студенты','0'))
          for (const count of [1,2,3,5,10]) threshold.add(new Option('Пропуски · от '+count,String(count)))
          const sort=node('select','')
          sort.setAttribute('aria-label','Порядок студентов')
          for(const [id,text] of [['name','По фамилии'],['absent','Больше пропусков'],['rate','Ниже посещаемость'],['unmarked','Больше без отметки']])sort.add(new Option(text,id))
          sort.value=order
          const filters=node('div','')
          filters.className='roster-filters'
          filters.append(threshold,sort)
          page.append(find,filters)
          const table=node('table','')
          table.className='academic-table roll-roster'
          const head=node('thead',''), heading=node('tr','')
          const columns=['Студент','На паре','Опозд.','Проп.','Уваж.','Без отметки','%']
          for (const title of columns) heading.append(node('th',title))
          head.append(heading)
          const body=node('tbody','')
          const ordered=[...value.rows].sort((a,b)=>{
            if(order==='rate')return (attendanceRate(a).rate ?? 101)-(attendanceRate(b).rate ?? 101)
            return order==='name'?a.name.localeCompare(b.name,'ru'):b[order]-a[order]
          })
          sort.onchange=()=>{order=sort.value;roster()}
          for (const row of ordered) {
            const tr=node('tr',''), {rate,tone}=attendanceRate(row)
            tr.dataset.absent=String(row.absent)
            const name=node('th','')
            const open=action(row.name,()=>report({...query,period,subject,subgroup,student:row.id},roster))
            open.className='student-name'
            open.setAttribute('aria-label','Посещаемость · '+row.name)
            tr.onclick=event=>{if(!open.contains(event.target) && !window.getSelection()?.toString())open.click()}
            name.append(open)
            name.scope='row'
            tr.append(name)
            const values=[row.present,row.late,row.absent,row.excused,row.unmarked,rate===null?'—':rate+'%']
            for (const [index,cell] of values.entries()) {
              const td=node('td',String(cell))
              td.dataset.label=columns[index+1]
              if (index===values.length-1) {
                const ring=node('span',String(cell))
                ring.className='attendance-ring'
                ring.dataset.level=tone
                ring.style.setProperty('--arc',(rate || 0)+'%')
                if(rate===0)ring.style.background='var(--level-line)'
                td.replaceChildren(ring)
              }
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
          const lessons=[...(value.grid || [])].sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time))
          if(!lessons.length) {page.append(wrap,empty);return}
          const tabs=node('div','')
          tabs.className='center-tabs'
          const byStudent=action('Итоги',()=>switchMode(false))
          const byClass=action('По парам',()=>switchMode(true))
          tabs.append(byStudent,byClass)
          const matrix=node('section','')
          matrix.className='roll-matrix'
          page.append(tabs,wrap,matrix,empty)
          const filterRows=find.oninput
          find.oninput=threshold.onchange=()=>{filterRows();if(gridMode) drawGrid()}
          function switchMode(on) {
            gridMode=on
            byStudent.setAttribute('aria-pressed',String(!on))
            byClass.setAttribute('aria-pressed',String(on))
            wrap.hidden=on
            matrix.hidden=!on
            if(on) drawGrid()
          }
          function drawGrid() {
            const size=8
            offset=Math.min(offset,Math.floor((lessons.length-1)/size)*size)
            const slice=lessons.slice(offset,offset+size)
            matrix.replaceChildren()
            if(lessons.length>size) {
              const nav=node('div','')
              nav.className='work-grid'
              const newer=action('‹ Новее',()=>{offset-=size;drawGrid()})
              const older=action('Раньше ›',()=>{offset+=size;drawGrid()})
              newer.disabled=!offset
              older.disabled=offset+size>=lessons.length
              nav.append(newer,older)
              matrix.append(nav)
            }
            matrix.append(node('small',value.readOnly?'Архив отметок · только просмотр.':'Листай вбок к прошлым парам. Нажми на отметку, чтобы изменить её.'))
            const scroll=node('div','')
            scroll.className='roll-scroll'
            const table=node('table',''),head=node('thead',''),line=node('tr',''),rows=node('tbody','')
            line.append(node('th','Студент'))
            for(const l of slice) {
              const cell=node('th','')
              cell.scope='col'
              cell.append(node('strong',reportDate(l.date).slice(0,5)+' · '+l.time),node('small',l.title))
              line.append(cell)
            }
            head.append(line)
            for(const [index,student] of ordered.entries()) {
              if(body.rows[index].hidden) continue
              const row=node('tr',''),label=node('th',student.name)
              label.scope='row'
              row.append(label)
              for(const lesson of slice) {
                const cell=node('td',''),mark=lesson.marks[student.id]
                if(mark && value.readOnly)cell.textContent=reportLabels[mark]
                else if(mark) {
                  const button=action(({present:'Был',late:'Опозд.',absent:'Нет',excused:'Уваж.',unmarked:'＋'})[mark],()=>{
                    const refresh=()=>report({...query,roster:true,search:lastSearch,threshold:lastThreshold,gridMode:true,gridOffset:offset},back)
                    pair(lesson,refresh,student.id)
                  })
                  button.dataset.mark=mark
                  button.setAttribute('aria-label',[student.name,lesson.title,dateOf(lesson),reportLabels[mark]].join(' · '))
                  cell.append(button)
                } else cell.textContent='—'
                row.append(cell)
              }
              rows.append(row)
            }
            table.append(head,rows)
            scroll.append(table)
            matrix.append(scroll,node('small','＋ Без отметки   ·   — Вне подгруппы   ·   Уваж. Уважительная причина'))
          }
          switchMode(gridMode)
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
    if (!value.subject && value.subjects?.length) {
      const list=node('div','')
      list.className='subject-attendance-grid'
      const label=node('label','Сортировка предметов')
      const select=node('select','')
      for (const [value,label] of [['name','По названию'],['low','Сначала низкая посещаемость'],
        ['high','Сначала высокая посещаемость']]) select.add(new Option(label,value))
      label.append(select)
      function draw() {
        const byName=new Map(value.breakdown.map(row=>[row.title,row]))
        const rows=value.subjects.map(title=>{
          const row=byName.get(title) || {title,present:0,absent:0,late:0,excused:0,unmarked:0}
          return {row,progress:attendanceRate(row)}
        })
        if (select.value!=='name') rows.sort((a,b)=>{
          if (a.progress.rate===null || b.progress.rate===null)
            return Number(a.progress.rate===null)-Number(b.progress.rate===null)
          return select.value==='low'?a.progress.rate-b.progress.rate:b.progress.rate-a.progress.rate
        })
        list.replaceChildren(...rows.map(({row,progress})=>{
          const button=action('',()=>change({subject:row.title}))
          button.className='attendance-subject-link'
          const card=rateCard(row.title,progress,row)
          const count=progress.recorded+row.unmarked+row.excused
          const sub=card.lastChild.lastChild
          if(!count)sub.textContent='Нет завершённых пар за период'
          else if(value.manager && progress.recorded)sub.textContent='Явок · '+(row.present+row.late)+' из '+progress.recorded
          const info=node('div','')
          info.className='subject-facts'
          for(const [key,text] of [['absent','Пропуски'],['late','Опоздания'],['excused','Уваж.'],['unmarked','Без отметки']]){
            if(!row[key] && (key==='unmarked' || key==='excused'))continue
            const tag=node('span',text+' · '+row[key])
            if(row[key])tag.dataset.status=key
            info.append(tag)
          }
          button.append(card)
          if(count)button.append(info)
          else button.disabled=true
          if(count)button.append(node('span',value.manager?'Журнал группы →':'Открыть даты →'))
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

  function pair(lesson,back,focusId,directJournal=false) {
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
        if(value.mode!=='journal')personal.append(response)
        if(value.mode!=='polls' || fact)personal.append(actual)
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
            notice(command==='attendance_remind'?'Напоминание · доставлено '+delivered+' из '+total:total?'Опрос открыт · Личка '+delivered+' из '+total:'Опрос открыт · Нет подписчиков для рассылки')
          } else if (command==='attendance_record') notice('Журнал сохранён')
          else if (command==='attendance_comment') notice('Комментарий сохранён')
        } catch(error) {notice(error.message)}
        finally {buttons.forEach(button=>button.disabled=false)}
      }
      if (member && value.mode!=='journal') {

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
      if(value.mode!=='journal')content.append(poll)
      if(open && value.students.some(s=>!s.answer)) {
        if(value.reminded) poll.append(node('small','Напоминание по этому опросу уже отправляли.'))
        else poll.append(action('Напомнить тем, кто не ответил',()=>{
          if(confirm('Бот отправит опрос только подписчикам без ответа. Напомнить можно один раз.')) return execute('attendance_remind',{pollId:value.pollId})
        }))
      }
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
      if(value.mode==='polls')return
      if (!value.canRecord) {
        if (!lesson.cancelled) content.append(node('small','Журнал откроется после окончания пары.'))
        return
      }
      const journal=action('',editJournal)
      journal.className='roll-open'
      const marked=students.filter(student=>student.fact).length
      journal.append(node('strong','Журнал посещаемости'),node('small','Отмечено '+marked+' из '+students.length),node('span','›'))
      header.after(journal)
      if(directJournal || (focusId && students.some(s=>s.id===focusId))) editJournal()

      function editJournal() {
        const editing=focusId?students.filter(s=>s.id===focusId):students
        const edits=new Map()
        const entries=[]
        const batch=new Map()
        function assign(entry,status) {
          if(entry.status===status) return
          const before=batch.has(entry)?batch.get(entry):entry.status
          entry.choose(status)
          batch.set(entry,before)
        }
        const page=show('Журнал пары',()=>{
          if (!edits.size || confirm('Выйти без сохранения отметок?')) (focusId||directJournal)?back():pair(lesson,back)
        })
        const hero=node('div','')
        hero.className='journal-hero'
        const caption=node('div','')
        caption.append(node('small',dateOf(lesson)+(lesson.endTime?'–'+lesson.endTime:'')),node('h3',lesson.title))
        const ring=node('strong','')
        ring.className='journal-ring'
        ring.setAttribute('aria-hidden','true')
        hero.append(caption,ring)
        page.append(hero)
        const search=node('input','')
        search.type='search'
        search.placeholder='Найти по ФИО'
        search.setAttribute('aria-label',search.placeholder)
        const list=node('div','')
        list.className='roll-list register-list'
        const filter=node('div','')
        filter.className='pair-buttons register-filter'
        let onlyMissing=false
        const all=action('Все · '+editing.length,()=>{onlyMissing=false;filterRows()})
        const blanks=action('Без отметки',()=>{onlyMissing=true;filterRows()})
        filter.append(all,blanks)
        const save=action('',async()=>{
          if (!edits.size) return
          const controls=page.querySelectorAll('button:enabled,input:enabled,select:enabled')
          controls.forEach(control=>control.disabled=true)
          try {
            const result=await request('attendance_record',{lessonId:lesson.id,entries:Object.fromEntries(edits),revision:value.revision})
            if (!save.isConnected || !page.closest('dialog')?.open) return
            focusId=null
            directJournal=false
            const saved=show('Посещаемость',back)
            paint(saved,result.attendance)
            const restore=action('Отменить сохранение · '+edits.size,async()=>{
              if(!confirm('Вернуть предыдущие отметки этой пары?')) return
              restore.disabled=true
              try {
                const previous=Object.fromEntries(students.filter(s=>edits.has(s.id)).map(s=>[s.id,s.fact || '']))
                const restored=await request('attendance_record',{lessonId:lesson.id,entries:previous,revision:result.attendance.revision})
                if(restore.isConnected && saved.closest('dialog')?.open) {
                  paint(saved,restored.attendance)
                  notice('Предыдущие отметки восстановлены')
                }
              } catch(error) {
                restore.disabled=false
                notice(error.message)
              }
            })
            restore.className='roll-restore'
            saved.querySelector('.roll-open')?.after(restore)
            notice('Журнал сохранён')
          } catch(error) {
            controls.forEach(control=>control.disabled=false)
            notice(error.message)
          }
        })
        save.className='primary roll-save'
        const byAnswer={yes:'present',late:'late',no:'absent'}
        const fromPoll=action('',()=>{
          for(const entry of entries) if(!entry.status && entry.suggestion) {
            assign(entry,entry.suggestion)
          }
          sync()
        })
        const fill=action('',()=>{
          const missing=entries.filter(entry=>!entry.status)
          for (const entry of missing) {
            assign(entry,'present')
          }
          sync()
        })
        const undo=action('Отменить заполнение',()=>{
          for (const [entry,before] of [...batch]) entry.choose(before)
          batch.clear()
          sync()
        })
        const bulk=node('div','')
        bulk.className='roll-bulk'
        const multi=node('details','')
        multi.className='roll-multi'
        const summary=node('summary','Отметить нескольких')
        const picker=node('div','')
        const mark=node('select','')
        mark.setAttribute('aria-label','Общая отметка')
        for(const [id,label] of Object.entries(factLabels)) mark.add(new Option(label,id))
        const apply=action('Применить к выбранным',()=>{
          for(const entry of entries) if(entry.box.checked) {
            assign(entry,mark.value)
            entry.box.checked=false
          }
          multi.open=false
          sync()
        })
        multi.append(summary,picker,mark,apply)
        const tally=node('small','')
        tally.className='journal-tally'
        tally.setAttribute('role','status')
        const exceptions=action('Отметить пропуски',()=>{
          for(const entry of entries) if(entry.box.checked && !entry.status) assign(entry,'absent')
          for(const entry of entries) entry.box.checked=false
          multi.open=false
          sync()
        })
        multi.append(exceptions)
        bulk.append(fromPoll)
        if(value.mode==='journal')fromPoll.remove()
        function sync() {
          const selected=entries.filter(e=>e.box.checked).length
          apply.disabled=!selected
          apply.textContent=selected?'В черновик · '+selected:'Выбери студентов'
          const missing=entries.filter(entry=>!entry.status).length
          blanks.textContent='Без отметки · '+missing
          if(entries.length===editing.length)filterRows()
          const skipped=entries.filter(e=>e.box.checked && !e.status).length
          exceptions.hidden=!skipped
          exceptions.textContent='Пропуск без замены отметок · '+skipped
          const done=entries.length-missing
          ring.textContent=done+'/'+entries.length
          ring.style.setProperty('--done',100*done/(entries.length||1)+'%')
          const counts={present:0,absent:0,late:0,excused:0}
          for(const e of entries)if(e.status)counts[e.status]++
          tally.textContent='На паре '+counts.present+' · Опоздали '+counts.late+' · Нет '+counts.absent+' · Уваж. '+counts.excused
          caption.dataset.progress=missing?'Без отметки · '+missing:'Все отмечены'
          tally.setAttribute('aria-label',caption.dataset.progress+'. '+tally.textContent)
          fill.disabled=!missing || !!search.value.trim()
          fill.textContent=search.value.trim()?'Очисти поиск для общей отметки':missing?(missing===entries.length?'Все на паре · ':'Остальные на паре · ')+missing:'Все отмечены'
          const candidates=entries.filter(e=>!e.status && e.suggestion).length
          fromPoll.hidden=!candidates
          fromPoll.disabled=!candidates || !!search.value.trim()
          fromPoll.textContent=candidates?'Из опроса в черновик · '+candidates:'Все ответы уже учтены'
          undo.hidden=!batch.size
          save.disabled=!edits.size
          save.textContent=edits.size?'Сохранить изменения · '+edits.size:'Нет изменений'
        }
        for (const student of editing) {
          const line=node('section','')
          const name=node('strong',student.name)
          const choices=node('select','')
          choices.className='mark-choice'
          choices.setAttribute('aria-label','Отметка · '+student.name)
          choices.add(new Option('Без отметки',''))
          choices.onchange=()=>choose(choices.value)
          const label=node('label','')
          const box=node('input','')
          box.type='checkbox'
          box.onchange=sync
          label.append(box,node('span',student.name))
          picker.append(label)
          const initial=student.fact||''
          const entry={box,status:initial,choose,suggestion:byAnswer[student.answer?.status]}
          entries.push(entry)
          function choose(status) {
            batch.delete(entry)
            entry.status=status
            line.dataset.changed=String(status!==initial)
            if (status===initial) edits.delete(student.id)
            else edits.set(student.id,status)
            choices.value=status||''
            choices.dataset.status=status||''
            sync()
          }
          for (const [id,label] of Object.entries({present:'На паре',late:'Опоздание',absent:'Пропуск',excused:'Уваж. причина'})) {
            choices.add(new Option(label,id))
          }
          const person=node('div','')
          person.append(name)
          if(value.mode!=='journal' && student.answer?.status) person.append(node('small','Опрос · '+answerLabels[student.answer.status]))
          line.append(person,choices)
          list.append(line)
          choices.value=initial
          choices.dataset.status=initial
        }
        const empty=node('p','Студент не найден')
        empty.hidden=true
        function filterRows(){
          all.setAttribute('aria-pressed',String(!onlyMissing))
          blanks.setAttribute('aria-pressed',String(onlyMissing))
          for (const [i,row] of Array.from(list.children).entries()) row.hidden=(onlyMissing && !!entries[i].status) || !editing[i].name.toLowerCase().includes(search.value.trim().toLowerCase())
          empty.textContent=onlyMissing && !search.value.trim()?'Все отмечены. Проверь список перед сохранением.':'Студент не найден'
          empty.hidden=!!list.querySelector('section:not([hidden])')
        }
        search.oninput=sync
        sync()
        if (!focusId) {
          const tools=node('details','')
          tools.className='register-tools'
          tools.append(node('summary','Групповые действия'),bulk)
          if(entries.length>1) tools.append(multi)
          if(value.mode!=='journal' && entries.some(e=>e.suggestion))tools.append(node('small','Ответы из опроса заполнят только пустые строки. Проверь явку перед сохранением.'))
          page.append(tally,fill,undo,filter,search,tools)
        }
        page.append(list,empty,save)
      }
    }
  }

  return {list,pair,report,configure}
}

export function demoAttendance(action,fields,group,today) {
  const examples=group.demoAttendance ??= {}
  const canManage=group.manager ?? group.owner
  const people=group.studyMembers || {sample1:'Ты',sample2:'Даша Орлова',sample3:'Артём Ким'}
  const roster=Object.entries(people).map(([id,name])=>({id,name}))
  const canSee=lesson=>canManage || !lesson.subgroup || lesson.subgroup===group.subgroup
  const actual=new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short',hourCycle:'h23',
    timeZone:group.timeZone}).format(new Date())
  const now=actual.startsWith(today)?actual:today+' 12:00'
  const mode=group.attendanceMode || 'both'
  const automatic={canEdit:group.owner,lead:group.attendanceLead || 0,mode}
  if(action==='attendance_auto_settings'){
    if(!group.owner)throw new Error('Режим настраивает староста')
    const next=fields.mode ?? mode
    if(!Object.hasOwn(modeNames,next) || !attendanceLeads.includes(fields.lead))throw new Error('Проверь настройки')
    group.attendanceMode=next
    group.attendanceLead=next==='journal'?0:fields.lead
    if(next==='journal')for(const record of Object.values(examples))record.open=false
    return {attendance:{automatic:{...automatic,mode:next,lead:group.attendanceLead}}}
  }
  const viewer=group.uid || 'sample1'
  const owner=canManage?viewer:'demo-owner'
  const source={...group,members:people,attendance:examples,terms:group.study || [],roles:{}}
  const clock=actual.startsWith(today)?new Date():new Date(today+'T12:00:00Z')
  if(action==='attendance_report'){
    const attendance=attendanceReport(source,viewer,owner,fields.period,clock,fields)
    return {attendance}
  }
  const isOpen=item=>!!examples[item.id]?.open && mode!=='journal' && !item.cancelled && now<item.date+' '+item.time
  if (!fields.lessonId) return {attendance:{manager:canManage,automatic,lessons:group.items
    .filter(item=>canSee(item) && item.kind==='lesson' && !item.cancelled && (item.date===today || examples[item.id]?.polled || examples[item.id]?.facts))
    .sort((a,b)=>a.date.localeCompare(b.date) || a.time.localeCompare(b.time))
    .map(item=>({...item,open:isOpen(item),
      fact:examples[item.id]?.facts?.[viewer],answer:examples[item.id]?.answer?.status}))}}
  const lesson=group.items.find(item=>item.id===fields.lessonId)
  if (!lesson || lesson.kind!=='lesson' || !canSee(lesson)) throw new Error('Пара недоступна')
  const example=examples[lesson.id] ??= {answers:{},facts:{},open:false,polled:false}
  if(mode==='journal' && action!=='attendance_get' && action!=='attendance_record')throw new Error('Опросы отключены')
  if(['attendance_open','attendance_close','attendance_remind'].includes(action) && !canManage)throw new Error('Нет доступа к опросу')
  const tomorrow=new Date(Date.parse(today)+86400000).toISOString().slice(0,10)
  const canOpen=canManage && mode!=='journal' && !lesson.cancelled && !isOpen(lesson) && now<lesson.date+' '+lesson.time && lesson.date<=tomorrow
  if(action==='attendance_open'){
    if(!canOpen)throw new Error('Опрос можно открыть до начала пары на сегодня или завтра')
    Object.assign(example,{open:true,polled:true,answer:null,answers:{},reminded:false})
  }
  if(['attendance_answer','attendance_comment','attendance_remind','attendance_close'].includes(action) && !isOpen(lesson))throw new Error('Опрос закрыт')
  if(['attendance_answer','attendance_comment'].includes(action) && lesson.subgroup && lesson.subgroup!==group.subgroup)throw new Error('Пара другой подгруппы')
  if(action==='attendance_answer' && !Object.hasOwn(answerLabels,fields.status))throw new Error('Выбери вариант ответа')
  if(action==='attendance_comment' && !example.answer)throw new Error('Сначала ответь на опрос')
  if(action==='attendance_remind' && canManage && example.open) example.reminded=true
  if (action==='attendance_close') example.open=false
  if (action==='attendance_answer') example.answer={...example.answer,status:fields.status}
  if (action==='attendance_comment') example.answer={...example.answer,comment:fields.comment.trim()}
  if (action==='attendance_record') {
    attendanceChange(source,{...fields,action},viewer,owner,clock)
  }
  return {attendance:{lesson,mode,manager:canManage,member:!lesson.subgroup || lesson.subgroup===group.subgroup,
    open:isOpen(lesson),reminded:example.reminded,polled:example.polled,answer:example.answer,fact:example.facts?.[viewer],
    canOpen:canOpen && !isOpen(lesson),revision:example.revision || 0,
    canRecord:canManage && mode!=='polls' && !lesson.cancelled && now>=lesson.date+' '+(lesson.endTime || lesson.time),
    students:canManage?roster.filter(student=>example.factRoster?example.factRoster.includes(student.id):!lesson.subgroup || group.memberSubgroups?.[student.id]===lesson.subgroup).map(student=>({...student,answer:student.id==='sample1'?example.answer:example.answers?.[student.id],
      fact:example.facts?.[student.id] || ''})):[]}}
}
