export const assessmentTypes=['Зачёт','Экзамен','Дифференцированный зачёт','Курсовая работа','Практика','Проект','Другое']
export const subjectKey=value=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru')

const catalogIndexes=new WeakMap()
export function subjectSettings(group,title) {
  const courses=group.subjects
  if(!courses?.length)return
  let index=catalogIndexes.get(courses)
  if(!index || index.length!==courses.length){
    const byName=new Map()
    for(const course of courses){
      for(const name of [course.title,course.displayName,...(course.aliases || [])]){
        if(name)byName.set(subjectKey(name),course)
      }
    }
    index={length:courses.length,byName}
    catalogIndexes.set(courses,index)
  }
  return index.byName.get(subjectKey(title))
}

export const lessonFormats={lecture:'Лекция',practice:'Практика',lab:'Лабораторная',seminar:'Семинар',other:'Другое'}
export function courseName(group,title){
  const course=subjectSettings(group,title)
  return course?.displayName || course?.title || title
}
export function courseKey(group,title){
  return subjectKey(subjectSettings(group,title)?.title || title)
}
export function classDefaults(group,title,subgroup='',format=''){
  const course=subjectSettings(group,title)
  if(!course)return {}
  const options=(course.classes || []).filter(r=>(!r.subgroup || r.subgroup===subgroup) && (!r.format || r.format===format))
  const score=r=>2*Number(!!r.subgroup)+Number(!!r.format)
  options.sort((a,b)=>score(b)-score(a))
  const room=options.find(r=>r.room || r.building)
  return {teacher:options.find(r=>r.teacher)?.teacher || course.teacher || '',
    room:room?[room.building,room.room].filter(Boolean).join(' · '):course.room || ''}
}
function optionalFields(group,fields,record,existing){
  const text=(s,max)=>{
    if(typeof s!=='string' || s.length>max)throw new RangeError('Проверь поля предмета')
    return s.trim()
  }
  const list=(key,max)=>{
    if(!Array.isArray(fields[key]) || fields[key].length>max)throw new RangeError('Допустимо строк до '+max)
    return fields[key]
  }
  if(Object.hasOwn(fields,'displayName') || Object.hasOwn(fields,'aliases')){
    record.displayName=text(fields.displayName ?? existing?.displayName ?? '',80)
    record.aliases=Object.hasOwn(fields,'aliases')?list('aliases',16).map(s=>text(s,80)):existing?.aliases || []
    const used=new Set([subjectKey(record.title)])
    for(const name of record.aliases){
      if(!name || used.has(subjectKey(name)))throw new RangeError('Проверь повторяющиеся названия')
      used.add(subjectKey(name))
    }
    for(const name of [record.displayName,...record.aliases].filter(Boolean)){
      const match=subjectSettings(group,name)
      if(match && match!==existing)throw new RangeError('Это название уже есть в другой карточке')
    }
    const referenced=key=>(group.items || []).some(i=>i.kind==='lesson' && subjectKey(i.title)===key) ||
      (group.terms || group.study || []).some(t=>!t.closedAt && t.grades?.some(g=>subjectKey(g.subject)===key))
    const old=subjectKey(existing?.displayName || ''),next=subjectKey(record.displayName)
    if(next && next!==old && !used.has(next) && referenced(next))
      throw new RangeError('Такой предмет уже есть. Сначала отметь его в списке других названий.')
    if(old && next!==old && !used.has(old) && referenced(old)){
      if(record.aliases.length>=16)throw new RangeError('Сначала освободи место для предыдущего названия')
      record.aliases.push(existing.displayName)
    }
  }
  if(Object.hasOwn(fields,'classes')){
    const seen=new Set()
    record.classes=list('classes',24).map(row=>{
      if(!row || (row.subgroup!=='' && !group.subgroups?.includes(row.subgroup)) ||
        (row.format!=='' && !Object.hasOwn(lessonFormats,row.format)))throw new RangeError('Проверь формат занятия и подгруппу')
      const key=JSON.stringify([row.subgroup,row.format])
      if(seen.has(key))throw new RangeError('Для этого формата и подгруппы уже есть строка')
      seen.add(key)
      const teacher=text(row.teacher,80),room=text(row.room,60),building=text(row.building,35)
      if(!teacher && !room && !building)throw new RangeError('Укажи преподавателя или место занятия')
      return {format:row.format,subgroup:row.subgroup,teacher,room,building}
    })
  }
  if(Object.hasOwn(fields,'assessments')){
    const seen=new Set()
    record.assessments=list('assessments',20).map(row=>{
      const name=text(row?.name,80),date=text(row?.date,10)
      if(!name || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
        new Date(date).toISOString().slice(0,10)!==date)throw new RangeError('Укажи название работы и дату')
      const key=date+subjectKey(name)
      if(seen.has(key))throw new RangeError('Такая работа уже есть на эту дату')
      seen.add(key)
      return {name,date}
    })
  }
}

export function subjectScale(group,title) {
  return subjectSettings(group,title)?.scale || group.gradeScale || 'mixed'
}

export function saveSubject(group,fields) {
  const {title,scale,assessment,note}=fields
  if (typeof title!=='string' || !title.trim() || title.length>80) throw new RangeError('Введи название до 80 символов')
  if (!['','mixed','5','10','100','pass','any'].includes(scale)) throw new RangeError('Выбери шкалу')
  if (assessment!=='' && !assessmentTypes.includes(assessment)) throw new RangeError('Выбери вид аттестации')
  if (typeof note!=='string' || note.length>800) throw new RangeError('Сократи описание до 800 символов')
  const existing=subjectSettings(group,title)
  const record={title:existing?.title || title.trim(),scale,assessment,note:note.trim()}
  for (const [key,limit] of Object.entries({teacher:80,room:100,materials:500,consultation:300,examDate:10,retakeDate:10})) {
    if (!Object.hasOwn(fields,key)) continue
    const raw=fields[key]
    if (typeof raw!=='string' || raw.length>limit) throw new RangeError('Проверь данные предмета')
    const value=raw.trim()
    if (value && key.endsWith('Date')) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) ||
          new Date(value).toISOString().slice(0,10)!==value) throw new RangeError('Проверь дату сдачи')
    }
    if (key==='materials' && value) {
      let url
      try {url=new URL(value)} catch {throw new RangeError('Вставь ссылку на материалы с https://')}
      if (url.protocol!=='https:' || url.username || url.password) throw new RangeError('Нужна HTTPS-ссылка без логина и пароля')
    }
    record[key]=key==='materials' && value ? new URL(value).href : value
    if (record[key].length>limit) throw new RangeError('Слишком длинная ссылка на материалы')
  }
  optionalFields(group,fields,record,existing)
  const dates={...existing,...record}
  if (dates.examDate && dates.retakeDate && dates.examDate>dates.retakeDate)
    throw new RangeError('Пересдача должна быть в день сдачи или позже')
  if (existing) Object.assign(existing,record)
  else {
    if ((group.subjects?.length || 0)>=200) throw new RangeError('В группе уже 200 предметов')
    group.subjects ??= []
    group.subjects.push(record)
  }
  catalogIndexes.delete(group.subjects)
}

export const baseBands={'5':[3,4,4.5],'10':[6,8,9],'100':[60,80,90]}
export function checkBands(bands) {
  const result={}
  for (const scale of Object.keys(baseBands)) {
    const row=bands?.[scale]
    if (!Array.isArray(row) || row.length!==3 || row.some((v,i)=>!Number.isFinite(v) || v<=0 || v>Number(scale) ||
      Math.abs(v*100-Math.round(v*100))>1e-8 || (i && v<=row[i-1])))
      throw new RangeError('Шкала '+scale+' · введи три возрастающих порога от 0,01 до '+scale)
    result[scale]=[...row]
  }
  return result
}
export function personalRule(term,members,{student,subject,criteria}) {
  if (!term || term.closedAt || !Object.hasOwn(members,student) || typeof student!=='string') throw new RangeError('Проверь семестр и участника')
  if (typeof subject!=='string' || subject.length>80 || !subject.trim() || typeof criteria!=='string' || criteria.length>400)
    throw new RangeError('Проверь предмет и условия (до 400 символов)')
  const rows=(term.individual || []).filter(r=>r.student!==student || subjectKey(r.subject)!==subjectKey(subject))
  if (criteria.trim()) rows.push({student,subject:subject.trim(),criteria:criteria.trim()})
  if (rows.length>300) throw new RangeError('В семестре уже 300 индивидуальных условий')
  term.individual=rows
}
export const actions={
  subject_save:'Карточка предмета',grade_scale:'Шкала группы',grade_bands:'Цвета оценок',personal_rule:'Индивидуальные условия',
  automatic_rule_save:'Условия автомата',automatic_rule_remove:'Удаление условий',save:'Расписание',periods_set:'Сессия и практика',undo_day:'Отмена изменения дня',change_day:'Изменение учебного дня',import_schedule:'Импорт расписания',
  discard_import:'Отмена импорта',restore_import:'Восстановление импорта',copy_week:'Копирование недели',copy_day:'Копирование дня',
  publish_news:'Объявление',start_term:'Начало семестра',close_term:'Закрытие семестра',grades:'Ведомость оценок',
  role:'Назначение роли',approve:'Приём участника',settings:'Настройки группы',attendance_record:'Отметки посещаемости',
  schedule_settings:'Звонки и подгруппы',member_subgroup:'Подгруппа участника'
}
export function logAction(data,uid,owner,kind) {
  if (!Object.hasOwn(actions,kind) || (uid!==owner && data.roles?.[uid]!=='deputy')) return
  data.activity=[{uid,kind,role:uid===owner?'Староста':'Заместитель',at:Date.now()},...(data.activity || [])].slice(0,100)
}

export function ruleThresholds(fields,existing){
  if(fields.minAverage===undefined && fields.minAttendance===undefined)return existing?.requirements
  const result={}
  if(fields.minAverage!=='' && fields.minAverage!==undefined){
    const value=Number(fields.minAverage)
    if(!['5','10','100'].includes(fields.ruleScale) || !(value>0 && value<=Number(fields.ruleScale)) ||
       Math.abs(value*100-Math.round(value*100))>1e-8 || !['string','number'].includes(typeof fields.minAverage))
      throw new RangeError('Проверь средний балл и шкалу для автомата')
    result.average=value
    result.scale=fields.ruleScale
  }
  if(fields.minAttendance!=='' && fields.minAttendance!==undefined){
    const value=Number(fields.minAttendance)
    if(!Number.isInteger(value)||value<1||value>100||!['string','number'].includes(typeof fields.minAttendance))
      throw new RangeError('Посещаемость должна быть от 1 до 100%')
    result.attendance=value
  }
  return Object.keys(result).length?result:undefined
}
