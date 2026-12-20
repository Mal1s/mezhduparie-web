import {planFormats} from './lesson-plan.js?v=25'

export async function showLessonPlan({show,node,action,back,openStudy,request,group,dateLabel}) {
  const heading='План занятий'
  let state
  const start=async()=>{
    const panel=show(heading,back)
    const status=node('p','Загружаем план…')
    status.setAttribute('role','status')
    panel.append(status)
    try {
      state=(await request('lesson_plan_get')).plan
      if (isOpen(status)) summary()
    } catch (error) {
      if (isOpen(status)) {
        status.textContent=error.message
        panel.append(action('Повторить',start))
      }
    }
  }
  const isOpen=element=>element.isConnected && element.closest('dialog')?.open
  const scope=row=>row.subgroup || 'Вся группа'
  const periodText=period=>dateLabel(period.from)+' — '+dateLabel(period.to)

  function summary() {
    const panel=show(heading,back)
    if (!state.term) {
      panel.append(node('p',state.manager?'Чтобы добавить план, нужен текущий семестр.':'Текущий семестр ещё не открыт.'))
      if (state.manager) panel.append(action('Открыть оценки и семестры',openStudy))
      return
    }
    const label=node('p',state.term.name+(state.period?' · '+periodText(state.period):''))
    label.className='form-note'
    panel.append(label)
    if (state.manager) {
      const tools=node('div','')
      tools.className='plan-actions'
      if (state.period) {
        const add=action('＋ Предмет',()=>editRow())
        add.className='primary'
        tools.append(add)
      }
      tools.append(action(state.period?'Изменить даты':'Указать даты семестра',editPeriod))
      panel.append(tools)
    }
    if (!state.rows.length) panel.append(node('p',state.manager?
      'Добавьте предмет и укажите объём по учебному плану.':'План занятий пока не заполнен.'))
    for (const row of [...state.rows].sort((a,b)=>a.subject.localeCompare(b.subject,'ru'))) {
      const card=node('article','')
      card.className='study-entry plan-card'
      card.append(node('h3',row.subject),node('small',planFormats[row.format]+' · '+scope(row)),
        node('p',row.amount+(row.unit==='hours'?' акад. ч.':' пар')+' по плану'+
          (row.hoursPerPair?' · '+row.hoursPerPair+' акад. ч. на пару':'')))
      if (row.format!=='independent') {
        const stats=node('dl','')
        stats.className='plan-stats'
        for (const [label,value] of [['Проведено',row.completed],['В расписании',row.scheduled],
          ['Осталось провести',row.remaining],['Ещё поставить',row.unscheduled]]) {
          const metric=node('div','')
          metric.append(node('dt',label),node('dd',value ?? '—'))
          stats.append(metric)
        }
        card.append(stats)
        if (row.pending) card.append(node('small','Прошли по времени, ждут подтверждения: '+row.pending))
        if (row.excess) card.append(node('small','Сверх плана проведено или запланировано: '+row.excess))
        if (row.planned===null) card.append(node('small',row.hoursPerPair?
          'Объём не делится на часы одной пары. Уточните данные плана.':'Для расчёта остатка укажите часы на одну пару.'))
      }
      if (row.source) card.append(node('small','Источник — '+row.source))
      if (state.manager) {
        const tools=node('div','')
        tools.className='plan-actions'
        if (row.lessons?.length) tools.append(action('Отметки о проведении',()=>marks(row.id)))
        tools.append(action('Изменить план',()=>editRow(row)))
        card.append(tools)
      }
      panel.append(card)
    }
  }

  function editPeriod() {
    const panel=show('Даты семестра',summary)
    panel.innerHTML='<form><div class="time-fields"><label>Первый день<input type="date" name="from" required></label><label>Последний день<input type="date" name="to" required></label></div><p class="form-note">В сводку попадут пары за этот период.</p><button class="primary">Сохранить</button><small role="status"></small></form>'
    const form=panel.firstElementChild
    for (const name of ['from','to']) form.elements[name].value=state.period?.[name] || ''
    bind(form,'lesson_plan_period',summary)
  }

  function editRow(row) {
    const panel=show(row?'Изменить план':'Добавить предмет',summary)
    panel.innerHTML='<form><label>Предмет<input name="subject" maxlength="80" list="planSubjects" required></label><datalist id="planSubjects"></datalist><p class="form-note">Выберите название из расписания или впишите его так же, как оно указано в паре.</p><label>Вид занятия<select name="format"></select></label><label>Для кого<select name="subgroup"></select></label><div class="time-fields"><label>В чём указан план<select name="unit"><option value="pairs">Пары</option><option value="hours">Академические часы</option></select></label><label>Объём<input name="amount" type="number" min="1" max="1000" required></label></div><label>Академических часов в одной паре<input name="hoursPerPair" type="number" min="1" max="12" placeholder="Если известно"></label><label>Источник<input name="source" maxlength="160" placeholder="Например, учебный план от преподавателя"></label><button class="primary">Сохранить</button><small role="status"></small></form>'
    const form=panel.firstElementChild
    const fields=form.elements
    const snapshot=group()
    for (const [value,label] of Object.entries(planFormats)) fields.format.add(new Option(label,value))
    fields.subgroup.add(new Option('Вся группа',''))
    for (const name of snapshot.subgroups || []) fields.subgroup.add(new Option(name,name))
    const subjects=new Set(snapshot.items.filter(item=>item.kind==='lesson').map(item=>item.title))
    for (const subject of subjects) form.querySelector('datalist').append(new Option(subject))
    for (const name of ['subject','format','subgroup','amount','hoursPerPair','source'])
      fields[name].value=row?.[name] ?? ''
    fields.unit.value=row?.unit || 'pairs'
    function updateUnit() {
      const independent=fields.format.value==='independent'
      fields.unit.options[0].disabled=independent
      if (independent) fields.unit.value='hours'
      const showHours=fields.unit.value==='hours' && !independent
      fields.hoursPerPair.disabled=!showHours
      fields.hoursPerPair.closest('label').hidden=!showHours
    }
    fields.unit.onchange=fields.format.onchange=updateUnit
    updateUnit()
    bind(form,'lesson_plan_save',summary,values=>({...values,id:row?.id,amount:Number(values.amount),
      hoursPerPair:values.hoursPerPair?Number(values.hoursPerPair):null}))
    if (row) panel.append(action('Убрать из плана',()=>removeRow(row)))
  }

  function removeRow(row) {
    const panel=show('Убрать из плана',()=>editRow(row))
    const form=node('form','')
    const submit=node('button','Убрать предмет')
    const status=node('small','')
    status.setAttribute('role','status')
    form.append(node('p','Убрать строку «'+row.subject+'» из плана? Пары останутся в расписании.'),submit,status)
    panel.append(form)
    bind(form,'lesson_plan_remove',summary,()=>({id:row.id}))
  }

  function marks(id) {
    const row=state.rows.find(entry=>entry.id===id)
    if (!row?.lessons?.length) return summary()
    const panel=show(row.subject,summary)
    const status=node('p','Подтвердите пары, которые фактически состоялись.')
    status.setAttribute('role','status')
    panel.append(status)
    for (const lesson of row.lessons) {
      const button=action((lesson.held?'Снять отметку':'Подтвердить')+' · '+dateLabel(lesson.date)+' · '+
        lesson.time+(lesson.endTime?'–'+lesson.endTime:''),async()=>{
        for (const choice of panel.querySelectorAll('button')) choice.disabled=true
        try {
          state=(await request('lesson_plan_mark',{term:state.term.id,id,lesson:lesson.id,held:!lesson.held})).plan
          if (isOpen(status)) marks(id)
        } catch (error) {
          if (isOpen(status)) {
            status.textContent=error.message
            for (const choice of panel.querySelectorAll('button')) choice.disabled=false
          }
        }
      })
      button.className='plan-mark'+(lesson.held?' is-held':'')
      panel.append(button)
    }
  }

  function bind(form,command,destination,fields=values=>values) {
    form.onsubmit=async event=>{
      event.preventDefault()
      event.submitter.disabled=true
      const status=form.querySelector('[role=status]')
      try {
        const values=fields(Object.fromEntries(new FormData(form)))
        state=(await request(command,{...values,term:state.term.id})).plan
        if (isOpen(form)) destination()
      } catch (error) {
        if (isOpen(form)) status.textContent=error.message
      } finally {event.submitter.disabled=false}
    }
  }
  await start()
}
