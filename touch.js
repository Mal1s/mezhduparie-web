// Keep one source of truth for submission and existing change handlers.
export function choiceBar(select,title,labels){
  const bar=document.createElement('div')
  bar.className='choice-bar'
  bar.setAttribute('role','group')
  bar.setAttribute('aria-label',title)
  function sync(){
    for(const button of bar.children){
      button.setAttribute('aria-pressed',String(button.value===select.value))
      button.disabled=select.disabled
    }
  }
  for(const option of select.options){
    const b=document.createElement('button')
    b.type='button'
    b.value=option.value
    b.textContent=labels?.[option.value] || option.text
    b.onclick=()=>{
      if(select.disabled || select.value===b.value)return
      select.value=b.value
      select.dispatchEvent(new Event('input',{bubbles:true}))
      select.dispatchEvent(new Event('change',{bubbles:true}))
    }
    bar.append(b)
  }
  const label=select.closest('label')
  label.hidden=true
  label.before(bar)
  select.addEventListener('change',sync)
  sync()
  return sync
}
