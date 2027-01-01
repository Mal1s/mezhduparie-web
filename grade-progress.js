const scales=['5','10','100']
const decimal=new Intl.NumberFormat('ru',{maximumFractionDigits:2})
const preciseDecimal=new Intl.NumberFormat('ru',{maximumFractionDigits:3})
const numericMark=/^\d{1,3}(?:[.,]\d{1,2})?$/

export function weightLabel(weight){
  return weight>1?' ×'+weight:''
}

export function markLabel(value,scale) {
  return scales.includes(scale)?value+' / '+scale:value
}

export function scoreTone(value,maximum=100,bands) {
  if (!Number.isFinite(value) || !Number.isFinite(maximum) || maximum<=0 || value<0 || value>maximum) return 'unknown'
  const limits=bands?.[maximum]
  if (limits) return value>=limits[2]?'full':value>=limits[1]?'high':value>=limits[0]?'medium':'low'
  if (value*100>=maximum*90) return 'full'
  if (value*100>=maximum*80) return 'high'
  if (value*100>=maximum*60) return 'medium'
  return 'low'
}

function passMark(value) {
  const mark=String(value).trim().toLocaleLowerCase('ru').replaceAll('ё','е')
  if (mark==='зачет') return 'full'
  if (mark==='незачет') return 'low'
  return 'unknown'
}

function numericValue(value,scale) {
  const raw=String(value).trim()
  if (!scales.includes(scale) || !numericMark.test(raw)) return null
  const number=Number(raw.replace(',','.'))
  return number<=Number(scale)?number:null
}

export function gradeTone({value,scale},bands) {
  if (scale==='pass' || scale==='any') return passMark(value)
  const number=numericValue(value,scale)
  return number===null?'unknown':scoreTone(number,Number(scale),bands)
}

export function formatAverage(average,scale,bands) {
  const maximum=Number(scale)
  const level=scoreTone(average,maximum,bands)
  const rounded=Math.round(average*100)/100
  if (scoreTone(rounded,maximum,bands)===level && (rounded!==maximum || average===maximum))
    return decimal.format(average)
  // Keep the label on the same side of the threshold as the unrounded score.
  const precise=Math.round(average*1000)/1000
  if (scoreTone(precise,maximum,bands)===level && precise!==maximum)
    return preciseDecimal.format(average)
  return '< '+decimal.format(rounded)
}

export function gradeSummary(entries) {
  return gradeProgress(entries).byScale.map(({scale,average,total})=>({scale,average,total}))
}

export function gradeProgress(entries) {
  const grouped=new Map()
  let other=0
  for (const entry of entries) {
    if (entry.kind==='result') continue
    const value=numericValue(entry.value,entry.scale)
    if (value===null) {
      other++
      continue
    }
    if (!grouped.has(entry.scale)) grouped.set(entry.scale,[])
    const weight=Number.isInteger(entry.weight) && entry.weight>=1 && entry.weight<=5?entry.weight:1
    grouped.get(entry.scale).push({...entry,value,weight})
  }
  const byScale=scales.filter(scale=>grouped.has(scale)).map(scale=>{
    const marks=grouped.get(scale)
    const dated=marks.filter(mark=>Number.isSafeInteger(mark.recordedAt) && mark.recordedAt>0 &&
      Number.isFinite(new Date(mark.recordedAt).getTime()))
      .sort((a,b)=>a.recordedAt-b.recordedAt || a.title.localeCompare(b.title,'ru'))
    // The gradebook accepts at most two decimal places. Sum hundredths before dividing.
    const weightTotal=marks.reduce((total,row)=>total+(row.weight ?? 1),0)
    const hundredths=marks.reduce((total,row)=>total+Math.round(row.value*100)*(row.weight ?? 1),0)
    const average=hundredths/(weightTotal*100)
    const sum=marks.reduce((total,row)=>total+Math.round(row.value*100),0)/100
    return {scale,average,sum,weightTotal,total:marks.length,undated:marks.length-dated.length,dated}
  })
  return {byScale,other}
}

// Compare the cumulative average before and after the latest recorded batch.
// Missing dates make the order uncertain, so never guess the last grade.
export function gradeImpact(entries) {
  return gradeProgress(entries).byScale.map(({scale,average,total,dated,undated})=>{
    const latest=dated.at(-1)?.recordedAt
    const prior=undated?[]:dated.filter(row=>row.recordedAt<latest)
    const previous=gradeProgress(prior).byScale[0]?.average??null
    return {scale,average,total,previous,undated,change:previous===null?null:average-previous}
  })
}
