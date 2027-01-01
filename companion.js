const milestones=[0,1,3,6,12,18,24,36,42,45,48,60,72,84,96,108]
const total=milestones.length
export function growth(months){
  let stage=0
  while(stage+1<milestones.length && months>=milestones[stage+1])stage++
  const start=milestones[stage]
  const end=milestones[stage+1]
  const progress=end?Math.max(0,(months-start)/(end-start)):1
  const size=96+40*(stage+(end?progress:0))/(total-1)
  return {stage,portrait:Math.floor(stage/2),progress,size,remaining:end?Math.ceil(end-months):0}
}

// All SVG fragments come from the fixed stage palette, never profile text.
function emblem(stage,live=false,fraction=0){
  const el=document.createElement('span')
  el.className='spark-icon'+(live?' animated':'')
  el.setAttribute('aria-hidden','true')
  const color=['#ffaf30','#ff9426','#ff791b','#fc661a','#f8501a','#ec391a','#d82324','#a90d29','#ffc532','#ffb021','#ff9911','#fa7816','#ad84fc','#9961fc','#7546ef','#5a2ccc'][stage]
  const space=stage>=12
  const sun=stage>=8 && !space
  const scale=stage<8 ? .72+.04*(stage+fraction) : .85+.05*(stage%4+fraction)
  const face=space?'#fff5ff':'#502438'
  const rays=Array.from({length:8+stage%4*2},(_,i)=>i)
  const body=space?
    '<ellipse stroke="#391260" stroke-width="8" rx="26" ry="9" fill="none" transform="rotate(-20)"/><circle r="19" fill="#180c35" stroke="currentColor" stroke-width="3"/><path class="orbit" d="M-26 0a26 9 0 0 0 52 0" fill="none" stroke="#f1c6ff" stroke-width="3" transform="rotate(-20) translate(0 6)"/><path fill="#fff" d="M17-25l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>':
    sun?'<g class="rays" stroke="currentColor" stroke-width="4" stroke-linecap="round">'+rays.map(i=>'<path transform="rotate('+360*i/rays.length+')" d="M0-23V-28"/>').join('')+'</g><circle fill="#ffdf53" r="18" stroke="currentColor" stroke-width="4"/>':
    '<path class="flame" fill="currentColor" d="M-3-30C12-22 8-9 14-9Q17-12 16-17C34 8 18 27 0 27S-32 8-17-12Q-18-3-12-2C-16-13 0-17-3-30Z"/><path fill="#ffdf69" d="M0-12C0-3 15-1 14 10A14 13 0 0 1-14 10C-15 1-5 0 0-12Z"/>'
  el.innerHTML='<svg viewBox="-32 -32 64 64" style="color:'+color+'"><g transform="scale('+scale+')">'+body+
    '<g transform="translate(0 '+(space?-3:sun?0:8)+')" fill="'+face+'"><g class="eyes"><ellipse cx="-7" rx="2" ry="3"/><ellipse cx="7" rx="2" ry="3"/></g><path d="M-3 4Q0 8 3 4" stroke="'+face+'" fill="none" stroke-linecap="round" stroke-width="2"/><g fill="#ff8390"><ellipse cx="-10" cy="4" rx="2.6" ry="1.5"/><ellipse cx="10" cy="4" rx="2.6" ry="1.5"/></g></g></g></svg>'
  return el
}

export function companionCard({age,variant='spark',t,node,action,back,show,save}){
  const {stage,progress,size,remaining}=growth(age.months)
  const names=[t('Искорка','Spark'),t('Искра','Kindle'),t('Огонёк','Ember'),t('Костёр','Campfire'),t('Пламя','Flame'),t('Факел','Torch'),t('Алое пламя','Scarlet flame'),t('Жар','Blaze'),t('Солнышко','Sunbeam'),t('Рассвет','Dawn'),t('Солнце','Sun'),t('Зенит','Zenith'),t('Чёрная дыра','Black hole'),t('Квазар','Quasar'),t('Галактика','Galaxy'),t('Вселенная','Universe')]
  const period=(n,ru,en)=>n+' '+t(ru[n%100>=11&&n%100<=14?2:n%10===1?0:n%10>=2&&n%10<=4?1:2],en+(n===1?'':'s'))
  const dates=milestones.map(m=>m?[
    m>=12?period(Math.floor(m/12),['год','года','лет'],'year'):'',
    m%12?period(m%12,['месяц','месяца','месяцев'],'month'):''
  ].filter(Boolean).join(' '):t('Первый день','First day'))
  function portrait(i,style=variant,live=false){
    i=Math.floor(i/2)
    const box=node('span','')
    box.className='companion-art'
    box.setAttribute('aria-hidden','true')
    if(live){
      box.style.setProperty('--diameter',size+'px')
      box.style.setProperty('--compact-size',(size/4)+'vw')
      box.classList.add('is-live')
    }
    const pic=node('img','')
    pic.alt=''
    pic.draggable=false
    pic.style.left=(-100*((i%2)*2+(style==='flare'?1:0)))+'%'
    pic.style.top=(-100*Math.floor(i/2))+'%'
    pic.onerror=()=>{box.textContent=['🔥','🔥','☀️','🌌'][Math.floor(i/2)]}
    pic.src='./companions.webp'
    box.append(pic)
    return box
  }
  function hero(interactive){
    const card=action('',()=>interactive?open():inspect(stage))
    card.className='age-banner'
    card.dataset.stage=String(Math.floor(stage/4))
    const detail=node('span','')
    const duration=node('strong',age.duration)
    duration.className='profile-age'
    detail.append(node('span',t('В Междупарье','Member for')),duration,node('span',t('С ','Since ')+age.since))
    const tag=node('b',names[stage]+'  ›')
    tag.prepend(emblem(stage,true,progress))
    detail.append(tag)
    card.append(detail,portrait(stage,variant,true))
    card.setAttribute('aria-label',[age.duration,names[stage],interactive?t('Выбрать персонажа','Choose character'):t('Открыть текущий этап','View current stage')].join(' · '))
    return card
  }
  function inspect(i){
    const page=show(t('Образы','Portraits'),()=>open(i))
    const panel=node('div','')
    panel.className='portrait-gallery'
    const caption=node('strong','')
    caption.className='stage-caption'
    caption.setAttribute('aria-live','polite')
    const controls=node('div','')
    controls.className='companion-choices'
    function paint(){
      panel.replaceChildren(...['spark','flare'].map(style=>portrait(i,style)))
      caption.replaceChildren(emblem(i,true),node('span',(i+1)+' / '+total+' · '+names[i]+' · '+dates[i]))
    }
    controls.append(action(t('‹ Назад по шкале','‹ Earlier'),()=>{i=(i+total-1)%total;paint()}),
      action(t('Дальше ›','Next ›'),()=>{i=(i+1)%total;paint()}))
    paint()
    page.append(caption,panel,controls,node('small',t('Предпросмотр. Твой стаж и выбранный образ не меняются.','Preview only. Your membership age and selection stay the same.')))
  }
  function open(returnIndex){
    const page=show(t('Мой персонаж','My character'),back)
    let preview=hero(false)
    const choices=node('div','')
    choices.className='companion-choices'
    const options=[]
    const paint=()=>options.forEach((b,index)=>{
      b.setAttribute('aria-pressed',String(variant===b.dataset.variant))
      b.disabled=variant===b.dataset.variant
    })
    const timeline=node('ol','')
    timeline.className='companion-line'
    function draw(){
      timeline.replaceChildren()
      names.forEach((name,i)=>{
        const step=node('li','')
        if(i===stage)step.setAttribute('aria-current','step')
        const caption=node('span','')
        caption.append(node('strong',name),node('small',dates[i]))
        const button=action('',()=>inspect(i))
        button.append(emblem(i),caption)
        if(i<=stage)button.append(node('b',i===stage?t('Сейчас','Now'):'✓'))
        button.append(node('span','›'))
        step.append(button)
        timeline.append(step)
      })
    }
    for(const [style,label] of [['spark',t('Студентка','Student (female)')],['flare',t('Студент','Student (male)')]]){
      const choice=action('',async()=>{
        for(const b of options)b.disabled=true
        choices.setAttribute('aria-busy','true')
        try{
          await save(style)
          variant=style
          const updated=hero(false)
          preview.replaceWith(updated)
          preview=updated
          draw()
        }catch{ /* savePersonal displays the error */ }
        finally{choices.removeAttribute('aria-busy');paint()}
      })
      choice.dataset.variant=style
      choice.append(portrait(stage,style),node('span',label))
      choices.append(choice)
      options.push(choice)
    }
    paint()
    draw()
    const days=remaining?age.daysTo(milestones[stage+1]):0
    const hint=remaining?names[stage+1]+t(' · через ',' · in ')+period(days,['день','дня','дней'],'day'):t('Все образы открыты','All stages unlocked')
    page.append(preview,choices,node('small',t('Образ видишь только ты. Стаж сохраняется при смене персонажа.','Only you see this look. Changing it keeps your membership age.')),
      node('h3',t('Как растёт персонаж','Growth stages')+' · '+(stage+1)+' / '+total),node('small',hint))
    if(remaining){
      const bar=node('progress','')
      bar.value=progress
      bar.setAttribute('aria-label',hint)
      bar.className='companion-progress'
      page.append(bar)
    }
    page.append(timeline)
    if(Number.isInteger(returnIndex))timeline.children[returnIndex].firstChild.focus()
  }
  return hero(true)
}
