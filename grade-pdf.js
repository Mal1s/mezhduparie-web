import {downloadFile,saveFile} from './save-file.js?v=32'

const encode = value=>new TextEncoder().encode(value)

async function gradePages({group,term,rows}) {
  const canvas=document.createElement('canvas')
  canvas.width=992
  canvas.height=1404
  const context=canvas.getContext('2d')
  const pages=[]
  function initialize(){
    context.fillStyle='#fff'
    context.fillRect(0,0,canvas.width,canvas.height)
    context.fillStyle='#142340'
    context.font='bold 34px sans-serif'
    context.fillText('Ведомость оценок',64,75)
    context.font='24px sans-serif'
    context.fillText(group+' · '+term,64,116,864)
    context.fillText('Страница '+(pages.length+1),64,1350)
  }
  function textLines(text){
    const lines=[]
    let current=''
    for (const word of text.split(/\s+/)) {
      if (current && context.measureText(current+' '+word).width>850) {
        lines.push(current)
        current=word
      } else current+=(current?' ':'')+word
    }
    if (current) lines.push(current)
    return lines
  }
  async function finish(){
    const image=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.91))
    if (!image) throw new Error('PDF image failed')
    pages.push(new Uint8Array(await image.arrayBuffer()))
  }
  initialize()
  let y=176
  for(const row of rows){
    context.font='23px sans-serif'
    const lines=textLines(row.subject+' · '+row.title+' · '+row.person+' · '+row.value)
    if (y+lines.length*30>1270) {
      await finish()
      initialize()
      context.font='23px sans-serif'
      y=176
    }
    for(const line of lines){context.fillText(line,64,y,864);y+=30}
    y+=18
  }
  await finish()
  return pages
}

export async function gradePdfFile(input,onPages) {
  const pages=await gradePages(input)
  onPages?.(pages)
  const parts=[]
  const offsets=[0]
  let length=0
  function push(data){
    const bytes=typeof data==='string'?encode(data):data
    parts.push(bytes)
    length+=bytes.length
  }
  function object(id,...contents){
    offsets[id]=length
    push(id+' 0 obj\n')
    contents.forEach(push)
    push('\nendobj\n')
  }
  push('%PDF-1.4\n')
  object(1,'<< /Type /Catalog /Pages 2 0 R >>')
  object(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>')
  const drawing='q 595 0 0 842 0 0 cm /Sheet Do Q\n'
  for(const [index,image] of pages.entries()){
    const id=3+index*3
    object(id,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Sheet '+(id+1)+' 0 R >> >> /Contents '+(id+2)+' 0 R >>')
    object(id+1,'<< /Type /XObject /Subtype /Image /Width 992 /Height 1404 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+image.length+' >>\nstream\n',image,'\nendstream')
    object(id+2,'<< /Length '+drawing.length+' >>\nstream\n'+drawing+'endstream')
  }
  const xref=length
  push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(offset=>
    String(offset).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
  return new File(parts,'Оценки — '+input.term+'.pdf',{type:'application/pdf'})
}

export function gradePdfControls({action,label,notice,input,isAvailable=()=>true}) {
  const controls=document.createElement('div')
  controls.className='plan-actions'
  let file,pages
  async function save(share) {
    if (!isAvailable()) {
      file=undefined
      pages=undefined
      controls.closest('#content')?.querySelector('.local-export')?.remove()
      button.textContent=label
      shareButton.hidden=true
      notice('Срок хранения оценок истёк.')
      return
    }
    button.disabled=shareButton.disabled=true
    try {
      if (file) {
        if (share) await saveFile(file,'Ведомость оценок',pages)
        else downloadFile(file,pages)
      }
      else {
        button.textContent='Готовим PDF…'
        file=await gradePdfFile(input(),images=>{pages=images})
        button.textContent='Сохранить PDF'
        try {shareButton.hidden=!(navigator.share && navigator.canShare?.({files:[file]}))}
        catch {shareButton.hidden=true}
      }
    } catch (error) {
      if (!file) button.textContent=label
      if (button.isConnected && button.closest('dialog')?.open)
        notice(file?'Не удалось сохранить PDF. Попробуй ещё раз.':'Не удалось сформировать PDF. Попробуй ещё раз.')
    } finally {button.disabled=shareButton.disabled=false}
  }
  const button=action(label,()=>save(false))
  button.setAttribute('aria-live','polite')
  const shareButton=action('Поделиться PDF',()=>save(true))
  shareButton.hidden=true
  controls.append(button,shareButton)
  return controls
}
