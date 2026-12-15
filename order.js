(function(){
  var C=window.AGT_CFG, menu=[], byId={}, rows={}, cart=[], cur=null;
  try{cart=JSON.parse(sessionStorage.getItem("ea_cart2")||"[]")}catch(e){cart=[]}
  function $(s){return document.querySelector(s)}
  function money(c){return "$"+(c/100).toFixed(2)}
  function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
  function save(){sessionStorage.setItem("ea_cart2",JSON.stringify(cart))}
  function optList(m,ids){var out=[];(m.modifiers||[]).forEach(function(g){g.options.forEach(function(o){if(ids.indexOf(g.id+":"+o.id)>=0)out.push(o)})});return out}
  function unit(m,ids){return m.price_cents+optList(m,ids).reduce(function(a,o){return a+o.price_cents},0)}
  function count(){return cart.reduce(function(a,l){return a+l.qty},0)}
  function total(){return cart.reduce(function(a,l){var m=byId[l.id];return a+(m?unit(m,l.options)*l.qty:0)},0)}
  var lockY=0,sheetPushed=false;
  function anyOpen(){return !!document.querySelector(".osheet.open")}
  function lockPage(){if(document.body.classList.contains("sheet-locked"))return;lockY=window.scrollY||window.pageYOffset||0;document.body.style.top=(-lockY)+"px";document.body.classList.add("sheet-locked","sheet-open")}
  function unlockPage(){if(!document.body.classList.contains("sheet-locked"))return;var root=document.documentElement,prev=root.style.scrollBehavior;root.style.scrollBehavior="auto";document.body.classList.remove("sheet-locked","sheet-open");document.body.style.top="";try{window.scrollTo({top:lockY,left:0,behavior:"instant"})}catch(e){window.scrollTo(0,lockY)}if(Math.round(window.scrollY)!==Math.round(lockY))window.scrollTo(0,lockY);root.style.scrollBehavior=prev}
  function openSheet(id){var was=anyOpen();$(id).classList.add("open");lockPage();var sc=$(id+" .oscroll");if(sc)sc.scrollTop=0;
    if(!was&&!sheetPushed){try{history.pushState({agtSheet:1},"");sheetPushed=true}catch(e){}}}
  function hideSheets(){document.querySelectorAll(".osheet.open").forEach(function(s){s.classList.remove("open");s.querySelector(".opanel").style.transform=""});unlockPage()}
  function closeSheets(){if(!anyOpen())return;hideSheets();if(sheetPushed){sheetPushed=false;try{history.back()}catch(e){}}}
  window.addEventListener("popstate",function(){if(sheetPushed){sheetPushed=false;if(anyOpen())hideSheets()}});
  window.addEventListener("pageshow",function(e){if(e.persisted&&anyOpen()){sheetPushed=false;hideSheets()}});
  // swipe down on the top grab bar closes
  document.querySelectorAll(".osheet-top").forEach(function(bar){
    var y0=null,dy=0,panel=bar.parentNode;
    bar.addEventListener("touchstart",function(e){if(e.target.closest(".oclose"))return;y0=e.touches[0].clientY;dy=0;panel.style.transition="none"},{passive:true});
    bar.addEventListener("touchmove",function(e){if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);panel.style.transform="translateY("+dy+"px)"},{passive:true});
    function end(){if(y0===null)return;y0=null;panel.style.transition="transform .2s ease";if(dy>70){closeSheets()}else{panel.style.transform=""}}
    bar.addEventListener("touchend",end);bar.addEventListener("touchcancel",end);
  });
  document.querySelectorAll("[data-close]").forEach(function(b){b.addEventListener("click",closeSheets)});
  document.querySelectorAll(".osheet").forEach(function(s){s.addEventListener("click",function(e){if(e.target===s)closeSheets()})});
  document.addEventListener("keydown",function(e){if(e.key==="Escape")closeSheets()});

  function showReceipt(){
    var ob=document.getElementById("orderBanner");if(!ob)return;ob.hidden=false;
    // after returning from checkout, always land at the very top of the page (Menu heading, address, full ORDER RECEIVED card visible)
    function toTop(){if("scrollRestoration" in history)history.scrollRestoration="manual";
      var go=function(){var root=document.documentElement,prev=root.style.scrollBehavior;root.style.scrollBehavior="auto";window.scrollTo(0,0);root.style.scrollBehavior=prev};
      go();requestAnimationFrame(function(){go();requestAnimationFrame(go)});setTimeout(go,150);setTimeout(go,500)}
    toTop();
    window.addEventListener("pageshow",toTop);
    window.addEventListener("load",toTop);
    var body=document.getElementById("rcBody");
    var sid=new URLSearchParams(location.search).get("session_id")||"";
    if(!/^cs_(test|live)_[A-Za-z0-9]+$/.test(sid)){body.innerHTML='<p class="rc-wait">Thanks! The kitchen has your order</p>';return}
    var tries=0;
    function fallback(){body.innerHTML='<p class="rc-wait">Thanks! The kitchen has your order. Give your name at pickup</p>'}
    function poll(){
      tries++;
      fetch(C.url+"/functions/v1/order-status?session_id="+encodeURIComponent(sid),{headers:{apikey:C.key}}).then(function(r){return r.json().then(function(d){return {s:r.status,d:d}})}).then(function(x){
        if(x.d&&x.d.found){render(x.d);return}
        if(x.s===404){fallback();toTop();return}
        if(tries<20){setTimeout(poll,1500)}else {fallback();toTop()}
      }).catch(function(){if(tries<20)setTimeout(poll,1500);else {fallback();toTop()}});
    }
    function render(d){
      var items=(d.items||[]).map(function(it){var opts=(it.options||[]).map(function(o){return esc(o.name)}).join(", ");
        return '<li><b>'+it.qty+'×</b><span>'+esc(it.name)+(opts?'<span class="o">'+opts+'</span>':'')+(it.note?'<span class="o">“'+esc(it.note)+'”</span>':'')+'</span></li>'}).join("");
      body.innerHTML='<div class="rc-num">#'+esc(d.order_number)+'</div><p class="rc-show">Show this at pickup</p>'+
        '<ul class="rc-items">'+items+'</ul><div class="rc-total"><span>Total</span><span>'+money(d.total_cents)+'</span></div>'+
        '<p class="rc-name">Pickup name: <b>'+esc(d.customer_name)+'</b></p>';
      toTop();
    }
    poll();
  }
  // ---- ordering hours (same rules as the create-checkout function, which is what actually enforces them) ----
  var hoursCfg=null,closedNow=null,DAYS=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  function toMin(t){var m=/^(\d{1,2}):(\d{2})$/.exec(String(t));return m?+m[1]*60+ +m[2]:NaN}
  function fmtTime(min){var h=Math.floor(min/60)%24,m=min%60;return ((h%12)||12)+(m?":"+("0"+m).slice(-2):"")+" "+(h>=12?"PM":"AM")}
  function hoursState(cfg){
    if(!cfg||!cfg.ordering_hours||typeof cfg.ordering_hours!=="object")return {open:true};
    var wd,mins;
    try{var o={};new Intl.DateTimeFormat("en-US",{timeZone:cfg.timezone||"America/Los_Angeles",weekday:"short",hour:"numeric",minute:"numeric",hourCycle:"h23"}).formatToParts(new Date()).forEach(function(p){o[p.type]=p.value});
      wd=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].indexOf(o.weekday);mins=(+o.hour%24)*60+ +o.minute}catch(e){return {open:true}}
    function wins(d){var a=cfg.ordering_hours[String(d)];return (Array.isArray(a)?a:[]).map(function(w){return [toMin(w[0]),toMin(w[1])]}).filter(function(w){return w[0]>=0&&w[1]>w[0]}).sort(function(a,b){return a[0]-b[0]})}
    var cur=wins(wd).filter(function(w){return mins>=w[0]&&mins<w[1]})[0];
    if(cur)return {open:true,closes:cur[1]};
    for(var k=0;k<=7;k++){var d=(wd+k)%7;var nx=wins(d).filter(function(w){return k>0||w[0]>mins})[0];
      if(nx)return {open:false,opens:(k===0?"at ":k===1?"tomorrow at ":"on "+DAYS[d]+" at ")+fmtTime(nx[0])}}
    return {open:false};
  }
  function applyHours(){
    var st=hoursState(hoursCfg),was=closedNow;closedNow=!st.open;
    var note=$("#closedNote"),b=$("#oPay"),ob=$("#openNow");
    if(!note){
      var st0=document.createElement("style");
      st0.textContent=".sold-out,html.js .reveal.sold-out,html.js .reveal.sold-out.is-visible{opacity:.5}.sold-out .thumb{filter:grayscale(1)}.sold-out.orderable{cursor:default}.sold-tag{display:inline-block;margin-top:6px;margin-left:0;font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--accent-ink);border:1px solid var(--accent);border-radius:6px;padding:2px 7px}.sold-out .in-cart{display:none!important}.oline.sold .n:after{content:\" · Sold out · Agotado\";color:var(--accent-ink);font-size:13px;font-weight:700}.oline.sold{opacity:.8}.closed-note{margin:12px 0 0;padding:12px 16px;border:1px solid var(--accent);border-radius:14px;background:var(--card);color:var(--accent-ink);font-size:15px;font-weight:600;line-height:1.35}.closed-note small{display:block;margin-top:2px;font-size:13px;font-weight:500;color:var(--muted)}.closed-note[hidden]{display:none}";
      document.head.appendChild(st0);
      note=document.createElement("p");note.id="closedNote";note.className="closed-note";note.hidden=true;note.setAttribute("role","status");
      var pill=document.querySelector(".test-pill");if(pill&&pill.parentNode)pill.parentNode.insertBefore(note,pill.nextSibling);
    }
    if(closedNow){
      note.innerHTML="<span>"+(st.opens?"Ordering opens "+esc(st.opens):"Online ordering is closed")+"</span><small>We're closed right now. You can still look at the menu.</small>";note.hidden=false;
      b.disabled=true;b.textContent="Closed";$("#oErr").textContent=st.opens?"Ordering opens "+st.opens:"Online ordering is closed right now";
    }else{
      note.hidden=true;
      if(was===true){b.disabled=false;b.textContent="Checkout";$("#oErr").textContent=""}
    }
    if(ob&&hoursCfg&&hoursCfg.ordering_hours){var tx=ob.querySelector("span");var lc=function(t){return t.replace(/ (AM|PM)$/,function(m){return m.toLowerCase()})};
      ob.classList.toggle("closed",closedNow);
      if(tx)tx.textContent=closedNow?(st.opens?"Closed · opens "+lc(st.opens.replace(/^on /,"").replace(/^at /,"").replace(" at "," ")):"Closed"):(st.closes?"Open now · until "+lc(fmtTime(st.closes)):"Open now")}
  }
  // ---- sold out (menu_items.sold_out_date = today in the restaurant's timezone; resets next day) ----
  function soldLabel(){return "Sold out · Agotado"}
  function isSold(id){var m=byId[id];return !!(m&&m.sold_out)}
  function cartSold(){return cart.filter(function(l){return isSold(l.id)})}
  function paintSold(){
    Object.keys(rows).forEach(function(id){
      var li=rows[id].li,so=isSold(+id),tag=li.querySelector(".sold-tag");
      li.classList.toggle("sold-out",so);
      if(so){
        if(!tag){tag=document.createElement("span");tag.className="sold-tag";li.querySelector(".info").appendChild(tag)}
        tag.textContent=soldLabel();li.setAttribute("aria-disabled","true");li.setAttribute("aria-label",(li.querySelector("h3")||{}).textContent+" - sold out");
      }else if(tag){tag.remove();li.removeAttribute("aria-disabled")}
    });
  }
  function refreshSold(){
    return fetch(C.url+"/rest/v1/restaurants?select=id&slug=eq."+C.restaurant,{headers:h}).then(function(r){return r.json()}).then(function(r){
      return fetch(C.url+"/rest/v1/menu_items?select=id,sold_out:menu_item_sold_out&restaurant_id=eq."+r[0].id,{headers:h}).then(function(r){return r.json()});
    }).then(function(list){
      if(!Array.isArray(list))return;var changed=false;
      list.forEach(function(x){var m=byId[x.id];if(m&&!!m.sold_out!==!!x.sold_out){m.sold_out=!!x.sold_out;changed=true}});
      if(!changed)return;paintSold();
      if(cur&&$("#isheet").classList.contains("open")&&cur.m.sold_out)closeSheets();
      if($("#csheet").classList.contains("open"))renderCart();else soldGuard();
    }).catch(function(){});
  }
  function renderBar(){
    var n=count();$("#cartbar").classList.toggle("show",n>0);document.body.classList.toggle("has-cart",n>0);
    $("#cbCnt").textContent=n;$("#cbTot").textContent=money(total());
    Object.keys(rows).forEach(function(id){var q=cart.filter(function(l){return l.id==id}).reduce(function(a,l){return a+l.qty},0);var t=rows[id].tag;t.textContent=q?q+" in cart":"";t.style.display=q?"":"none"});
  }
  // item detail sheet
  function openItem(id){
    var m=byId[id];if(!m||m.sold_out)return;var li=rows[id].li;var img=li.querySelector("img");
    cur={m:m,qty:1};
    $("#iPhoto").src=img?img.getAttribute("src"):"";$("#iPhoto").alt=img?img.alt:"";
    $("#iCat").textContent=m.category||"";$("#iName").textContent=m.name;$("#iDesc").textContent=m.description||"";$("#iBase").textContent=money(m.price_cents);
    $("#iGroups").innerHTML=(m.modifiers||[]).map(function(g){
      var single=g.type==="single";
      return '<div class="ogroup" data-g="'+esc(g.id)+'"><div class="ogh"><b>'+esc(g.name)+'</b><span class="req'+(g.required?' need':'')+'">'+(g.required?'Required':'Optional')+'</span></div>'+
        g.options.map(function(o){return '<label class="opt"><input type="'+(single?'radio':'checkbox')+'" name="g_'+esc(g.id)+'" value="'+esc(g.id+":"+o.id)+'"><span>'+esc(o.name)+'</span>'+(o.price_cents?'<em>+'+money(o.price_cents)+'</em>':'')+'</label>'}).join("")+'</div>'}).join("");
    $("#iNote").value="";$("#iQty").textContent="1";
    updItem();openSheet("#isheet");
  }
  function picked(){return [].slice.call(document.querySelectorAll("#iGroups input:checked")).map(function(i){return i.value})}
  function missing(){var ids=picked();return (cur.m.modifiers||[]).filter(function(g){return g.required&&!g.options.some(function(o){return ids.indexOf(g.id+":"+o.id)>=0})})}
  function updItem(){
    if(!cur)return;var miss=missing(),b=$("#iAdd");
    document.querySelectorAll("#iGroups .ogroup").forEach(function(el){var g=(cur.m.modifiers||[]).filter(function(x){return x.id===el.dataset.g})[0];var r=el.querySelector(".req");if(g&&g.required)r.textContent=miss.indexOf(g)>=0?"Required":"✓ Chosen"});
    if(miss.length){b.disabled=true;b.textContent=/^choose /i.test(miss[0].name)?miss[0].name:"Choose "+miss[0].name.toLowerCase()}
    else{b.disabled=false;b.textContent="Add to cart · "+money(unit(cur.m,picked())*cur.qty)}
  }
  $("#iGroups").addEventListener("change",updItem);
  $("#iMinus").onclick=function(){if(cur.qty>1){cur.qty--;$("#iQty").textContent=cur.qty;updItem()}};
  $("#iPlus").onclick=function(){if(cur.qty<20){cur.qty++;$("#iQty").textContent=cur.qty;updItem()}};
  $("#iAdd").onclick=function(){
    if(missing().length)return;var ids=picked().sort(),note=$("#iNote").value.trim().slice(0,140);
    var same=cart.filter(function(l){return l.id===cur.m.id&&l.options.join()===ids.join()&&l.note===note})[0];
    if(same)same.qty=Math.min(20,same.qty+cur.qty);else cart.push({k:Date.now()+"-"+Math.random().toString(36).slice(2,6),id:cur.m.id,qty:cur.qty,options:ids,note:note});
    save();renderBar();closeSheets();
  };
  // cart sheet
  function soldGuard(){
    var bad=cartSold(),b=$("#oPay");if(closedNow)return;
    if(bad.length){b.disabled=true;b.textContent="Checkout";
      var names=bad.map(function(l){return byId[l.id].name}).filter(function(v,i,a){return a.indexOf(v)===i}).join(", ");
      $("#oErr").textContent=names+" sold out today. Remove to check out";
    }else if(b.disabled&&/sold out today/.test($("#oErr").textContent)){b.disabled=false;b.textContent="Checkout";$("#oErr").textContent=""}
  }
  function renderCart(){
    $("#cLines").innerHTML=cart.map(function(l){var m=byId[l.id];if(!m)return"";var opts=optList(m,l.options).map(function(o){return esc(o.name)}).join(", ");
      return '<div class="oline'+(isSold(l.id)?' sold':'')+'"><div><div class="n" lang="es">'+esc(m.name)+'</div><div class="s">'+esc(m.category||"")+(opts?' · '+opts:'')+'</div>'+(l.note?'<div class="s">“'+esc(l.note)+'”</div>':'')+'<button type="button" class="orm" data-rm="'+l.k+'">Remove</button></div>'+
      '<div class="r"><span class="lt">'+money(unit(m,l.options)*l.qty)+'</span><span class="step"><button type="button" data-dec="'+l.k+'" aria-label="Less">−</button><span>'+l.qty+'</span><button type="button" data-inc="'+l.k+'" aria-label="More">+</button></span></div></div>'}).join("");
    $("#cTot").textContent=money(total());
    if(!cart.length)closeSheets();
    soldGuard();
  }
  $("#csheet").addEventListener("click",function(e){
    var t=e.target.closest("[data-rm],[data-inc],[data-dec]");if(!t)return;
    var k=t.dataset.rm||t.dataset.inc||t.dataset.dec;var l=cart.filter(function(x){return x.k===k})[0];if(!l)return;
    if(t.dataset.inc)l.qty=Math.min(20,l.qty+1);else if(t.dataset.dec)l.qty--;
    if(t.dataset.rm||l.qty<1)cart=cart.filter(function(x){return x!==l});
    save();renderCart();renderBar();
  });
  $("#cbView").onclick=function(){$("#oErr").textContent="";if(closedNow)applyHours();renderCart();openSheet("#csheet")};
  ["oName","oPhone"].forEach(function(i){var v=localStorage.getItem("ea_"+i);if(v)$("#"+i).value=v});
  $("#oPay").onclick=function(){
    if(closedNow)return;
    if(cartSold().length){soldGuard();return}
    var name=$("#oName").value.trim(),phone=$("#oPhone").value.trim();
    if(!name||phone.replace(/\D/g,"").length<7){$("#oErr").textContent="Add your name and phone for pickup";return}
    localStorage.setItem("ea_oName",name);localStorage.setItem("ea_oPhone",phone);
    var b=$("#oPay");b.disabled=true;b.textContent="One moment…";$("#oErr").textContent="";
    fetch(C.url+"/functions/v1/create-checkout",{method:"POST",headers:{"Content-Type":"application/json",apikey:C.key},body:JSON.stringify({restaurant:C.restaurant,lang:"en",name:name,phone:phone,items:cart.map(function(l){return {id:l.id,qty:l.qty,options:l.options,note:l.note}})})})
    .then(function(r){return r.json().then(function(d){if(d&&d.closed){var er=new Error(d.error||"We're closed right now");er.closed=true;throw er}if(d&&d.error&&/sold out/i.test(d.error)){var e2=new Error(d.error);e2.sold=true;throw e2}if(!r.ok||!d.url)throw new Error(d.error||"");location.href=d.url})})
    .catch(function(e){$("#oErr").textContent=e.message&&e.message.length<100?e.message:"Couldn't start checkout. Try again";b.disabled=false;b.textContent="Checkout";if(e.sold){refreshSold().then(function(){soldGuard();if(cartSold().length)$("#oErr").textContent=e.message});return}if(e.closed){closedNow=null;applyHours();if(closedNow){$("#oErr").textContent=e.message}}});
  };
  window.addEventListener("pageshow",function(){var b=$("#oPay");b.disabled=false;b.textContent="Checkout";if(hoursCfg)applyHours()});
  // rows open the item sheet instead of the photo pop-up
  document.addEventListener("click",function(e){
    var li=e.target.closest(".full-sec .items li.orderable");if(!li)return;
    e.preventDefault();e.stopPropagation();openItem(li.dataset.itemId);
  },true);
  document.addEventListener("keydown",function(e){
    if(e.key!=="Enter"&&e.key!==" ")return;var li=e.target.closest&&e.target.closest(".full-sec .items li.orderable");if(!li||e.target.closest(".osheet"))return;
    e.preventDefault();e.stopPropagation();openItem(li.dataset.itemId);
  },true);
  var h={apikey:C.key};
  fetch(C.url+"/rest/v1/restaurants?select=id,timezone,ordering_hours&slug=eq."+C.restaurant,{headers:h}).then(function(r){return r.json()}).then(function(r){
    hoursCfg=r[0];applyHours();setInterval(applyHours,30000);setInterval(refreshSold,30000);
    document.addEventListener("visibilitychange",function(){if(!document.hidden)refreshSold()});
    return fetch(C.url+"/rest/v1/menu_items?select=id,category,name,description,price_cents,modifiers,sold_out:menu_item_sold_out&restaurant_id=eq."+r[0].id+"&order=sort_order",{headers:h}).then(function(r){return r.json()});
  }).then(function(items){
    menu=items;var byKey={};items.forEach(function(m){byId[m.id]=m;byKey[(m.category||"").toLowerCase()+"|"+m.name.trim().toLowerCase()]=m});
    document.querySelectorAll(".full-sec").forEach(function(sec){
      sec.querySelectorAll(".items li").forEach(function(li){
        var h3=li.querySelector("h3"),info=li.querySelector(".info");if(!h3||!info)return;
        var acc=li.closest(".acc-item");var catKey=acc?({comida:"comida",aguas:"aguas frescas",nieves:"nieves"}[acc.id]||acc.id):sec.id;
        var m=byKey[catKey+"|"+h3.textContent.trim().toLowerCase()];if(!m)return;
        li.classList.add("orderable");li.dataset.itemId=m.id;li.setAttribute("role","button");li.tabIndex=0;li.setAttribute("aria-label","Order "+m.name);
        var tag=document.createElement("span");tag.className="in-cart";tag.style.display="none";info.appendChild(tag);
        rows[m.id]={li:li,tag:tag};
      });
    });
    paintSold();
    cart=cart.filter(function(l){return byId[l.id]});save();renderBar();
    if(/ordered=1/.test(location.search)){sessionStorage.removeItem("ea_cart2");cart=[];renderBar();showReceipt()}
    if(/canceled=1/.test(location.search)&&cart.length){$("#cbView").click();$("#oErr").textContent="Checkout canceled. Your order is still here"}
  }).catch(function(){});
})();
