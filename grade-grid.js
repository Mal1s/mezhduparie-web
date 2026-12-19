const scaleLabels={any:'Любая оценка',5:'Числа от 0 до 5',10:'Числа от 0 до 10',100:'Числа от 0 до 100',pass:'Зачёт / незачёт'}
const normalize=value=>value.trim().normalize('NFKC').replace(/\s+/gu,' ').toLocaleLowerCase('ru')

function readCells(line,separator) {
  const cells=['']
  let quoted=false
  for (let i=0;i<line.length;i++) {
    const character=line[i]
    if (character==='"' && quoted && line[i+1]==='"') {
      cells[cells.length-1]+='"'
      i++
    } else if (character==='"' && (quoted || cells[cells.length-1]==='')) quoted=!quoted
    else if (!quoted && character===separator) cells.push('')
    else cells[cells.length-1]+=character
  }
  if (quoted) throw new RangeError('Не закрыта кавычка')
  return cells.map(value=>value.trim())
}

export function parsePastedGrades(source,roster) {
  if (source.length>24000) throw new RangeError('Таблица слишком большая. Вставь до 100 оценок за раз.')
  const lookup=new Map()
  for (const person of roster) {
    const name=normalize(person.name)
    if (!lookup.has(name)) lookup.set(name,[])
    lookup.get(name).push(person)
  }
  const entries=new Map()
  const separator=source.includes('\t')?'\t':';'
  let first=true
  for (const [index,line] of source.replace(/^\uFEFF/,'').split(/\r?\n/).entries()) {
    if (!line.trim()) continue
    try {
      const cells=readCells(line,separator)
      const value=cells.at(-1)
      const header=first && ['оценка','балл','grade','mark'].includes(normalize(value)) &&
        ['no','номер','фио','студент','student','name'].includes(normalize(cells[0]))
      first=false
      if (header) continue
      if (![2,3].includes(cells.length)) throw new RangeError('Нужны столбцы «№ и оценка» или «ФИО и оценка»')
      if (!value) continue
      const alias=cells[0]
      const matches=/^[1-9]\d*$/.test(alias)?[roster[Number(alias)-1]].filter(Boolean):
        lookup.get(normalize(alias)) || []
      if (matches.length!==1) throw new RangeError(matches.length?'Есть тёзки. Укажи номер из списка.':'Студент не найден')
      const [person]=matches
      if (cells.length===3 && normalize(cells[1])!==normalize(person.name) &&
          normalize(cells[1])!==normalize(safeSpreadsheetName(person.name)))
        throw new RangeError('Номер и ФИО относятся к разным студентам. Скопируй свежий список.')
      if (entries.has(person.id)) throw new RangeError('Студент указан дважды')
      entries.set(person.id,value)
    } catch (error) {
      throw new RangeError('Строка '+(index+1)+': '+error.message)
    }
  }
  if (!entries.size) throw new RangeError('В таблице нет оценок. Заполни последний столбец.')
  if (entries.size>100) throw new RangeError('Вставь до 100 оценок за раз.')
  return entries
}

const rosterRows=members=>Object.entries(members).sort(([,a],[,b])=>a.localeCompare(b,'ru'))
  .map(([id,name])=>({id,name}))
const safeSpreadsheetName=name=>/^\s*[=+\-@]/u.test(name)?"'"+name:name
const templateCell=name=>'"'+safeSpreadsheetName(name).replace(/[\t\r\n]/g,' ').replaceAll('"','""')+'"'

export function openGradeGrid({show,node,action,group,save,preview:inspect,notice,termId,back}) {
  const current=group()
  const term=current.study.find(item=>item.id===termId)
  const roster=rosterRows(current.studyMembers)
  const works=[...new Map(term.grades.map(row=>[JSON.stringify([row.subject,row.title]),row])).values()]
    .sort((a,b)=>(a.subject+a.title).localeCompare(b.subject+b.title,'ru'))
  const draft={subject:'',title:'',scale:'any',values:new Map(),source:''}
  editor()

  function editor() {
    const content=show('Внести оценки',back)
    if (!roster.length) {
      content.append(node('p','В ведомости пока нет студентов. Добавь участников в разделе «Управление группой».'))
      return
    }
    const form=node('form','')
    form.innerHTML='<label>Предмет *<input name="subject" maxlength="80" required placeholder="Например, математика"></label>'+
      '<label>Работа или итог *<input name="title" maxlength="80" required placeholder="Например, контрольная № 1"></label>'+
      '<label>Шкала<select name="scale"></select></label>'
    const fields=form.elements
    fields.subject.value=draft.subject
    fields.title.value=draft.title
    for (const scale of ['any','5','10','100','pass']) fields.scale.add(new Option(scaleLabels[scale],scale))
    fields.scale.value=draft.scale
    if (works.length) {
      const label=node('label','Заполнить существующую работу')
      const select=node('select','')
      select.add(new Option('Выбрать работу',''))
      works.forEach((work,index)=>select.add(new Option(work.subject+' · '+work.title,String(index))))
      select.onchange=()=>{
        if (!select.value) return
        if (hasValues() && !confirm('Выбрать другую работу и очистить оценки в черновике?')) {
          select.value=''
          return
        }
        const work=works[Number(select.value)]
        Object.assign(draft,{subject:work.subject,title:work.title,scale:work.scale || 'any',source:''})
        draft.values.clear()
        editor()
      }
      label.append(select)
      form.prepend(label)
    }
    const entries=node('div','')
    entries.className='grade-grid'
    const inputs=new Map()
    const updatePlaceholders=()=>{
      const grades=term.grades.filter(row=>row.subject===fields.subject.value.trim() && row.title===fields.title.value.trim())
      const old=new Map(grades.map(row=>[row.student,row.value]))
      inputs.forEach((input,id)=>{input.placeholder=old.has(id)?'Сейчас '+old.get(id):'—'})
    }
    roster.forEach(({id,name},index)=>{
      const label=node('label',(index+1)+'. '+name)
      const input=node('input','')
      input.maxLength=16
      input.autocomplete='off'
      input.value=draft.values.get(id) || ''
      input.onkeydown=event=>{
        if (event.key!=='Enter') return
        event.preventDefault()
        const next=roster[index+1]
        if (next) inputs.get(next.id).focus()
        else form.querySelector('button[type=submit]').focus()
      }
      label.append(input)
      entries.append(label)
      inputs.set(id,input)
    })
    fields.subject.oninput=fields.title.oninput=updatePlaceholders
    const setInputMode=()=>inputs.forEach(input=>{input.inputMode=['5','10','100'].includes(fields.scale.value)?'decimal':'text'})
    fields.scale.onchange=setInputMode
    setInputMode()
    updatePlaceholders()
    const tray=node('details','')
    const paste=node('textarea','')
    paste.maxLength=24000
    paste.rows=4
    paste.value=draft.source
    paste.placeholder='Лена Иванова\t8\nДаша Орлова\t10'
    paste.setAttribute('aria-label','Таблица с оценками')
    const status=node('small','')
    status.setAttribute('role','status')
    const template=roster.map(({name},index)=>[index+1,templateCell(name),''].join('\t'))
    function helper(label,fn) {
      const button=action(label,fn)
      button.type='button'
      return button
    }
    tray.append(node('summary','Вставить из Excel или Google Sheets'),node('small',
      'Вставь два столбца — номер из списка или ФИО, затем оценку. Можно начать с шаблона.'),paste,
      helper('Скопировать список с номерами',async()=>{
        const text=['№\tФИО\tОценка',...template].join('\n')
        try {await navigator.clipboard.writeText(text);status.textContent='Шаблон скопирован.'}
        catch {paste.value=text;paste.focus();paste.select();status.textContent='Скопируй выделенный шаблон.'}
      }),helper('Перенести в черновик',()=>{
        try {
          const pasted=parsePastedGrades(paste.value,roster)
          const changed=[...pasted].filter(([id,value])=>inputs.get(id).value.trim() && inputs.get(id).value.trim()!==value)
          if (changed.length && !confirm('Обновить оценки в черновике у '+changed.length+' студентов?')) return
          for (const [id,value] of pasted) inputs.get(id).value=value
          tray.open=false
          status.textContent='Заполнено строк: '+pasted.size+'. Проверь оценки перед сохранением.'
        } catch (error) {status.textContent=error.message}
      }))
    const submit=node('button','Проверить оценки')
    submit.type='submit'
    submit.className='primary'
    form.append(tray,status,node('small','Пустое поле оставляет прежнюю оценку. Enter переводит к следующему студенту.'),entries,submit)
    content.append(form)
    function hasValues(){return [...inputs.values()].some(input=>input.value.trim())}
    form.onsubmit=async event=>{
      event.preventDefault()
      Object.assign(draft,{subject:fields.subject.value.trim(),title:fields.title.value.trim(),scale:fields.scale.value,
        values:new Map([...inputs].map(([id,input])=>[id,input.value.trim()])),source:paste.value})
      const payload={term:termId,subject:draft.subject,title:draft.title,scale:draft.scale,
        entries:[...draft.values].filter(([,value])=>value).map(([student,value])=>({student,value}))}
      if (!payload.entries.length) {status.textContent='Введи хотя бы одну оценку.';return}
      submit.disabled=true
      try {
        const {preview}=await inspect(payload)
        if (submit.isConnected && content.closest('dialog')?.open) review(preview,payload)
      } catch(error) {status.textContent=error.message}
      finally {submit.disabled=false}
    }
  }

  function review(preview,payload) {
    const content=show('Проверка оценок',editor)
    const adds=preview.entries.filter(row=>row.previous===null)
    const replacements=preview.entries.filter(row=>row.previous!==null && row.previous!==row.value)
    const unchanged=preview.entries.length-adds.length-replacements.length
    content.append(node('p',preview.subject+' · '+preview.title),
      node('small','Новых: '+adds.length+' · Замен: '+replacements.length+' · Без изменений: '+unchanged))
    for (const row of [...adds,...replacements]) {
      const line=node('p','')
      line.className='study-entry grade-change'
      line.append(node('strong',row.name),node('span',row.previous===null?row.value:row.previous+' → '+row.value))
      content.append(line)
    }
    const checkbox=node('input','')
    checkbox.type='checkbox'
    const feedback=node('small','')
    feedback.setAttribute('role','status')
    let busy=false
    const confirmSave=action('Сохранить оценки',async()=>{
      busy=true
      sync()
      try {
        const rows=checkbox.checked?[...adds,...replacements]:adds
        const result=await save('record_grades',{...payload,subject:preview.subject,title:preview.title,
          replaceExisting:checkbox.checked,
          entries:rows.map(row=>({student:row.student,value:row.value,expected:row.previous}))})
        if (!confirmSave.isConnected || !content.closest('dialog')?.open) return
        back()
        notice('Сохранено · новых '+result.gradeResult.added+' · замен '+result.gradeResult.replaced)
      } catch (error) {feedback.textContent=error.message}
      finally {
        busy=false
        sync()
      }
    })
    const refresh=action('Обновить предпросмотр',async()=>{
      busy=true
      sync()
      try {
        const latest=await inspect(payload)
        if (refresh.isConnected && content.closest('dialog')?.open) review(latest.preview,payload)
      } catch(error) {feedback.textContent=error.message}
      finally {busy=false;sync()}
    })
    confirmSave.className='primary'
    function sync(){
      confirmSave.disabled=busy || adds.length===0 && !(checkbox.checked && replacements.length)
      checkbox.disabled=refresh.disabled=busy
      const count=adds.length+(checkbox.checked?replacements.length:0)
      confirmSave.textContent=count?(replacements.length && !checkbox.checked?'Сохранить новые оценки · ':'Сохранить оценки · ')+count:
        'Подтверди замену для сохранения'
    }
    if (replacements.length) {
      const label=node('label','Заменить существующие оценки · '+replacements.length)
      label.className='attendance-opt-in'
      label.prepend(checkbox)
      checkbox.onchange=sync
      content.append(label)
    }
    if (!adds.length && !replacements.length) content.append(node('p','Все оценки уже совпадают с ведомостью.'))
    else {sync();content.append(confirmSave)}
    content.append(feedback,refresh)
  }
}
