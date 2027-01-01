// Optional WebApp controls must never block the ordinary DOM interface.
export function telegramBridge(tg,timeout=15000){
  const supports=version=>{
    try{return !!tg?.isVersionAtLeast?.(version)}catch{return false}
  }
  function invoke(target,key,args){
    try{
      if(typeof target?.[key]!=='function')return false
      target[key](...args)
      return true
    }catch{return false}
  }
  const call=(key,...args)=>invoke(tg,key,args)
  const back=(key,...args)=>supports('6.1') && invoke(tg.BackButton,key,args)
  const canAsk=()=>supports('6.9') && typeof tg.requestWriteAccess==='function'
  let allowed=!!tg?.initDataUnsafe?.user?.allows_write_to_pm
  let pending
  function ask(){
    if(allowed)return Promise.resolve(true)
    if(!canAsk())return Promise.resolve(null)
    if(pending)return pending
    pending=new Promise(resolve=>{
      let done=false
      function finish(value){
        if(done)return
        done=true
        clearTimeout(timer)
        allowed=value===true
        resolve(typeof value==='boolean'?value:null)
      }
      const timer=setTimeout(()=>finish(null),timeout)
      if(!call('requestWriteAccess',finish))finish(null)
    }).finally(()=>{pending=null})
    return pending
  }
  return {supports,call,back,ask,canAsk,allowed:()=>allowed}
}
