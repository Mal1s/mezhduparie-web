// Calendar anniversaries use the last valid day of a shorter month.
export function accountAge(first,now=new Date(),en=false){
  if(!first)return null
  const start=new Date(first)
  if(!Number.isFinite(start.getTime()) || start>now)return null
  const day=d=>Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())
  const anniversary=months=>{
    const y=start.getFullYear(),m=start.getMonth()+months
    return Date.UTC(y,m,Math.min(start.getDate(),new Date(Date.UTC(y,m+1,0)).getUTCDate()))
  }
  let months=(now.getFullYear()-start.getFullYear())*12+now.getMonth()-start.getMonth()
  if(anniversary(months)>day(now))months--
  const years=Math.floor(months/12)
  const days=(day(now)-anniversary(months))/86400000
  const units=en?['year','month','day']:[['год','года','лет'],['месяц','месяца','месяцев'],['день','дня','дней']]
  const parts=[years,months%12,years && years<6?0:days].flatMap((n,i)=>{
    if(!n)return []
    const word=en?units[i]+(n===1?'':'s'):units[i][n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2]
    return [n+' '+word]
  })
  const fraction=days*86400000/(anniversary(months+1)-anniversary(months))
  return {months:months+fraction,duration:parts.join(' ') || (en?'First day':'Первый день'),
    daysTo:month=>Math.max(0,(anniversary(month)-day(now))/86400000),
    since:start.toLocaleDateString(en?'en-GB':'ru-RU',{year:'numeric',month:'long',day:'numeric'})}
}
