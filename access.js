import {modeCopy} from './group-mode.js?v=84'
const labels=Object.fromEntries(`Язык|Language
Как начнём?|How would you like to start?
Привет! Это Междупарье|Welcome to Mezhduparie
Расписание, задания и события твоей группы. Если пару перенесут, бот сообщит об этом в Telegram.|Your timetable, assignments and group events. Get notified in Telegram when a class moves.
Вступить в группу|Join a group
По приглашению старосты|With your leader’s invitation
Создать группу|Create a group
Я староста, приглашу ребят|I’m the group leader
Открыть демо|Try the demo
Попробуй все роли без регистрации|Explore every role without signing up
Инструкция в картинках|Visual guide
← К выбору|← Back
← В демогруппу|← Back to demo
Введи вымышленное ФИО. Пример кода уже подставлен. Данные не отправляются.|Use a fictional name. A sample code is ready. Nothing will be sent.
Введи ФИО, чтобы тебя могли найти в списке группы.|Enter your full name as it appears on the class list.
Код или ссылка от старосты|Invitation code or link
Расписание откроется после подтверждения заявки.|Your timetable opens after approval.
Фамилия|Last name
Имя|First name
Отчество|Patronymic
У меня нет отчества|I don’t have a patronymic
Название группы|Group name
Вуз или колледж (необязательно)|University or college (optional)
Часовой пояс|Time zone
Праздники и каникулы|Holidays and breaks
1 января без пар, 14 февраля по расписанию. Можно изменить.|January 1 is off. February 14 follows the timetable. You can change both.
Отправить заявку|Request to join
Открыть чат бота|Open bot chat
Проверить статус|Check status
Заявка отправлена|Request sent
Чтобы получить сообщение после одобрения, открой чат и нажми «Старт».|Open the chat and tap Start for approval notifications.
Применить имя из Telegram|Use my Telegram name
Связаться с администратором|Contact support
Оценки|Grades
Архив|Archive
Посещаемость|Attendance
Предметы|Subjects
Главная|Home
Меню|Menu
Мой профиль|My profile
Профиль|Profile
Мой день|My day
Мой помощник|Assistant
Мои задачи|My tasks
Выйти из демо|Exit demo
Примеры и роли|Demo roles
Пульт на сегодня|Overview
Рабочий стол|Workspace
Заявки|Requests
Месяц|Month
Замены|Changes
Изменить расписание|Edit timetable
＋ Добавить пару|＋ Add class
Ближайшие события|Upcoming events
Календарь|Calendar
Новости|News
Расписание|Timetable
Объявления|News
Уведомления|Notifications
Профиль и помощь|Profile and help
Учёба|Studies
Группа|Group
Общий чат Telegram|Telegram group chat
Бот в чате группы|Bot in your group chat
Поиск|Search
Как пользоваться|How to use
Управление группой|Manage group
Состав группы|Group members
Учебные долги|Outstanding work
Письма старосте|Messages to leader
Центр уведомлений|Notification centre
Быстрые действия|Shortcuts
Настроить главную|Customise home
Показать|Show
Убрать|Dismiss
Смотреть|View
Сегодня|Today
Завтра|Tomorrow
Назад|Back
Закрыть|Close
Отмена|Cancel
Сохранить|Save
Демо · Форма заполнена. Группа не создана.|Demo · Form complete. No group was created.
Демо · ФИО и формат кода проверены. Заявка не отправлена.|Demo · Name and code checked. No request was sent.
Вставь код или ссылку от старосты целиком.|Paste the complete invitation link or code.
Проверь поля ФИО.|Check your name.
Укажи одну часть ФИО буквами. Можно использовать дефис или апостроф.|Use letters, hyphens or apostrophes for each name.
ФИО должно быть не длиннее 80 символов.|Your full name must be at most 80 characters.`.split('\n').map(line=>line.split('|')))
Object.assign(labels,modeCopy)
export const resolveLanguage=(choice,telegram)=>choice==='en'||choice==='ru'?choice:/^en(-|$)/i.test(telegram||'')?'en':'ru'
export function languageUI(tg){
  const key='mp-language-'+(tg?.initDataUnsafe?.user?.id||'guest')
  let choice='auto'
  try{choice=localStorage.getItem(key)||choice}catch{}
  const english=()=>resolveLanguage(choice,tg?.initDataUnsafe?.user?.language_code)==='en'
  const t=(ru,en)=>english()?(en||(Object.hasOwn(labels,ru)?labels[ru]:ru)):ru
  const originals=new WeakMap()
  function apply(){
    document.documentElement.lang=english()?'en':'ru'
    for(const root of document.querySelectorAll('#welcomeIntro,#registrationBack,#welcomeGuide,#endRegistrationDemo,#registrationExample,#registration,#pending,#sections,.group-actions,.agenda-tools,#leaveDemo,#supportLink,.menu-label,#sectionNav,#groupIntro')){
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
      while(walker.nextNode()){
        const n=walker.currentNode
        if(n.parentElement.closest('#waiting,textarea') || (n.parentElement.closest('option') && !n.parentElement.closest('.group-mode')))continue
        const src=originals.get(n)
        const ru=src && n.data===labels[src]?src:n.data
        if(Object.hasOwn(labels,ru)){originals.set(n,ru);n.data=t(ru)}
      }
    }
    for(const [id,name] of [['menu','Меню'],['profileShortcut','Мой профиль'],['startDemo','Открыть демо']])document.getElementById(id).setAttribute('aria-label',t(name))
    document.querySelector('#registration .group-mode legend button')?.setAttribute('aria-label',t('Чем отличаются режимы?'))
    for(const s of document.querySelectorAll('.locale-choice')){
      s.querySelector('span').textContent=t('Язык')
      s.querySelector('select').value=choice
    }
  }
  function select(onchange){
    const label=document.createElement('label')
    label.className='locale-choice'
    const title=document.createElement('span')
    title.textContent=t('Язык')
    const field=document.createElement('select')
    field.add(new Option('Auto · Telegram','auto'))
    field.add(new Option('Русский','ru'))
    field.add(new Option('English','en'))
    field.value=choice
    field.onchange=async()=>{
      choice=field.value
      try{localStorage.setItem(key,choice)}catch{}
      apply()
      field.disabled=true
      try{await onchange(choice)}finally{field.disabled=false}
    }
    label.append(title,field)
    return label
  }
  return {apply,select,t,english,choice:()=>choice,restore(value){
    if(['auto','ru','en'].includes(value)){choice=value;try{localStorage.setItem(key,value)}catch{}}
    apply()
  }}
}

export function groupHelp(root,t,connect){
  const intro=document.createElement('p')
  intro.textContent=t('Бот показывает общее расписание и опубликованные объявления. Оценки, письма и посещаемость остаются в личке.','Share the timetable and public announcements. Grades, messages and attendance stay private.')
  root.append(intro)
  const list=document.createElement('dl')
  list.className='chat-commands'
  for(const [cmd,ru,en] of [['today','Пары сегодня','Today’s classes'],['tomorrow','Пары завтра','Tomorrow’s classes'],['news','Свежие объявления','Current news'],['archive','Архив объявлений','News archive'],['grouphelp','Помощь по чату','Chat help']]){
    const term=document.createElement('dt'),desc=document.createElement('dd')
    term.textContent='/'+cmd
    desc.textContent=t(ru,en)
    list.append(term,desc)
  }
  const note=document.createElement('p')
  note.textContent=t('Староста с правами администратора чата добавляет бота, получает одноразовую команду в управлении группой и отправляет её в чат. Приглашения студентам отправляй отдельно.','The group leader must be a chat admin. Add the bot, then get a one-time command in Manage group and send it in the chat. Invite students separately.')
  root.append(list,note)
  if(connect){
    const link=document.createElement('a')
    link.className='support-link'
    link.href='https://t.me/mezhduparie_pmr_bot?startgroup=learn'
    link.textContent=t('Добавить бота в чат','Add bot to chat')
    link.onclick=e=>{if(window.Telegram?.WebApp?.initData && window.Telegram.WebApp.openTelegramLink){e.preventDefault();window.Telegram.WebApp.openTelegramLink(link.href)}}
    root.append(link)
  }
}
