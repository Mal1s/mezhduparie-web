import {courseName} from './subjects.js'
import {requireModule} from './modules.js'
import {blocked} from './holidays.js'
export const answers={yes:'Буду',late:'Опоздаю',no:'Не буду'}
export const facts={present:'На паре',late:'Опоздал(а)',absent:'Отсутствовал(а)',excused:'Отсутствовал(а) по уважительной причине'}
export const attendanceLeads=[0,15,30,60]
const demand=(condition,text)=>{if (!condition) throw new RangeError(text)}
const isManager=(data,uid,owner)=>uid===owner || data.roles?.[uid]==='deputy'
export const attends=(data,lesson,uid)=>Object.hasOwn(data.members,uid) &&
  (!lesson.subgroup || lesson.subgroup===data.memberSubgroups?.[uid])
const signature=(data,lesson)=>[lesson.date,lesson.time,lesson.subgroup || '',data.timeZone || 'UTC'].join('|')
const local=(data,now)=>new Intl.DateTimeFormat('sv-SE',{
  timeZone:data.timeZone || 'UTC',dateStyle:'short',timeStyle:'short',hourCycle:'h23'
}).format(now).replace(',','')
const lessonStart=lesson=>lesson.date+' '+lesson.time
const lessonEnd=lesson=>lesson.date+' '+(lesson.endTime || lesson.time)
const addDays=(date,days)=>new Date(Date.parse(date)+days*86400000).toISOString().slice(0,10)
const inNextDay=(lesson,today)=>lesson.date<=addDays(today,1)
const active=(record,lesson,data,now)=>data.attendanceMode!=='journal' && !!record?.poll && !record.poll.closed &&
  record.poll.signature===signature(data,lesson) && !lesson.cancelled && !blocked(data,lesson) && now<lessonStart(lesson)
const inRegister=(data,lesson,record,uid)=>Object.hasOwn(data.members,uid) &&
  (record?.factRoster ? record.factRoster.includes(uid) :
    attends(data,lesson,uid) || Object.hasOwn(record?.facts || {},uid))

export function automaticPollDue(data,lesson,now=new Date()) {
  if(data.modules?.attendance===false || data.attendanceMode==='journal')return false
  const lead=data.attendanceLead
  if (!lesson || lesson.kind!=='lesson' || lesson.cancelled || blocked(data,lesson) || !lead || !attendanceLeads.includes(lead)) return false
  const old=data.attendance?.[lesson.id]?.poll
  if (old && !(old.closed==='changed' && old.signature!==signature(data,lesson))) return false
  const minutes=(Date.parse(lessonStart(lesson).replace(' ','T')+'Z')-
    Date.parse(local(data,now).replace(' ','T')+'Z'))/60000
  return minutes>0 && minutes<=lead
}

export function reconcileAttendance(data) {
  for (const [id,record] of Object.entries(data.attendance || {})) {
    const lesson=data.items.find(item=>item.id===id && item.kind==='lesson')
    if (record.poll && !record.poll.closed && (!lesson || lesson.cancelled || blocked(data,lesson) || signature(data,lesson)!==record.poll.signature))
      record.poll.closed='changed'
  }
}

function lessonView(data,lesson,uid,owner,now) {
  const record=Object.hasOwn(data.attendance || {},lesson.id)?data.attendance[lesson.id]:null
  const member=attends(data,lesson,uid)
  const manager=isManager(data,uid,owner)
  const historical=now>=lessonEnd(lesson) && inRegister(data,lesson,record,uid)
  demand(member || manager || historical,'Пара недоступна')
  const open=active(record,lesson,data,now)
  const {id,title,date,time,endTime,cancelled}=lesson
  const result={lesson:{id,title,date,time,endTime,cancelled},mode:data.attendanceMode || 'both',member,manager,open,pollId:open?record.poll.id:undefined,
    polled:!!record?.poll,answer:member?publicAnswer(record?.answers?.[uid]):null,
    fact:member || historical?record?.facts?.[uid] || '':'',
    canOpen:data.attendanceMode!=='journal' && manager && !open && !lesson.cancelled && !blocked(data,lesson) && now<lessonStart(lesson) && inNextDay(lesson,now.slice(0,10)),
    canRecord:data.attendanceMode!=='polls' && manager && !lesson.cancelled && !blocked(data,lesson) && now>=lessonEnd(lesson)}
  if (manager) {
    result.reminded=!!record?.poll?.reminded
    result.revision=record?.revision || 0
    result.students=Object.entries(data.members).filter(([id])=>result.canRecord ?
      inRegister(data,lesson,record,id) : attends(data,lesson,id)).map(([id,name])=>({
      id,name,answer:publicAnswer(record?.answers?.[id]),fact:record?.facts?.[id] || ''
    }))
  }
  return result
}

const publicAnswer=answer=>answer ? {status:answer.status,comment:answer.comment || ''} : null
const byPoll=(data,id)=>id && data.items.find(item=>item.kind==='lesson' &&
  Object.hasOwn(data.attendance || {},item.id) && data.attendance[item.id].poll?.id===id)

export function myOpenPolls(data,uid,now=new Date()) {
  if(data.modules?.attendance===false)return []
  const stamp=local(data,now)
  return data.items.filter(l=>l.kind==='lesson' && attends(data,l,uid) && active(data.attendance?.[l.id],l,data,stamp))
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).map(l=>l.id)
}
export function attendanceView(data,uid,owner,lessonId,now=new Date()) {
  requireModule(data,'attendance')
  demand(Object.hasOwn(data.members,uid),'Нет доступа к группе')
  const stamp=local(data,now)
  if (lessonId!==undefined) {
    const lesson=data.items.find(item=>item.id===lessonId && item.kind==='lesson')
    demand(lesson,'Пара недоступна')
    return lessonView(data,lesson,uid,owner,stamp)
  }
  const manager=isManager(data,uid,owner)
  const lessons=data.items.filter(lesson=>lesson.kind==='lesson' && !lesson.cancelled && !blocked(data,lesson) &&
    (manager || attends(data,lesson,uid) ||
      stamp>=lessonEnd(lesson) && inRegister(data,lesson,data.attendance?.[lesson.id],uid)) &&
    (Object.hasOwn(data.attendance || {},lesson.id) || manager && lesson.date===stamp.slice(0,10)))
    .sort((a,b)=>lessonStart(b).localeCompare(lessonStart(a))).slice(0,40)
    .map(lesson=>{
      const {open,fact,answer}=lessonView(data,lesson,uid,owner,stamp)
      return {id:lesson.id,title:lesson.title,date:lesson.date,time:lesson.time,endTime:lesson.endTime,open,fact,answer:answer?.status}
    })
  return {manager,lessons,automatic:{mode:data.attendanceMode || 'both',canEdit:uid===owner,lead:data.attendanceLead || 0}}
}

export function attendanceChange(data,body,uid,owner,now=new Date(),updateId) {
  requireModule(data,'attendance')
  demand(Object.hasOwn(data.members,uid),'Нет доступа к группе')
  if(body.action==='attendance_record')demand(data.attendanceMode!=='polls','Староста отключил новые отметки в журнале')
  else demand(data.attendanceMode!=='journal','Староста отключил опросы')
  const lesson=body.pollId ? byPoll(data,body.pollId) :
    data.items.find(item=>item.id===body.lessonId && item.kind==='lesson')
  demand(lesson,body.pollId?'Опрос закрыт или пара изменилась':'Пара недоступна')
  const stamp=local(data,now)
  const view=lessonView(data,lesson,uid,owner,stamp)
  if (body.action==='attendance_open') {
    if (body.automatic===true && !automaticPollDue(data,lesson,now))
      return {lesson,record:data.attendance?.[lesson.id],changed:false}
    demand(view.canOpen,'Опрос можно открыть до начала пары на сегодня или завтра')
    demand(view.students.length<=64,'В пилоте опрос доступен для группы до 64 участников')
    data.attendance ??= {}
    data.attendance[lesson.id]={...data.attendance[lesson.id],poll:{id:crypto.randomUUID(),signature:signature(data,lesson),
      ...(body.automatic===true?{automatic:true}:{})},answers:{}}
    return {lesson,record:data.attendance[lesson.id],changed:true}
  }
  const record=data.attendance?.[lesson.id]
  if (body.action==='attendance_remind') {
    demand(view.manager && view.open && body.pollId===record.poll.id,'Опрос уже закрыт или недоступен')
    demand(!record.poll.reminded,'Напоминание по этому опросу уже отправляли')
    demand(view.students.some(s=>!s.answer && data.attendanceAlerts?.[s.id]===true),'Среди подписчиков все уже ответили')
    record.poll.reminded=true
    return {lesson,record,changed:true}
  }
  if (body.action==='attendance_close') {
    demand(view.manager && view.open,'Опрос уже закрыт или недоступен')
    record.poll.closed='manual'
  } else if (body.action==='attendance_record') {
    demand(view.canRecord,'Факт посещения можно отметить после окончания пары')
    demand(body.revision===view.revision,'Журнал изменился. Открой пару заново.')
    demand(body.entries && typeof body.entries==='object' && !Array.isArray(body.entries),'Укажите отметки')
    const entries=Object.entries(body.entries)
    demand(entries.length>0 && entries.every(([id,value])=>
      inRegister(data,lesson,record,id) && typeof value==='string' && (value==='' || Object.hasOwn(facts,value))),
    'Проверьте отметки и состав подгруппы')
    data.attendance ??= {}
    const current=data.attendance[lesson.id] ??= {}
    current.factRoster ??= Object.keys(data.members).filter(id=>inRegister(data,lesson,record,id))
    current.factSubgroups ??= Object.fromEntries(current.factRoster.map(id=>
      [id,lesson.subgroup || data.memberSubgroups?.[id] || '']))
    current.facts ??= {}
    for (const [id,value] of entries) {
      if (value) current.facts[id]=value
      else delete current.facts[id]
    }
    current.revision=view.revision+1
  } else {
    demand(view.member && view.open,'Опрос закрыт или недоступен')
    const previous=record.answers[uid] || {}
    if (body.action==='attendance_answer') {
      demand(typeof body.status==='string' && Object.hasOwn(answers,body.status),'Выбери вариант ответа')
      if (updateId!==undefined && previous.answerUpdate>=updateId) return {lesson,record,changed:false}
      record.answers[uid]={...previous,status:body.status,answerUpdate:updateId ?? previous.answerUpdate}
    } else {
      demand(body.action==='attendance_comment' && previous.status,'Сначала выбери вариант ответа')
      demand(typeof body.comment==='string' && body.comment.length<=280,'Комментарий должен быть до 280 символов')
      if (updateId!==undefined && previous.commentUpdate>=updateId) return {lesson,record,changed:false}
      record.answers[uid]={...previous,comment:body.comment.trim(),commentUpdate:updateId ?? previous.commentUpdate}
    }
  }
  return {lesson,record:data.attendance?.[lesson.id],changed:true}
}

export function attendancePolls(data,uid,now=new Date()) {
  if(data.modules?.attendance===false)return []
  const stamp=local(data,now)
  return data.items.filter(item=>item.kind==='lesson' && attends(data,item,uid) &&
    active(data.attendance?.[item.id],item,data,stamp)).sort((a,b)=>lessonStart(a).localeCompare(lessonStart(b)))
    .map(lesson=>({lesson,record:data.attendance[lesson.id]}))
}

export function attendanceReport(data,uid,owner,period='week',now=new Date(),filters={}) {
  requireModule(data,'attendance')
  demand(Object.hasOwn(data.members,uid),'Нет доступа к группе')
  const stamp=local(data,now)
  const today=stamp.slice(0,10)
  const monday=addDays(today,-((new Date(today).getUTCDay()+6)%7))
  const month=today.slice(0,7)+'-01'
  const terms=(data.terms || []).filter(term=>Number.isFinite(term.createdAt))
  const term=terms.find(item=>item.id===period)
  demand(['week','lastWeek','month','lastMonth','custom'].includes(period) || term,'Период недоступен')
  let from=period==='lastWeek'?addDays(monday,-7):monday
  let to=period==='lastWeek'?addDays(monday,-1):today
  if (period==='month') from=month
  if (period==='lastMonth') {
    to=addDays(month,-1)
    from=to.slice(0,7)+'-01'
  }
  if (period==='custom') {
    const valid=date=>typeof date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(date) &&
      Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date
    demand(valid(filters.from) && valid(filters.to) && filters.from<=filters.to && filters.to<=today,
      'Укажи даты по порядку, до сегодняшнего дня включительно')
    from=filters.from
    to=filters.to
  }
  let first=from+' 00:00'
  let end=addDays(to,1)+' 00:00'
  if (term) {
    first=local(data,new Date(term.createdAt))
    end=term.closedAt ? local(data,new Date(term.closedAt)) : stamp
    from=first.slice(0,10)
    to=end.slice(0,10)
  }
  const groupAccess=isManager(data,uid,owner) && filters.personal!==true
  const student=filters.student ?? ''
  demand(typeof student==='string' && (!student || groupAccess && Object.hasOwn(data.members,student)),'Студент недоступен')
  const manager=groupAccess && !student
  const target=student || uid
  const {subject:requested='',subgroup=''}=filters
  demand(typeof requested==='string','Предмет недоступен')
  const catalog=data.modules?.grades!==false?data.subjects || []:[]
  const titleOf=name=>catalog.length?courseName(data,name):name
  const subject=requested?titleOf(requested):''
  const subgroups=groupAccess?(data.subgroups || []):[]
  demand(typeof subgroup==='string' && (!subgroup || subgroups.includes(subgroup)),'Подгруппа недоступна')
  const subjects=[...new Set([...catalog.map(course=>titleOf(course.title)),...data.items.filter(lesson=>lesson.kind==='lesson' && !lesson.cancelled && !blocked(data,lesson) &&
    (manager || inRegister(data,lesson,data.attendance?.[lesson.id],target))).map(lesson=>titleOf(lesson.title))])]
    .sort((a,b)=>a.localeCompare(b,'ru'))
  demand(typeof subject==='string' && (!subject || subjects.includes(subject)),'Предмет недоступен')
  const people=Object.entries(data.members).filter(([id])=>manager || id===target)
    .sort(([,a],[,b])=>a.localeCompare(b,'ru'))
  const rows=people.map(([id,name])=>({id,name,present:0,late:0,absent:0,excused:0,unmarked:0}))
  const bySubject=new Map()
  const journal=[]
  const grid=[]
  let lessons=0
  for (const lesson of data.items) {
    if (lesson.kind!=='lesson' || lesson.cancelled || blocked(data,lesson) || lessonStart(lesson)<first ||
      lessonStart(lesson)>=end || lessonEnd(lesson)>stamp || subject && titleOf(lesson.title)!==subject) continue
    const title=titleOf(lesson.title)
    const record=data.attendance?.[lesson.id]
    let eligible=false
    const roster=manager && record?.factRoster?new Set(record.factRoster):null
    const marks={}
    for (const [index,[id]] of people.entries()) {
      if ((roster?!roster.has(id):!inRegister(data,lesson,record,id)) || subgroup &&
        (record?.factSubgroups?.[id] ?? (lesson.subgroup || data.memberSubgroups?.[id] || ''))!==subgroup) continue
      eligible=true
      const mark=record?.facts?.[id]
      const status=Object.hasOwn(facts,mark)?mark:'unmarked'
      rows[index][status]++
      if(manager) marks[id]=status
      if (!bySubject.has(title)) bySubject.set(title,{title,present:0,late:0,absent:0,excused:0,unmarked:0})
      bySubject.get(title)[status]++
      if(!manager)journal.push({id:lesson.id,title,date:lesson.date,time:lesson.time,status})
    }
    if (eligible) lessons++
    if (eligible && manager) grid.push({id:lesson.id,title:lesson.title,date:lesson.date,time:lesson.time,marks})
  }
  const totals={present:0,late:0,absent:0,excused:0,unmarked:0}
  for (const row of rows) for (const key of Object.keys(totals)) totals[key]+=row[key]
  return {period,from,to,today,readOnly:data.attendanceMode==='polls',manager,...(manager?{grid}:{}),studentName:student?data.members[student]:'',lessons,totals,subject,subgroup,subjects,subgroups,
    breakdown:[...bySubject.values()].sort((a,b)=>a.title.localeCompare(b.title,'ru')),
    journal:journal.sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).slice(0,60),
    journalTruncated:journal.length>60,
    rows:manager?rows.filter(row=>Object.keys(totals).some(key=>row[key])):[],
    terms:terms.map(({id,name,closedAt})=>({id,name,closed:Boolean(closedAt)})).reverse()}
}
