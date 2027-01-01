const clock = '\\b(?:[01]?\\d|2[0-3])[:.][0-5]\\d\\b'
const dateToken = /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{4})\b/
const normalizeTime = value=>value ? value.replace('.',':').padStart(5,'0') : ''
const cells = line=>line.split(/[\t;,|]/).map(value=>value.trim().replace(/^"|"$/g,''))
const names = {
  title:/^(предмет|дисциплина|название|subject)$/,
  date:/^(дата|date)$/,
  teacher:/^(преподаватель|фио преподавателя|преп\.?|teacher)$/,
  time:/^(время|начало|время начала|start)$/,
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

const weekdays=['понедельник','вторник','среда','четверг','пятница','суббота','воскресенье']
const dayMs=86400000
const dayAt=stamp=>new Date(stamp).toISOString().slice(0,10)
export function weekDate(date,weekOne,parity) {
  if (!parity || !weekOne || !date) return date
  const days=(Date.parse(date)-Date.parse(weekOne))/dayMs
  if (!Number.isFinite(days)) return date
  const week=Math.floor(days/7)
  const shift=Math.max(0,-week)
  const extra=(week+shift)%2===(parity==='odd'?0:1)?0:1
  return dayAt(Date.parse(date)+(shift+extra)*7*dayMs)
}

export function parseSchedule(text,fallbackDate,weekOne='') {
  const lines=text.split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  const rows=[]
  let date=fallbackDate
  let header
  let exact=false
  let parity=''
  let weekday=-1
  let frequency=''
  const monday=Date.parse(fallbackDate)-((new Date(fallbackDate).getUTCDay()+6)%7)*dayMs
  let reset
  for (const original of lines) {
    if(reset) {
      ;({frequency,parity,date,exact}=reset)
      reset=null
    }
    const source=original.replace(/([0-2ОоOo]?[\dОоOo])\s*[:：.]\s*([0-5ОоOo][\dОоOo])(?![.\d])/gu,part=>part.replace(/[ОоOo]/g,'0').replace(/\s/g,'').replace('：',':')).replace(/(\d)\s*[:：]\s*(\d{2})/g,'$1:$2').replace(/(\d)[OoОо](?=[:.]\d{2})/g,(_,digit)=>digit+'0')
    const heading=source.toLowerCase().replaceAll('ё','е')
    const repeat=heading.match(/(?:раз в месяц|ежемесячно|раз в (?:две|2) недели|через неделю|каждую неделю|еженедельно|все недели)/i)
    const inline=(repeat || /числитель|знаменатель|четная/.test(heading)) && new RegExp(clock).test(heading.replace(dateToken,''))
    if(inline) reset={frequency,parity,date,exact}
    if(repeat) {
      frequency=/месяц/.test(repeat[0])?'monthly':/через|раз в/.test(repeat[0])?'biweekly':'weekly'
      parity=''
    }
    const tag=heading.match(/(?:^|[^а-я])(числитель|знаменатель|нечетная|четная)(?=\s|$|[.,:;|])/)
    if(tag) frequency=''
    if (tag) parity=['числитель','нечетная'].includes(tag[1])?'odd':'even'
    const shortDay=['пн','вт','ср','чт','пт','сб','вс'].indexOf(heading.split(/[\s.,:;|]/)[0])
    const day=shortDay>=0?shortDay:weekdays.findIndex(d=>new RegExp('^'+d+'(?:$|[ ,.:;|\\\\t])').test(heading))
    if (day>=0) weekday=day
    if (day>=0 || tag) exact=false
    if (!tag && /^(?:все недели|каждую неделю|еженедельно)/i.test(heading)) {
      parity=''
      exact=false
      date=weekday<0?fallbackDate:dayAt(monday+weekday*dayMs)
    }
    if (day>=0 || (!exact && (tag || repeat))) date=weekDate(weekday<0?fallbackDate:dayAt(monday+weekday*dayMs),weekOne,parity)
    if(inline && day>=0) reset={...reset,exact:false,date:weekDate(dayAt(monday+weekday*dayMs),weekOne,reset.parity)}
    const foundDate=explicitDate(source)
    if (foundDate && !header) {
      date=foundDate
      exact=true
    }
    const details=parity?{parity,...(exact?{explicit:true}:{})}:frequency?{frequency}:{}
    const values=cells(source)
    if (header && values.some(v=>names.title.test(v.toLowerCase())) && values.some(v=>names.time.test(v.toLowerCase()))) header=null
    if (header) {
      const get=key=>values[header[key]] || ''
      const title=get('title').slice(0,80)
      const range=get('time').split(/\s*[-–—−]\s*/)
      const time=range[0]
      const cellDate=explicitDate(get('date'))
      const cancellation=/^отмен(?:а|ено|ена|ены|яется)(?:\s|$)/iu.test(title)
      if (title && time) rows.push({date:cellDate || date,...details,...(cellDate && parity?{explicit:true}:{}),
        ...(cancellation?{cancellation}:{}),time:normalizeTime(time),endTime:normalizeTime(get('endTime') || range[1]),title,room:get('room').slice(0,100),source,
        ...(get('teacher')?{teacher:get('teacher').slice(0,80)}:{})})
      continue
    }
    const columns=Object.fromEntries(Object.entries(names).map(([key,pattern])=>
      [key,values.findIndex(value=>pattern.test(value.toLowerCase()))]))
    if (columns.title>=0 && columns.time>=0) {
      header=columns
      continue
    }
    const withoutDate=source.replace(dateToken,'').replace(/"([^"]*)"/g,'$1').trim()
    const matches=[...withoutDate.matchAll(new RegExp(clock,'g'))]
    const cancellation=/\b(?:cancelled|canceled)\b|(?:^|[^а-яё])отмен(?:а|ено|ена|ены|яется|яются)(?:$|[^а-яё])/i.test(source)
    if (!matches.length) {
      const previous=rows.at(-1)
      if (previous && !previous.title && !foundDate && !tag && day<0 && !cancellation && source.length<=80) {
        previous.title=source
        previous.source+=' '+source
      }
      if (cancellation) rows.push({date,time:'',endTime:'',title:'',room:'',source,cancellation})
      continue
    }
    const first=matches[0]
    const second=matches[1]
    const hasEnd=second && /^[\s|;,\-–—−]+$/.test(withoutDate.slice(first.index+first[0].length,second.index))
    const last=hasEnd ? second : first
    const raw=withoutDate.slice(last.index+last[0].length).replace(repeat?.[0] || '','')
    const teacherMatch=raw.match(/(?:^|[\s;,|])(?:преподаватель|преп\.?|доцент|проф\.)\s*[:–-]?\s*([^;,|\t]+?)(?=\s+(?:ауд\.?|аудитория|каб\.?)\s*\d|[;,|\t]|$)/iu)
    const rest=raw.replace(teacherMatch?.[0] || '',' ').replace(/(?:числитель|знаменатель|неч[её]тная|ч[её]тная)(?:\s+неделя)?/gi,'').replace(/^[\s|;,]+/,'').trim()
    const roomMatch=rest.match(/(?:^|\s)(?:аудитория|ауд\.?|каб\.?|кабинет|room)(?:\s+|(?=\d)).+$/i)
    const parts=rest.split(/\t+|\s*[;,|]\s*/)
    const title=(roomMatch ? rest.slice(0,roomMatch.index) : parts[0]).replace(/[;,|]+\s*$/,'').trim().slice(0,80)
    const room=(roomMatch ? roomMatch[0].trim() : parts[1] || '').slice(0,100)
    rows.push({date,...details,time:normalizeTime(first[0]),endTime:hasEnd?normalizeTime(second[0]):'',title,room,source,
      ...(teacherMatch?{teacher:teacherMatch[1].trim().slice(0,80)}:{}),
      ...(cancellation ? {cancellation} : {})})
  }
  return rows
}

export function hasChanges(text){
  return /(?:^|\n)\s*(?:замен[аы]|изменения(?: в расписании)?|переносы?)(?=\s|:|$)/iu.test(text) ||
    /(?:^|[\s;])отмен(?:а|ено|ена|ены|яется|яются)(?=$|[\s;,.!])/iu.test(text)
}

export function suggestOriginal(row,lessons) {
  const day=lessons.filter(item=>item.date===row.date && !item.cancelled && (!row.subgroup || item.subgroup===row.subgroup))
  const exact=day.filter(item=>row.time && item.time===row.time)
  if(exact.length===1) return exact[0].id
  const name=row.title.trim().toLocaleLowerCase('ru')
  if(row.cancellation && row.time && !exact.length)return ''
  const named=(exact.length?exact:day).filter(item=>name && item.title.trim().toLocaleLowerCase('ru')===name)
  return named.length===1 ? named[0].id : ''
}

export function expandDates(rows,until,weekOne) {
  if(!until) return rows
  const result=[]
  for(const row of rows) {
    const frequency=row.parity?'biweekly':row.frequency
    result.push(row)
    if(!frequency || !row.date || (row.parity && !weekOne && !row.explicit) || row.cancellation) continue
    const base=new Date(row.date+'T00:00:00Z')
    if(!Number.isFinite(+base) || dayAt(+base)!==row.date) continue
    if(until<row.date) throw new RangeError('Конец повторов раньше занятия «'+row.title+'». Проверь даты.')
    for(let i=1;i<=128;i++) {
      const next=new Date(base)
      if(frequency==='monthly') {
        next.setUTCMonth(base.getUTCMonth()+i)
        if(next.getUTCDate()!==base.getUTCDate()) continue
      } else next.setUTCDate(base.getUTCDate()+i*(frequency==='weekly'?7:14))
      const date=dayAt(+next)
      if(date>until) break
      result.push({...row,date})
      if(result.length>64) throw new RangeError('Больше 64 занятий. Сократи период повторов.')
    }
  }
  return result
}

export function sameLesson(row,item) {
  return ['date','time','endTime','title','teacher','room','subgroup'].every(key=>
    (row[key]||'').trim().toLowerCase()===(item[key]||'').trim().toLowerCase())
}
