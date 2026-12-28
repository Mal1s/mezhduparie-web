import {calculator,editBands,editPersonal,countdown} from './study-tools.js?v=54'
import {assessmentTypes,subjectKey,subjectSettings,subjectScale} from './subjects.js?v=54'
import {gradePdfControls} from './grade-pdf.js?v=32'
import {openGradeGrid,scaleLabels} from './grade-grid.js?v=54'
import {formatAverage as formatScore,markLabel,gradeProgress,gradeSummary,gradeTone as markTone,scoreTone as tone} from './grade-progress.js?v=54'

const date = value=>new Date(value).toLocaleDateString('ru')


export function sameScaleAverage(entries) {
  const marks=entries.filter(entry=>entry.kind!=='result')
  const [summary]=gradeSummary(marks)
  if (marks.length<2 || summary?.total!==marks.length) return null
  return formatScore(summary.average,summary.scale)+' из '+summary.scale
}

export function personalStudy(snapshot) {
  return {...snapshot,owner:false,manager:false,studyMembers:{},
    study:(snapshot.study || []).map(term=>({...term,grades:term.grades.filter(grade=>grade.student===snapshot.uid)}))}
}

export function showStudy({show,node,action,group:groupData,back,save,preview,history,notice,contact,gradebookLink,
  today,courseTitle,catalog=false,personal=false,enterGrades=false,archive=false,active:direct=false,openReport,openNewsArchive}) {
  const group=()=>personal?personalStudy(groupData()):groupData()
  const snapshot=group()
  const terms=snapshot.study || []
  const active=terms.find(term=>!term.closedAt)
  const scoreTone=(value,max)=>tone(value,max,groupData().gradeBands)
  const gradeTone=row=>markTone(row,groupData().gradeBands)
  const formatAverage=(value,max)=>formatScore(value,max,groupData().gradeBands)
  if (courseTitle) course(courseTitle,back)
  else if (catalog) directory(back)
  else if (enterGrades && snapshot.manager && active)
    openGradeGrid({show,node,action,group,save,preview,notice,termId:active.id,back})
  else if ((personal || direct) && active) viewTerm(active.id,true)
  else goBack()

  function directoryButton(returnTo) {
    const button=action('Предметы',()=>directory(returnTo))
    button.className='directory-link'
    return button
  }

  function subjectInfo(current,title) {
    const settings=subjectSettings(current,title)
    const badges=node('div','')
    badges.className='course-tags'
    const type=node('span',settings?.assessment || 'Форма сдачи не указана')
    if (settings?.assessment) type.dataset.type=settings.assessment
    badges.append(type,node('span',scaleLabels[subjectScale(current,title)]))
    return badges
  }

  function directory(returnTo) {
    const current=group()
    const page=show('Предметы',returnTo)
    const term=current.study.find(item=>!item.closedAt)
    const names=new Map()
    const add=title=>names.set(subjectKey(title),title)
    for (const lesson of current.items || []) if (lesson.kind==='lesson' && !lesson.cancelled) add(lesson.title)
    for (const row of term?.grades || []) add(row.subject)
    for (const row of term?.automaticRules || []) add(row.subject)
    for (const item of current.subjects || []) add(item.title)
    const here=()=>directory(returnTo)
    if (current.manager) {
      const addButton=action('＋ Добавить предмет',()=>editSubject('',here))
      addButton.className='primary'
      page.append(addButton)
    }
    if (!names.size) page.append(node('p','Здесь появятся предметы из расписания и ведомости.'))
    const list=node('div','')
    list.className='course-list'
    if (names.size>5) {
      const search=node('input','')
      search.type='search'
      search.placeholder='Найти предмет'
      search.setAttribute('aria-label',search.placeholder)
      const empty=node('small','Совпадений нет')
      empty.hidden=true
      search.oninput=()=>{
        for (const row of list.children) row.hidden=!subjectKey(row.firstChild.textContent).includes(subjectKey(search.value))
        empty.hidden=!!list.querySelector('button:not([hidden])')
      }
      page.append(search,empty)
    }
    for (const title of [...names.values()].sort((a,b)=>a.localeCompare(b,'ru'))) {
      const button=action('',()=>course(title,here))
      button.className='course-row'
      button.append(node('strong',title),node('span','›'),subjectInfo(current,title))
      list.append(button)
    }
    page.append(list)
  }

  function course(title,returnTo) {
    const current=group()
    const term=current.study.find(item=>!item.closedAt)
    const page=show(title,returnTo)
    const settings=subjectSettings(current,title)
    const here=()=>course(title,returnTo)
    page.append(subjectInfo(current,title))
    const facts=node('dl','')
    facts.className='course-facts'
    for (const [key,label] of [['teacher','Преподаватель'],['room','Аудитория'],['examDate','Сдача'],['retakeDate','Пересдача'],['consultation','Консультация']]) {
      const value=settings?.[key]
      if (!value) continue
      const row=node('div','')
      row.className=key
      row.append(node('dt',label),node('dd',key.endsWith('Date')?value.split('-').reverse().join('.')+' · '+countdown(value,today):value))
      facts.append(row)
    }
    if (facts.childElementCount) page.append(facts)
    if (settings?.materials?.startsWith('https://')) {
      const link=node('a','Открыть материалы ↗')
      link.className='course-materials'
      link.href=settings.materials
      link.target='_blank'
      link.rel='noopener noreferrer'
      page.append(link)
    }
    if (settings?.note) {
      const note=node('p',settings.note)
      note.className='course-note'
      page.append(node('h3','От старосты'),note)
    }
    const matches=name=>subjectKey(name)===subjectKey(title)
    const rule=term?.automaticRules?.find(row=>matches(row.subject))
    if (rule) page.append(ruleCard(term,rule,false))
    const grades=term?.grades.filter(row=>matches(row.subject) && row.student===current.uid) || []
    const individual=term?.individual?.find(row=>row.student===current.uid && matches(row.subject))
    if (individual) page.append(node('h3','Мои условия автомата'),node('p',individual.criteria))
    const series=gradeProgress(grades).byScale
    const numericScale=subjectScale(current,title)
    const hasScores=series.length>0
    if (!hasScores && ['5','10','100'].includes(numericScale)) series.push({scale:numericScale,total:0,average:0})
    if (series.length) {
      const links=node('div','')
      links.className='work-grid'
      links.append(action('Цель по оценкам',()=>calculator({show,node,back:here,series,title})))
      if (hasScores) links.append(action('Динамика оценок',()=>showProgress(term.id,title,true,here,grades)))
      page.append(links)
    }
    page.append(node('h3','Мои оценки'))
    if (!grades.length) page.append(node('small','За этот семестр оценок пока нет.'))
    for (const grade of grades) {
      const line=node('div','')
      line.className='grade-line'
      const mark=node('strong',markLabel(grade.value,grade.scale))
      mark.className='grade-value'
      mark.dataset.level=gradeTone(grade)
      line.append(node('span',grade.title),mark)
      page.append(line)
    }
    if (current.manager) {
      if (term) page.append(action('Внести оценки',()=>openGradeGrid({show,node,action,group,save,preview,notice,subject:title,termId:term.id,back:here})))
      if (term) page.append(action('Индивидуальный автомат',()=>editPersonal({show,node,group:current,term,title,save,back:here})))
      const settingsButton=action('Настроить предмет',()=>editSubject(title,here))
      settingsButton.className='primary'
      page.append(settingsButton)
    }
  }

  function editSubject(title,returnTo) {
    const current=group()
    const existing=subjectSettings(current,title)
    const page=show(title || 'Новый предмет',returnTo)
    const form=node('form','')
    form.innerHTML='<label>Предмет<input name="title" maxlength="80" required></label>'+
      '<label>Форма сдачи<select name="assessment"></select></label>'+
      '<label>Шкала новых работ<select name="scale"></select></label>'+
      '<label>Информация для группы<textarea name="note" rows="4" maxlength="800" placeholder="Например, что принести на экзамен"></textarea></label>'
    form.className='course-editor'
    const extra=['teacher','room','examDate','retakeDate','consultation','materials']
    const details=node('details','')
    details.innerHTML='<summary>Преподаватель и аудитория</summary><label>Преподаватель<input name="teacher" maxlength="80"></label><label>Аудитория<input name="room" maxlength="100"></label>'
    const dates=node('details','')
    dates.innerHTML='<summary>Сдача и пересдача</summary><label>Дата сдачи<input type="date" name="examDate"></label><label>Дата пересдачи<input type="date" name="retakeDate"></label>'
    const resources=node('details','')
    resources.innerHTML='<summary>Консультация и материалы</summary><label>Когда и где проходит консультация<textarea name="consultation" rows="2" maxlength="300"></textarea></label><label>Ссылка на материалы<input type="url" name="materials" maxlength="500" placeholder="https://"></label>'
    form.append(details,dates,resources)
    const fields=form.elements
    for (const key of extra) fields[key].value=existing?.[key] || ''
    fields.title.value=title
    fields.title.readOnly=!!title
    fields.assessment.add(new Option('Пока не указана',''))
    for (const type of assessmentTypes) fields.assessment.add(new Option(type,type))
    fields.assessment.value=existing?.assessment || ''
    fields.scale.add(new Option('Как у группы · '+scaleLabels[current.gradeScale || 'mixed'],''))
    for (const [id,label] of Object.entries(scaleLabels)) fields.scale.add(new Option(label,id))
    fields.scale.value=existing?.scale || ''
    fields.note.value=existing?.note || ''
    const submit=node('button','Сохранить предмет')
    submit.className='primary'
    const error=node('small','')
    error.setAttribute('role','alert')
    form.append(error,submit)
    form.onsubmit=async event=>{
      event.preventDefault()
      const name=fields.title.value.trim()
      if (!name) {error.textContent='Укажи название предмета';return}
      if (!title && subjectSettings(current,name)) {error.textContent='Предмет уже есть. Открой его в списке.';return}
      submit.disabled=true
      try {
        await save('subject_save',{...Object.fromEntries(new FormData(form)),title:name})
        if (form.isConnected && form.closest('dialog')?.open) returnTo()
      } catch (reason) {error.textContent=reason.message;submit.disabled=false}
    }
    page.append(form)
  }

  function goBack() {
    const snapshot=group()
    const terms=snapshot.study || []
    const content=show(archive?'Архив':personal?'Мои оценки':'Учёба и архив',back,archive?'archive':'grades')
    if (!archive) content.append(directoryButton(goBack))
    if (!archive && snapshot.owner) content.append(action('Цвета оценок',()=>editBands({show,node,action,group:snapshot,save,back:goBack})))
    const journal=gradebookLink?.(snapshot.gradebookUrl)
    if (journal && !archive) content.append(journal)
    if (archive && openNewsArchive) {
      const shortcuts=node('div','')
      shortcuts.className='archive-shortcuts'
      shortcuts.append(action('Объявления',openNewsArchive),action('Посещаемость',()=>openReport({},goBack)))
      content.append(shortcuts,node('h3','Завершённые семестры'))
    }
    if (!terms.length && !archive) content.append(node('p','Семестров с оценками пока нет.'))
    if (!archive && snapshot.owner && snapshot.id && !terms.some(term=>!term.closedAt)) {
      content.append(action('Начать семестр',()=>form('Новый семестр',
        '<label>Название<input name="name" required maxlength="60" placeholder="Например, осень 2026"></label>',
        'Начать',values=>save('start_term',values))))
    }
    const groups=[['Текущий семестр',terms.filter(term=>!term.closedAt)],['Архив',terms.filter(term=>term.closedAt).reverse()]]
    if (archive && !groups[1][1].length) content.append(node('p','Завершённых семестров пока нет.'))
    for (const [heading,items] of groups) {
      if (!items.length || archive && heading!=='Архив') continue
      const section=node('section','')
      section.className='academic-section'
      if (!archive) section.append(node('h3',heading))
      if (items.length>3) {
        const filter=node('input','')
        filter.type='search'
        filter.placeholder='Найти семестр'
        filter.setAttribute('aria-label','Найти семестр')
        const empty=node('p','Семестр не найден')
        empty.hidden=true
        filter.oninput=()=>{
          const query=filter.value.trim().toLocaleLowerCase('ru')
          for (const card of section.querySelectorAll('.academic-route')) card.hidden=!card.textContent.toLocaleLowerCase('ru').includes(query)
          empty.hidden=!!section.querySelector('.academic-route:not([hidden])')
        }
        section.append(filter,empty)
      }
      for (const term of items) {
        const card=action('',()=>viewTerm(term.id))
        card.className='academic-route'
        const copy=node('span','')
        const count=new Set(term.grades.map(row=>row.subject)).size
        copy.append(node('strong',term.name),node('small',term.deleted?'Оценки удалены':'Предметы · '+count+'   /   Оценки · '+term.grades.length))
        if (term.closedAt) {
          card.classList.add('archive-card')
          if (term.deleteAt && !term.deleted) copy.append(node('small','Скачать до '+date(term.deleteAt)))
        }
        card.append(node('span',term.closedAt?'▤':'◷'),copy,node('span','›'))
        section.append(card)
      }
      content.append(section)
    }
  }
  function viewTerm(id,fromProfile=false,selected={}) {
    const current=group()
    const term=current.study.find(term=>term.id===id)
    const tab=term.closedAt?'archive':'grades'
    const panel=show(fromProfile?(personal?'Мои оценки':'Оценки'):term.name,fromProfile?back:goBack,tab)
    if (!term.closedAt) panel.append(directoryButton(()=>viewTerm(id,fromProfile,selected)))
    if (fromProfile) {
      const journal=gradebookLink?.(current.gradebookUrl)
      if (journal) panel.append(journal)
      const termBar=node('div','')
      termBar.className='term-bar'
      termBar.append(node('strong',term.name))
      if (current.study.length>1) termBar.append(action('Все семестры',goBack))
      panel.append(termBar)
    }
    if (term.closedAt && openReport && Number.isFinite(term.createdAt)) {
      panel.append(action('Посещаемость за семестр',()=>openReport({period:term.id,personal},()=>viewTerm(id,fromProfile))))
    }
    if (term.deleted || (term.deleteAt && term.deleteAt<=Date.now())) {
      panel.append(node('p','Срок хранения оценок истёк.'))
      return
    }
    if (term.deleteAt) panel.append(node('p','Архив будет удалён '+date(term.deleteAt)+'. До этой даты его можно скачать.'))
    const exports=node('div','')
    exports.className='academic-exports'
    if (current.manager) exports.append(action('История изменений',()=>showHistory(id)))
    if (term.grades.length) {
      exports.append(gradePdfControls({action,notice,label:'Подготовить PDF с оценками',
        isAvailable:()=>!term.deleteAt || term.deleteAt>Date.now(),
        input:()=>({group:current.code,term:term.name,
          rows:term.grades.map(row=>({...row,value:markLabel(row.value,row.scale),title:row.title+(row.basis==='automatic'?' · Автомат':''),
            person:current.studyMembers?.[row.student] || current.name}))})}))
    }
    if (!term.grades.length) panel.append(node('p','Оценок в этом семестре пока нет.'))
    const list=node('div','')
    list.className='study-list academic-subjects'
    const subjects=new Set(term.grades.map(row=>row.subject))
    const subjectsInGrades=new Set([...subjects].map(subjectKey))
    const rules=new Map((term.automaticRules || []).map(rule=>[subjectKey(rule.subject),rule]))
    for (const [key,rule] of rules) if (!subjectsInGrades.has(key)) subjects.add(rule.subject)
    const sortedSubjects=[...subjects].sort((a,b)=>a.localeCompare(b,'ru'))
    let subjectFilter,workFilter,studentFilter
    if (current.manager && sortedSubjects.length) {
      const filters=node('div','')
      filters.className='grade-filters'
      const subject=node('label','Предмет')
      subjectFilter=node('select','')
      subjectFilter.add(new Option('Все предметы',''))
      for (const name of sortedSubjects) subjectFilter.add(new Option(name,name))
      subject.append(subjectFilter)
      const work=node('label','Работа')
      workFilter=node('select','')
      work.append(workFilter)
      const student=node('label','Студент')
      studentFilter=node('select','')
      studentFilter.add(new Option('Все студенты',''))
      Object.entries(current.studyMembers).sort(([,a],[,b])=>a.localeCompare(b,'ru')).forEach(([id,name])=>
        studentFilter.add(new Option(name,id)))
      student.append(studentFilter)
      filters.append(subject,work,student)
      const options=node('details','')
      options.className='academic-filters'
      options.open=!!selected.subject || !!selected.student
      options.append(node('summary','Фильтры · предмет, работа, студент'),filters)
      panel.append(options)
      subjectFilter.onchange=()=>{fillWorks();draw()}
      workFilter.onchange=draw
      studentFilter.onchange=draw
      subjectFilter.value=selected.subject || ''
      studentFilter.value=selected.student || ''
      fillWorks()
      workFilter.value=selected.work || ''
      if (workFilter.selectedIndex<0) workFilter.value=''
    }
    function fillWorks(){
      const subject=subjectFilter.value
      workFilter.replaceChildren(new Option('Все работы',''))
      workFilter.disabled=!subject
      if (subject) {
        const titles=[...new Set(term.grades.filter(row=>row.subject===subject && row.kind!=='result').map(row=>row.title))]
          .sort((a,b)=>a.localeCompare(b,'ru'))
        for (const title of titles) workFilter.add(new Option(title,title))
      }
    }
    const overview=node('section','')
    overview.className='academic-overview'
    panel.append(overview)
    function draw() {
      list.replaceChildren()
      const visible=term.grades.filter(entry=>(!subjectFilter?.value || entry.subject===subjectFilter.value) &&
        (!studentFilter?.value || entry.student===studentFilter.value) &&
        (!workFilter?.value || entry.kind!=='result' && entry.title===workFilter.value))
      overview.replaceChildren()
      const metrics=node('div','')
      metrics.className='academic-metrics'
      for (const [label,value] of [['Предметы',new Set(visible.map(row=>row.subject)).size],['Работы',visible.filter(row=>row.kind!=='result').length],['Итоги',visible.filter(row=>row.kind==='result').length]]) {
        const metric=node('div','')
        metric.append(node('strong',String(value)),node('small',label))
        metrics.append(metric)
      }
      overview.append(metrics)
      const averages=current.manager && !studentFilter?.value?[]:gradeSummary(visible)
      if (averages.length===1) {
        const {average,scale}=averages[0]
        const ring=node('div','')
        ring.className='score-ring'
        ring.dataset.level=scoreTone(average,Number(scale))
        ring.style.setProperty('--score',100*average/Number(scale)+'%')
        ring.append(node('strong',formatAverage(average,scale)+' / '+scale),node('small','Средний балл'))
        overview.prepend(ring)
      } else if (averages.length>1) {
        const byScale=node('div','')
        byScale.className='grade-scales'
        byScale.append(node('strong','Средний балл по шкалам'))
        for (const {average,scale} of averages) {
          const score=node('span',formatAverage(average,scale)+' из '+scale)
          score.dataset.level=scoreTone(average,Number(scale))
          byScale.append(score)
        }
        overview.prepend(byScale)
      }
      const shownRules=new Set()
      for (const subject of sortedSubjects) {
        if (subjectFilter?.value && subjectFilter.value!==subject) continue
        const entries=term.grades.filter(entry=>entry.subject===subject && (!studentFilter?.value || entry.student===studentFilter.value) &&
          (!workFilter?.value || entry.kind!=='result' && entry.title===workFilter.value))
          .sort((a,b)=>a.title.localeCompare(b.title,'ru') ||
            (current.studyMembers?.[a.student] || '').localeCompare(current.studyMembers?.[b.student] || '','ru'))
        const key=subjectKey(subject)
        const rule=shownRules.has(key)?null:rules.get(key)
        if (!entries.length && (!rule || studentFilter?.value || workFilter?.value)) continue
        if (rule) shownRules.add(key)
        const section=node('section','')
        section.className='grade-subject'
        const selectedFilters={subject:subjectFilter?.value,student:studentFilter?.value,work:workFilter?.value}
        const individual=!current.manager || !!selectedFilters.student
        const scales=individual?gradeSummary(entries):[]
        const latest=entries.filter(row=>row.kind!=='result' && row.recordedAt)
          .sort((a,b)=>b.recordedAt-a.recordedAt)[0]
        const openSubject=()=>{
          if (term.deleteAt && term.deleteAt<=Date.now()) return viewTerm(id,fromProfile)
          const page=show(subject,()=>viewTerm(id,fromProfile,selectedFilters),tab)
          const detail=node('div','')
          detail.className='academic-grade-detail'
          const teacher=current.items?.find(item=>item.kind==='lesson' && item.title===subject && item.teacher)?.teacher
          if (!term.closedAt) page.append(subjectInfo(current,subject))
          page.append(node('small',[term.name,teacher].filter(Boolean).join(' · ')))
          if (rule) detail.append(ruleCard(term,rule,current.manager))
          const personalCondition=term.individual?.find(row=>row.student===(selectedFilters.student || current.uid) && subjectKey(row.subject)===subjectKey(subject))
          if (personalCondition && individual) detail.append(node('h3','Индивидуальные условия автомата'),node('p',personalCondition.criteria))
          if (!term.closedAt) detail.append(action('Карточка предмета',()=>course(subject,openSubject)))
          if (scales.length) {
            const headline=node('div','')
            headline.className='subject-average'
            for (const {average,scale} of scales) {
              const score=node('strong','Средний балл · '+formatAverage(average,scale)+' из '+scale)
              score.dataset.level=scoreTone(average,Number(scale))
              headline.append(score)
            }
            detail.append(headline)
          }
          if (individual && scales.length && !selectedFilters.work) {
            const button=action('Динамика оценок',()=>showProgress(id,subject,fromProfile,openSubject,entries))
            button.className='progress-link'
            detail.append(button)
          }
          const ordered=[...entries.filter(row=>row.kind==='result'),...entries.filter(row=>row.kind!=='result')]
          for (const entry of ordered) {
            const item=node('div','')
            item.className='grade-line'+(entry.kind==='result'?' grade-final':'')
            const mark=node('strong',markLabel(entry.value,entry.scale))
            mark.className='badge grade-value'
            mark.dataset.level=gradeTone(entry)
            const description=node('div','')
            description.append(node('strong',entry.title))
            const meta=[current.studyMembers?.[entry.student],entry.recordedAt && date(entry.recordedAt),
              entry.basis==='automatic'?'Автомат подтверждён':''].filter(Boolean)
            if (meta.length) description.append(node('small',meta.join(' · ')))
            item.append(description,mark)
            detail.append(item)
          }
          page.append(detail)
        }
        const route=action('',openSubject)
        route.className='academic-subject-open'
        const title=node('strong',subject)
        const summary=node('span','')
        summary.className='score-label'
        summary.textContent=scales.length===1 ? formatAverage(scales[0].average,scales[0].scale)+' / '+scales[0].scale :
          individual && entries.length===1?markLabel(entries[0].value,entries[0].scale):'›'
        route.append(title,summary)
        if (scales.length>1) {
          const badges=node('span','')
          badges.className='grade-scales'
          for (const {average,scale} of scales) {
            const badge=node('span',markLabel(formatAverage(average,scale),scale))
            badge.dataset.level=scoreTone(average,Number(scale))
            badges.append(badge)
          }
          route.append(badges)
        }
        if (scales.length===1) {
          summary.dataset.level=scoreTone(scales[0].average,Number(scales[0].scale))
          const bar=node('span','')
          bar.dataset.level=summary.dataset.level
          bar.className='score-track'
          bar.style.setProperty('--score',100*scales[0].average/Number(scales[0].scale)+'%')
          bar.setAttribute('aria-hidden','true')
          route.append(bar)
        }
        if (!scales.length && individual && entries.length===1) summary.dataset.level=gradeTone(entries[0])
        const metadata=['Оценки · '+entries.length]
        if (individual && latest && entries.length>1) metadata.push('Последняя · '+markLabel(latest.value,latest.scale))
        if (rule) metadata.push('Условия автомата')
        route.append(node('small',metadata.join('  /  ')))
        section.append(route)
        list.append(section)
      }
      if (sortedSubjects.length && !list.childElementCount) list.append(node('small','По этим фильтрам оценок пока нет.'))
    }
    draw()
    panel.append(list)
    if (exports.childElementCount) panel.append(exports)
    if (!current.manager && sortedSubjects.length && contact && !groupData().owner)
      panel.append(action('Задать вопрос об оценках или автомате',()=>contact('grades',()=>viewTerm(id,fromProfile))))
    if (term.closedAt || !current.manager) return
    const tools=node('section','')
    tools.className='academic-tools'
    tools.append(node('h3','Управление оценками'),action('Внести оценки',()=>openGradeGrid({show,node,action,group,save,preview,notice,
      termId:id,back:()=>viewTerm(id)})),
      action('Выставить итоги',()=>openGradeGrid({show,node,action,group,save,preview,notice,
        termId:id,kind:'result',back:()=>viewTerm(id)})),
      action('Добавить условия автомата',()=>editRule(term)))
    if (current.owner) tools.append(action('Цвета оценок',()=>editBands({show,node,action,group:current,save,back:()=>viewTerm(id,fromProfile,selected)})))
    if (current.owner) tools.append(action('Шкала группы · '+scaleLabels[current.gradeScale || 'mixed'],()=>scaleSettings(id)))
    tools.querySelector('button').classList.add('primary')
    panel.append(tools)
    if (current.owner && current.id) panel.append(action('Завершить семестр',()=>closeForm(id)))
  }

  function scaleSettings(id) {
    const back=()=>viewTerm(id)
    const panel=show('Шкала группы',back,'grades')
    const initial=group().gradeScale || 'mixed'
    panel.append(node('p','Выбери шкалу для новых работ. Староста и заместитель могут изменить её при вводе. Сохранённые оценки останутся на своих шкалах.'))
    const form=node('form','')
    const options=node('div','')
    options.className='scale-options'
    for (const scale of ['mixed','5','10','100','pass','any']) {
      const row=node('label',scaleLabels[scale])
      const radio=node('input','')
      radio.type='radio'
      radio.name='scale'
      radio.value=scale
      radio.checked=scale===initial
      row.prepend(radio)
      options.append(row)
    }
    const note=node('p','')
    const submit=node('button','Сохранить')
    submit.className='primary'
    submit.type='submit'
    form.append(options,note,submit)
    form.onchange=()=>{
      const scale=form.elements.scale.value
      submit.disabled=scale===initial
      note.textContent=scale==='mixed'?'Выбирай шкалу для каждой работы. Например, тест из 100 баллов и ответ из 5. Средние считаются отдельно.':
        scale==='pass'?'Зачёт и незачёт сохраняются без среднего балла.':
        scale==='any'?'Можно вводить текст и числа. Такие записи не входят в средний балл.':
        'Для новых работ сразу выбрана шкала от 0 до '+scale+' баллов.'
    }
    form.onchange()
    form.onsubmit=async event=>{
      event.preventDefault()
      submit.disabled=true
      try {
        await save('grade_scale',{scale:form.elements.scale.value})
        if (form.isConnected && form.closest('dialog')?.open) back()
        notice('Шкала группы сохранена')
      } catch(error) {submit.disabled=false;notice(error.message)}
    }
    panel.append(form)
  }

  function showProgress(id,subject,fromProfile,returnTo,entries) {
    const current=group()
    const term=current.study.find(term=>term.id===id)
    if (term.deleted || (term.deleteAt && term.deleteAt<=Date.now())) return viewTerm(id,fromProfile)
    const {byScale,other}=gradeProgress(entries)
    const initial=byScale.reduce((best,series)=>!best || series.dated.length>best.dated.length ||
      series.dated.length===best.dated.length && series.total>best.total?series:best,null)
    const panel=show('Динамика оценок',returnTo,term.closedAt?'archive':'grades')
    panel.append(node('h3',subject),node('small',term.name))
    const section=node('section','')
    section.className='grade-progress'
    if (byScale.length>1) {
      const label=node('label','Шкала')
      const select=node('select','')
      for (const {scale} of byScale) select.add(new Option('До '+scale+' баллов',scale))
      select.value=initial.scale
      select.onchange=()=>draw(byScale.find(series=>series.scale===select.value))
      label.append(select)
      panel.append(label)
    }
    panel.append(section)
    if (other) panel.append(node('small','Зачёты и оценки без числовой шкалы доступны в карточке предмета.'))
    draw(initial)

    function draw(series) {
      section.replaceChildren()
      if (!series) {
        section.append(node('p','За этот семестр пока нет числовых оценок по этому предмету.'))
        return
      }
      const number=new Intl.NumberFormat('ru',{maximumFractionDigits:2})
      const day=new Intl.DateTimeFormat('ru',{dateStyle:'medium',timeZone:current.timeZone || undefined})
      const summary=node('p','Среднее · '+formatAverage(series.average,series.scale)+' из '+series.scale+' · Работ: '+series.total)
      summary.dataset.level=scoreTone(series.average,Number(series.scale))
      section.append(summary)
      if (!series.dated.length) section.append(node('small','У этих оценок нет даты записи.'))
      else {
        const bars=node('div','')
        bars.className='score-chart'
        const caption=node('p','')
        caption.setAttribute('aria-live','polite')
        const chart=node('ol','')
        chart.className='grade-plot'
        chart.setAttribute('aria-label','Оценки по дате записи')
        for (const mark of series.dated.slice(-8)) {
          const label=mark.title+' · '+day.format(mark.recordedAt)+' · '+number.format(mark.value)+' из '+series.scale
          const index=series.dated.indexOf(mark)
          const delta=index?mark.value-series.dated[index-1].value:null
          const point=action(number.format(mark.value),()=>{
            for (const other of bars.children) other.setAttribute('aria-pressed',String(other===point))
            for(const other of chart.children) other.classList.toggle('active-mark',other===row)
            caption.textContent=label+(delta===null?'':delta===0?' · Без изменений':' · '+(delta>0?'+':'')+number.format(delta)+' к предыдущей работе')
          })
          point.setAttribute('aria-label',label)
          point.setAttribute('aria-pressed','false')
          point.dataset.level=gradeTone(mark)
          point.style.setProperty('--score',100*mark.value/Number(series.scale)+'%')
          point.onkeydown=e=>{
            if (!['ArrowLeft','ArrowRight'].includes(e.key)) return
            e.preventDefault()
            const next=e.key==='ArrowRight'?point.nextElementSibling:point.previousElementSibling
            next?.focus()
            next?.click()
          }
          bars.append(point)
          const row=node('li','')
          const score=node('strong',number.format(mark.value)+' из '+series.scale)
          row.dataset.level=gradeTone(mark)
          const meter=node('meter','')
          meter.min=0
          meter.max=Number(series.scale)
          meter.value=mark.value
          meter.setAttribute('aria-hidden','true')
          row.append(node('b',mark.title),score,node('small',day.format(mark.recordedAt)),meter)
          const jump=action('На графике',()=>{
            point.click()
            point.scrollIntoView({block:'nearest',inline:'center'})
            point.focus({preventScroll:true})
          })
          jump.className='plot-jump'
          row.append(jump)
          chart.append(row)
        }
        const hint=node('small',series.dated.length>8?'Последние 8 работ по дате записи':'Работы по дате записи')
        const all=action('Все работы · '+series.dated.length,()=>{
          for(const row of chart.children) row.hidden=false
          all.hidden=true
        })
        all.hidden=series.dated.length<=8
        for(const mark of series.dated.slice(0,-8).reverse()){
          const li=node('li','')
          li.hidden=true
          li.append(node('b',mark.title),node('strong',number.format(mark.value)+' из '+series.scale),node('small',day.format(mark.recordedAt)))
          chart.prepend(li)
        }
        section.append(hint,bars,caption,all,chart)
        if (bars.scrollWidth>bars.clientWidth) {
          hint.textContent+=' · Листай по горизонтали'
          bars.scrollLeft=bars.scrollWidth
        }
        bars.lastElementChild.click()
        if (series.undated) section.append(node('small','Без даты записи: '+series.undated+'. Они учтены в среднем.'))
      }
    }
  }

  function ruleCard(term,rule,manager) {
    const card=node('details','')
    card.className='automatic-rule'
    card.append(node('summary','Условия автомата'))
    const criteria=node('p',rule.criteria)
    criteria.className='automatic-criteria'
    card.append(criteria,node('small','Источник — '+rule.source))
    if (rule.link) {
      const link=node('a','Открыть источник')
      link.href=rule.link
      link.target='_blank'
      link.rel='noopener noreferrer'
      card.append(link)
    }
    if (manager && !term.closedAt)
      card.append(action('Изменить условия',()=>editRule(term,rule)))
    return card
  }

  function editRule(term,rule) {
    const returnTo=()=>viewTerm(term.id)
    const editor=form(rule?'Изменить условия автомата':'Условия автомата',
      '<label>Предмет *<input name="subject" required maxlength="80" list="automaticSubjects"></label><datalist id="automaticSubjects"></datalist>'+
      '<label>Условия *<textarea name="criteria" required maxlength="1600" placeholder="Например, сдать все работы до 20 мая"></textarea></label>'+
      '<label>Источник *<input name="source" required maxlength="160" placeholder="Например, преподаватель на занятии 5 марта"></label>'+
      '<label>Ссылка на источник<input name="link" type="url" maxlength="500" placeholder="https://"></label>'+
      '<p class="form-note">Условия видит вся группа. Подтверждённый автомат выставляется через «Выставить итоги».</p>',
      rule?'Сохранить изменения':'Опубликовать условия',
      values=>save('automatic_rule_save',{...values,term:term.id,id:rule?.id}),returnTo)
    const subjects=new Set([...term.grades.map(row=>row.subject),...(group().items || [])
      .filter(item=>item.kind==='lesson').map(item=>item.title)])
    for (const subject of subjects) editor.querySelector('datalist').append(new Option(subject))
    for (const field of ['subject','criteria','source','link']) editor.elements[field].value=rule?.[field] || ''
    if (rule) editor.after(action('Убрать условия',()=>{
      const confirmation=form('Убрать условия автомата',
        '<p>Условия исчезнут из карточки предмета. Опубликованные оценки и итоги сохранятся.</p>',
        'Убрать условия',()=>save('automatic_rule_remove',{term:term.id,id:rule.id,confirmed:true}),returnTo,
        ()=>editRule(term,rule))
      confirmation.prepend(node('strong',rule.subject))
    }))
  }

  async function showHistory(id) {
    const panel=show('История изменений',()=>viewTerm(id))
    const status=node('p','Загружаем историю…')
    status.setAttribute('role','status')
    panel.append(status)
    try {
      const {history:entries}=await history({term:id})
      if (!status.isConnected || !panel.closest('dialog')?.open) return
      status.textContent=entries.length?'Последние изменения, записанные в журнале.':'Изменения пока не записаны.'
      const dateTime=new Intl.DateTimeFormat('ru',{
        dateStyle:'medium',timeStyle:'short',timeZone:group().timeZone || undefined
      })
      const list=node('div','')
      list.className='study-list'
      for (const entry of entries) {
        const item=node('article','')
        item.className='study-entry'
        const before=(entry.from===null?'Нет оценки':markLabel(entry.from,entry.fromScale))+(entry.fromBasis==='automatic'?' · автомат':'')
        const after=markLabel(entry.to,entry.toScale)+(entry.toBasis==='automatic'?' · автомат':'')
        item.append(node('strong',entry.student),node('p',entry.subject+' · '+entry.title),
          node('p',before+' → '+after),node('small',entry.actor+' · '+dateTime.format(entry.at)))
        list.append(item)
      }
      panel.append(list)
    } catch (error) {
      if (status.isConnected) status.textContent=error.message
    }
  }

  function closeForm(id){
    const older=group().study.at(-3)
    const warning=older && !older.deleted && !older.deleteAt
      ? 'Через 10 дней удалятся оценки из архива «'+older.name+'». До удаления архив можно скачать в PDF.'
      : 'Текущие оценки станут архивными. Предыдущий семестр останется в архиве.'
    const panel=show('Завершение семестра',()=>viewTerm(id))
    panel.append(node('p',warning))
    panel.append(action('Подтвердить завершение',async event=>{
      event.currentTarget.disabled=true
      try {await save('close_term',{term:id,confirmed:true});goBack()}
      catch(error){panel.append(node('p',error.message));event.target.disabled=false}
    }))
  }

  function form(title,fields,label,submit,returnTo=goBack,navigateBack=returnTo){
    const panel=show(title,navigateBack)
    panel.innerHTML='<form>'+fields+'<button class="primary">'+label+'</button><small role="status"></small></form>'
    const editor=panel.firstChild
    editor.onsubmit=async event=>{
      event.preventDefault()
      event.submitter.disabled=true
      try {
        await submit(Object.fromEntries(new FormData(editor)))
        if (editor.isConnected && editor.closest('dialog')?.open) returnTo()
      }
      catch(error){editor.querySelector('[role=status]').textContent=error.message}
      finally {event.submitter.disabled=false}
    }
    return editor
  }
}
