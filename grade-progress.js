const scales=['5','10','100']

export function gradeSummary(entries) {
  return gradeProgress(entries).byScale.map(({scale,average,total})=>({scale,average,total}))
}

export function gradeProgress(entries) {
  const grouped=new Map()
  let other=0
  for (const entry of entries) {
    if (entry.kind==='result') continue
    const value=Number(entry.value.replace(',','.'))
    if (!scales.includes(entry.scale) || !/^\d+(?:[.,]\d+)?$/.test(entry.value) ||
      value<0 || value>Number(entry.scale)) {
      other++
      continue
    }
    if (!grouped.has(entry.scale)) grouped.set(entry.scale,[])
    grouped.get(entry.scale).push({...entry,value})
  }
  const byScale=scales.filter(scale=>grouped.has(scale)).map(scale=>{
    const marks=grouped.get(scale)
    const dated=marks.filter(mark=>Number.isSafeInteger(mark.recordedAt) && mark.recordedAt>0 &&
      Number.isFinite(new Date(mark.recordedAt).getTime()))
      .sort((a,b)=>a.recordedAt-b.recordedAt || a.title.localeCompare(b.title,'ru'))
    const average=marks.reduce((total,row)=>total+row.value,0)/marks.length
    return {scale,average,total:marks.length,undated:marks.length-dated.length,dated}
  })
  return {byScale,other}
}
