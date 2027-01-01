export async function saveFile(file,title,pages) {
  const files=[file]
  try {
    if (navigator.share && navigator.canShare?.({files})) {
      await navigator.share({files,title})
      return
    }
  } catch (error) {
    if (error.name==='AbortError') return
  }
  downloadFile(file,pages)
}

export function downloadFile(file,pages) {
  let failed=false
  try{
    const url=URL.createObjectURL(file)
    const link=document.createElement('a')
    link.download=file.name
    link.href=url
    document.body.append(link)
    try {link.click()}
    finally {
      link.remove()
      setTimeout(()=>URL.revokeObjectURL(url),30_000)
    }
  }catch{failed=true}
  // Embedded browsers sometimes ignore blob downloads without reporting an error.
  if(!failed && !window.Telegram?.WebApp?.initData && !document.querySelector('.demo-board'))return
  const content=document.querySelector('#modal[open] #content')
  if(!content){
    if(failed)throw new Error('Download unavailable')
    return
  }
  content.querySelector('.local-export')?.remove()
  const box=document.createElement('details')
  box.className='local-export'
  const title=document.createElement('summary')
  title.textContent=pages?'PDF не скачался? Открыть страницы':'CSV не скачался? Скопировать таблицу'
  box.append(title)
  const anchor=document.activeElement
  const target=content.contains(anchor)?anchor.closest('.plan-actions')||anchor:null
  if(target && target!==content)target.after(box)
  else content.prepend(box)
  const note=document.createElement('p')
  box.append(note)
  box.ontoggle=async()=>{
    if(!box.open || !box.isConnected)return
    box.ontoggle=null
    if(pages){
      note.textContent='Удерживай страницу, чтобы сохранить изображение, или сделай снимок экрана.'
      const zoom=document.createElement('button')
      zoom.type='button'
      zoom.textContent='Увеличить страницы'
      zoom.setAttribute('aria-pressed','false')
      const viewer=document.createElement('div')
      viewer.className='local-pages'
      zoom.onclick=()=>{
        const enlarged=viewer.classList.toggle('enlarged')
        zoom.setAttribute('aria-pressed',String(enlarged))
        zoom.textContent=enlarged?'По ширине экрана':'Увеличить страницы'
      }
      box.append(zoom,viewer)
      for(const [index,bytes] of pages.entries()){
        const img=document.createElement('img')
        img.alt='Ведомость · страница '+(index+1)
        img.loading='lazy'
        const reader=new FileReader()
        reader.onload=()=>{if(box.isConnected)img.src=reader.result}
        reader.readAsDataURL(new Blob([bytes],{type:'image/jpeg'}))
        viewer.append(img)
      }
    }else{
      try{
        const text=await file.text()
        if(!box.isConnected)return
        note.textContent='Скопируй данные и вставь их в таблицу. Разделитель — точка с запятой.'
        const field=document.createElement('textarea')
        field.readOnly=true
        field.rows=5
        field.setAttribute('aria-label','Данные CSV')
        field.value=text
        const copy=document.createElement('button')
        copy.type='button'
        copy.textContent='Скопировать CSV'
        copy.onclick=async()=>{
          try{await navigator.clipboard.writeText(text);copy.textContent='Скопировано'}
          catch{field.focus();field.select();note.textContent='Текст выделен. Выбери «Копировать» в меню устройства.'}
        }
        box.append(field,copy)
      }catch{note.textContent='Не удалось прочитать файл. Сформируй его ещё раз.'}
    }
  }
  if(failed)box.open=true
  title.scrollIntoView({block:'nearest'})
}
