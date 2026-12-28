import {countdown,checkCalendar,spanDays,shiftDate,applies,nextDate} from './holidays.js'

const templates=[
  ['Новый год','01-01',true],['День влюблённых','02-14'],['День защитника Отечества','02-23'],
  ['Международный женский день','03-08'],['День труда','05-01'],['День Победы','05-09'],
  ['День знаний','09-01'],['День независимости'],['Национальный праздник'],
  ['Рождество · 25 декабря','12-25'],['Рождество · 7 января','01-07'],['Пасха · православная'],['Пасха · западная'],
  ['Троица'],['Страстная пятница'],['Ураза-байрам'],['Курбан-байрам'],['Песах'],['Рош ха-Шана'],
  ['Йом-Кипур'],['Ханука'],['Дивали'],['Холи'],['Весак'],['Навруз'],['Лунный Новый год'],['День рождения Гуру Нанака']
]
export function initialCalendar(today) {
  return templates.slice(0,4).concat([templates[5]]).map(([title,day,off],i)=>({
    id:'preset-'+day,title,from:today.slice(0,4)+'-'+day,to:today.slice(0,4)+'-'+day,
    enabled:i<2,off:!!off,annual:true,note:'',vacation:false,lead:0
  }))
}
const pretty=d=>d.split('-').reverse().join('.')
const period=r=>r.annual?pretty(r.from).slice(0,5)+' · каждый год':pretty(r.from)+(r.to===r.from?'':' — '+pretty(r.to))
const total=r=>spanDays(r.from,r.to)
const summary=r=>r.off?'Без пар · '+total(r)+' дн.':'По расписанию'
export function calendarPanel({show,node,action,back,owner,today,items,read,save,notice}) {
  const title='Праздники и каникулы'
  function home(){
    const page=show(title,back)
    const list=read()
    if(owner) {
      const tools=node('div','')
      tools.className='work-grid'
      const add=action('＋ Праздник',()=>edit())
      add.className='primary'
      tools.append(add,action('＋ Каникулы',()=>edit(null,true)))
      page.append(tools)
    }
    const active=list.filter(r=>r.enabled && nextDate(r,today)).sort((a,b)=>nextDate(a,today).localeCompare(nextDate(b,today)))
    page.append(node('small',owner?'Выбери дату, чтобы изменить режим учёбы, описание или напоминание.':'Режим занятий выбирает староста группы.'))
    function row(r) {
      const card=owner?action('',()=>edit(r,r.vacation)):node('article','')
      card.className='holiday-row'
      card.dataset.state=!r.enabled?'disabled':r.off?'rest':'study'
      card.append(node('small',period(r)),node('strong',r.title),node('span',r.enabled?summary(r):'Выключено'))
      const date=r.enabled && nextDate(r,today)
      if(date) {
        card.firstChild.textContent+=' · '+countdown({...r,date},today)
        decorateHoliday(card,r)
      }
      if(r.note) card.append(node('p',r.note))
      if(r.enabled && r.lead) card.append(node('small','Напоминание за '+r.lead+' дн.'))
      return card
    }
    const stack=node('div','')
    stack.className='holiday-stack'
    if(!active.length) stack.append(node('p','Ближайших праздников и каникул пока нет.'))
    for(const entry of active) stack.append(row(entry))
    page.append(stack)
    if(owner) {
      const disabled=list.filter(r=>!r.enabled)
      if(disabled.length) page.append(node('h3','Выключены · '+disabled.length))
      for(const entry of disabled) page.append(row(entry))
      const catalog=node('details','')
      catalog.className='holiday-catalog'
      catalog.append(node('summary','Праздники стран и религий'),node('small','Для переходящих праздников, в том числе Пасхи, укажи дату по календарю своей общины и страны на конкретный год. Можно добавить любой свой праздник.'))
      for(const [name,day,off] of templates) {
        if(day && list.some(r=>r.id==='preset-'+day)) continue
        catalog.append(action(name,()=>edit(null,false,{name,day,off})))
      }
      page.append(catalog)
    }
    const past=list.filter(r=>r.enabled && !nextDate(r,today))
    if(past.length) {
      const archive=node('details','')
      archive.className='holiday-catalog'
      archive.append(node('summary','Прошедшие · '+past.length))
      for(const r of past) archive.append(row(r))
      page.append(archive)
    }
  }
  function edit(original,vacation=false,template={}) {
    const page=show(vacation?'Каникулы':'Праздник',home)
    const form=node('form','')
    form.className='holiday-form'
    form.innerHTML='<label>Название<input name="title" maxlength="80" required></label><label class="home-switch"><input type="checkbox" name="enabled">Показывать группе</label><label>Начало<input name="from" type="date" min="2000-01-01" max="2099-12-31" required></label><label>Окончание включительно<input type="date" name="to" min="2000-01-01" max="2099-12-31" required></label><label class="home-switch"><input name="off" type="checkbox">Освободить от пар</label><label class="home-switch"><input name="annual" type="checkbox">Повторять каждый год</label><output class="holiday-preview" aria-live="polite"></output><label>Описание старосты<textarea name="note" rows="3" maxlength="400" placeholder="Например, когда возвращаемся к занятиям"></textarea></label><label>Напомнить в Telegram<select name="lead"><option value="0">Без напоминания</option><option value="1">За день</option><option value="3">За 3 дня</option><option value="7">За неделю</option></select></label><small>В 18:00 по времени группы подписчикам напоминаний. Для длительного отдыха также в последний день.</small><button class="primary">Сохранить</button>'
    const f=form.elements
    const from=original?.annual?nextDate(original,today) || original.from:original?.from || (template.day?(Number(today.slice(0,4))+(template.day<today.slice(5)?1:0))+'-'+template.day:template.name?'':today)
    f.title.value=original?.title || template.name || (vacation?'Каникулы':'')
    f.enabled.checked=original?.enabled ?? true
    f.from.value=from
    f.to.value=original?.annual?from:original?.to || (vacation?shiftDate(from,6):from)
    f.off.checked=vacation || !!(original?.off ?? template.off)
    f.off.disabled=vacation
    f.off.closest('label').hidden=vacation
    f.annual.checked=original?.annual ?? !!template.day
    f.note.value=original?.note || ''
    f.lead.value=String(original?.lead || 0)
    const id=original?.id || (template.day?'preset-'+template.day:crypto.randomUUID())
    const value=()=>({id,vacation,title:f.title.value,note:f.note.value,from:f.from.value,to:f.to.value,
      off:f.off.checked,annual:!f.annual.disabled && f.annual.checked,enabled:f.enabled.checked,lead:Number(f.lead.value)})
    let prev=from
    f.from.onchange=()=>{
      if(!f.to.value || f.to.value===prev || f.to.value<f.from.value) f.to.value=f.from.value
      prev=f.from.value
      preview()
    }
    const output=form.querySelector('output')
    function preview() {
      f.annual.disabled=vacation || f.from.value!==f.to.value
      f.annual.closest('label').hidden=f.annual.disabled
      const r=value()
      if(!r.from || !r.to || r.to<r.from) {output.textContent='Выбери начало и окончание периода.';return}
      const count=items.filter(i=>i.kind==='lesson' && !i.cancelled && applies(r,i.date)).length
      output.textContent=!r.enabled?'Запись выключена. Расписание не изменится.':r.off?
        'Дней отдыха · '+total(r)+'\nСкрытых пар · '+count+'. События и сроки сдачи останутся.':
        'Учимся по обычному расписанию. Выходные остаются свободными, если на них нет пар.'
    }
    form.oninput=preview
    preview()
    async function commit(remove=false) {
      try {
        const next=read().filter(r=>r.id!==id)
        if(!remove) next.push(value())
        if(!remove && original?.annual && f.annual.checked && !f.annual.disabled && original.from.slice(5)===f.from.value.slice(5)) {
          next.at(-1).from=original.from
          next.at(-1).to=original.to
        }
        const checked=checkCalendar(next)
        const changes=items.filter(i=>i.kind==='lesson' && !i.cancelled && read().some(r=>r.off && applies(r,i.date))!==checked.some(r=>r.off && applies(r,i.date)))
        if(changes.length && !confirm('Изменится доступность пар: '+changes.length+'. Данные сохранятся. Открытые опросы на дни отдыха закроются. Продолжить?')) return
        const buttons=page.querySelectorAll('button')
        buttons.forEach(b=>b.disabled=true)
        try {await save(checked)} finally {buttons.forEach(b=>b.disabled=false)}
        if(form.isConnected && form.closest('dialog')?.open) home()
      } catch(error) {notice(error.message)}
    }
    form.onsubmit=e=>{e.preventDefault();commit()}
    page.append(form)
    if(original) page.append(action('Удалить запись',()=>{if(confirm('Удалить «'+original.title+'»?')) commit(true)}))
  }
  home()
}

export function decorateHoliday(card,r) {
  const symbol=r.vacation?'<path d="M5 46h54M9 39l15-22 11 15 7-10 14 17M21 22l4 4 4-3"/><circle cx="45" cy="12" r="6"/>':
    r.from.slice(5)==='01-01'?'<path d="M32 6L18 24h7L12 40h40L39 24h7ZM32 40v10M11 8v8m-4-4h8m38 4v8m-4-4h8"/>':
    r.from.slice(5)==='02-14'?'<path d="M32 49L11 29C-3 10 21 1 32 17C43 1 67 10 53 29Z"/>':
    '<path d="M32 5q2 21 22 22-20 1-22 22-2-21-22-22Q30 26 32 5ZM11 5v10M6 10h10m37 28v12m-6-6h12"/>'
  const art=document.createElement('span')
  art.className='holiday-art'
  art.setAttribute('aria-hidden','true')
  art.innerHTML='<svg viewBox="0 0 64 56" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">'+symbol+'</svg>'
  card.append(art)
}
