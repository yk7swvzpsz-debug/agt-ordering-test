/* AGT ordering test: auto-update. Checks version.json (no cache) on load, every 5 min and when the tab comes back. */
(function(){
  var BUILD=window.AGT_BUILD||"";
  var KEY="agt_reloaded_for";
  function busy(){
    try{ if(typeof window.AGT_UPDATE_BUSY==="function" && window.AGT_UPDATE_BUSY()) return true; }catch(e){}
    if(document.querySelector(".osheet.open")) return true;
    var a=document.activeElement; if(a && /INPUT|TEXTAREA/.test(a.tagName)) return true;
    return false;
  }
  var pending=null;
  function apply(v){
    if(busy()){ pending=v; return; }
    try{ if(sessionStorage.getItem(KEY)===v) return; sessionStorage.setItem(KEY,v); }catch(e){}
    var u=new URL(location.href); u.searchParams.set("_v",v);
    location.replace(u.toString());
  }
  function check(){
    var base=location.pathname.replace(/orders\/(index\.html)?$/,"").replace(/[^\/]*\.html$/,"");
    fetch(base+"version.json?t="+Date.now(),{cache:"no-store"}).then(function(r){return r.json()}).then(function(d){
      if(d && d.v && BUILD && d.v!==BUILD) apply(d.v);
    }).catch(function(){});
  }
  setInterval(function(){ if(pending && !busy()) apply(pending); },3000);
  setInterval(check,5*60*1000);
  document.addEventListener("visibilitychange",function(){ if(!document.hidden) check(); });
  window.addEventListener("pageshow",function(e){ if(e.persisted) check(); });
  check();
})();
