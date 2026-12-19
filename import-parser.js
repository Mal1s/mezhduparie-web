const clock = '\\b(?:[01]?\\d|2[0-3])[:.][0-5]\\d\\b'
const dateToken = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})\b/
const normalizeTime = value=>value ? value.replace('.',':').padStart(5,'0') : ''
const cells = line=>line.split(/[\t;,|]/).map(value=>value.trim().replace(/^"|"$/g,''))
const names = {
  title:/^(предмет|дисциплина|название|subject)$/,
  date:/^(дата|date)$/,
  time:/^(начало|время начала|start)$/,
  endTime:/^(окончание|конец|время окончания|end)$/,
  room:/^(аудитория|кабинет|ауд\.?|room)$/
}

function explicitDate(line) {
  const match=line.match(dateToken)
  if (!match) return ''
  const date=match[0]
  if (!date.includes('.')) return date
  const [day,month,year]=date.split('.')
  return [year,month.padStart(2,'0'),day.padStart(2,'0')].join('-')
}

export function parseSchedule(text,fallbackDate) {
  const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  const rows=[]
  let date=fallbackDate
  let header
  for (const source of lines) {
    const values=cells(source)
    if (header) {
      const get=key=>values[header[key]] || ''
      const title=get('title').slice(0,80)
      const time=get('time')
      if (title && time) rows.push({date:explicitDate(get('date')) || fallbackDate,
        time:normalizeTime(time),endTime:normalizeTime(get('endTime')),title,room:get('room').slice(0,100),source})
      continue
    }
    const columns=Object.fromEntries(Object.entries(names).map(([key,pattern])=>
      [key,values.findIndex(value=>pattern.test(value.toLowerCase()))]))
    if (columns.title>=0 && columns.time>=0) {
      header=columns
      continue
    }
    const foundDate=explicitDate(source)
    if (foundDate) date=foundDate
    const withoutDate=source.replace(dateToken,'').replace(/"([^"]*)"/g,'$1').trim()
    const matches=[...withoutDate.matchAll(new RegExp(clock,'g'))]
    const cancellation=/\b(?:cancelled|canceled)\b|(?:^|[^а-яё])отмен(?:а|ено|ена|ены|яется)(?:$|[^а-яё])/i.test(source)
    if (!matches.length) {
      if (cancellation) rows.push({date,time:'',endTime:'',title:'',room:'',source,cancellation})
      continue
    }
    const first=matches[0]
    const second=matches[1]
    const hasEnd=second && /^[\s|;,\-–—−]+$/.test(withoutDate.slice(first.index+first[0].length,second.index))
    const last=hasEnd ? second : first
    const rest=withoutDate.slice(last.index+last[0].length).replace(/^[\s|;,]+/,'').trim()
    const roomMatch=rest.match(/(?:^|\s)(?:аудитория|ауд\.?|каб\.?|кабинет|room)\s+.+$/i)
    const parts=rest.split(/\t+|\s*[;,|]\s*/)
    const title=(roomMatch ? rest.slice(0,roomMatch.index) : parts[0]).trim().slice(0,80)
    const room=(roomMatch ? roomMatch[0].trim() : parts[1] || '').slice(0,100)
    rows.push({date,time:normalizeTime(first[0]),endTime:hasEnd?normalizeTime(second[0]):'',title,room,source,
      ...(cancellation ? {cancellation} : {})})
  }
  return rows
}

export function suggestOriginal(row,lessons) {
  const day=lessons.filter(item=>item.date===row.date && !item.cancelled)
  const exact=day.filter(item=>row.time && item.time===row.time)
  if(exact.length===1) return exact[0].id
  const name=row.title.trim().toLocaleLowerCase('ru')
  const named=(exact.length?exact:day).filter(item=>name && item.title.trim().toLocaleLowerCase('ru')===name)
  return named.length===1 ? named[0].id : ''
}
