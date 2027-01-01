import {baseBands,checkBands,subjectKey} from './subjects.js?v=54'

export function countdown(date,today) {
  const days=(Date.parse(date)-Date.parse(today))/86400000
  return days===0?'Сегодня':days===1?'Завтра':days<0?'Прошло':days+' дн.'
}

export function examEvents(group,today) {
  return (group.subjects || []).flatMap(course=>{
    const rows=[{key:'examDate',name:course.assessment || 'Сдача',date:course.examDate},
      {key:'retakeDate',name:'Пересдача',date:course.retakeDate},...(course.assessments || [])]
    const seen=new Set()
    return rows.filter(r=>r.date).flatMap(({key,name,date})=>{
      const signature=date+subjectKey(name)
      if(seen.has(signature))return []
      seen.add(signature)
      return [{id:(key || 'work:'+signature)+':'+course.title,kind:'event',course:course.title,
        exam:key || 'examDate',date,time:'',title:name+' · '+(course.displayName || course.title),room:countdown(date,today)}]
    })
  }).sort((a,b)=>a.date.localeCompare(b.date))
}

export function goal(series,target,remaining,weight=1) {
  if(!Number.isInteger(weight) || weight<1 || weight>5)return null
  const total=series.weightTotal ?? series.total
  const max=Number(series.scale)
  if (!Number.isInteger(remaining) || remaining<1 || remaining>100 || !Number.isFinite(target) ||
      target<=0 || target>max || Math.abs(target*100-Math.round(target*100))>1e-8) return null
  const earned=Math.round(series.average*total*100)
  const finalWeight=total+remaining*weight
  const need=Math.max(0,Math.ceil((Math.round(target*100)*finalWeight-earned)/weight))
  return {sum:need/100,average:Math.ceil(need/remaining)/100,possible:need<=remaining*max*100,
    best:Math.floor((earned+remaining*weight*max*100)/finalWeight)/100}
}

export function nextAverage(row,mark,weight=1) {
  if(!Number.isInteger(weight) || weight<1 || weight>5)return null
  const total=row.weightTotal ?? row.total
  if(!Number.isFinite(mark) || mark<0 || mark>Number(row.scale) ||
     Math.abs(mark*100-Math.round(mark*100))>1e-8) return null
  return (Math.round(row.average*total*100)+Math.round(mark*100)*weight)/(100*(total+weight))
}

export function calculator({show,node,back,series,title}) {
  const page=show('Прогноз и цель',back)
  const form=node('form','')
  form.className='goal-form'
  form.innerHTML='<label>Шкала<select name="scale"></select></label><p></p><label>Желаемый средний балл<input type="number" step="0.01" min="0.01" name="goal" required></label><label>Сколько работ осталось<input type="number" min="1" max="100" step="1" name="left" value="1" required></label><output aria-live="polite"></output>'
  const weight=node('select','')
  for(let n=1;n<=5;n++)weight.add(new Option(n===1?'×1 · обычный':'×'+n,String(n)))
  const label=node('label','Вес каждой будущей работы')
  label.append(weight)
  form.querySelector('output').before(label)
  weight.onchange=draw
  const {scale,goal:target,left}=form.elements
  for (const row of series) scale.add(new Option('До '+row.scale+' баллов',row.scale))
  scale.closest('label').hidden=series.length===1
  const output=form.querySelector('output')
  const trial=node('section','')
  trial.className='forecast'
  trial.innerHTML='<label>Следующая оценка<input type="number" step="0.01" min="0" inputmode="decimal" name="trial"></label><div class="forecast-marks"></div><output aria-live="polite"></output>'
  trial.append(node('small','Пробная оценка не попадёт в журнал. Вес выше применяется и к прогнозу, и к цели.'))
  form.insertBefore(label,target.closest('label'))
  form.insertBefore(trial,target.closest('label'))
  form.insertBefore(node('h3','Расчёт цели'),target.closest('label'))
  const guess=trial.querySelector('input')
  const options=trial.querySelector('div')
  const estimate=trial.querySelector('output')
  const fmt=n=>n.toLocaleString('ru',{maximumFractionDigits:2})
  function draw() {
    const row=series.find(s=>s.scale===scale.value)
    form.querySelector('p').textContent=!row.total?'Оценок по этой шкале пока нет':'Сейчас · '+fmt(row.average)+' из '+scale.value+'  /  Работ · '+row.total
    const next=nextAverage(row,guess.valueAsNumber,+weight.value)
    estimate.replaceChildren()
    const delta=next-row.average
    estimate.append(node('strong',next===null?'Введи от 0 до '+row.scale:!row.total?'Первый балл · '+fmt(next):fmt(row.average)+' → '+fmt(next)),
      node('span',next===null?'До двух знаков после запятой':row.total?'Изменение среднего · '+(delta>0?'+':'')+fmt(delta):'Пример без записи в журнал'))
    for(const b of options.children) b.setAttribute('aria-pressed',String(Number(b.textContent)===guess.valueAsNumber))
    const value=goal(row,target.valueAsNumber,left.valueAsNumber,+weight.value)
    output.replaceChildren()
    if (!value) {output.textContent='Укажи цель до '+scale.value+' и от 1 до 100 работ.';return}
    output.append(node('strong',value.possible?'Нужно набрать '+fmt(value.sum)+' из '+fmt(left.valueAsNumber*Number(row.scale)):'Цель недостижима'),
      node('span',value.possible?'В среднем не меньше '+fmt(value.average)+' за работу':'Максимально достижимое среднее · '+fmt(value.best)))
  }
  scale.onchange=()=>{
    target.max=guess.max=scale.value
    target.value=Number(scale.value)*0.8
    guess.value=scale.value
    options.replaceChildren()
    for(const mark of ({5:[1,2,3,4,5],10:[2,4,6,8,10],100:[50,65,75,90,100]})[scale.value]){
      const button=node('button',mark)
      button.type='button'
      button.onclick=()=>{guess.value=mark;draw()}
      options.append(button)
    }
    draw()
  }
  form.oninput=draw
  form.onsubmit=e=>e.preventDefault()
  scale.onchange()
  page.append(node('h3',title),form,node('small','Для прогноза у всех будущих работ одной шкалы одинаковый вес. Итоги, зачёты и свободные записи исключены. Решение об автомате принимает преподаватель.'))
}

export function editBands({show,node,action,group,save,back}) {
  const page=show('Цвета оценок',back)
  const form=node('form','')
  form.className='band-form'
  page.append(node('p','Укажи нижнюю границу каждого цвета. Ниже первого порога оценка красная. Посещаемость считается отдельно.'),form)
  const fields={}
  for (const [scale,defaults] of Object.entries(baseBands)) {
    const row=node('fieldset','')
    row.append(node('legend','До '+scale+' баллов'))
    fields[scale]=['Тройка','Хорошо','Отлично'].map((name,i)=>{
      const label=node('label',name)
      label.dataset.level=['medium','high','full'][i]
      const input=node('input','')
      Object.assign(input,{type:'number',step:'0.01',min:'0.01',max:scale,required:true,value:group.gradeBands?.[scale]?.[i]??defaults[i]})
      label.append(input)
      row.append(label)
      return input
    })
    form.append(row)
  }
  const status=node('small','')
  status.setAttribute('role','alert')
  const submit=node('button','Сохранить цвета')
  submit.className='primary'
  submit.type='submit'
  const reset=action('Стандартные пороги',()=>{for(const [scale,inputs] of Object.entries(fields)) inputs.forEach((v,i)=>v.value=baseBands[scale][i])})
  reset.type='button'
  form.append(status,submit,reset)
  form.onsubmit=async e=>{
    e.preventDefault()
    submit.disabled=true
    try {
      const bands=checkBands(Object.fromEntries(Object.entries(fields).map(([k,row])=>[k,row.map(v=>v.valueAsNumber)])))
      await save('grade_bands',{bands})
      if(form.isConnected) back()
    } catch(e){status.textContent=e.message}
    finally {submit.disabled=false}
  }
}

export function editPersonal({show,node,group,term,title,save,back}) {
  const page=show('Индивидуальный автомат',back)
  const form=node('form','')
  form.innerHTML='<label>Студент<select name="student"></select></label><label>Условия<textarea name="criteria" rows="5" maxlength="400" placeholder="Например, сдать две лабораторные до 15 мая"></textarea></label><small>Пустое поле при сохранении уберёт индивидуальные условия. Общие условия останутся.</small><button class="primary">Сохранить условия</button><small role="alert"></small>'
  const {student,criteria}=form.elements
  for(const [id,name] of Object.entries(group.studyMembers)) student.add(new Option(name,id))
  function refresh() {
    criteria.value=term.individual?.find(r=>r.student===student.value && subjectKey(r.subject)===subjectKey(title))?.criteria || ''
  }
  refresh()
  student.onchange=refresh
  form.onsubmit=async event=>{
    event.preventDefault()
    const button=form.querySelector('button')
    button.disabled=student.disabled=true
    try {
      await save('personal_rule',{term:term.id,student:student.value,subject:title,criteria:criteria.value})
      if(form.isConnected) back()
    } catch(error){form.querySelector('[role=alert]').textContent=error.message}
    finally {button.disabled=student.disabled=false}
  }
  page.append(node('h3',title),node('p','Видят только выбранный студент, староста и заместитель.'),form)
}
