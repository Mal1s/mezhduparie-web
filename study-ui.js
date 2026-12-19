import {downloadGradePdf} from './grade-pdf.js'
import {openGradeGrid} from './grade-grid.js'

const date = value=>new Date(value).toLocaleDateString('ru')

function gradeTone(grade) {
  const mark=grade.value.toLocaleLowerCase('ru').replaceAll('ё','е')
  if (mark==='зачет') return 'grade-positive'
  if (mark==='незачет') return 'grade-negative'
  if (!['5','10','100'].includes(grade.scale)) return ''
  const ratio=Number(mark.replace(',','.'))/Number(grade.scale)
  return ratio>=.8?'grade-positive':ratio>=.5?'grade-middle':'grade-negative'
}

export function showStudy({show,node,action,group,back,save,preview,notice}) {
  const snapshot=group()
  const content=show('Учёба и архив',back)
  const terms=snapshot.study || []
  const active=terms.find(term=>!term.closedAt)
  const goBack=()=>showStudy({show,node,action,group,back,save,preview,notice})
  if (!terms.length) content.append(node('p','Записей об оценках пока нет.'))
  if (snapshot.owner && snapshot.id && !active) {
    content.append(action('Начать семестр',()=>form('Новый семестр',
      '<label>Название<input name="name" required maxlength="60" placeholder="Например, осень 2026"></label>',
      'Начать',values=>save('start_term',values))))
  }
  for(const term of [...terms].reverse()){
    const state=term.deleted?'Оценки удалены':term.closedAt?'Архив':'Текущий'
    content.append(action(term.name+' · '+state,()=>viewTerm(term.id)))
  }

  function viewTerm(id) {
    const current=group()
    const term=current.study.find(term=>term.id===id)
    const panel=show(term.name,goBack)
    if (term.deleted || (term.deleteAt && term.deleteAt<=Date.now())) {
      panel.append(node('p','Срок хранения оценок истёк.'))
      return
    }
    if (term.deleteAt) panel.append(node('p','Архив будет удалён '+date(term.deleteAt)+'. До этой даты его можно скачать.'))
    if (term.grades.length) {
      panel.append(action('Скачать PDF',async event=>{
        const button=event.currentTarget
        if (term.deleteAt && term.deleteAt<=Date.now()) return viewTerm(id)
        button.disabled=true
        try {
          await downloadGradePdf({group:current.code,term:term.name,
            rows:term.grades.map(row=>({...row,person:current.studyMembers?.[row.student] || current.name}))})
        } catch { panel.append(node('p','Не удалось сформировать PDF. Попробуй ещё раз.')) }
        finally {button.disabled=false}
      }))
    }
    if (!term.grades.length) panel.append(node('p','Оценок в этом семестре пока нет.'))
    const list=node('div','')
    list.className='study-list'
    const subjects=[...new Set(term.grades.map(row=>row.subject))].sort((a,b)=>a.localeCompare(b,'ru'))
    let subjectFilter,workFilter
    if (current.manager && subjects.length) {
      const filters=node('div','')
      filters.className='grade-filters'
      const subject=node('label','Предмет')
      subjectFilter=node('select','')
      subjectFilter.add(new Option('Все предметы',''))
      for (const name of subjects) subjectFilter.add(new Option(name,name))
      subject.append(subjectFilter)
      const work=node('label','Работа')
      workFilter=node('select','')
      work.append(workFilter)
      filters.append(subject,work)
      panel.append(filters)
      subjectFilter.onchange=()=>{fillWorks();draw()}
      workFilter.onchange=draw
      fillWorks()
    }
    function fillWorks(){
      const subject=subjectFilter.value
      workFilter.replaceChildren(new Option('Все работы',''))
      workFilter.disabled=!subject
      if (subject) {
        const titles=[...new Set(term.grades.filter(row=>row.subject===subject).map(row=>row.title))]
          .sort((a,b)=>a.localeCompare(b,'ru'))
        for (const title of titles) workFilter.add(new Option(title,title))
      }
    }
    function draw() {
      list.replaceChildren()
      for (const subject of subjects) {
        if (subjectFilter?.value && subjectFilter.value!==subject) continue
        const section=node('section','')
        section.className='study-entry grade-subject'
        section.append(node('h3',subject))
        const entries=term.grades.filter(entry=>entry.subject===subject && (!workFilter?.value || entry.title===workFilter.value))
          .sort((a,b)=>a.title.localeCompare(b.title,'ru') ||
            (current.studyMembers?.[a.student] || '').localeCompare(current.studyMembers?.[b.student] || '','ru'))
        for (const entry of entries) {
          const item=node('div','')
          item.className='grade-line'
          const mark=node('strong',entry.value)
          mark.className='badge grade-value '+gradeTone(entry)
          item.append(node('span',[entry.title,current.studyMembers?.[entry.student]].filter(Boolean).join(' · ')),mark)
          section.append(item)
        }
        list.append(section)
      }
    }
    draw()
    panel.append(list)
    if (term.closedAt || !current.manager) return
    panel.prepend(action('Внести оценки',()=>openGradeGrid({show,node,action,group,save,preview,notice,
      termId:id,back:()=>viewTerm(id)})))
    if (current.owner && current.id) panel.append(action('Завершить семестр',()=>closeForm(id)))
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

  function form(title,fields,label,submit,returnTo=goBack){
    const panel=show(title,returnTo)
    panel.innerHTML='<form>'+fields+'<button class="primary">'+label+'</button><small role="status"></small></form>'
    const editor=panel.firstChild
    editor.onsubmit=async event=>{
      event.preventDefault()
      event.submitter.disabled=true
      try {await submit(Object.fromEntries(new FormData(editor)));returnTo()}
      catch(error){editor.querySelector('[role=status]').textContent=error.message}
      finally {event.submitter.disabled=false}
    }
    return editor
  }
}
