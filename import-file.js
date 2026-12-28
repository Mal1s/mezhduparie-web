const pdfBase='https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/'
const ocrBase='https://cdn.jsdelivr.net/npm/tesseract.js@6.0.1/dist/'

async function createReader(progress) {
  const {default:Tesseract}=await import(ocrBase+'tesseract.esm.min.js')
  return Tesseract.createWorker('rus+eng',1,{
    workerPath:ocrBase+'worker.min.js',
    corePath:'https://cdn.jsdelivr.net/npm/tesseract.js-core@6.0.0',
    langPath:'https://tessdata.projectnaptha.com/4.0.0',
    logger:entry=>{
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
  return rows.map(row=>row.parts.join('')).join('\n')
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
      pages.push((await reader.recognize(canvas)).data.text)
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
  return utils.sheet_to_json(sheet,{header:1,raw:false,defval:''}).map(row=>row.join('\t')).join('\n')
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
    const result=(await reader.recognize(canvas)).data.text
    if (hasClock(result)) return result
    progress('Пробуем распознать исходное фото')
    return (await reader.recognize(file)).data.text
  } finally {
    await reader.terminate()
  }
}
