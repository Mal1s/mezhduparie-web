import {checkPeriods,periodsOn,periodLabel,datesOn,shiftDate,blocked} from './holidays.js'
const week=['Пн','Вт','Ср','Чт','Пт','Сб','Вс']
const names={exam:'Сдачи',practice:'Практика',session:'Сессия',rest:'Отдых',event:'События',lesson:'Пары'}
const pretty=d=>d.split('-').reverse().join('.')
const hours=r=>r.time?[r.time,r.endTime].filter(Boolean).join('–'):''
const first=d=>d.slice(0,7)+'-01'
const shiftMonth=(d,n)=>new Date(Date.UTC(+d.slice(0,4),+d.slice(5,7)-1+n,1)).toISOString().slice(0,10)
export function monthScreen({show,node,action,group,items,selected,today,close,open,save,week:review}) {
  let date=selected
  const byDay=new Map()
  for(const item of items.filter(i=>!i.cancelled)) {
    if(!byDay.has(item.date)) byDay.set(item.date,[])
    byDay.get(item.date).push(item)
  }
  const slots=d=>[...datesOn(group,d).map(h=>({title:h.title,tag:h.off?'rest':'event',time:''})),
    ...periodsOn(group,d).map(r=>({...r,title:periodLabel(r),tag:r.type})),
    ...(byDay.get(d)||[]).map(i=>({...i,tag:i.exam || ['test','homework','project'].includes(i.newsType)?'exam':i.kind}))]
    .sort((a,b)=>a.time.localeCompare(b.time))
  function month() {
    const page=show('Календарь месяца',close)
    const nav=node('div',''), grid=node('div',''),legend=node('div',''),list=node('div','')
    nav.className='month-nav'
    grid.className='month-grid'
    legend.className='month-key'
    list.className='month-list'
    const title=node('strong','')
    const step=n=>{date=shiftMonth(date,n);paint()}
    const prev=action('‹',()=>step(-1)),next=action('›',()=>step(1))
    prev.setAttribute('aria-label','Предыдущий месяц')
    next.setAttribute('aria-label','Следующий месяц')
    nav.append(prev,title,next)
    const tools=node('div','')
    tools.className='month-tools'
    tools.append(action('Сегодня',()=>{date=today;paint()}),action('Сессия и практика',periods))
    if(review)tools.append(action('Сдачи за неделю',()=>review(date,month)))
    page.append(nav,grid,legend,tools,list)
    function paint(){
      title.textContent=new Date(date).toLocaleString('ru',{month:'long',year:'numeric',timeZone:'UTC'})
      prev.disabled=first(date)<='2000-01-01'
      next.disabled=first(date)>='2099-12-01'
      grid.replaceChildren(...week.map(w=>node('small',w)))
      const start=first(date),end=shiftMonth(start,1)
      for(let j=0;j<(new Date(start).getUTCDay()+6)%7;j++) grid.append(node('span',''))
      const used=new Set()
      for(let d=start;d<end;d=shiftDate(d,1)){
        const key=d, entries=slots(d)
        const button=action(String(+d.slice(8)),()=>{date=key;choose();button.focus({preventScroll:true})})
        button.dataset.date=d
        if(today===d) button.setAttribute('aria-current','date')
        button.setAttribute('aria-label',[pretty(d),...entries.map(e=>e.title)].join(' · '))
        const dots=node('span','')
        const tags=Object.keys(names).filter(tag=>entries.some(e=>e.tag===tag))
        for(const tag of tags){
          used.add(tag)
          const dot=node('i','')
          dot.dataset.tag=tag
          dots.append(dot)
        }
        button.append(dots)
        grid.append(button)
      }
      legend.replaceChildren()
      for(const tag of Object.keys(names).filter(tag=>used.has(tag))){
        const key=node('span',names[tag])
        key.dataset.tag=tag
        legend.append(key)
      }
      choose()
    }
    function choose(){
      for(const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed',String(b.dataset.date===date))
      const entries=slots(date)
      list.replaceChildren(action('Открыть день · '+pretty(date)+'  →',()=>open(date)))
      if(!entries.length) list.append(node('small','На этот день записей нет.'))
      for(const entry of entries){
        const line=node('div','')
        line.dataset.tag=entry.tag
        line.append(node('strong',entry.title),node('small',[hours(entry),entry.room,entry.subgroup].filter(Boolean).join(' · ')))
        list.append(line)
      }
    }
    paint()
  }
  function periods(){
    const page=show('Сессия и практика',month)
    if(group.manager) {
      const tools=node('div','')
      tools.className='month-tools'
      tools.append(action('＋ Сессия',()=>edit('session')),action('＋ Практика',()=>edit('practice')))
      page.append(tools)
    }
    if(!group.periods?.length) page.append(node('p','Периодов пока нет. Их добавляет староста или заместитель.'))
    for(const r of [...(group.periods || [])].sort((a,b)=>a.from.localeCompare(b.from))){
      let target
      if(!group.manager) {
        for(let d=r.from;d<=r.to;d=shiftDate(d,1)){
          if(periodsOn(group,d).includes(r)){
            target=d
            if(d>=today) break
          }
        }
      }
      const button=action('',()=>{if(group.manager) edit(r.type,r);else if(target){date=target;month()}})
      button.disabled=!group.manager && !target
      button.className='holiday-row'
      button.append(node('strong',periodLabel(r)),node('span',pretty(r.from)+' — '+pretty(r.to)),
        node('small',[week.filter((_,i)=>r.days.includes((i+1)%7)).join(', '),hours(r),r.room].filter(Boolean).join(' · ')))
      if(r.note) button.append(node('p',r.note))
      if(!group.manager) button.append(node('small',target?'Открыть '+pretty(target)+' →':'Все даты выпали на выходные'))
      page.append(button)
    }
  }
  function edit(type,old){
    const page=show(type==='session'?'Сессия':'Практика',periods)
    const form=node('form','')
    form.className='period-form'
    form.innerHTML='<label>Название<input name="title" required maxlength="80"></label><div class="day-fields"><label>С<input type="date" name="from" required></label><label>По включительно<input type="date" name="to" required></label></div><strong>Дни недели</strong><div class="period-days"></div><div class="day-fields"><label>Начало · по желанию<input type="time" name="time"></label><label>Конец · по желанию<input type="time" name="endTime"></label></div><label>Место<input name="room" maxlength="100"></label><label>Комментарий<textarea name="note" maxlength="400"></textarea></label><small>Пары и даты экзаменов сохранятся. В выходные группы и каникулы период не показывается.</small>'
    const values=old || {id:crypto.randomUUID(),title:type==='session'?'Сессия':'Практика',from:date,to:shiftDate(date,6),days:[1,2,3,4,5]}
    for(const field of form.elements) field.value=values[field.name] || ''
    const days=new Set(values.days)
    week.forEach((w,i)=>{
      const n=(i+1)%7
      const b=action(w,()=>{if(days.has(n)) days.delete(n);else days.add(n);b.setAttribute('aria-pressed',String(days.has(n)));preview()})
      b.type='button'
      b.setAttribute('aria-pressed',String(days.has(n)))
      form.querySelector('.period-days').append(b)
    })
    const hint=node('div',''),submit=node('button','Сохранить период')
    hint.className='day-preview'
    hint.setAttribute('aria-live','polite')
    submit.className='primary'
    form.append(hint,submit)
    page.append(form)
    const other=(group.periods || []).filter(r=>r.id!==values.id)
    let pending=false
    const read=()=>checkPeriods([...other,{...Object.fromEntries(new FormData(form)),type,id:values.id,days:[...days]}])
    function preview(){
      submit.disabled=true
      try {
        const r=read().at(-1)
        let count=0,skip=0
        const hits=[]
        for(let d=r.from;d<=r.to;d=shiftDate(d,1)){
          if(!days.has(new Date(d).getUTCDay())) continue
          if(blocked(group,{kind:'lesson',date:d})){skip++;continue}
          count++
          const same=[...(byDay.get(d)||[]),...periodsOn({...group,periods:other},d)]
          if(same.some(i=>!r.time || !i.time || !i.endTime || i.time<r.endTime && i.endTime>r.time)) hits.push(pretty(d))
        }
        hint.textContent='Дней занятий · '+count+'   /   Выходных пропущено · '+skip+
          (hits.length?'\nСовпадения в расписании · '+hits.length+' ('+hits.slice(0,3).join(', ')+(hits.length>3?'…':'')+')':'')
        submit.disabled=!count || pending
      }catch(e){hint.textContent=e.message}
    }
    async function commit(list){
      if(pending) return
      pending=true
      submit.disabled=true
      try{await save(list);periods()}catch(e){pending=false;preview();hint.textContent=e.message}
    }
    form.oninput=preview
    form.onsubmit=e=>{e.preventDefault();if(!submit.disabled) commit(read())}
    if(old) page.append(action('Удалить период',()=>{if(confirm('Удалить период «'+old.title+'»? Пары и экзамены сохранятся.')) commit(other)}))
    preview()
  }
  month()
}
