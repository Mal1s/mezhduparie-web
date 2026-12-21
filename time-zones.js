const cities={
  UTC:'Всемирное время',
  'Europe/Kaliningrad':'Калининград',
  'Europe/Moscow':'Москва',
  'Europe/Minsk':'Минск',
  'Europe/Kyiv':'Киев',
  'Europe/Kiev':'Киев',
  'Europe/Chisinau':'Кишинёв',
  'Europe/Bucharest':'Бухарест',
  'Europe/London':'Лондон',
  'Europe/Berlin':'Берлин',
  'Europe/Paris':'Париж',
  'Europe/Istanbul':'Стамбул',
  'Asia/Tbilisi':'Тбилиси',
  'Asia/Dubai':'Дубай',
  'Asia/Yekaterinburg':'Екатеринбург',
  'Asia/Almaty':'Алматы',
  'Asia/Novosibirsk':'Новосибирск',
  'Asia/Kolkata':'Калькутта',
  'Asia/Calcutta':'Калькутта',
  'Asia/Shanghai':'Шанхай',
  'Asia/Tokyo':'Токио',
  'Asia/Vladivostok':'Владивосток',
  'Africa/Cairo':'Каир',
  'America/New_York':'Нью-Йорк',
  'America/Los_Angeles':'Лос-Анджелес',
  'America/Sao_Paulo':'Сан-Паулу',
  'Australia/Sydney':'Сидней',
  'Pacific/Auckland':'Окленд'
}

const regions={
  Europe:'Европа',Asia:'Азия',Africa:'Африка',America:'Америка',
  Atlantic:'Атлантический океан',Australia:'Австралия',Pacific:'Тихий океан',Indian:'Индийский океан'
}
const aliases={'Europe/Kiev':'Europe/Kyiv','Asia/Calcutta':'Asia/Kolkata'}

function city(zone) {
  return cities[zone] || zone.split('/').slice(1).join(' · ').replaceAll('_',' ') || zone
}

export function timeZoneOffset(zone,now=new Date()) {
  try {
    const format=new Intl.DateTimeFormat('en',{timeZone:zone,timeZoneName:'longOffset'})
    const offset=format.formatToParts(now).find(part=>part.type==='timeZoneName')?.value
    return offset?.replace(/^GMT/,'UTC').replace(/[+-]00:00$/,'') || ''
  } catch {return ''}
}

export function timeZoneOptions(current,device,catalog=Intl.supportedValuesOf?.('timeZone') || []) {
  const sections=new Map()
  const used=new Set()
  function add(section,zone,label=city(zone)) {
    const key=aliases[zone] || zone
    if (used.has(key)) return
    used.add(key)
    if (!sections.has(section)) sections.set(section,[])
    sections.get(section).push({zone,label})
  }
  const sameZone=(aliases[current] || current)===(aliases[device] || device)
  if (current===device || !sameZone) add('Рекомендуемые',device,city(device)+' · как на устройстве')
  if (current!==device) add('Рекомендуемые',current,sameZone?city(current)+' · как на устройстве':city(current))
  const supported=new Set(catalog)
  for (const zone of Object.keys(cities)) {
    if (supported.has(zone) || zone==='UTC' || !catalog.length && timeZoneOffset(zone)) add('Рекомендуемые',zone)
  }
  for (const zone of catalog) add(regions[zone.split('/')[0]] || 'Другие зоны',zone)
  const compare=new Intl.Collator('ru').compare
  for (const [section,zones] of sections) {
    if (section!=='Рекомендуемые') zones.sort((a,b)=>compare(a.label,b.label))
  }
  return sections
}
