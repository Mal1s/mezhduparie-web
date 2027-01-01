const pdfBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/'
const ocrBase='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/'

async function createReader(progress){
  let expired=false,timer
  try{
    const pending=loadReader(progress).then(async reader=>{
      if(!expired)return reader
      await reader.terminate()
    })
    return await Promise.race([pending,new Promise((_,reject)=>{
      timer=setTimeout(()=>{
        expired=true
        reject(new RangeError('Не удалось загрузить распознавание за минуту. Проверь интернет, повтори попытку или вставь текст вручную.'))
      },60000)
    })])
  }finally{clearTimeout(timer)}
}
async function loadReader(progress) {
  const {default:Tesseract}=await import(ocrBase+'tesseract.esm.min.js')
  return Tesseract.createWorker('rus+eng',1,{
    workerPath:ocrBase+'worker.min.js',
    corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',
    langPath:'https://tessdata.projectnaptha.com/4.0.0',
    logger:entry=>{
      if(entry.status==='loading language traineddata')progress('Загружаем языки · '+Math.round(entry.progress*100)+'%')
      if (entry.status==='recognizing text') progress('Распознаём текст · '+Math.round(entry.progress*100)+'%')
    }
  })
}

export function hasClock(text) {
  return /[0-2ОоOo]?[\dОоOo]\s*[:：.]\s*[0-5ОоOo][\dОоOo](?![.\d])/.test(text)
}
export function pdfLines(content) {
  const tokens=content.items.filter(t=>t.str?.trim() && t.transform)
    .sort((a,b)=>b.transform[5]-a.transform[5] || a.transform[4]-b.transform[4])
  const rows=[]
  let current
  for (const token of tokens) {
    const [, , , , left,top]=token.transform
    if (!current || Math.abs(current.top-top)>3) {
      current={top,parts:[],right:left,tokens:[]}
      rows.push(current)
    }
    current.tokens.push(token)
  }
  for (const row of rows) {
    current=row
    for (const token of row.tokens.sort((a,b)=>a.transform[4]-b.transform[4])) {
      const left=token.transform[4]
      const gap=left-current.right
      current.parts.push(current.parts.length && gap>18 ? '\t' : current.parts.length ? ' ' : '', token.str.trim())
      current.right=left+token.width
    }
  }
  // A wrapped cell can straddle the baseline of its time, especially in centred tables.
  const output=[]
  let header,block=[]
  const middle=t=>t.transform[4]+(t.width || 0)/2
  function flush(){
    if(!block.length)return
    const times=block.filter(r=>hasClock(r.cells[header.time].join(' ')))
    if(!times.length)throw new RangeError('Не видно времени пар. Выдели заголовки групп и строки со временем.')
    const result=new Map(times.map(t=>[t,header.keys.map(()=>[])]))
    for(const row of block){
      const closest=times.reduce((a,b)=>Math.abs(a.top-row.top)<=Math.abs(b.top-row.top)?a:b)
      if(row!==closest && row.cells[header.time].length)
        throw new RangeError('Строка без понятного времени. Проверь подписи на полях или обрежь фото до таблицы.')
      const target=result.get(closest)
      row.cells.forEach((parts,i)=>target[i].push(...parts))
    }
    for(const cells of result.values())output.push(cells.map(c=>c.join(' ')).join('\t'))
    block=[]
  }
  for(const row of rows){
    const labels=row.tokens.map(t=>t.str.trim())
    const time=labels.findIndex(k=>/^(время|начало|пара)$/iu.test(k))
    if(time>=0 && time<=1 && labels.length>=time+3 && labels.slice(time+1).every(k=>groupCode.test(k))){
      flush()
      header={time,keys:labels,centres:row.tokens.map(middle)}
      output.push(labels.join('\t'))
      continue
    }
    const line=labels.join(' ')
    if(header && /^(?:время|дата|день|начало)$/iu.test(labels[0]))
      throw new RangeError('Не удалось сверить заголовки второй таблицы. Загрузи её отдельно.')
    if(!header || dayHeading.test(line) || /^(?:замен[аы]|изменения|расписание)(?:\s|$)/iu.test(line)){
      flush()
      output.push(header?line:row.parts.join(''))
      continue
    }
    const cells=header.keys.map(()=>[])
    for(const token of row.tokens){
      const x=middle(token)
      const index=header.centres.findIndex((c,i,all)=>i===all.length-1 || x<(c+all[i+1])/2)
      cells[index].push(token.str.trim())
    }
    block.push({top:row.top,cells})
  }
  flush()
  return output.join('\n')
}

const groupCode=/^(?:группа\s+)?[а-яёa-z]{1,10}[-–— ]?\d{1,4}[а-яёa-z]?$/iu
const dayHeading=/^(?:понедельник|вторник|среда|четверг|пятница|суббота|воскресенье|числитель|знаменатель|пн|вт|ср|чт|пт|сб|вс|\d{1,2}\.\d{1,2}\.\d{4})[.:]?$/iu
export function groupKey(name){
  return name.trim().replace(/^группа\s+/iu,'').toUpperCase().replace(/[\s–—-]/g,'')
}

export function ocrTable(data) {
  const tokens=[]
  for(const block of data.blocks || []) for(const para of block.paragraphs || [])
    for(const line of para.lines || []) for(const word of line.words || []) {
      const {x0,y0,x1,y1}=word.bbox
      tokens.push({str:word.text,width:x1-x0,transform:[0,0,0,0,x0,-(y0+y1)/8]})
    }
  if(!tokens.some(t=>/^(время|начало|пара)$/iu.test(t.str))) return data.text
  const grid=pdfLines({items:tokens})
  if(!/^(?:[^\n\t]+\t)?(?:время|начало|пара)\t[^\n]+\t/imu.test(grid)) return data.text
  if(!hasClock(grid))throw new RangeError('Проверь время пар на фото.')
  return grid
}
async function recognizeTable(reader,image) {
  const result=await reader.recognize(image,{},{text:true,blocks:true})
  return ocrTable(result.data)
}

async function extractPdf(file,progress) {
  const pdfjs=await import(pdfBase+'pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc=pdfBase+'pdf.worker.mjs'
  const task=pdfjs.getDocument({data:new Uint8Array(await file.arrayBuffer()),isEvalSupported:false})
  let reader
  try {
    const doc=await task.promise
    if (doc.numPages>8) throw new RangeError('Выбери PDF до 8 страниц или выдели нужные страницы отдельно.')
    let scanned=0
    const pages=[]
    for(let i=1;i<=doc.numPages;i++){
      progress('Читаем страницу '+i+' из '+doc.numPages)
      const page=await doc.getPage(i)
      const text=pdfLines(await page.getTextContent())
      if (hasClock(text)) {
        pages.push(text)
        continue
      }
      if (++scanned>3) throw new RangeError('Для сканов выбери PDF до 3 страниц или загрузи одну страницу как фото.')
      reader ??= await createReader(progress)
      const base=page.getViewport({scale:1})
      const viewport=page.getViewport({scale:Math.min(2,1800/Math.max(base.width,base.height))})
      const canvas=document.createElement('canvas')
      canvas.width=Math.ceil(viewport.width)
      canvas.height=Math.ceil(viewport.height)
      await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise
      pages.push(await recognizeTable(reader,straighten(canvas)))
    }
    return pages.join('\n\n')
  } finally {
    try { if(reader) await reader.terminate() }
    finally {await task.destroy()}
  }
}

async function extractSheet(file) {
  const {read,utils}=await import('https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs')
  const book=read(await file.arrayBuffer(),{sheetRows:250,sheets:0})
  const sheet=book.Sheets[book.SheetNames[0]]
  if (!sheet) return ''
  return utils.sheet_to_json(sheet,{header:1,raw:false,defval:''}).map(row=>row.map(cell=>
    String(cell).replace(/[\r\n\t]+/g,' ').trim()).join('\t')).join('\n')
}

export async function extractFile(file,progress) {
  if (file.size>10*1024*1024) throw new RangeError('Выбери файл размером до 10 МБ.')
  const ext=file.name.toLowerCase().split('.').at(-1)
  if (['csv','tsv','txt'].includes(ext)) return file.text()
  if (ext==='pdf') return extractPdf(file,progress)
  if (ext==='xlsx') return extractSheet(file)
  if (!['png','jpg','jpeg','webp'].includes(ext)) throw new RangeError('Подойдут PDF, PNG, JPG, WEBP, XLSX, CSV или текст.')
  progress('Загружаем распознавание фото')
  const reader=await createReader(progress)
  try {
    const image=await createImageBitmap(file)
    const scale=Math.min(2,2200/Math.max(image.width,image.height))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(image.width*scale))
    canvas.height=Math.max(1,Math.round(image.height*scale))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.filter='grayscale(1) contrast(1.45)'
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    image.close()
    const result=await recognizeTable(reader,straighten(canvas))
    if (hasClock(result)) return result
    progress('Пробуем распознать исходное фото')
    return await recognizeTable(reader,file)
  } finally {
    await reader.terminate()
  }
}

export function splitGroups(text) {
  const lines=text.split(/\r?\n/)
  const group=groupCode
  for(const sep of [/\t/,/;/,/,/,/\s{2,}/]){
    const table=lines.map(line=>line.split(sep).map(x=>x.trim()))
    const vertical=table.findIndex(row=>row.some(v=>/^группа$/i.test(v)) && row.some(v=>/^(предмет|дисциплина|название)$/i.test(v)))
    if(vertical>=0) {
      const header=table[vertical],col=header.findIndex(v=>/^группа$/i.test(v))
      const groups=new Map()
      for(const row of table.slice(vertical+1)) {
        if(!row.some(Boolean) || row.join('|')===header.join('|')) continue
        if(!row[col] || row.length!==header.length) throw new RangeError('В таблице есть строка без группы или со смещёнными колонками. Проверь исходный текст.')
        if(!groups.has(row[col])) groups.set(row[col],[header.join('\t')])
        groups.get(row[col]).push(row.join('\t'))
      }
      return Array.from(groups,([name,list])=>({name,text:list.join('\n')}))
    }
    const head=table.findIndex(row=>row.length>=3 && /время|начало|пара|дата|день/iu.test(row[0]) && row.filter(x=>group.test(x)).length>=2)
    if(head<0) continue
    const keys=table[head],start=keys.findIndex(x=>group.test(x))
    if(start<1 || !keys.slice(start).every(x=>group.test(x))) continue
    if(new Set(keys.map(groupKey)).size!==keys.length)throw new RangeError('Повторяются названия групп. Оставь только одну колонку группы и время.')
    const body=[]
    let day=''
    const context=table.slice(0,head).map(r=>r.join(' ').trim()).filter(s=>dayHeading.test(s) || /^(?:замен[аы]|изменения|расписание)(?:\s|$)/iu.test(s))
    for(const r of table.slice(head+1)) {
      if(!r.some(Boolean) || r.join('|')===keys.join('|')) continue
      if(r.filter(Boolean).length===1 && /^(?:замен[аы]|изменения|расписание)(?:\s|$)/iu.test(r[0])){
        body.push([...Array(start).fill(''),...keys.slice(start).map(()=>r[0])])
        continue
      }
      if(r.filter(Boolean).length===1 && dayHeading.test(r[0])) {
        body.push([...Array(start).fill(''),...keys.slice(start).map(()=>r[0])])
        day=''
        continue
      }
      if(start>1 && /день|дата/i.test(keys[0])) {day=r[0] || day;r[0]=day}
      body.push(r)
    }
    if(!body.length || body.some(r=>r.length!==keys.length)) continue
    if(body.some(r=>r.slice(start).filter(x=>group.test(x)).length>=2 && /^(время|дата|день|пара)$/iu.test(r[0])))
      throw new RangeError('На другой странице изменился порядок групп. Загрузи страницы отдельно.')
    return keys.slice(start).map((name,i)=>({name,text:[...context,...body.filter(r=>r[start+i] && !/^[-–—]+$/.test(r[start+i])).map(r=>[...r.slice(0,start),r[start+i]].join(' ').trim())].join('\n')}))
  }
  if(lines.some(line=>/^(?:время|дата|день|начало|пара)\s/iu.test(line.trim()) && line.split(/\s+/).filter(x=>group.test(x)).length>=2 && !/[;,\t]/.test(line)))
    throw new RangeError('Границы групп не видны. Загрузи более чёткое фото или оставь время и свою колонку.')
  const headers=[]
  lines.forEach((s,i)=>{if(/^группа\s+[^:]{1,24}:?$/iu.test(s.trim())) headers.push({name:s.trim(),i})})
  return headers.length<2?[]:headers.map(({name,i},n)=>({name,text:lines.slice(i+1,headers[n+1]?.i).join('\n')}))
}

// Horizontal ink projection on a small copy. Preserve the full image when uncertain.
export function straighten(canvas){
  const small=document.createElement('canvas')
  const k=Math.min(1,760/Math.max(canvas.width,canvas.height))
  const w=small.width=Math.max(1,Math.round(canvas.width*k)),h=small.height=Math.max(1,Math.round(canvas.height*k))
  const ctx=small.getContext('2d')
  ctx.drawImage(canvas,0,0,w,h)
  const pixels=ctx.getImageData(0,0,w,h).data
  const xs=[],ys=[]
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const p=(y*w+x)*4
    if(pixels[p]+pixels[p+1]+pixels[p+2]<410){xs.push(x);ys.push(y)}
  }
  if(xs.length<100 || xs.length>w*h*.28) return canvas
  let best=0,base=0,angle=0
  for(let step=-24;step<=24;step++){
    const bins=new Uint32Array(h+w+2),s=Math.tan(step*Math.PI/720)
    let score=0
    for(let i=0;i<xs.length;i++) score+=bins[Math.round(ys[i]+(xs[i]-w/2)*s+w/2)]++
    if(!step) base=score
    if(score>best){best=score;angle=step*Math.PI/720}
  }
  if(best<base*1.12) angle=0
  const c=Math.cos(angle),s=Math.sin(angle)
  let l=Infinity,r=-Infinity,t=Infinity,b=-Infinity
  for(let i=0;i<xs.length;i++){
    const x=(xs[i]*c-ys[i]*s)/k,y=(xs[i]*s+ys[i]*c)/k
    l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);b=Math.max(b,y)
  }
  const out=document.createElement('canvas')
  out.width=Math.ceil(r-l)+64;out.height=Math.ceil(b-t)+64
  const dst=out.getContext('2d')
  dst.fillStyle='white';dst.fillRect(0,0,out.width,out.height)
  dst.translate(32-l,32-t);dst.rotate(angle);dst.drawImage(canvas,0,0)
  return out
}
