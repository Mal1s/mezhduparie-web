const dayAt=(date,delta)=>new Date(Date.parse(date)+delta*86400000).toISOString().slice(0,10)
const slotTimes=[['08:30','10:00'],['10:10','11:40'],['12:00','13:30']]
const subjects=['Линейная алгебра','История','Информатика','Английский язык','Экономика']

export function selectDemoRole(group,role) {
  if (!['owner','deputy','helper','student'].includes(role)) return
  group.role=role
  group.owner=role==='owner'
  group.manager=group.owner || role==='deputy'
  group.canEdit=group.manager || role==='helper'
}

export function createDemoGroup(today,timeZone,now=Date.now()) {
  const date=delta=>dayAt(today,delta)
  const items=[]
  const people={sample1:'Иванова Полина Андреевна',sample2:'Орлова Дарья Максимовна',
    sample3:'Ким Артём Олегович',sample5:'Лебедев Никита Сергеевич'}
  for (let day=-10;day<=14;day++) {
    const dayIso=date(day)
    if (new Date(dayIso).getUTCDay()===0 && day!==0) continue
    for (const [index,[time,endTime]] of slotTimes.entries()) {
      items.push({id:dayIso+index,date:dayIso,kind:'lesson',time,endTime,
        format:['lecture','practice','lab'][index],title:subjects[((day+index)%5+5)%5],
        room:['Ауд. 312','Ауд. 204','Корпус Б · 105'][index],
        teacher:['Елена Викторовна','Дмитрий Павлович','Ирина Сергеевна'][index],
        description:index===0?'Возьми конспект с прошлой пары.':'',cancelled:day===1 && index===1})
    }
  }
  const subgroupLesson={id:'subgroup-lab',date:today,time:'14:00',endTime:'15:30',kind:'lesson',
    title:'Практикум по проектированию',room:'Ауд. 220',subgroup:'Подгруппа 2',format:'lab'}
  const tomorrow=date(1)
  const copyDate=date(18)
  const copied={id:'demo-copied-lesson',date:copyDate,time:'08:30',endTime:'10:00',kind:'lesson',
    title:'История',room:'Ауд. 312',format:'lecture'}
  const imported={id:'demo-imported-lesson',date:date(4),time:'18:30',endTime:'20:00',kind:'lesson',
    title:'Проектная мастерская',room:'Ауд. 231',format:'practice'}
  const stories=[
    {title:'Лабораторная № 3',type:'homework',text:'Загрузи работу в личный кабинет до 16:00. На занятии нужно будет объяснить выводы.',
      urgent:true,eventId:'due',lessonId:today+'2',lessonTitle:'Информатика'},
    {title:'Контрольная по алгебре',type:'test',text:'Повтори системы уравнений и определители. На паре можно пользоваться черновиком.',
      eventId:'quiz',lessonTitle:'Линейная алгебра'},
    {title:'План курсовой работы',type:'project',text:'Согласуй тему с преподавателем и подготовь оглавление.',eventId:'project'},
    {title:'Конспект к семинару',type:'material',text:'Разделы 2 и 3. Проверь вопросы в конце главы.'},
    {title:'Встреча учебной группы',type:'notice',text:'Обсудим распределение задач на проект и выберем время консультации.',eventId:'meeting'},
    {title:'Отдельная консультация',type:'notice',text:'Подгруппа 2 собирается после лабораторной.',subgroup:'Подгруппа 2'}
  ]
  items.push({id:'demo-evening',date:today,time:'17:20',endTime:'18:40',kind:'lesson',title:'Проектный семинар',room:'Ауд. 210',format:'practice'},subgroupLesson,copied,imported,
    {id:'due',date:tomorrow,time:'16:00',kind:'event',title:'Сдать лабораторную № 3',room:'Личный кабинет',urgent:true,newsType:'homework'},
    {id:'quiz',date:date(3),time:'10:10',kind:'event',title:'Контрольная по алгебре',room:'Ауд. 312',newsType:'test'},
    {id:'project',date:date(5),time:'18:00',kind:'event',title:'Сдать план курсовой работы',room:'Личный кабинет',newsType:'project'},
    {id:'meeting',date:today,time:'16:30',endTime:'17:00',kind:'event',title:'Встреча учебной группы',room:'Ауд. 208'})
  const grade=(student,subject,title,value,scale,days,extra={})=>
    ({student,subject,title,value,scale,recordedAt:Date.parse(date(days)),...extra})
  const group={
    bells:['08:30','10:10','12:00','14:00','15:45','17:20'],
    bellEnds:{'08:30':'10:00','10:10':'11:40','12:00':'13:30','14:00':'15:30','15:45':'17:05','17:20':'18:40'},
    lunch:{start:'13:30',end:'14:00'},gapMinutes:45,
    id:'demo-group',code:'ИВТ-21',name:people.sample1,institution:'Учебный кампус «Горизонт»',timeZone,
    activity:[{kind:'subject_save',role:'Староста',name:people.sample1,at:now-600000},{kind:'grades',role:'Заместитель',name:people.sample2,at:now-3600000}],
    weekOne:dayAt(today,-((new Date(today).getUTCDay()+6)%7)),
    personal:{bags:[{subject:'История',items:['Конспект','Карта Европы'],date:date(1),done:['Конспект']},{subject:'Английский язык',items:['Рабочая тетрадь'],date:date(1),done:[]}],
      plans:[{subject:'Линейная алгебра',start:date(-4),date:date(12),items:['Матрицы','Определители','Системы уравнений','Векторы'],done:['Матрицы']}],
      tasks:[{id:"sample-task",title:"Подготовить доклад",date:date(3),note:"Проверить источники и собрать слайды",done:false}],done:[],read:[]},
    uid:'sample1',items,news:stories.map((item,index)=>({...item,
      id:"news-"+index,publishedAt:new Date(Date.parse(today+'T12:00:00Z')-(index===stories.length-1?21:1)*86400000).toISOString()})),requests:{sample4:'Соколова Алина Игоревна'},count:Object.keys(people).length,
    invitesOpen:true,
    subgroups:['Подгруппа 1','Подгруппа 2'],subgroup:'Подгруппа 1',studyMembers:people,
    memberSubgroups:{sample1:'Подгруппа 1',sample2:'Подгруппа 1',sample3:'Подгруппа 2',sample5:'Подгруппа 2'},
    alerts:true,deadlineAlerts:true,attendanceAlerts:true,
    copyBatch:{id:'demo-copy-batch',items:[{...copied}],to:copyDate,week:false},
    demoImports:{last:{before:[],after:[{...imported}]}},
    demoMail:[
      {id:'mail-2',student:'sample2',topic:'schedule',name:people.sample2,body:'Будет ли аудитория открыта за десять минут до практики?',at:now-3600000},
      {id:'mail-1',student:'sample1',topic:'attendance',name:people.sample1,body:'Можно ли уточнить отметку за семинар?',at:now-172800000,
        reply:{body:'Проверила журнал, отметка есть в личной посещаемости.',at:now-86400000}}
    ],
    demoFollowups:[
      {id:'debt-1',student:'sample5',name:people.sample5,subject:'Английский язык',work:'Устный зачёт по первому модулю',resolved:false},
      {id:'debt-2',student:'sample2',name:people.sample2,subject:'История',work:'Доклад на семинаре',resolved:true}
    ],
    subjects:[
      {title:'Линейная алгебра',assessment:'Экзамен',scale:'10',teacher:'Павлова Елена Игоревна',room:'312',examDate:date(12),retakeDate:date(19),
        consultation:'Среда, 15:30 · аудитория 312',materials:'https://ru.wikipedia.org/wiki/Линейная_алгебра',note:'На консультацию принеси решения двух последних самостоятельных работ.'},
      {title:'История',assessment:'Зачёт',scale:'5',note:'Темы докладов выбираем на семинаре.'},
      {title:'Информатика',assessment:'Практика',scale:'pass',note:'Сдать лабораторные работы и показать проект.'}
    ],
    study:[
      {id:'sample-earlier',name:'Осенний семестр · архив',closedAt:Date.parse(date(-200)),grades:[
        grade('sample1','Экономика','Итог по предмету','4','5',-200,{kind:'result',basis:'manual'})]},
      {id:'sample-term',name:'Прошлый семестр',closedAt:Date.parse(date(-35)),grades:[
        grade('sample1','Линейная алгебра','Итог по предмету','9','10',-35,{kind:'result',basis:'automatic'}),
        grade('sample1','Информатика','Практикум','Зачёт','pass',-40)]},
      {id:'sample-current',name:'Текущий семестр',
        individual:[{student:'sample1',subject:'Линейная алгебра',criteria:'Сдать самостоятельную № 3 и защитить проект на консультации.'}],
        lessonPlan:{period:{from:date(-25),to:date(60)},rows:[
          {id:'plan-algebra',subject:'Линейная алгебра',format:'lecture',subgroup:'',unit:'pairs',amount:12,source:'Учебный план'},
          {id:'plan-informatics',subject:'Информатика',format:'lab',subgroup:'',unit:'hours',amount:24,hoursPerPair:2,source:'План практикума'},
          {id:'plan-reading',subject:'История',format:'independent',subgroup:'',unit:'hours',amount:14,source:'Задание преподавателя'}
        ]},automaticRules:[{id:'sample-rule',subject:'Линейная алгебра',
          criteria:'Сдать самостоятельные работы и набрать не менее 8 из 10 за итоговую контрольную.',
          source:'Условия преподавателя',requirements:{average:8,scale:'10',attendance:80}}],grades:[
          grade('sample1','Линейная алгебра','Контрольная № 1','9','10',-6,
            {history:[{at:Date.parse(date(-5)),from:'8',to:'9'}]}),
          grade('sample1','Линейная алгебра','Самостоятельная № 2','8','10',-3),
          grade('sample1','История','Устный ответ','5','5',-1),
          grade('sample1','Английский язык','Чтение','3','5',-2),
          grade('sample1','Экономика','Тест','2','5',-3),
          grade('sample1','Информатика','Лабораторная № 2','Зачёт','pass',-2),
          grade('sample2','Линейная алгебра','Контрольная № 1','8','10',-6),
          grade('sample2','Линейная алгебра','Итог по предмету','9','10',-1,{kind:'result',basis:'automatic'}),
          grade('sample3','Информатика','Лабораторная № 2','Незачёт','pass',-2)
        ]}
    ]
  }
  for(let n=0;n<6;n++){
    const past=date(-45+n)
    if(new Date(past).getUTCDay()!==0)items.push({id:'prior-'+n,kind:'lesson',title:subjects[n%3],date:past,time:'09:00',endTime:'10:30'})
  }
  for(const term of group.study)term.createdAt=Date.parse(date(term.id==='sample-current'?-30:term.id==='sample-term'?-180:-360))
  const finished=items.filter(item=>item.kind==='lesson' && item.date<today && !item.cancelled)
  group.demoAttendance=Object.fromEntries(finished.map((item,index)=>[item.id,{
    open:false,polled:true,answer:{status:index===0?'late':'yes'},
    facts:{sample1:index%5===0?'absent':index%4===0?'late':'present',sample2:'present',
      sample3:index%2===0?'absent':'present',sample5:index%3===0?'absent':'present'},
    answers:{sample2:{status:'yes'},sample3:{status:'no',comment:'Был на консультации'}}
  }]))
  const firstToday=items.find(item=>item.kind==='lesson' && item.date===today && !item.cancelled)
  if (firstToday) group.demoAttendance[firstToday.id]={open:false,polled:true,answer:{status:'yes'},
    facts:{sample1:'present',sample2:'present'},answers:{sample2:{status:'yes'},sample3:{status:'late'}}}
  const upcoming=items.find(item=>item.kind==='lesson' && item.date===tomorrow && !item.cancelled)
  if (upcoming) group.demoAttendance[upcoming.id]={open:true,polled:true,answer:null,facts:{},
    answers:{sample2:{status:'yes'},sample3:{status:'late',comment:'Подойду к 08:40'}}}
  selectDemoRole(group,'owner')
  return group
}

export function demoImportSummary(group,now=Date.now()) {
  const {last,removed}=group.demoImports
  const canRestore=removed?.until>now
  return {last:last?.after.length || 0,removed:canRestore?removed.batch.after.length:0,
    restoreUntil:canRestore?removed.until:null}
}

export function changeDemoImport(group,restore,hasConflict,now=Date.now()) {
  const history=group.demoImports
  if (restore && !(history.removed?.until>now)) throw new Error('Время на восстановление истекло.')
  const batch=restore?history.removed.batch:history.last
  if (!batch) throw new Error('Импорт пока не выбран.')
  const [remove,insert]=restore?[batch.before,batch.after]:[batch.after,batch.before]
  const ids=new Set(remove.map(item=>item.id))
  const canonical=item=>JSON.stringify(Object.entries(item).sort(([a],[b])=>a.localeCompare(b)))
  const byId=new Map(group.items.map(item=>[item.id,item]))
  if (remove.some(item=>!byId.has(item.id) || canonical(byId.get(item.id))!==canonical(item)))
    throw new Error('После импорта одну из пар изменили. Расписание осталось прежним.')
  const next=group.items.filter(item=>!ids.has(item.id))
  for (const item of insert) {
    if (hasConflict(next,item)) throw new Error('Это время уже занято. Расписание осталось прежним.')
    next.push({...item})
  }
  group.items=next
  if (restore) {
    history.last=batch
    delete history.removed
  } else {
    history.removed={batch,until:now+86400000}
    delete history.last
  }
}
