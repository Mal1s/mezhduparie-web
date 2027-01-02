// Monochrome decorative symbols. Labels remain the accessible button names.
const paths={
  schedule:'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
  calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4M8 14h2m4 0h2m-8 3h2',
  news:'M5 10a7 7 0 0 1 14 0v5l2 2H3l2-2zM10 20q2 2 4 0',
  holidays:'M12 8a4 4 0 1 1-.01 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  homework:'M4 20l5-1L21 7l-4-4L5 15zM14 6l4 4M13 21h7',
  tasks:'M5 5h14v16H5zM9 3h6v4H9zM8 13l3 3 5-6',
  subjects:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  grades:'M3 20h18M6 16v-5m6 5V4m6 12V8',
  attendance:'M8 4a3 3 0 1 0 .01 0M2 20v-1a6 6 0 0 1 12 0v1M14 10l2 2 5-6',
  polls:'M4 4h16v13h-7l-5 4v-4H4zM8 10l3 3 5-6',
  week:'M3 18l6-7 4 3 8-9m-6 0h6v6',
  people:'M9 4a3.5 3.5 0 1 0 .01 0M2 20a7 6 0 0 1 14 0M16 5q5 2 0 6m2 3q4 1 4 6',
  profile:'M12 3a4 4 0 1 0 .01 0M4 21a8 7 0 0 1 16 0',
  settings:'M3 7h3m5 0h10M3 17h10m5 0h3M8.5 4.5a2.5 2.5 0 1 0 .01 0m7 10a2.5 2.5 0 1 0 .01 0',
  workspace:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  mail:'M3 5h18v14H3zM3 6l9 7 9-7',
  support:'M3 14v-2a9 9 0 1 1 18 0v4q0 5-8 5M3 12h4v6H5q-2 0-2-2zM21 12h-4v6h3',
  search:'M10 3a7 7 0 1 0 .01 0M15 15l6 6',
  change:'M3 8h17l-4-4M21 16H4l4 4',
  archive:'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  focus:'M12 3a9 9 0 1 0 .01 0M12 8a4 4 0 1 0 .01 0'
}
const templates=new Map()
export function symbol(key){
  if(templates.has(key))return templates.get(key).cloneNode(true)
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg')
  const path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24')
  svg.setAttribute('class','ui-symbol')
  svg.setAttribute('aria-hidden','true')
  svg.setAttribute('focusable','false')
  path.setAttribute('d',paths[key]||paths.workspace)
  svg.append(path)
  if(Object.hasOwn(paths,key))templates.set(key,svg.cloneNode(true))
  return svg
}
