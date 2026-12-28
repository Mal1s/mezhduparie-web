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

export function quickAccess({today,reopen,show,action,node,group,items,news,sections,openItem,openNews,openTask,favorites,store,dateLabel,back,query='',customize=false,initialCount=15}) {
  const page=show(customize?'Быстрые действия':'Поиск',back)
  const list=node('div','')
  list.className='quick-results'
  if(customize) {
    const hint=node('small','')
    hint.setAttribute('role','status')
    page.append(hint,list)
    function sync(){
      hint.textContent='На главной · '+favorites.length+' из 3. Сними отметку, чтобы освободить место.'
      for(const b of list.children) {
        const chosen=favorites.includes(b.dataset.key)
        b.setAttribute('aria-pressed',String(chosen))
        b.disabled=!chosen && favorites.length>=3
        b.lastChild.textContent=chosen?'✓':'＋'
      }
    }
    for(const entry of sections) {
      const button=action('',()=>{
        favorites=favorites.includes(entry.id)?favorites.filter(id=>id!==entry.id):[...favorites,entry.id]
        store(favorites)
        sync()
      })
      button.dataset.key=entry.id
      button.append(node('strong',entry.title),node('span',''))
      list.append(button)
    }
    sync()
    return
  }
  const input=node('input','')
  input.type='search'
  input.placeholder='Предмет, аудитория, задача…'
  input.setAttribute('aria-label','Поиск по приложению')
  input.value=query
  const hint=node('small','')
  hint.setAttribute('role','status')
  page.append(input,hint,list)
  const entries=[...sections]
  for(const course of group.subjects || []) entries.push({title:course.title,detail:'Предмет',keywords:course.teacher,open:back=>openItem(course,back,true)})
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
  const search=searchIndex(entries)
  const paint=()=>{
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
