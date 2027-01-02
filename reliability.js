// Keep native submit and synchronous click behaviour. Only lock the same
// control while its own asynchronous operation is still pending.
export function bindAction(button,handler){
  if(typeof handler!=='function')return
  let busy=false
  button.onclick=function(event){
    if(busy){event?.preventDefault();return false}
    const result=handler.call(this,event)
    if(!result || typeof result.then!=='function')return result
    busy=true
    button.setAttribute('aria-busy','true')
    return Promise.resolve(result).finally(()=>{
      busy=false
      button.removeAttribute('aria-busy')
    })
  }
}

export function draftMatches(saved,base,now=Date.now()){
  return !!saved?.fields && saved.base===base && Number.isFinite(saved.at)
    && saved.at<=now && now-saved.at<86400000
}

export function sameOrOlder(current,latest){
  if(!latest || latest.id!==current.id || latest.role!==current.role || latest.pending)return false
  return latest.version<current.version || (latest.version===current.version &&
    latest.servicePost?.created_at===current.servicePost?.created_at)
}
