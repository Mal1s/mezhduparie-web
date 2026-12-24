import {gradePdfControls} from './grade-pdf.js?v=32'
import {openGradeGrid} from './grade-grid.js?v=19'
import {gradeProgress} from './grade-progress.js?v=30'

const date = value=>new Date(value).toLocaleDateString('ru')
const subjectKey=value=>value.normalize('NFKC').replace(/\s+/gu,' ').trim().toLocaleLowerCase('ru')

function gradeTone(grade) {
  const mark=grade.value.toLocaleLowerCase('ru').replaceAll('ё','е')
  if (mark==='зачет') return 'grade-positive'
  if (mark==='незачет') return 'grade-negative'
  if (!['5','10','100'].includes(grade.scale)) return ''
  const ratio=Number(mark.replace(',','.'))/Number(grade.scale)
  return ratio>=.8?'grade-positive':ratio>=.5?'grade-middle':'grade-negative'
}

export function sameScaleAverage(entries) {
  const marks=entries.filter(entry=>entry.kind!=='result')
  if (marks.length<2 || !['5','10','100'].includes(marks[0].scale) ||
      !marks.every(mark=>mark.scale===marks[0].scale && /^\d+(?:[.,]\d+)?$/.test(mark.value))) return null
  const average=marks.reduce((total,row)=>total+Number(row.value.replace(',','.')),0)/marks.length
  return new Intl.NumberFormat('ru',{maximumFractionDigits:2}).format(average)+' из '+marks[0].scale
}

export function personalStudy(snapshot) {
  return {...snapshot,owner:false,manager:false,studyMembers:{},
    study:(snapshot.study || []).map(term=>({...term,grades:term.grades.filter(grade=>grade.student===snapshot.uid)}))}
}

export function showStudy({show,node,action,group:groupData,back,save,preview,history,notice,contact,gradebookLink,
  personal=false,enterGrades=false}) {
  const group=()=>personal?personalStudy(groupData()):groupData()
  const snapshot=group()
  const terms=snapshot.study || []
  const active=terms.find(term=>!term.closedAt)
  if (enterGrades && snapshot.manager && active)
    openGradeGrid({show,node,action,group,save,preview,notice,termId:active.id,back})
  else if (personal && active) viewTerm(active.id,true)
  else goBack()

  function goBack() {
    const snapshot=group()
    const terms=snapshot.study || []
    const content=show(personal?'Мои оценки':'Учёба и архив',back)
    const journal=gradebookLink?.(snapshot.gradebookUrl)
    if (journal) content.append(journal)
    if (!terms.length) content.append(node('p','Семестров с оценками пока нет.'))
    if (snapshot.owner && snapshot.id && !terms.some(term=>!term.closedAt)) {
      content.append(action('Начать семестр',()=>form('Новый семестр',
        '<label>Название<input name="name" required maxlength="60" placeholder="Например, осень 2026"></label>',
        'Начать',values=>save('start_term',values))))
    }
    const groups=[['Текущий семестр',terms.filter(term=>!term.closedAt)],['Архив',terms.filter(term=>term.closedAt).reverse()]]
    for (const [heading,items] of groups) {
      if (!items.length) continue
      const section=node('section','')
      section.className='academic-section'
      section.append(node('h3',heading))
      for (const term of items) {
        const card=action('',()=>viewTerm(term.id))
        card.className='academic-route'
        const copy=node('span','')
        copy.append(node('strong',term.name),node('small',term.deleted?'Оценки удалены':term.grades.length+' записей · '+new Set(term.grades.map(row=>row.subject)).size+' предметов'))
        card.append(node('span',term.closedAt?'▤':'◷'),copy,node('span','›'))
        section.append(card)
      }
      content.append(section)
    }
  }
  function viewTerm(id,fromProfile=false) {
    const current=group()
    const term=current.study.find(term=>term.id===id)
    const panel=show(fromProfile?'Мои оценки':term.name,fromProfile?back:goBack)
    if (fromProfile) {
      const journal=gradebookLink?.(current.gradebookUrl)
      if (journal) panel.append(journal)
      panel.append(node('small',term.name))
      if (current.study.length>1) panel.append(action('Все семестры',goBack))
    }
    if (term.deleted || (term.deleteAt && term.deleteAt<=Date.now())) {
      panel.append(node('p','Срок хранения оценок истёк.'))
      return
    }
    if (term.deleteAt) panel.append(node('p','Архив будет удалён '+date(term.deleteAt)+'. До этой даты его можно скачать.'))
    if (current.manager) panel.append(action('История изменений',()=>showHistory(id)))
    if (term.grades.length) {
      panel.append(gradePdfControls({action,notice,label:'Подготовить PDF с оценками',
        isAvailable:()=>!term.deleteAt || term.deleteAt>Date.now(),
        input:()=>({group:current.code,term:term.name,
          rows:term.grades.map(row=>({...row,title:row.title+(row.basis==='automatic'?' · Автомат':''),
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
      panel.append(filters)
      subjectFilter.onchange=()=>{fillWorks();draw()}
      workFilter.onchange=draw
      studentFilter.onchange=draw
      fillWorks()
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
      overview.replaceChildren(node('h3','Успеваемость'))
      const metrics=node('div','')
      metrics.className='academic-metrics'
      for (const [label,value] of [['Предметы',new Set(visible.map(row=>row.subject)).size],['Работы',visible.filter(row=>row.kind!=='result').length],['Итоги',visible.filter(row=>row.kind==='result').length]]) {
        const metric=node('div','')
        metric.append(node('strong',String(value)),node('small',label))
        metrics.append(metric)
      }
      overview.append(metrics)
      const average=sameScaleAverage(visible)
      if (average && (!current.manager || studentFilter?.value)) overview.append(node('p','Средний балл · '+average))
      const shownRules=new Set()
      for (const subject of sortedSubjects) {
        if (subjectFilter?.value && subjectFilter.value!==subject) continue
        const section=node('section','')
        section.className='study-entry grade-subject'
        const heading=node('h3',subject)
        section.append(heading)
        const entries=term.grades.filter(entry=>entry.subject===subject && (!studentFilter?.value || entry.student===studentFilter.value) &&
          (!workFilter?.value || entry.kind!=='result' && entry.title===workFilter.value))
          .sort((a,b)=>a.title.localeCompare(b.title,'ru') ||
            (current.studyMembers?.[a.student] || '').localeCompare(current.studyMembers?.[b.student] || '','ru'))
        const key=subjectKey(subject)
        const rule=shownRules.has(key)?null:rules.get(key)
        if (!entries.length && (!rule || studentFilter?.value || workFilter?.value)) continue
        if (rule) shownRules.add(key)
        const average=!current.manager ? sameScaleAverage(entries) : null
        if (average) section.append(node('small','Среднее по работам · '+average))
        if (!current.manager && !entries.some(entry=>entry.kind==='result'))
          section.append(node('small','Итог пока не выставлен.'))
        const detail=node('div','')
        detail.className='academic-grade-detail'
        if (rule) detail.append(ruleCard(term,rule,current.manager))
        for (const entry of [...entries.filter(row=>row.kind==='result'),...entries.filter(row=>row.kind!=='result')]) {
          const item=node('div','')
          item.className='grade-line'+(entry.kind==='result'?' grade-final':'')
          const mark=node('strong',entry.value)
          mark.className='badge grade-value '+gradeTone(entry)
          item.append(node('span',[entry.title,entry.basis==='automatic'?'Автомат подтверждён':'',
            current.studyMembers?.[entry.student]].filter(Boolean).join(' · ')),mark)
          detail.append(item)
        }
        if (!current.manager && gradeProgress(entries).byScale.length) {
          const button=action('Динамика оценок',()=>showProgress(id,subject,fromProfile))
          button.className='progress-link'
          detail.append(button)
        }
        const route=action('',()=>{
          const page=show(subject,()=>viewTerm(id,fromProfile))
          page.append(node('small',term.name),detail.cloneNode(false))
          page.lastElementChild.replaceWith(detail)
        })
        route.className='academic-subject-open'
        route.append(node('span',entries.length+' записей'),node('strong','Подробнее ›'))
        section.append(route)
        list.append(section)
      }
      if (sortedSubjects.length && !list.childElementCount) list.append(node('small','По этим фильтрам оценок пока нет.'))
    }
    draw()
    panel.append(list)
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
    tools.querySelector('button').classList.add('primary')
    panel.prepend(tools)
    if (current.owner && current.id) panel.append(action('Завершить семестр',()=>closeForm(id)))
  }

  function showProgress(id,subject,fromProfile) {
    const current=group()
    const term=current.study.find(term=>term.id===id)
    if (term.deleted || (term.deleteAt && term.deleteAt<=Date.now())) return viewTerm(id,fromProfile)
    const entries=term.grades.filter(grade=>grade.student===current.uid && grade.subject===subject)
    const {byScale,other}=gradeProgress(entries)
    const initial=byScale.reduce((best,series)=>!best || series.dated.length>best.dated.length ||
      series.dated.length===best.dated.length && series.total>best.total?series:best,null)
    const panel=show('Динамика оценок',()=>viewTerm(id,fromProfile))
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
      section.append(node('p','Среднее · '+number.format(series.average)+' из '+series.scale+' · Работ: '+series.total))
      if (!series.dated.length) section.append(node('small','У этих оценок нет даты записи.'))
      else {
        const chart=node('ol','')
        chart.className='grade-plot'
        chart.setAttribute('aria-label','Оценки по дате записи')
        for (const mark of series.dated.slice(-8)) {
          const row=node('li','')
          const score=node('strong',number.format(mark.value)+' из '+series.scale)
          const meter=node('meter','')
          meter.min=0
          meter.max=Number(series.scale)
          meter.value=mark.value
          meter.setAttribute('aria-hidden','true')
          row.append(node('b',mark.title),score,node('small',day.format(mark.recordedAt)),meter)
          chart.append(row)
        }
        section.append(node('small',series.dated.length>8?'Последние 8 работ по дате записи':'Работы по дате записи'),chart)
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
        const before=(entry.from ?? 'Нет оценки')+(entry.fromBasis==='automatic'?' · автомат':'')
        const after=entry.to+(entry.toBasis==='automatic'?' · автомат':'')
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
