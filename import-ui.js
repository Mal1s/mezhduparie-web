import {parseSchedule,hasChanges,suggestOriginal,expandDates,sameLesson} from './import-parser.js?v=89'
import {extractFile,splitGroups,groupKey} from './import-file.js?v=89'
import {choiceBar} from './touch.js'

export function openScheduleImport({content,day,weekOne,subgroups,groupCode='',bellEnds={},lessons,commit,checkRow,example='',offDays=()=>[]}) {
  content.innerHTML='<form class="import-source"><label>Что добавляем<select name="mode"><option value="add">Новое расписание</option><option value="changes">Замены и отмены</option></select></label><label>Файл расписания<input name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.csv,.tsv,.txt"></label><label>Дата для строк без даты<input name="date" type="date" required></label><details><summary>Вставить текст вручную</summary><label>Текст расписания<textarea name="source" placeholder="08:30–10:00 Математика ауд. 101"></textarea></label></details><button class="primary">Получить черновик</button><p class="form-note" role="status"></p></form><section class="import-draft" hidden></section>'
  const form=content.querySelector('form')
  const draft=content.querySelector('.import-draft')
  const message=form.querySelector('[role=status]')
  const source=form.elements.source
  form.elements.date.value=day
  const warning=document.createElement('small')
  warning.className='import-date-warning'
  warning.setAttribute('role','status')
  warning.id='import-date-warning'
  form.elements.date.setAttribute('aria-describedby',warning.id)
  form.elements.date.after(warning)
  function showDayOff(){
    const date=form.elements.date.value
    const titles=date?offDays(date):[]
    warning.hidden=!titles.length
    warning.textContent=titles.length?titles.join(', ')+' · выходной. Для пар без даты выбери учебный день. Даты в файле сохранятся.':''
  }
  showDayOff()
  const file=form.elements.file
  const picker=file.closest('label')
  picker.className='upload-zone'
  const hint=document.createElement('small')
  hint.textContent='Фото, PDF, Excel или текст · обработка на устройстве'
  const choose=document.createElement('span')
  choose.className='upload-choice'
  const updateName=()=>{choose.textContent=file.files[0]?.name || 'Выбрать фото или файл'}
  updateName()
  picker.append(choose,hint)
  form.prepend(picker)
  picker.after(source.closest('details'))
  const syncMode=choiceBar(form.elements.mode,'Что добавляем',{add:'Расписание',changes:'Замены и отмены'})
  form.prepend(form.querySelector('.choice-bar'))
  picker.firstChild.textContent=''

  const groups=document.createElement('label')
  groups.innerHTML='Группа в файле<select name="fileGroup"></select>'
  groups.hidden=true
  picker.after(groups)
  const choice=groups.querySelector('select')
  let previous,autoMode=false,manualMode=false
  choice.onchange=()=>{clearDraft();if(choice.value) form.requestSubmit()}
  const clearDraft=()=>{if(draft.contains(groups))picker.after(groups);draft.hidden=true;draft.replaceChildren()}
  const resetMode=()=>{if(autoMode){form.elements.mode.value='add';syncMode();recurrence.hidden=false;autoMode=false}}
  form.elements.file.onchange=()=>{
    resetMode()
    previous=undefined
    groups.hidden=true
    updateName()
    source.value=''
    source.closest('details').open=false
    clearDraft()
    message.textContent=''
  }
  const resetReview=()=>{clearDraft();message.textContent=''}
  source.oninput=()=>{
    resetMode()
    previous=undefined;groups.hidden=true
    if (source.value.trim()) file.value=''
    updateName()
    resetReview()
  }
  form.elements.date.onchange=()=>{resetReview();showDayOff()}
  const recurrence=document.createElement('details')
  recurrence.innerHTML='<summary>Повторять занятия</summary><label>До какой даты включительно<input type="date" name="until"></label><small>Только для строк с пометкой недели, «раз в две недели» или «раз в месяц». Без даты добавится одна пара.</small>'
  form.elements.date.closest('label').after(recurrence)
  form.elements.until.onchange=resetReview
  form.elements.mode.onchange=()=>{manualMode=true;autoMode=false;recurrence.hidden=form.elements.mode.value==='changes';resetReview()}
  const sampleButton=document.createElement('button')
  if (example) {
    sampleButton.type='button'
    sampleButton.textContent='Подставить учебный пример'
    sampleButton.className='sample-import'
    picker.after(sampleButton)
    sampleButton.onclick=()=>{
      previous=undefined;groups.hidden=true;manualMode=false;autoMode=false
      file.value=''
      updateName()
      form.elements.mode.value='add'
      syncMode()
      recurrence.hidden=false;form.elements.until.value=''
      source.value=example
      source.closest('details').open=true
      resetReview()
      source.focus()
    }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const submit=event.submitter || form.querySelector('.primary')
    const controls=[submit,file,form.elements.until,form.elements.date,form.elements.mode,source,sampleButton]
    controls.forEach(control=>control.disabled=true)
    syncMode()
    clearDraft()
    try {
      const selected=file.files[0]
      message.textContent=''
      if (!source.value.trim() && !selected) {
        message.textContent='Выбери файл или вставь текст расписания.'
        return
      }
      if (!source.value.trim() && selected) source.value=await extractFile(selected,text=>{message.textContent=text})
      if (!form.isConnected || !form.closest('dialog')?.open) return
      if (source.value.length>60000) {
        source.closest('details').open=true
        message.textContent='Текста слишком много. Оставь в поле только нужные страницы или загрузи файл по частям.'
        return
      }
      const options=splitGroups(source.value)
      groups.hidden=!options.length
      if(options.length && previous!==source.value){
        choice.replaceChildren(new Option('Выбери свою группу',''),...options.map((o,i)=>new Option(o.name,String(i))))
        const matching=options.map((entry,i)=>groupKey(entry.name)===groupKey(groupCode)?i:-1).filter(i=>i>=0)
        if(matching.length===1)choice.value=String(matching[0])
        else if(options.length===1)choice.value='0'
        previous=source.value
      }
      if(options.length && !choice.value){
        message.textContent='Найдено групп · '+options.length+'. Выбери одну для черновика.'
        choice.focus()
        groups.scrollIntoView({block:'center'})
        return
      }
      const input=options.length?options[Number(choice.value)].text:source.value
      if(options.length && !input.trim())throw new RangeError('В выбранной колонке нет занятий. Проверь группу или выбери другую.')
      if(!options.length && /^(?:время|день|дата|пара|начало)[^\n]*[а-яёa-z]+[-–— ]?\d+[^\n]*[а-яёa-z]+[-–— ]?\d+/imu.test(input))
        throw new RangeError('Колонки групп сместились. Вставь только свою колонку вместе со временем.')
      resetMode()
      if(!manualMode && hasChanges(input)){
        autoMode=true
        form.elements.mode.value='changes'
        recurrence.hidden=true
      }
      const changes=form.elements.mode.value==='changes'
      const rows=expandDates(parseSchedule(input,form.elements.date.value,weekOne),changes?'':form.elements.until.value,weekOne)
      for(const row of rows){
        if(!changes && !row.endTime && bellEnds[row.time]>row.time){
          row.endTime=bellEnds[row.time]
          row.fromBell=true
        }
      }
      if(!changes && rows.some(r=>r.cancellation)) throw new RangeError('В файле есть отмены. Выбери «Замены и отмены», чтобы сопоставить их с расписанием.')
      if (!rows.length && !changes) {
        source.closest('details').open=true
        message.textContent='Не удалось найти начало пар. Проверь распознанный текст или добавь строки в формате 08:30–10:00 Математика ауд. 101.'
        return
      }
      if(rows.length>64) throw new RangeError('Больше 64 строк. Раздели таблицу на части или сократи период повторов.')
      message.textContent=''
      showReview(rows.length ? rows.slice(0,64) : [{date:form.elements.date.value,time:'',endTime:'',title:'',room:'',
        source:'Время не распознано. Выбери пару вручную.'}],changes)
    } catch (error) {
      message.textContent=error instanceof RangeError?error.message:
        'Не удалось прочитать файл. Попробуй скриншот или вставь текст расписания.'
    } finally {
      controls.forEach(control=>control.disabled=false)
      syncMode()
    }
  }

  function showReview(rows,changes) {
    draft.hidden=false
    const heading=document.createElement('h3')
    heading.textContent=changes?'Проверка замен':'Черновик расписания'
    heading.tabIndex=-1
    requestAnimationFrame(()=>{
      if (!heading.isConnected || draft.hidden) return
      heading.focus({preventScroll:true})
      heading.scrollIntoView({block:'start'})
    })
    const note=document.createElement('p')
    note.textContent='Нажми на пару, чтобы проверить или исправить её.'
    if(changes)note.textContent='Сверь, что изменилось. Каждую отмену отметь отдельно.'
    const review=document.createElement('form')
    draft.append(heading)
    if(!groups.hidden){
      draft.append(groups)
      if(groupCode && groupKey(choice.selectedOptions[0].textContent)!==groupKey(groupCode)){
        const warning=document.createElement('strong')
        warning.className='row-warning'
        warning.textContent='Название отличается от «'+groupCode+'». Убедись, что выбрана нужная группа.'
        draft.append(warning)
      }
    }
    draft.append(note)
    if(!changes && rows.some(row=>lessons.some(item=>!item.cancelled && item.date===row.date && item.time===row.time && !sameLesson(row,item)))){
      const compare=document.createElement('button')
      compare.type='button'
      compare.className='import-switch'
      compare.textContent='Время занято · проверить как замены'
      compare.onclick=()=>{
        form.elements.mode.value='changes'
        syncMode()
        autoMode=true
        recurrence.hidden=true
        clearDraft()
        showReview(rows.map(r=>r.fromBell?{...r,endTime:'',fromBell:false}:r),true)
      }
      draft.append(compare)
    }
    draft.append(review)
    const photo=file.files[0]
    if(photo && /\.(png|jpe?g|webp)$/i.test(photo.name)){
      const original=document.createElement('details')
      original.innerHTML='<summary>Сверить с фотографией</summary><img alt="Исходное расписание" style="display:block;width:100%;height:auto">'
      const img=original.querySelector('img')
      const url=URL.createObjectURL(photo)
      img.onload=img.onerror=()=>URL.revokeObjectURL(url)
      img.src=url
      review.before(original)
    }
    const selection=document.createElement('small')
    selection.setAttribute('role','status')
    draft.insertBefore(selection,review)
    const editors=rows.map((row,index)=>{
      const fields=document.createElement('fieldset')
      fields.className='import-row'
      fields.innerHTML='<legend></legend><label><span><input type="checkbox" name="take"> Применить строку</span></label><small class="import-original"></small><div class="import-target" hidden><label>Действие<select name="operation"><option value="edit">Изменить пару</option><option value="cancel">Отменить пару</option><option value="add">Добавить новую</option></select></label><label>Дата исходной пары<input name="originalDate" type="date"></label><label>Исходная пара<select name="target"></select></label><p class="import-comparison" aria-live="polite"></p></div><div class="import-values"><label>Название<input name="title" maxlength="80"></label><label>Дата<input name="date" type="date"></label><div class="time-fields"><label>Начало<input name="time" type="time"></label><label>Окончание<input name="endTime" type="time"></label></div><label>Преподаватель<input name="teacher" maxlength="80"></label><label>Аудитория<input name="room" maxlength="100"></label><label>Подгруппа<select name="subgroup"><option value="">Вся группа</option></select></label></div>'
      const toggle=document.createElement('button')
      toggle.type='button'
      toggle.className='import-toggle'
      const subject=document.createElement('strong'),meta=document.createElement('small'),state=document.createElement('span')
      toggle.append(subject,meta,state)
      const details=document.createElement('div')
      details.className='import-detail'
      details.append(...Array.from(fields.children).slice(2))
      fields.append(toggle,details)
      const expand=open=>{details.hidden=!open;toggle.setAttribute('aria-expanded',String(open))}
      toggle.onclick=()=>expand(details.hidden)
      expand(false)
      const week=row.parity==='odd'?'Числитель':row.parity==='even'?'Знаменатель':({monthly:'Раз в месяц',weekly:'Каждую неделю',biweekly:'Раз в две недели'})[row.frequency] || ''
      fields.querySelector('legend').textContent='Пара '+(index+1)+(week?' · '+week:'')
      if (week && !weekOne && !row.explicit) {
        const warning=document.createElement('small')
        warning.textContent='Укажи дату вручную или задай первую нечётную неделю в настройках группы.'
        fields.querySelector('.import-values').prepend(warning)
        row.date=''
      }
      fields.querySelector('.import-original').textContent=row.source
      const reasons=[]
      if(row.fromBell)reasons.push('окончание подставлено по звонкам')
      if(!row.endTime || row.endTime<=row.time) reasons.push('окончание пары')
      if(!row.title || row.title.length<3 || /[?�]|\d[:.]\d{2}/.test(row.title)) reasons.push('название')
      if(/[оo](?=\d?[:.])|[:.]\d?[оo]/i.test(row.source)) reasons.push('цифры времени')
      if(reasons.length){
        const flag=document.createElement('strong')
        flag.textContent='Перепроверь · '+reasons.join(', ')
        flag.style.cssText='display:block;background:#ffedc2;color:#684100;padding:8px;border-radius:8px'
        fields.querySelector('.import-original').after(flag)
      }
      const input=name=>fields.querySelector('[name="'+name+'"]')
      for (const name of ['title','date','time','endTime','room','teacher']) input(name).value=row[name] || ''
      for (const name of subgroups) input('subgroup').add(new Option(name,name))
      input('operation').value=changes ? row.cancellation?'cancel':'edit' : 'add'
      if (changes) prepareChange(fields,input,row)
      input('take').setAttribute('aria-label','Выбрать пару '+(index+1))
      Object.assign(input,{toggle,subject,meta,state,expand,reasons})
      review.append(fields)
      return input
    })
    const publish=document.createElement('button')
    publish.className='primary'
    publish.textContent=changes?'Применить выбранные замены':'Сохранить выбранные пары'
    const result=document.createElement('p')
    result.className='form-note'
    result.setAttribute('role','status')
    const notify=document.createElement('label')
    notify.hidden=!changes
    notify.innerHTML='<span><input type="checkbox" name="notify"> Сообщить подписчикам в личку бота</span>'
    const notifyBox=notify.querySelector('input')
    notifyBox.checked=changes && !autoMode
    const tools=document.createElement('div')
    tools.className='import-actions'
    tools.innerHTML='<button type="button">Выбрать готовые</button><button type="button">Снять выбор</button>'
    review.before(tools)
    const [ready,clear]=tools.children
    let busy=false
    const read=get=>Object.fromEntries(['title','date','time','endTime','room','teacher','subgroup'].map(n=>[n,get(n).value.trim()]))
    const updateSelection=()=>{
      const count=editors.filter(input=>input('take').checked).length
      selection.textContent='Выбрано '+count+' из '+editors.length+' · За один раз до 32'
      publish.disabled=busy || count===0 || count>32
      let available=0
      const used=new Set()
      const targets=new Set(editors.filter(get=>get('take').checked && get('operation').value!=='add').map(get=>get('target').value))
      const existing=lessons.filter(item=>!targets.has(item.id))
      for(const [index,get] of editors.entries()) {
        const container=get('take').closest('fieldset')
        let note=container.querySelector('.row-warning')
        if(!note) {
          note=document.createElement('p')
          note.className='row-warning'
          container.append(note)
        }
        const item={...read(get),kind:'lesson',id:'draft-'+index}
        const op=get('operation').value
        const original=op==='add'?null:lessons.find(l=>l.id===get('target').value)
        const cancel=op==='cancel',selected=get('take').checked
        const display=cancel && original?original:item
        get.subject.textContent=display.title || 'Уточни название'
        get.meta.textContent=[display.date?.split('-').reverse().join('.'),[display.time,display.endTime].filter(Boolean).join('–'),display.room,display.teacher,display.subgroup].filter(Boolean).join(' · ')
        const equal=op==='edit' && original && !original.cancelled && sameLesson(item,original)
        const duplicate=op==='add' && lessons.some(l=>!l.cancelled && sameLesson(item,l))
        const invalid=!item.title || !item.date || !item.time || !item.endTime || item.endTime<=item.time
        const error=op!=='add' && !original?'Выбери исходную пару':
          original && used.has(original.id)?'Пара уже выбрана':
          cancel?(original.cancelled?'Уже отменена':''):
          invalid?'Проверь название, дату и время':equal?'Без изменений':duplicate?'Уже в расписании':
          checkRow?.(item,op==='edit'?existing.filter(l=>l.id!==original.id):existing)
        const caution=get.reasons.length || (op==='edit' && (original?.time!==item.time || original?.cancelled || original?.title!==item.title))
        get.safe=!error && !caution && !cancel && (!changes || op==='edit')
        if(get.safe && !selected) available++
        const difference=original && op==='edit'?['date','time','endTime','title','room','teacher','subgroup']
          .filter(k=>(original[k] || '')!==item[k]).map(k=>(original[k] || '—')+' → '+(item[k] || '—')).join(' · '):''
        get.state.textContent=error || (cancel?'Отмена · '+original.title:difference || (caution?'Сверь с оригиналом':op==='edit'?'Замена':'Новая пара'))
        container.dataset.state=error || caution || cancel?'review':selected?'selected':'ready'
        note.hidden=!selected || !error
        if(selected && error) {note.textContent=error;publish.disabled=true}
        if(selected && original) used.add(original.id)
        if(selected && !cancel) existing.push(item)
      }
      ready.disabled=!available || busy || count>=32
      clear.disabled=!count || busy
      if(!count)selection.textContent=available?'Отметь нужные пары или нажми «Выбрать готовые».':'Проверь строки и отметь нужные галочками.'
      if(count && count<=32)publish.textContent=(changes?'Применить изменения':'Сохранить пары')+' · '+count
      else publish.textContent=changes?'Применить выбранные замены':'Сохранить выбранные пары'
      if(publish.disabled && count>0 && count<=32) selection.textContent+=' · Исправь отмеченные строки'
    }
    ready.onclick=()=>{
      const selected=editors.filter(g=>g('take').checked)
      const reserved=new Set(selected.filter(g=>g('operation').value!=='add').map(g=>g('target').value).filter(Boolean))
      const occupied=lessons.filter(l=>!reserved.has(l.id)).concat(selected.filter(g=>g('operation').value!=='cancel').map(g=>({...read(g),kind:'lesson',id:Symbol()})))
      for(const get of editors){
        if(!get.safe || get('take').checked || selected.length>=32) continue
        const id=get('operation').value==='edit'?get('target').value:''
        const item={...read(get),kind:'lesson',id:id || Symbol()}
        if(reserved.has(id) || checkRow?.(item,occupied)) continue
        if(id) reserved.add(id)
        occupied.push(item)
        selected.push(get)
        get('take').checked=true
      }
      updateSelection()
    }
    clear.onclick=()=>{for(const g of editors) g('take').checked=false;updateSelection()}
    review.addEventListener('input',updateSelection)
    review.addEventListener('change',updateSelection)
    review.append(notify)
    review.append(publish,result)
    updateSelection()
    review.onsubmit=async event=>{
      event.preventDefault()
      if(busy || publish.disabled) return
      const chosen=[]
      for (const [index,input] of editors.entries()) {
        if (!input('take').checked) continue
        const operation=input('operation').value
        const targetId=input('target').value
        if (operation!=='add' && !targetId) {
          result.textContent='Пара '+(index+1)+': выбери исходную пару.'
          return
        }
        if (operation==='cancel') {
          chosen.push({targetId,cancelled:true})
          continue
        }
        const row=read(input)
        if (!row.title || !row.date || !row.time || !row.endTime || row.endTime<=row.time) {
          result.textContent='Пара '+(index+1)+': проверь название, дату, начало и окончание.'
          return
        }
        chosen.push({...row,targetId:operation==='edit' ? targetId : undefined})
      }
      if (!chosen.length || chosen.length>32) {
        result.textContent='Выбери от 1 до 32 пар.'
        return
      }
      busy=true
      publish.disabled=true
      try { await commit(chosen,notifyBox.checked) }
      catch(error) {result.textContent=error.message}
      finally {busy=false;updateSelection()}
    }
  }

  function prepareChange(fields,input,row) {
    const comparison=fields.querySelector('.import-comparison')
    fields.querySelector('.import-target').hidden=false
    input('originalDate').value=row.date
    const describe=item=>[item.date,item.time+(item.endTime?'–'+item.endTime:''),item.title,item.room,item.teacher,item.subgroup]
      .filter(Boolean).join(' · ')
    const target=()=>lessons.find(item=>item.id===input('target').value)
    function preview() {
      const operation=input('operation').value
      const original=target()
      input('originalDate').closest('label').hidden=input('target').closest('label').hidden=operation==='add'
      fields.querySelector('.import-values').hidden=operation==='cancel'
      if (operation==='add') { comparison.textContent='Будет добавлена новая пара.';return }
      if (!original) { comparison.textContent='Выбери исходную пару.';return }
      const next=Object.fromEntries(['date','time','endTime','title','room','teacher','subgroup'].map(name=>[name,input(name).value]))
      comparison.textContent='Было · '+describe(original)+'\nСтанет · '+(operation==='cancel'?'Пара отменена':describe(next))
    }
    function fillOriginal() {
      const original=target()
      if (original) {
        for (const name of ['title','date','time','endTime','room','teacher'])
          input(name).value=row[name] || original[name] || ''
        input('subgroup').value=original.subgroup || ''
      }
      preview()
    }
    function loadOptions(id='') {
      input('target').replaceChildren(new Option('Выбери пару',''))
      for (const item of lessons.filter(item=>item.date===input('originalDate').value))
        input('target').add(new Option(describe(item),item.id))
      input('target').value=id
      fillOriginal()
    }
    input('originalDate').onchange=()=>loadOptions()
    input('target').onchange=fillOriginal
    input('operation').onchange=preview
    fields.querySelector('.import-values').oninput=preview
    fields.querySelector('.import-values').onchange=preview
    loadOptions(suggestOriginal(row,lessons))
  }
}
