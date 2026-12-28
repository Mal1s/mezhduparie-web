import {parseSchedule,suggestOriginal} from './import-parser.js?v=60'
import {extractFile,splitGroups} from './import-file.js?v=64'

export function openScheduleImport({content,day,weekOne,subgroups,lessons,commit,checkRow,example=''}) {
  content.innerHTML='<form class="import-source"><label>Что добавляем<select name="mode"><option value="add">Новое расписание</option><option value="changes">Замены и отмены</option></select></label><label>Файл расписания<input name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.csv,.tsv,.txt"></label><label>Дата для строк без даты<input name="date" type="date" required></label><details><summary>Вставить текст вручную</summary><label>Текст расписания<textarea name="source" placeholder="08:30–10:00 Математика ауд. 101"></textarea></label></details><button class="primary">Получить черновик</button><p class="form-note" role="status"></p></form><section class="import-draft" hidden></section>'
  const form=content.querySelector('form')
  const draft=content.querySelector('.import-draft')
  const message=form.querySelector('[role=status]')
  const source=form.elements.source
  form.elements.date.value=day
  const file=form.elements.file
  const picker=file.closest('label')
  picker.className='upload-zone'
  const hint=document.createElement('small')
  hint.textContent='Фото, PDF, Excel или текст. Бесплатно, на устройстве. Проверь черновик перед сохранением.'
  const choose=document.createElement('span')
  choose.className='upload-choice'
  const updateName=()=>{choose.textContent=file.files[0]?.name || 'Выбрать файл'}
  updateName()
  picker.append(choose,hint)
  picker.after(source.closest('details'))

  const groups=document.createElement('label')
  groups.innerHTML='Группа в файле<select name="fileGroup"></select>'
  groups.hidden=true
  picker.after(groups)
  const choice=groups.querySelector('select')
  let previous
  choice.onchange=()=>{clearDraft();if(choice.value) form.requestSubmit()}
  const clearDraft=()=>{draft.hidden=true;draft.replaceChildren()}
  form.elements.file.onchange=()=>{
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
    previous=undefined;groups.hidden=true
    if (source.value.trim()) file.value=''
    updateName()
    resetReview()
  }
  form.elements.date.onchange=resetReview
  form.elements.mode.onchange=resetReview
  const sampleButton=document.createElement('button')
  if (example) {
    sampleButton.type='button'
    sampleButton.textContent='Подставить учебный пример'
    sampleButton.className='sample-import'
    picker.before(sampleButton)
    sampleButton.onclick=()=>{
      previous=undefined;groups.hidden=true
      file.value=''
      updateName()
      form.elements.mode.value='add'
      source.value=example
      source.closest('details').open=true
      resetReview()
      source.focus()
    }
  }
  form.onsubmit=async event=>{
    event.preventDefault()
    const submit=event.submitter || form.querySelector('.primary')
    const controls=[submit,file,form.elements.date,form.elements.mode,source,sampleButton]
    controls.forEach(control=>control.disabled=true)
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
        previous=source.value
      }
      if(options.length && !choice.value){
        message.textContent='Найдено групп · '+options.length+'. Выбери одну для черновика.'
        choice.focus()
        return
      }
      const input=options.length?options[Number(choice.value)].text:source.value
      const rows=parseSchedule(input,form.elements.date.value,weekOne)
      const changes=form.elements.mode.value==='changes'
      if (!rows.length && !changes) {
        source.closest('details').open=true
        message.textContent='Не удалось найти начало пар. Проверь распознанный текст или добавь строки в формате 08:30–10:00 Математика ауд. 101.'
        return
      }
      message.textContent=rows.length>64?'Показаны первые 64 строки. Для остальных сузь исходный текст.':''
      review(rows.length ? rows.slice(0,64) : [{date:form.elements.date.value,time:'',endTime:'',title:'',room:'',
        source:'Время не распознано. Выбери пару вручную.'}],changes)
    } catch (error) {
      message.textContent=error instanceof RangeError?error.message:
        'Не удалось прочитать файл. Попробуй скриншот или вставь текст расписания.'
    } finally {
      controls.forEach(control=>control.disabled=false)
    }
  }

  function review(rows,changes) {
    draft.hidden=false
    const heading=document.createElement('h3')
    heading.textContent=groups.hidden?'Черновик расписания':'Черновик · '+choice.selectedOptions[0].textContent
    heading.tabIndex=-1
    requestAnimationFrame(()=>{
      if (!heading.isConnected || draft.hidden) return
      heading.focus({preventScroll:true})
      heading.scrollIntoView({block:'start'})
    })
    const note=document.createElement('p')
    note.textContent='Отметь свои пары и проверь время. До сохранения расписание не меняется.'
    const review=document.createElement('form')
    draft.append(heading,note,review)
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
      fields.innerHTML='<legend></legend><label><span><input type="checkbox" name="take"> Применить строку</span></label><small class="import-original"></small><div class="import-target" hidden><label>Действие<select name="operation"><option value="edit">Изменить пару</option><option value="cancel">Отменить пару</option><option value="add">Добавить новую</option></select></label><label>Дата исходной пары<input name="originalDate" type="date"></label><label>Исходная пара<select name="target"></select></label><p class="import-comparison" aria-live="polite"></p></div><div class="import-values"><label>Название<input name="title" maxlength="80"></label><label>Дата<input name="date" type="date"></label><div class="time-fields"><label>Начало<input name="time" type="time"></label><label>Окончание<input name="endTime" type="time"></label></div><label>Аудитория<input name="room" maxlength="100"></label><label>Подгруппа<select name="subgroup"><option value="">Вся группа</option></select></label></div>'
      const week=row.parity==='odd'?'Числитель':row.parity==='even'?'Знаменатель':''
      fields.querySelector('legend').textContent='Строка '+(index+1)+(week?' · '+week:'')
      if (week && !weekOne && !row.explicit) {
        const warning=document.createElement('small')
        warning.textContent='Укажи дату вручную или задай первую нечётную неделю в настройках группы.'
        fields.querySelector('.import-values').prepend(warning)
        row.date=''
      }
      fields.querySelector('.import-original').textContent=row.source
      const reasons=[]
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
      for (const name of ['title','date','time','endTime','room']) input(name).value=row[name]
      for (const name of subgroups) input('subgroup').add(new Option(name,name))
      input('operation').value=changes ? row.cancellation?'cancel':'edit' : 'add'
      if (changes) prepareChange(fields,input,row)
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
    notifyBox.checked=changes
    const updateSelection=()=>{
      const count=editors.filter(input=>input('take').checked).length
      selection.textContent='Выбрано '+count+' из '+editors.length+' · За один раз до 32'
      publish.disabled=count===0 || count>32
      if(!checkRow) return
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
        note.hidden=true
        if(!get('take').checked || get('operation').value==='cancel') continue
        const item={kind:'lesson',id:'draft-'+index,date:get('date').value,time:get('time').value,endTime:get('endTime').value,subgroup:get('subgroup').value}
        if(!item.time || !item.date) continue
        const error=checkRow(item,existing)
        if(error) {note.textContent=error;note.hidden=false;publish.disabled=true}
        existing.push(item)
      }
      if(publish.disabled && count>0 && count<=32) selection.textContent+=' · Исправь отмеченные строки'
    }
    review.addEventListener('input',updateSelection)
    review.addEventListener('change',updateSelection)
    review.append(notify)
    review.append(publish,result)
    updateSelection()
    review.onsubmit=async event=>{
      event.preventDefault()
      const chosen=[]
      for (const [index,input] of editors.entries()) {
        if (!input('take').checked) continue
        const operation=input('operation').value
        const targetId=input('target').value
        if (operation!=='add' && !targetId) {
          result.textContent='Строка '+(index+1)+': выбери исходную пару.'
          return
        }
        if (operation==='cancel') {
          chosen.push({targetId,cancelled:true})
          continue
        }
        const row=Object.fromEntries(['title','date','time','endTime','room','subgroup'].map(name=>[name,input(name).value.trim()]))
        if (!row.title || !row.date || !row.time || !row.endTime || row.endTime<=row.time) {
          result.textContent='Строка '+(index+1)+': проверь название, дату, начало и окончание.'
          return
        }
        chosen.push({...row,targetId:operation==='edit' ? targetId : undefined})
      }
      if (!chosen.length || chosen.length>32) {
        result.textContent='Выбери от 1 до 32 пар.'
        return
      }
      publish.disabled=true
      try { await commit(chosen,notifyBox.checked) }
      catch(error) {result.textContent=error.message}
      finally {updateSelection()}
    }
  }

  function prepareChange(fields,input,row) {
    const comparison=fields.querySelector('.import-comparison')
    fields.querySelector('.import-target').hidden=false
    input('originalDate').value=row.date
    const describe=item=>[item.date,item.time+(item.endTime?'–'+item.endTime:''),item.title,item.room,item.subgroup]
      .filter(Boolean).join(' · ')
    const target=()=>lessons.find(item=>item.id===input('target').value)
    function preview() {
      const operation=input('operation').value
      const original=target()
      input('originalDate').closest('label').hidden=input('target').closest('label').hidden=operation==='add'
      fields.querySelector('.import-values').hidden=operation==='cancel'
      if (operation==='add') { comparison.textContent='Будет добавлена новая пара.';return }
      if (!original) { comparison.textContent='Выбери исходную пару.';return }
      const next=Object.fromEntries(['date','time','endTime','title','room','subgroup'].map(name=>[name,input(name).value]))
      comparison.textContent='Было · '+describe(original)+'\nСтанет · '+(operation==='cancel'?'Пара отменена':describe(next))
    }
    function fillOriginal() {
      const original=target()
      if (original) {
        for (const name of ['title','date','time','endTime','room'])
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
