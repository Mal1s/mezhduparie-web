const normalize=value=>value.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/\s+/g,' ').trim()

export function searchIndex(entries) {
  const index=entries.map(item=>({item,title:normalize(item.title),words:normalize([item.title,item.detail,item.keywords].join(' '))}))
  return query=>{
    const term=normalize(query)
    if(!term) return entries.filter(item=>item.section)
    const parts=term.split(' ')
    const first=[],others=[]
    for(const row of index) {
      if(!parts.every(part=>row.words.includes(part))) continue
      const hits=row.title.startsWith(term)?first:others
      hits.push(row.item)
    }
    return first.concat(others)
  }
}

export function quickAccess({today,reopen,show,action,node,group,items,news,sections,openItem,openNews,openTask,openNote,recent=[],clearRecent,favorites,store,dateLabel,back,query='',customize=false,initialCount=15}) {
  const page=show(customize?'Быстрые действия':'Поиск',back)
  const list=node('div','')
  list.className='quick-results'
  if(customize) {
    const chosen=node('section','')
    chosen.className='pinned-actions'
    const hint=node('small','')
    hint.setAttribute('role','status')
    page.append(hint,chosen,node('h3','Доступные действия'),list)
    const buttons=new Map()
    function sync(focus) {
      hint.textContent='На главной · '+favorites.length+' из 3. Стрелки меняют порядок, × убирает кнопку.'
      chosen.replaceChildren()
      for(const [i,id] of favorites.entries()){
        const entry=sections.find(s=>s.id===id)
        const row=node('div','')
        row.append(node('strong',entry.title))
        for(const [icon,description,delta] of [['↑','Выше',-1],['↓','Ниже',1],['×','Убрать',0]]) {
          const button=action(icon,()=>{
            favorites=moveFavorite(favorites,id,delta)
            store(favorites)
            sync(delta?id:null)
            if(!delta) (chosen.querySelector('button:enabled') || buttons.get(id))?.focus({preventScroll:true})
          })
          button.setAttribute('aria-label',description+' · '+entry.title)
          button.disabled=delta!==0 && !favorites[i+delta]
          row.append(button)
        }
        chosen.append(row)
        if(focus===id) row.querySelector('button:not(:disabled)')?.focus({preventScroll:true})
      }
      if(!favorites.length) chosen.append(node('p','Выбери до трёх действий ниже. Они появятся над расписанием.'))
      for(const [id,b] of buttons) {
        b.hidden=favorites.includes(id)
        b.disabled=favorites.length>=3
      }
    }
    for(const entry of sections) {
      const button=action('',()=>{
        if(favorites.length>=3 || favorites.includes(entry.id)) return
        favorites=[...favorites,entry.id]
        store(favorites)
        sync(entry.id)
        page.scrollTop=0
      })
      buttons.set(entry.id,button)
      button.append(node('strong',entry.title),node('span','＋'))
      list.append(button)
    }
    sync()
    return
  }
  const input=node('input','')
  input.type='search'
  input.placeholder='Предмет, кабинет, настройка…'
  input.setAttribute('aria-label','Поиск по приложению')
  input.value=query
  const hint=node('small','')
  hint.setAttribute('role','status')
  const history=node('div','')
  history.className='access-history'
  if(recent.length) {
    const header=node('div','')
    header.append(node('strong','Недавние разделы'),action('Очистить',()=>{clearRecent();history.replaceChildren()}))
    history.append(header)
    for(const entry of recent) history.append(action(entry.title,()=>entry.open(()=>reopen('',initialCount))))
  }
  page.append(input,history,hint,list)
  const entries=[...sections]
  for(const course of group.modules?.grades===false?[]:group.subjects || []) entries.push({title:course.title,detail:'Предмет',keywords:course.teacher,open:back=>openItem(course,back,true)})
  const sorted=items.slice().sort((a,b)=>{
    const pastA=a.date<today,pastB=b.date<today
    if(pastA!==pastB) return pastA?1:-1
    const order=(a.date+a.time).localeCompare(b.date+b.time)
    return pastA?-order:order
  })
  for(const item of sorted) entries.push({title:item.title,detail:[item.cancelled?'Отмена':'',item.date===today?'Сегодня':dateLabel(item.date),item.time,item.room,item.teacher].filter(Boolean).join(' · '),
    keywords:[item.date,dateLabel(item.date),item.description,item.subgroup].join(' '),open:back=>openItem(item,back)})
  for(const item of news) entries.push({title:item.title,detail:[item.type==='homework'?'ДЗ':'Объявление',item.lessonTitle,item.text?.slice(0,72)].filter(Boolean).join(' · '),
    keywords:item.text,open:back=>openNews(item,back)})
  for(const task of group.personal.tasks) entries.push({title:task.title,detail:'Личная задача · '+(task.done?'Выполнено':'В работе'),keywords:task.note,open:back=>openTask(task,back)})
  for(const n of group.personal.notes || []) entries.push({title:n.subject,detail:'Личная заметка · '+n.note.slice(0,68),keywords:n.note,open:back=>openNote(n.subject,back)})
  const search=searchIndex(entries)
  const paint=()=>{
    history.hidden=!!input.value.trim()
    const result=search(input.value)
    list.replaceChildren()
    hint.textContent=!input.value.trim()?'Разделы и действия':result.length?'Найдено · '+result.length:'Совпадений нет. Попробуй другое слово.'
    let cursor=0
    function more() {
      const start=cursor
      for(const entry of result.slice(start,start+(start?15:initialCount))) {
        const button=action('',()=>{
          const scroll=page.scrollTop
          const text=input.value
          entry.open(()=>{reopen(text,cursor);page.scrollTop=scroll})
        })
        const words=node('span','')
        words.append(node('strong',entry.title))
        if(entry.detail) words.append(node('small',entry.detail))
        button.append(words,node('span','›'))
        list.append(button)
        cursor++
      }
      if(cursor<result.length) {
        const next=action('Показать ещё',()=>{next.remove();more()})
        list.append(next)
      }
    }
    more()
  }
  input.oninput=paint
  input.onkeydown=e=>{if(e.key==='Enter' && !e.isComposing) list.firstElementChild?.click()}
  paint()
  if(!query) input.focus({preventScroll:true})
}

export function moveFavorite(ids,id,delta) {
  const pos=ids.indexOf(id)
  if(pos<0) return ids
  if(delta===0) return ids.filter(key=>key!==id)
  const target=pos+delta
  if(![-1,1].includes(delta) || !ids[target]) return ids
  const result=ids.slice()
  result[pos]=ids[target]
  result[target]=id
  return result
}
