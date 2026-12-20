export function groupSetupState(group) {
  const schedule=group.items.some(item=>item.kind==='lesson' && !item.cancelled)
  const joined=group.count>1
  const pending=Object.keys(group.requests || {}).length
  return {schedule,joined,pending,complete:schedule && joined}
}

export function groupInvitationLink(code) {
  const uuid='[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
  if (typeof code!=='string' || !new RegExp('^'+uuid+'\\.'+uuid+'$').test(code))
    throw new Error('Ссылка не получилась. Создай приглашение ещё раз.')
  return 'https://t.me/mezhduparie_pmr_bot?startapp=join_'+code.replace('.','_')
}
