const milestones=[0,3,12,24,42,48,72,96]
export function growth(months){
  let stage=0
  while(stage+1<milestones.length && months>=milestones[stage+1])stage++
  const start=milestones[stage]
  const end=milestones[stage+1]??108
  const progress=Math.min(1,(months-start)/(end-start))
  const size=96+5*(stage+progress)
  return {stage,progress,size,remaining:Math.max(0,Math.ceil(end-months))}
}

export function companionCard({age,variant='spark',t,node,action,back,show,save}){
  const {stage,progress,size,remaining}=growth(age.months)
  const names=[t('Искорка','Spark'),t('Огонёк','Ember'),t('Пламя','Flame'),t('Алое пламя','Scarlet flame'),t('Солнышко','Sunbeam'),t('Солнце','Sun'),t('Чёрная дыра','Black hole'),t('Галактика','Galaxy')]
  const dates=[t('Первый день','First day'),t('3 месяца','3 months'),t('1 год','1 year'),t('2 года','2 years'),t('3 года 6 месяцев','3 years 6 months'),t('4 года','4 years'),t('6 лет','6 years'),t('8 лет','8 years')]
  function portrait(i,style=variant,live=false){
    const box=node('span','')
    box.className='companion-art'
    box.setAttribute('aria-hidden','true')
    if(live){
      box.style.setProperty('--diameter',size+'px')
      box.style.setProperty('--compact-size',(size/4)+'vw')
      box.style.setProperty('--depth',String(1-progress*.07))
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
    const card=interactive?action('',()=>open()):node('div','')
    card.className='age-banner'
    card.dataset.stage=String(Math.floor(stage/2))
    const detail=node('span','')
    const duration=node('strong',age.duration)
    duration.className='profile-age'
    detail.append(node('span',t('В Междупарье','Member for')),duration,node('span',t('С ','Since ')+age.since))
    const tag=node('b',names[stage]+(interactive?'  ›':''))
    detail.append(tag)
    card.append(detail,portrait(stage,variant,true))
    if(interactive)card.setAttribute('aria-label',[age.duration,names[stage],t('Выбрать персонажа','Choose character')].join(' · '))
    return card
  }
  function inspect(i){
    const page=show(t('Образы','Portraits'),()=>open(i))
    const panel=node('div','')
    panel.className='portrait-gallery'
    const caption=node('strong','')
    caption.setAttribute('aria-live','polite')
    const controls=node('div','')
    controls.className='companion-choices'
    function paint(){
      panel.replaceChildren(...['spark','flare'].map(style=>portrait(i,style)))
      caption.textContent=(i+1)+' / 8 · '+names[i]+' · '+dates[i]
    }
    controls.append(action(t('‹ Назад по шкале','‹ Earlier'),()=>{i=(i+7)%8;paint()}),
      action(t('Дальше ›','Next ›'),()=>{i=(i+1)%8;paint()}))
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
        button.append(portrait(i),caption)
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
    const next=names[stage+1]||t('Максимальный размер','Full size')
    const hint=remaining?next+t(' · через ',' · in ')+remaining+t(' мес.',' mo.'):t('Максимальный размер достигнут','Full size reached')
    page.append(preview,choices,node('small',t('Образ видишь только ты. Стаж сохраняется при смене персонажа.','Only you see this look. Changing it keeps your membership age.')),
      node('h3',t('Как растёт персонаж','Growth stages')),node('small',hint))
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
