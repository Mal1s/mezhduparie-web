import {downloadGradePdf} from './grade-pdf.js'

const date = value=>new Date(value).toLocaleDateString('ru')

export function showStudy({show,node,action,group,back,save}) {
  const snapshot=group()
  const content=show('Учёба и архив',back)
  const terms=snapshot.study || []
  const active=terms.find(term=>!term.closedAt)
  const goBack=()=>showStudy({show,node,action,group,back,save})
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
    const entries=[...term.grades].sort((a,b)=>a.subject.localeCompare(b.subject,'ru'))
    for(const entry of entries){
      const item=node('div','')
      item.className='study-entry'
      item.append(node('b',entry.subject+' · '+entry.value),
        node('p',[entry.title,current.studyMembers?.[entry.student]].filter(Boolean).join(' · ')))
      list.append(item)
    }
    panel.append(list)
    if (term.closedAt || !current.manager) return
    panel.prepend(action('Внести оценку',()=>gradeForm(id)))
    if (current.owner) panel.append(action('Завершить семестр',()=>closeForm(id)))
  }

  function gradeForm(id){
    const fields='<label>Студент<select name="student" required></select></label><label>Предмет<input name="subject" required maxlength="80"></label><label>Работа или итог<input name="title" required maxlength="80" placeholder="Например, контрольная № 1"></label><label>Оценка<input name="value" required maxlength="16" placeholder="Например, 8 или зачёт"></label><small>Та же работа по тому же предмету обновит оценку.</small>'
    const editor=form('Оценка',fields,'Сохранить',values=>save('record_grade',{...values,term:id}),()=>viewTerm(id))
    for (const [student,name] of Object.entries(group().studyMembers))
      editor.elements.student.add(new Option(name,student))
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
