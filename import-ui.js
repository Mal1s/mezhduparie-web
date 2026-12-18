import {parseSchedule} from './import-parser.js'
import {extractFile} from './import-file.js'

export function openScheduleImport({content,day,subgroups,commit}) {
  content.innerHTML='<form class="import-source"><p>Загрузи расписание или вставь текст. Файл обрабатывается на устройстве. После разбора отметь только нужные строки и проверь их перед сохранением.</p><label>Файл расписания<input name="file" type="file" accept=".jpg,.jpeg,.png,.webp,.pdf,.xlsx,.csv,.tsv,.txt"></label><label>Дата для строк без даты<input name="date" type="date" required></label><p class="form-note">В XLSX читается первый лист. Таблицу можно скопировать из Excel и вставить ниже.</p><label>Исходный или распознанный текст<textarea name="source" placeholder="08:30–10:00 Математика ауд. 101"></textarea></label><button class="primary">Разобрать строки</button><p class="form-note" role="status"></p></form><section class="import-draft" hidden></section>'
  const form=content.querySelector('form')
  const draft=content.querySelector('.import-draft')
  const message=form.querySelector('[role=status]')
  const source=form.elements.source
  form.elements.date.value=day

  const clearDraft=()=>{draft.hidden=true;draft.replaceChildren()}
  form.elements.file.onchange=()=>{
    source.value=''
    clearDraft()
    message.textContent=''
  }
  source.oninput=clearDraft
  form.elements.date.onchange=clearDraft
  form.onsubmit=async event=>{
    event.preventDefault()
    const submit=event.submitter
    submit.disabled=true
    form.elements.file.disabled=true
    clearDraft()
    try {
      const file=form.elements.file.files[0]
      message.textContent=''
      if (!source.value.trim() && file) source.value=await extractFile(file,text=>{message.textContent=text})
      if (!form.isConnected) return
      const rows=parseSchedule(source.value.slice(0,60000),form.elements.date.value)
      if (!rows.length) {
        message.textContent='Не удалось найти начало пар. Проверь распознанный текст или добавь строки в формате 08:30–10:00 Математика ауд. 101.'
        return
      }
      message.textContent=rows.length>64?'Показаны первые 64 строки. Для остальных сузь исходный текст.':''
      review(rows.slice(0,64))
    } catch (error) {
      message.textContent=error instanceof RangeError?error.message:
        'Не удалось прочитать файл. Попробуй скриншот или вставь текст расписания.'
    } finally {
      submit.disabled=false
      form.elements.file.disabled=false
    }
  }

  function review(rows) {
    draft.hidden=false
    const heading=document.createElement('h3')
    heading.textContent='Черновик расписания'
    const note=document.createElement('p')
    note.textContent='Проверь дату, время, название и подгруппу каждой строки. Если в документе несколько групп, выбирай только свои пары.'
    const review=document.createElement('form')
    draft.append(heading,note,review)
    const editors=rows.map((row,index)=>{
      const fields=document.createElement('fieldset')
      fields.className='import-row'
      fields.innerHTML='<legend></legend><label><span><input type="checkbox" name="take"> Добавить эту пару</span></label><small class="import-original"></small><label>Название<input name="title" maxlength="80"></label><label>Дата<input name="date" type="date"></label><div class="time-fields"><label>Начало<input name="time" type="time"></label><label>Окончание<input name="endTime" type="time"></label></div><label>Аудитория<input name="room" maxlength="100"></label><label>Подгруппа<select name="subgroup"><option value="">Вся группа</option></select></label>'
      fields.querySelector('legend').textContent='Строка '+(index+1)
      fields.querySelector('.import-original').textContent=row.source
      const input=name=>fields.querySelector('[name="'+name+'"]')
      for (const name of ['title','date','time','endTime','room']) input(name).value=row[name]
      for (const name of subgroups) input('subgroup').add(new Option(name,name))
      review.append(fields)
      return input
    })
    const publish=document.createElement('button')
    publish.className='primary'
    publish.textContent='Сохранить выбранные пары'
    const result=document.createElement('p')
    result.className='form-note'
    result.setAttribute('role','status')
    review.append(publish,result)
    review.onsubmit=async event=>{
      event.preventDefault()
      const chosen=[]
      for (const [index,input] of editors.entries()) {
        if (!input('take').checked) continue
        const row=Object.fromEntries(['title','date','time','endTime','room','subgroup'].map(name=>[name,input(name).value.trim()]))
        if (!row.title || !row.date || !row.time || !row.endTime || row.endTime<=row.time) {
          result.textContent='Строка '+(index+1)+': проверь название, дату, начало и окончание.'
          return
        }
        chosen.push(row)
      }
      if (!chosen.length || chosen.length>32) {
        result.textContent='Выбери от 1 до 32 пар.'
        return
      }
      publish.disabled=true
      try { await commit(chosen) }
      catch(error) {result.textContent=error.message}
      finally {publish.disabled=false}
    }
  }
}
