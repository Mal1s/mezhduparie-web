export const assessmentTypes=['Зачёт','Экзамен','Дифференцированный зачёт','Курсовая работа','Практика','Проект','Другое']
export const subjectKey=value=>value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase('ru')

export function subjectSettings(group,title) {
  return group.subjects?.find(item=>subjectKey(item.title)===subjectKey(title))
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
  const dates={...existing,...record}
  if (dates.examDate && dates.retakeDate && dates.examDate>dates.retakeDate)
    throw new RangeError('Пересдача должна быть в день сдачи или позже')
  if (existing) Object.assign(existing,record)
  else {
    if ((group.subjects?.length || 0)>=200) throw new RangeError('В группе уже 200 предметов')
    group.subjects ??= []
    group.subjects.push(record)
  }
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
