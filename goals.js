import {courseKey,courseName} from './subjects.js?v=99'
import {gradeProgress,formatAverage} from './grade-progress.js?v=98'
import {goal} from './study-tools.js?v=92'
import {attendanceRate,attendanceGoal} from './attendance-ui.js?v=94'

const fmt=n=>n.toLocaleString('ru',{maximumFractionDigits:2})
export function goalRows(group,term,report){
  const courses=new Map()
  function get(subject){
    const key=courseKey(group,subject)
    if(!courses.has(key))courses.set(key,{subject,key,name:courseName(group,subject),grades:[],goals:[]})
    return courses.get(key)
  }
  for(const g of term.grades || [])if(g.student===group.uid)get(g.subject).grades.push(g)
  for(const rule of term.automaticRules || [])get(rule.subject).rule=rule
  for(const r of term.individual || [])if(r.student===group.uid)get(r.subject).individual=r.criteria
  for(const g of group.semesterGoals || [])if(g.term===term.id)get(g.subject).goals.push(g)
  for(const record of report?.breakdown || [])get(record.title).record=record
  return [...courses.values()].map(row=>{
    row.series=gradeProgress(row.grades).byScale
    row.rate=row.record?attendanceRate(row.record).rate:null
    row.confirmed=row.grades.some(g=>g.kind==='result' && g.basis==='automatic')
    row.checks=[]
    for(const g of row.goals){
      const current=row.series.find(s=>s.scale===g.scale)
      if(current)row.checks.push({personal:true,label:'Цель',actual:current.average,target:g.target,scale:g.scale})
    }
    const limits=row.rule?.requirements
    if(!row.confirmed && limits?.average){
      const actual=row.series.find(s=>s.scale===limits.scale)?.average
      row.checks.push({label:'Автомат',actual:actual??null,target:limits.average,scale:limits.scale})
    }
    if(!row.confirmed && limits?.attendance)row.checks.push({label:'Посещаемость',actual:row.rate,target:limits.attendance})
    row.gaps=row.checks.filter(c=>c.actual!==null && c.actual<c.target)
    return row
  }).sort((a,b)=>b.gaps.length-a.gaps.length || b.goals.length-a.goals.length || a.name.localeCompare(b.name,'ru'))
}

function describe(check){
  const {actual,target,scale,label}=check
  const unit=scale?'':'%'
  const value=actual===null?'нет данных':actual<target && fmt(actual)===fmt(target)?'ниже '+fmt(target)+unit:fmt(actual)+unit
  return label+' '+fmt(target)+unit+(scale?' из '+scale:'')+' · сейчас '+value
}

export function goalsHub({getGroup,show,node,action,back,weekly,load,save,notice,course,remaining}){
  const home=()=>goalsHub({getGroup,show,node,action,back,weekly,load,save,notice,course,remaining})
  const group=getGroup()
  const term=group.study?.find(t=>!t.closedAt)
  const page=show('Мои цели',back)
  const review=action('Моя неделя →',()=>weekly(home))
  if(!term){
    page.append(node('p','Цели появятся, когда староста откроет семестр.'),review)
    return
  }
  page.append(node('small',term.name+' · Только мои результаты'),review)
  const status=node('div','')
  status.setAttribute('role','status')
  const list=node('div','')
  list.className='goal-list'
  page.append(status,list)
  function draw(report){
    list.replaceChildren()
    const rows=goalRows(group,term,report)
    if(!rows.length){list.append(node('p','Здесь появятся предметы с оценками, отметками в журнале или условиями автомата.'));return}
    const pending=rows.filter(r=>r.gaps.length)
    const total=rows.flatMap(r=>r.checks.filter(c=>c.scale && c.actual!==null && c.personal))
    const text=total.length?'Цели достигнуты · '+total.filter(c=>c.actual>=c.target).length+' из '+total.length:'Выбери предмет, чтобы поставить цель.'
    list.append(node('strong',text))
    if(pending.length)list.append(node('small','Сначала предметы ниже порога · '+pending.length))
    for(const row of rows){
      const button=action('',()=>details(row))
      button.className='goal-route'
      if(row.gaps.length)button.dataset.gap='yes'
      button.append(node('strong',row.name),node('b','›'))
      const info=row.gaps.length?row.gaps.map(describe):row.series.map(s=>formatAverage(s.average,s.scale,group.gradeBands)+' из '+s.scale)
      if(row.rate!==null && !row.gaps.length)info.push(row.rate+'% посещений')
      if(row.confirmed)info.push('Автомат подтверждён')
      else if(row.rule||row.individual)info.push('Условия автомата')
      button.append(node('small',info.join(' · ')||'Открыть предмет'))
      const gap=row.gaps[0]
      if(gap){
        const hint=node('span','')
        hint.className='goal-tip'
        const bar=node('progress','')
        bar.max=gap.target
        bar.value=gap.actual
        bar.setAttribute('aria-label',describe(gap))
        if(gap.scale){
          const one=goal(row.series.find(s=>s.scale===gap.scale),gap.target,1)
          hint.textContent=one?.possible?'Следующая работа с весом 1 · минимум '+fmt(one.average):'Одной работы с весом 1 не хватит. Рассчитай несколько.'
        }else hint.textContent='Проверь, сколько пар осталось до конца семестра.'
        button.append(bar,hint)
      }
      list.append(button)
    }
  }
  async function refresh(){
    status.textContent='Загружаем посещаемость…'
    try{
      const report=await load(term)
      if(!status.isConnected)return
      status.replaceChildren()
      draw(report)
    }catch{
      if(!status.isConnected)return
      draw()
      status.replaceChildren(node('small','Журнал недоступен. Оценки можно посмотреть отдельно.'),action('Повторить',refresh))
    }
  }
  if(load)void refresh()
  else draw()

  function details(row){
    const panel=show(row.name,home)
    const open=()=>details(row)
    if(row.confirmed)panel.append(node('strong','✓ Автомат подтверждён в журнале'))
    if(row.rule || row.individual){
      const rules=node('section','')
      rules.className='goal-criteria'
      rules.append(node('h3','Условия автомата'))
      if(row.rule)rules.append(node('p',row.rule.criteria),node('small','Источник · '+row.rule.source))
      if(row.individual)rules.append(node('strong','Личное условие'),node('p',row.individual))
      if(!row.confirmed){
        const limits=row.checks.filter(c=>!c.personal)
        for(const c of limits)rules.append(node('b',(c.actual===null?'? ':c.actual>=c.target?'✓ ':'↓ ')+describe(c)))
        if(limits.length && limits.every(c=>c.actual!==null && c.actual>=c.target))rules.append(node('strong','Числовые пороги выполнены'))
        rules.append(node('small','Текстовые условия проверь отдельно. Автомат подтверждается только в журнале.'))
      }
      panel.append(rules)
    }
    for(const series of row.series)gradePlan(panel,row,series)
    for(const g of row.goals.filter(g=>!row.series.some(s=>s.scale===g.scale))){
      panel.append(node('small','Цель '+fmt(g.target)+' из '+g.scale+' · нет текущих оценок этой шкалы.'),
        action('Удалить цель · до '+g.scale,async()=>{
          if(!confirm('Удалить цель?'))return
          try{await save({...g,remove:true});if(panel.isConnected)home()}catch(error){notice(error.message)}
        }))
    }
    if(!row.series.length)panel.append(node('small','Для цели по баллам нужна числовая оценка за работу.'))
    if(row.rate!==null)rollPlan(panel,row)
    else if(load)panel.append(node('small','Для прогноза посещаемости пока нет отметок.'))
    panel.append(action('Открыть предмет →',()=>course(row.subject,open)))
  }

  function gradePlan(panel,row,series){
    const saved=row.goals.find(g=>g.scale===series.scale)
    const min=row.rule?.requirements
    const limit=min?.scale===series.scale?min.average:null
    const box=node('form','')
    box.className='goal-form goal-plan'
    box.innerHTML='<h3></h3><label>Желаемый средний балл<input name="targetScore" type="number" step="0.01" min="0.01" required></label><div class="goal-fields"><label>Осталось работ<input name="works" type="number" min="1" max="100" required value="1"></label><label>Вес каждой<select name="factor"></select></label></div><output aria-live="polite"></output><button class="primary">Сохранить цель</button>'
    const {targetScore,works,factor}=box.elements
    for(let i=1;i<=5;i++)factor.add(new Option('×'+i,String(i)))
    targetScore.max=series.scale
    targetScore.value=saved?.target??limit??Number(series.scale)*.8
    box.querySelector('h3').textContent='Средний балл · '+formatAverage(series.average,series.scale,group.gradeBands)+' из '+series.scale
    const output=box.querySelector('output')
    function calculate(){
      const target=targetScore.valueAsNumber
      const forecast=n=>goal(series,n,works.valueAsNumber,+factor.value)
      const plan=forecast(target)
      if(!plan){output.textContent='Проверь балл и количество работ.';return}
      output.replaceChildren(node('strong',plan.possible?'Нужно в среднем · '+fmt(plan.average)+' из '+series.scale:'Максимум · '+fmt(plan.best)+' из '+series.scale),
        node('span',plan.possible?'На оставшихся работах для среднего '+fmt(target):'При таком числе работ цель недостижима. Проверь число работ и их вес.'))
      if(limit&&!row.confirmed){
        const auto=forecast(limit)
        output.append(node('b',auto.possible?'Для автомата по баллам · '+fmt(auto.average)+' в среднем':'Порог автомата по баллам недостижим при этих вводных.'))
      }
    }
    box.oninput=calculate
    calculate()
    box.append(node('small','Сохраняется только цель. Число работ и вес — пример для расчёта.'))
    const submit=async remove=>{
      const buttons=[...panel.querySelectorAll('button')]
      buttons.forEach(b=>b.disabled=true)
      try{
        await save({term:term.id,subject:row.subject,scale:series.scale,target:targetScore.valueAsNumber,remove})
        if(box.isConnected){home();notice(remove?'Цель удалена':'Цель сохранена')}
      }catch(error){notice(error.message)}
      finally{buttons.forEach(b=>b.disabled=false)}
    }
    box.onsubmit=e=>{e.preventDefault();void submit(false)}
    if(saved){
      const remove=action('Удалить цель',()=>{if(confirm('Удалить цель по предмету «'+row.name+'»?'))void submit(true)})
      remove.type='button'
      box.append(remove)
    }
    panel.append(box)
  }

  function rollPlan(panel,row){
    const box=node('section','')
    box.className='goal-form goal-plan'
    box.innerHTML='<h3></h3><div class="goal-fields"><label>Цель, %<input type="number" min="1" max="100"></label><label>Осталось пар<input type="number" min="1" max="500"></label></div><output aria-live="polite"></output>'
    const [target,left]=box.querySelectorAll('input')
    const count=remaining(row.key)
    const threshold=row.rule?.requirements?.attendance
    target.value=threshold??80
    left.value=count||''
    box.querySelector('h3').textContent='Посещаемость · '+row.rate+'%'
    const output=box.querySelector('output')
    function paint(){
      const plan=attendanceGoal(row.record,target.valueAsNumber,left.valueAsNumber)
      if(!plan){output.textContent='Укажи цель от 1 до 100% и от 1 до 500 оставшихся пар.';return}
      output.replaceChildren(node('strong',plan.margin<0?'Максимум · '+plan.best+'%':'Посетить '+plan.required+' из '+left.value),
        node('span',plan.margin<0?'Даже при полной явке цель недостижима.':'Пропусков без потери цели · '+plan.margin))
      if(threshold && !row.confirmed){
        const auto=attendanceGoal(row.record,threshold,left.valueAsNumber)
        output.append(node('b',auto.margin<0?'Порог автомата по посещаемости недостижим.':'Для автомата по посещаемости · посетить '+auto.required+' из '+left.value))
      }
    }
    box.oninput=paint
    paint()
    box.append(node('small','В расписании впереди пар · '+count+'. Уточни число до конца семестра. Опоздания считаются явкой, уважительные причины и пустые отметки исключены.'))
    panel.append(box)
  }
}
