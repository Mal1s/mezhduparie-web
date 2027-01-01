// Missing flags keep the behaviour of existing groups. Visibility of shortcuts is independent.
export function groupModules(input,previous){
  const flags=input===undefined?previous??{}:input
  if(!flags || typeof flags!=='object' || Array.isArray(flags) ||
    Object.entries(flags).some(([key,value])=>!['grades','attendance'].includes(key)||typeof value!=='boolean'))
    throw new RangeError('Проверьте модули группы')
  return {grades:flags.grades??previous?.grades??true,attendance:flags.attendance??previous?.attendance??true}
}
export const disabledMessage=key=>key==='attendance'?'Староста отключил посещаемость и опросы.':'Староста отключил оценки и предметы.'
export function requireModule(data,key){
  if(data.modules?.[key]===false)throw new RangeError(disabledMessage(key))
}
export function checkModuleAction(data,action){
  if(/^(attendance_|daily_panel$)/.test(action))requireModule(data,'attendance')
  if(/^(grade_|gradebook_|record_grade|study_|lesson_plan_|automatic_rule_|(start_term|close_term|personal_rule|semester_goal|subject_save)$)/.test(action))requireModule(data,'grades')
}
