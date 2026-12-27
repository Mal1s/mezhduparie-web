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
  if (existing) Object.assign(existing,record)
  else {
    if ((group.subjects?.length || 0)>=200) throw new RangeError('В группе уже 200 предметов')
    group.subjects ??= []
    group.subjects.push(record)
  }
}
