// Keep drafts in the form only. The demo has its own form contents and state.
export function inviteFields(raw){
  const value=raw.trim().replace(/^https:\/\/t\.me\/mezhduparie_pmr_bot\?startapp=join_/i,'').replace('_','.').toLowerCase()
  const parts=value.split('.')
  if(parts.length!==2 || !parts.every(part=>/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(part)))
    throw new Error('Вставь код или ссылку от старосты целиком.')
  return {groupId:parts[0],code:parts[1]}
}
export function registrationFlow({form,el,t,validateName,preview,isDemo}){
  let mode,step=0,checked=null
  const fields=()=>form.elements
  const steps=()=>mode==='create'?['name','group','mode','modules']:['invite','name']
  const active=()=>steps()[step]
  const busy=()=>el('registerButton').disabled
  function paint(focus=false){
    const labels={
      name:t('Как тебя зовут?','Your full name'),
      invite:t('Приглашение в группу','Group invitation'),
      group:t('Данные группы','Group details'),
      mode:t('Какое меню удобнее?','Choose a menu'),
      modules:t('Что включить для группы?','Choose group features')
    }
    const current=active()
    if(current==='modules' && form.dataset.step!=='modules')el('entryOptionsGroup').querySelector('details:last-of-type').open=true
    const create=mode==='create'
    const list=steps()
    const last=step===list.length-1
    form.dataset.step=current
    form.querySelector('.registration-mode').hidden=!isDemo() || step!==0
    form.dataset.first=String(step===0)
    el('entryCounter').textContent=(create?t('Староста','Group leader'):t('Студент','Student'))+' · '+t('Шаг ','Step ')+(step+1)+t(' из ',' of ')+list.length
    el('entrySteps').replaceChildren(...list.map((_,index)=>{
      const part=document.createElement('span')
      if(index<=step)part.className='filled'
      return part
    }))
    el('entryHeading').textContent=labels[current]
    el('entryName').hidden=current!=='name'
    el('createFields').hidden=current!=='group'
    el('joinFields').hidden=current!=='invite'
    el('entryOptionsGroup').hidden=!['mode','modules'].includes(current)
    const summary=el('inviteSummary')
    summary.hidden=create || !checked
    summary.textContent=summary.hidden?'':[checked.code,checked.institution].filter(Boolean).join(' · ')
    const review=el('entryReview')
    review.hidden=!last
    if(last)review.textContent=create?[fields().groupCode.value.trim(),fields().groupMode.value==='simple'?t('Обычный','Standard'):'PRO'].join(' · '):
      t('Заявку увидит староста. Расписание откроется после одобрения.','Your group leader reviews the request before you get access.')
    el('registrationBack').textContent=step?t('← Назад','← Back'):t('← К выбору','← Back')
    el('registrationBack').hidden=isDemo() && !step
    el('registerButton').textContent=last?(create?t('Создать группу','Create a group'):t('Отправить заявку','Request to join')):
      current==='invite'?t('Проверить приглашение','Check invitation'):t('Продолжить','Continue')
    if(focus){
      el('registrationError').hidden=true
      el('entryHeading').focus({preventScroll:true})
      el('registrationBack').scrollIntoView({block:'start'})
    }
  }
  function reset(){
    if(mode!==fields().mode.value){
      mode=fields().mode.value
      step=0
      checked=null
    }
    paint()
  }
  function back(){
    if(busy())return true
    if(!step)return false
    step--
    if(active()==='invite')checked=null
    paint(true)
    return true
  }
  async function next(){
    const current=active()
    if(current==='name')validateName(form)
    if(current==='group'){
      const input=fields().groupCode
      if(!input.value.trim()){
        input.focus()
        throw new Error(t('Введи название группы.','Enter the group name.'))
      }
      for(const field of el('createFields').querySelectorAll('input,select'))if(!field.reportValidity())return false
    }
    if(current==='invite'){
      const input=fields().invite
      const value=input.value
      try{
        const args=inviteFields(value)
        el('registerButton').textContent=t('Проверяем…','Checking…')
        const result=await preview(args)
        if(!result?.code)throw new Error(t('Не удалось проверить приглашение. Попробуй ещё раз.','Could not verify the invitation. Try again.'))
        if(!input.isConnected || value!==input.value || mode!=='join')return false
        checked={...result,value}
      }catch(error){input.focus();throw error}
      finally{if(input.isConnected)el('registerButton').textContent=t('Проверить приглашение','Check invitation')}
    }
    if(step===steps().length-1){
      if(mode==='join' && checked?.value!==fields().invite.value){step=0;paint(true);return false}
      return true
    }
    step++
    paint(true)
    return false
  }
  return {reset,back,next,paint}
}
