import {subjectScale} from './subjects.js?v=54'
import {gradeTone as tone,markLabel,weightLabel} from './grade-progress.js?v=92'

export const scaleLabels={mixed:'Смешанная',any:'Свободная запись',5:'5 баллов',10:'10 баллов',100:'100 баллов',pass:'Зачёт / незачёт'}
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

export function openGradeGrid({show,node,action,group,save,preview:inspect,notice,termId,back,kind='work',subject=''}) {
  const current=group()
  const term=current.study.find(item=>item.id===termId)
  const gradeTone=entry=>tone(entry,current.gradeBands)
  const roster=rosterRows(current.studyMembers)
  const result=kind==='result'
  const source=result?[...term.grades.filter(row=>row.kind!=='result'),...term.grades.filter(row=>row.kind==='result')]:
    term.grades.filter(row=>row.kind!=='result')
  const works=[...new Map(source.map(row=>[result?row.subject:JSON.stringify([row.subject,row.title]),row])).values()]
    .sort((a,b)=>(a.subject+a.title).localeCompare(b.subject+b.title,'ru'))
  const initialScale=title=>{
    const scale=subjectScale(current,title)
    return scale==='mixed'?'':scale
  }
  const preferred=initialScale(subject)
  const draft={subject,title:'',scale:preferred,basis:'regular',values:new Map(),source:''}
  editor()

  function editor() {
    const content=show(result?'Итоги по предмету':'Внести оценки',back)
    if (!roster.length) {
      content.append(node('p','В ведомости пока нет студентов. Добавь участников в разделе «Управление группой».'))
      return
    }
    const form=node('form','')
    form.innerHTML='<label>Предмет *<input name="subject" maxlength="80" required placeholder="Например, математика"></label>'+
      (result?'<label>Как выставлен итог<select name="basis"><option value="regular">Обычный итог</option><option value="automatic">Автомат</option></select></label>':
        '<label>Работа *<input name="title" maxlength="80" required placeholder="Например, контрольная № 1"></label>')+
      '<label>Шкала работы *<select name="scale" required></select></label>'
    if (result) form.prepend(node('small','Введи утверждённые итоги. Пустые строки останутся без изменений.'))
    const fields=form.elements
    const suggestions=node('datalist','')
    suggestions.id='workSubjects'
    const names=new Set([...(current.subjects || []).map(item=>item.title),...term.grades.map(row=>row.subject),
      ...(current.items || []).filter(item=>item.kind==='lesson').map(item=>item.title)])
    for (const name of names) suggestions.append(new Option(name,name))
    fields.subject.setAttribute('list',suggestions.id)
    form.append(suggestions)
    fields.subject.value=draft.subject
    if (result) fields.basis.value=draft.basis
    else fields.title.value=draft.title
    fields.scale.add(new Option('Выбери шкалу',''))
    for (const scale of ['5','10','100','pass','any']) fields.scale.add(new Option(scaleLabels[scale],scale))
    fields.scale.value=draft.scale
    const scaleHelp=node('small','')
    form.append(scaleHelp)
    const weights=node('fieldset','')
    weights.className='grade-weights'
    weights.append(node('legend','Вес оценки'))
    const buttons=node('div','')
    const hint=node('small','')
    weights.append(buttons,hint)
    let weight=draft.weight || 1
    function setWeight(n){
      weight=n
      for(const b of buttons.children)b.setAttribute('aria-pressed',String(+b.value===weight))
      hint.textContent=n===1?'Обычный вес':'В среднем балле учитывается '+n+' '+(n===5?'раз':'раза')
    }
    for(let n=1;n<=5;n++){
      const b=action('×'+n,()=>setWeight(n))
      b.type='button'
      b.value=String(n)
      buttons.append(b)
    }
    setWeight(weight)
    if(!result)form.append(weights)
    if (works.length) {
      const label=node('label',result?'Выбрать предмет из журнала':'Заполнить существующую работу')
      const select=node('select','')
      select.add(new Option(result?'Выбрать предмет':'Выбрать работу',''))
      works.forEach((work,index)=>select.add(new Option(result?work.subject:work.subject+' · '+work.title,String(index))))
      select.onchange=()=>{
        if (!select.value) return
        if (hasValues() && !confirm('Очистить оценки в черновике и применить выбор?')) {
          select.value=''
          return
        }
        const work=works[Number(select.value)]
        Object.assign(draft,{subject:work.subject,title:result?'':work.title,
          scale:!result || work.kind==='result'?work.scale || 'any':initialScale(work.subject),
          basis:work.basis || 'regular',weight:work.weight || 1,source:''})
        draft.values.clear()
        editor()
      }
      label.append(select)
      form.prepend(label)
    }
    const entries=node('div','')
    entries.className='grade-grid'
    const inputs=new Map()
    const find=node('input','')
    find.type='search'
    find.placeholder='Найти по ФИО'
    find.setAttribute('aria-label',find.placeholder)
    find.onfocus=()=>find.scrollIntoView({block:'center',behavior:'instant'})
    const total=node('strong','')
    total.className='grade-count'
    total.setAttribute('role','status')
    const filled=new Set()
    const empty=node('small','Студент не найден')
    empty.hidden=true
    find.oninput=()=>{
      const query=find.value.trim().toLowerCase()
      roster.forEach(({id,name})=>inputs.get(id).parentElement.hidden=!name.toLowerCase().includes(query))
      empty.hidden=!!entries.querySelector('label:not([hidden])')
    }
    const updatePlaceholders=()=>{
      const grades=term.grades.filter(row=>normalize(row.subject)===normalize(fields.subject.value) &&
        (result?row.kind==='result':row.kind!=='result' && normalize(row.title)===normalize(fields.title.value)))
      const old=new Map(grades.map(row=>[row.student,markLabel(row.value,row.scale)+weightLabel(row.weight)]))
      inputs.forEach((input,id)=>{
        input.dataset.recorded=String(old.has(id))
        input.placeholder=old.has(id)?'Сейчас '+old.get(id):'—'
      })
    }
    roster.forEach(({id,name},index)=>{
      const label=node('label',(index+1)+'. '+name)
      const input=node('input','')
      const error=node('small','')
      error.hidden=true
      input.maxLength=16
      input.autocomplete='off'
      input.value=draft.values.get(id) || ''
      input.oninput=()=>{
        const scale=fields.scale.value
        const value=input.value.trim()
        if(value)filled.add(id)
        else filled.delete(id)
        total.textContent='В черновике · '+filled.size+' из '+roster.length
        if (value) input.dataset.level=gradeTone({value,scale})
        else delete input.dataset.level
        const invalid=value && scale && scale!=='any' && input.dataset.level==='unknown'
        input.setCustomValidity(!invalid?'':scale==='pass'?'Введи «зачёт» или «незачёт»':
          'Введи число от 0 до '+scale+' с точностью до двух знаков после запятой.')
        error.hidden=!invalid
        error.textContent=input.validationMessage
        if (invalid) input.setAttribute('aria-invalid','true')
        else input.removeAttribute('aria-invalid')
      }
      input.onkeydown=event=>{
        if (event.key!=='Enter') return
        event.preventDefault()
        const next=roster.slice(index+1).find(r=>!inputs.get(r.id).parentElement.hidden)
        if (next) inputs.get(next.id).focus()
        else form.querySelector('button[type=submit]').focus()
      }
      input.oninvalid=()=>{if(label.hidden){find.value='';find.oninput()}}
      input.enterKeyHint='next'
      label.append(input,error)
      entries.append(label)
      inputs.set(id,input)
    })
    let chosen=!!draft.title || draft.values.size>0
    fields.subject.oninput=()=>{
      updatePlaceholders()
      if (chosen || hasValues()) return
      fields.scale.value=initialScale(fields.subject.value)
      fields.scale.onchange()
    }
    fields.scale.addEventListener('change',()=>{chosen=true})
    if (fields.title) fields.title.oninput=updatePlaceholders
    const setInputMode=()=>inputs.forEach(input=>{
      input.inputMode=['5','10','100'].includes(fields.scale.value)?'decimal':'text'
      input.oninput()
    })
    fields.scale.onchange=()=>{
      const scale=fields.scale.value
      weights.hidden=result || !['5','10','100'].includes(scale)
      scaleHelp.textContent=scale==='any'?'Текст и числа без шкалы не входят в средний балл.':
        scale==='pass'?'Введи «зачёт» или «незачёт». Зачёты не входят в средний балл.':
        scale?'От 0 до '+scale+' баллов':
        'У каждой работы может быть своя шкала. Средние считаются отдельно.'
      setInputMode()
    }
    fields.scale.onchange()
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
    tray.append(node('summary','Из Excel или Google Sheets'),node('small',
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
          for (const [id,value] of pasted) {
            const input=inputs.get(id)
            input.value=value
            input.dispatchEvent(new Event('input'))
          }
          tray.open=false
          status.textContent='Заполнено строк: '+pasted.size+'. Проверь оценки перед сохранением.'
        } catch (error) {status.textContent=error.message}
      }))
    const submit=node('button',result?'Проверить итоги':'Проверить оценки')
    submit.type='submit'
    submit.className='primary'
    const bulk=node('details','')
    bulk.className='bulk-grades'
    const common=node('input','')
    common.maxLength=16
    common.placeholder='Оценка для остальных'
    common.setAttribute('aria-label',common.placeholder)
    const auto=new Set()
    const undo=helper('Отменить заполнение',()=>{
      for (const input of auto) {input.value='';input.oninput()}
      auto.clear()
      undo.hidden=true
      status.textContent='Ручные оценки сохранены в черновике.'
    })
    undo.hidden=true
    for (const input of inputs.values()) input.addEventListener('input',()=>{auto.delete(input);undo.hidden=!auto.size})
    bulk.append(node('summary','Общая оценка'),node('small','Сначала введи исключения вручную. Заполним только пустые строки без прежней оценки.'),common,
      helper('Заполнить свободные строки',()=>{
        const value=common.value.trim(),scale=fields.scale.value
        if (!scale || !value || (scale!=='any' && gradeTone({value,scale})==='unknown')) {
          status.textContent='Выбери шкалу и введи подходящую оценку.'
          return
        }
        let count=0
        for (const input of inputs.values()) {
          if (input.value.trim() || input.dataset.recorded==='true') continue
          input.value=value
          input.oninput()
          auto.add(input)
          count++
        }
        undo.hidden=!auto.size
        status.textContent=count?'Заполнено строк · '+count+'. Проверь список.':'Свободных строк нет.'
      }),undo)
    function clearFilter(){find.value='';find.oninput()}
    for(const panel of [bulk,tray])panel.addEventListener('toggle',()=>{
      if(panel.open)clearFilter()
    })
    find.addEventListener('input',()=>{if(find.value)bulk.open=tray.open=false})
    form.classList.add('marks-editor')
    form.append(bulk,tray,status,node('small','Пустые строки не изменятся.'),total,find,empty,entries,submit)
    content.append(form)
    function hasValues(){return [...inputs.values()].some(input=>input.value.trim())}
    form.onsubmit=async event=>{
      event.preventDefault()
      Object.assign(draft,{subject:fields.subject.value.trim(),title:fields.title?.value.trim() || '',
        basis:fields.basis?.value || 'regular',scale:fields.scale.value,weight:weights.hidden?1:weight,
        values:new Map([...inputs].map(([id,input])=>[id,input.value.trim()])),source:paste.value})
      const payload={term:termId,subject:draft.subject,title:draft.title,scale:draft.scale,kind,
        ...(result?{basis:draft.basis}:{weight:draft.weight}),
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
    const content=show(result?'Проверка итогов':'Проверка оценок',editor)
    const adds=preview.entries.filter(row=>row.previous===null)
    const replacements=preview.entries.filter(row=>row.previous!==null &&
      ((row.previousWeight ?? 1)!==(preview.weight ?? 1) || row.previous!==row.value || row.previousScale!==preview.scale || result && row.previousBasis!==preview.basis))
    const unchanged=preview.entries.length-adds.length-replacements.length
    content.append(node('p',preview.subject+' · '+preview.title+(preview.basis==='automatic'?' · Автомат':'')),
      node('small','Новых: '+adds.length+' · Замен: '+replacements.length+' · Без изменений: '+unchanged))
    for (const row of [...adds,...replacements]) {
      const line=node('p','')
      line.className='study-entry grade-change'
      const before=markLabel(row.previous,row.previousScale)+weightLabel(row.previousWeight)+(row.previousBasis==='automatic'?' · автомат':'')
      const next=markLabel(row.value,preview.scale)+weightLabel(preview.weight)+(preview.basis==='automatic'?' · автомат':'')
      const change=node('span','')
      change.className='grade-comparison'
      if (row.previous!==null) {
        const previous=node('span',before)
        previous.dataset.level=gradeTone({value:row.previous,scale:row.previousScale})
        change.append(previous,' → ')
      }
      const mark=node('span',next)
      mark.dataset.level=gradeTone({value:row.value,scale:preview.scale})
      change.append(mark)
      line.append(node('strong',row.name),change)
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
          entries:rows.map(row=>({student:row.student,value:row.value,expected:row.previous,expectedScale:row.previousScale,expectedWeight:row.previousWeight,expectedBasis:row.previousBasis}))})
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
      const label=result?'итоги':'оценки'
      confirmSave.textContent=count?(replacements.length && !checkbox.checked?'Сохранить новые '+label+' · ':'Сохранить '+label+' · ')+count:
        replacements.length?'Подтверди замену для сохранения':'Все оценки уже сохранены'
    }
    if (replacements.length) {
      const label=node('label',(result?'Заменить существующие итоги':'Заменить существующие оценки')+' · '+replacements.length)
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
