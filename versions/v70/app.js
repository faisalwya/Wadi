/* Shared behaviour for every language page. */
(function(){
  var keys=['work','services','about','contact'];   // the menu's order; Work opens first
  var next=document.getElementById('next'), langLink=document.querySelector('.top .lang');
  var calm=window.matchMedia('(prefers-reduced-motion: reduce)');
  var tabs=[].slice.call(document.querySelectorAll('.tab'));
  var rtl=document.documentElement.dir==='rtl', started=false, current=null;

  function clearSel(view){
    view.classList.remove('has-sel');
    view.querySelectorAll('.it.on').forEach(function(it){it.classList.remove('on');it.querySelector('.t').setAttribute('aria-expanded','false');});
  }
  function show(key){
    if(keys.indexOf(key)<0) key='work';
    // on a tab change the list slides in from the side you travelled towards; on load it rises
    var dir=(current&&current!==key)?(keys.indexOf(key)>keys.indexOf(current)?1:-1):0;
    current=key;
    keys.forEach(function(k){
      var v=document.getElementById('v-'+k);
      if(k===key){
        clearSel(v);
        v.hidden=false;
        v.style.setProperty('--dx',dir?(dir*(rtl?-1:1)*28)+'px':'0px');
        v.style.setProperty('--dy',dir?'0px':'10px');
        v.querySelectorAll('.it,.group,.pg,.stage,.names').forEach(function(it){it.style.animation='none';void it.offsetWidth;it.style.animation='';});
      } else v.hidden=true;
    });
    tabs.forEach(function(t){t.setAttribute('aria-pressed', t.dataset.tab===key?'true':'false');});
    if(langLink) langLink.href=langLink.getAttribute('href').split('#')[0]+'#'+key;   // switching language keeps your place (the cover's own switch does not, so it opens the other cover)
    document.documentElement.dataset.tab=key;               // style.css fits Work to one screen
    next.hidden=(key==='contact'||key==='work');            // Work carries its own closing line, after the names
    if(started) document.dispatchEvent(new CustomEvent('wadi:tab',{detail:key}));  // lets widgets react to tab changes
    started=true;
  }
  function go(k){
    if(location.hash!=='#'+k){try{history.replaceState(null,'','#'+k);}catch(e){} }
    show(k); window.scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});
  }
  tabs.forEach(function(t){t.addEventListener('click',function(){ go(t.dataset.tab); });});

  // ---- Work: a stage. One project is always showing; the names under it pick which (a tap, or the arrow keys).
  // Nothing opens or closes, so nothing on the page moves.
  // A stand-in image's dash range rises again each time.
  var pjs=[].slice.call(document.querySelectorAll('.stage .pj')), pns=[].slice.call(document.querySelectorAll('.names .pn'));
  var fitted=window.matchMedia('(min-height:560px)');
  function pick(i,focus){
    if(i<0||i>=pjs.length) return;
    pjs.forEach(function(p,j){ p.classList.toggle('on',j===i); if(j===i) p.removeAttribute('aria-hidden'); else p.setAttribute('aria-hidden','true'); });
    pns.forEach(function(b,j){ b.classList.toggle('on',j===i); b.setAttribute('aria-selected',j===i?'true':'false'); b.tabIndex=j===i?0:-1; });
    var plate=pjs[i].querySelector('wadi-plate'); if(plate&&plate.rise&&!plate.raf&&!calm.matches) plate.rise();
    if(focus) pns[i].focus({preventScroll:true});
    if(fitted.matches) pns[i].scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'});   // keep the picked name in view in its own list
    else window.scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});                                 // a short screen: the page scrolls, so return to the stage
  }
  pns.forEach(function(b,i){
    b.addEventListener('click',function(){ pick(i); });
    b.addEventListener('keydown',function(e){
      var d=(e.key==='ArrowDown'||e.key===(rtl?'ArrowLeft':'ArrowRight'))?1:(e.key==='ArrowUp'||e.key===(rtl?'ArrowRight':'ArrowLeft'))?-1:0;
      if(d){ e.preventDefault(); pick(i+d,true); }
    });
  });

  // swipe sideways on the page to move to the next or previous tab, as in an app. Ignored near the screen's
  // edges (the phone's own back gesture), on the scratch card, previews and the form, and for slow or
  // mostly vertical moves.
  var page=document.querySelector('.wrap'), sx=null, sy=0, st=0;
  page.addEventListener('touchstart',function(e){
    var p=e.touches[0]; sx=null;
    if(e.touches.length>1||document.documentElement.classList.contains('cover-on')) return;
    if(e.target.closest('wadi-scratch,textarea,input,.vis,.opts')) return;
    if(p.clientX<24||p.clientX>window.innerWidth-24) return;
    sx=p.clientX; sy=p.clientY; st=Date.now();
  },{passive:true});
  page.addEventListener('touchend',function(e){
    if(sx===null) return;
    var p=e.changedTouches[0], dx=p.clientX-sx, dy=p.clientY-sy; sx=null;
    if(Math.abs(dx)<60||Math.abs(dx)<Math.abs(dy)*1.8||Date.now()-st>700) return;
    var i=keys.indexOf(current)+(dx<0?1:-1)*(rtl?-1:1);
    if(i>=0&&i<keys.length) go(keys[i]);
  },{passive:true});

  // the project brief: choices toggle (one or several) and fill the form's hidden fields as they are picked
  document.querySelectorAll('.opts').forEach(function(g){
    g.addEventListener('click',function(e){
      var b=e.target.closest('.opt'); if(!b) return;
      var on=b.getAttribute('aria-pressed')!=='true';
      if(!g.hasAttribute('data-multi')) g.querySelectorAll('.opt').forEach(function(o){o.setAttribute('aria-pressed','false');});
      b.setAttribute('aria-pressed',on?'true':'false');
      var f=g.closest('form'), field=f&&f.querySelector('input[type="hidden"][name="'+g.dataset.name+'"]');
      if(field) field.value=[].map.call(g.querySelectorAll('.opt[aria-pressed="true"]'),function(o){return o.textContent;}).join(', ');
    });
  });
  // the note field starts as one line and grows with what is written
  document.querySelectorAll('.brief textarea').forEach(function(t){
    var fit=function(){ t.style.height='auto'; t.style.height=(t.scrollHeight+2)+'px'; };
    t.addEventListener('input',fit);
  });
  // Sending: the brief goes to Netlify Forms (the studio gets it by email from Netlify) and a thank-you replaces the
  // form. A way to reply is the one thing asked for. If sending fails (no connection, or the page is not on Netlify),
  // the visitor's email app opens with the brief filled in, so a brief is never lost.
  document.querySelectorAll('form.brief').forEach(function(f){
    var reach=f.querySelector('input[name="contact"]'), err=f.querySelector('.err'), send=f.querySelector('.send'), label=send.firstChild.nodeValue;
    reach.addEventListener('input',function(){ if(reach.value.trim()){ err.hidden=true; reach.removeAttribute('aria-invalid'); } });
    var asEmail=function(){
      var ar=document.documentElement.lang==='ar', q=f.querySelectorAll('.q'), v=function(n){ return f.elements[n].value.trim()||'–'; };
      var lines=[q[0].textContent+' '+v('need'), q[1].textContent+' '+v('when'), q[3].textContent+' '+v('contact'), '', f.elements.note.value.trim()];
      location.href='mailto:hello@wadi.studio?subject='+encodeURIComponent(ar?'طلب مشروع':'Project brief')+'&body='+encodeURIComponent(lines.join('\n'));
    };
    f.addEventListener('submit',function(e){
      e.preventDefault();
      if(f.classList.contains('busy')) return;
      if(!reach.value.trim()){ err.hidden=false; reach.setAttribute('aria-invalid','true'); reach.focus(); return; }
      f.classList.add('busy'); send.firstChild.nodeValue=send.dataset.sending+' ';
      var done=function(ok){
        f.classList.remove('busy'); send.firstChild.nodeValue=label;
        if(!ok){ asEmail(); return; }
        f.classList.add('sent');
        [].forEach.call(f.children,function(el){ if(!el.classList.contains('done')&&el.type!=='hidden') el.hidden=true; });
        var d=f.querySelector('.done'); d.hidden=false; d.tabIndex=-1; d.focus({preventScroll:true});
      };
      fetch('/',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new FormData(f)).toString()})
        .then(function(r){ done(r.ok); },function(){ done(false); });
    });
  });


  document.querySelectorAll('.view').forEach(function(view){
    // the one-liner under a title is part of the same tap target: a tap on it opens (or closes) the item
    view.querySelectorAll('.it > .sub').forEach(function(sub){
      sub.addEventListener('click',function(){ var b=sub.parentNode.querySelector('.t'); if(b) b.click(); });
    });
    view.querySelectorAll('.it .t').forEach(function(btn){
      btn.addEventListener('click',function(){
        var it=btn.closest('.it'), was=it.classList.contains('on');
        clearSel(view);
        if(!was){it.classList.add('on');btn.setAttribute('aria-expanded','true');view.classList.add('has-sel');
          setTimeout(function(){it.scrollIntoView({block:'nearest',behavior:calm.matches?'auto':'smooth'});},calm.matches?0:420);}
      });
    });
  });

  // ---- Cover: a full screen composed as one scene (the name above, the range large near the bottom, the sun and
  // birds in the sky between). It opens on the first
  // visit of a session; entering (the pointer, a swipe up, a scroll or a key) carries the name and landscape
  // up into the top bar in one pre-built move while the cover fades and the content and menu slide in.
  // Tapping the name in the top bar plays the same move in reverse and returns to the cover.
  // Nothing here follows the scroll, so it plays the same on every phone. The cover is skipped on links that
  // open a specific tab and on return visits; with reduce motion there is no cover at all.
  // ?cover=on|off in the URL forces it (ignoring the once-per-session rule) for testing; ?name=off shows the name
  // without its dash entrance.
  var cover=document.getElementById('cover'), root=document.documentElement;
  if(cover&&!calm.matches) setupCover(); else if(cover) cover.remove();

  function setupCover(){
    var wrap=document.querySelector('.wrap'), nav=document.querySelector('nav');
    var cName=cover.querySelector('.cover-name'), cLand=cover.querySelector('.cover-land'), enterBtn=cover.querySelector('.enter');
    var bg=cover.querySelector('.cover-bg'), sky=cover.querySelector('wadi-sky'), line=cover.querySelector('.cover-line');
    var hName=document.querySelector('.top h1'), hLand=document.querySelector('.top wadi-pattern');
    var D=640, EASE='cubic-bezier(.65,0,.3,1)', state='site';
    var SQUASH=24/(parseInt(cLand.getAttribute('h'),10)||24);   // the cover's range is taller than the top bar's: it settles to the same height as it arrives
    // how much the cover's range is enlarged (style.css sets --zoom; shorter screens use less); it is drawn sharp at that size
    function zoom(){ return parseFloat(getComputedStyle(root).getPropertyValue('--zoom'))||1; }
    function fitZoom(){ customElements.whenDefined('wadi-pattern').then(function(){ cLand.setZoom(zoom()); }); }
    fitZoom(); window.addEventListener('resize',fitZoom);
    var q=new URLSearchParams(location.search).get('cover'), q2=new URLSearchParams(location.search).get('name');
    var seen=false; try{seen=sessionStorage.getItem('wadi-cover')==='1';}catch(e){}

    // the name in the top bar becomes a button back to the cover (inside the heading, so it stays a heading)
    var home=document.createElement('button');
    home.type='button'; home.className='home'; home.textContent=hName.textContent;
    home.setAttribute('aria-label',document.documentElement.lang==='ar'?'العودة إلى الغلاف':'Back to the cover');
    hName.textContent=''; hName.append(home);
    home.addEventListener('click',back);

    // ways in
    enterBtn.addEventListener('click',enter);
    var cLang=cover.querySelector('.lang');
    cover.addEventListener('click',function(e){ if(cLang&&cLang.contains(e.target)) return; enter(); });   // or a tap anywhere on the cover (except the language switch)
    // switching language from the cover opens the other language's cover
    if(cLang) cLang.addEventListener('click',function(){ try{sessionStorage.removeItem('wadi-cover');}catch(e){} });
    cover.addEventListener('wheel',function(e){ if(e.deltaY>8) enter(); },{passive:true});
    var y0=null;
    cover.addEventListener('touchstart',function(e){ y0=e.touches[0].clientY; },{passive:true});
    cover.addEventListener('touchmove',function(e){ if(y0!==null&&y0-e.touches[0].clientY>28){ y0=null; enter(); } },{passive:true});
    document.addEventListener('keydown',function(e){
      if(cLang&&cLang.contains(e.target)) return;          // Enter on the language switch follows the link
      if(state==='cover'&&['ArrowDown','PageDown',' ','Enter'].indexOf(e.key)>-1){ if(e.target!==enterBtn) e.preventDefault(); enter(); }
    });

    if(q!=='off'&&(q||(!seen&&!location.hash))){
      if(!q){ try{sessionStorage.setItem('wadi-cover','1');}catch(e){} }   // once per session
      showCover();
    }

    // ---- The name's entrance: it first appears drawn in dashes, in the range's own language, and then settles into
    // solid type. Columns of dashes grow up from below in a wave from where reading starts (as the mountains do,
    // with a little spring); while it is in dashes a slow ripple runs through it and the dashes shimmer faintly;
    // then the dashes join into lines and the lines thicken until they are the letters. The dashes are cut to the
    // real letterforms by a copy of the name laid over the canvas (style.css), so nothing swaps or jumps at the end.
    // It plays once, when the cover opens (not on returning to it); a tap, a resize or a late font ends it at once.
    var nameRaf=0, nameSize=null;
    function nameDone(){
      if(nameSize) nameSize.disconnect(); nameSize=null;
      cancelAnimationFrame(nameRaf); nameRaf=0;
      cName.classList.remove('live');
      cName.querySelectorAll('.nm-dash,.nm-knock').forEach(function(el){ el.remove(); });
    }
    function dashName(){
      if(q2==='off'||!window.CSS||!CSS.supports('mix-blend-mode','lighten')||!CSS.supports('isolation','isolate')) return 0;
      var CELL=4.6, ROW=3, DW=3, DH=1.1;                    // the grid's pitch and the dash's size (px)
      var RISE=1000, HOLD=400, SETTLE=850, START=100;       // ms
      var cs=getComputedStyle(root), FG=cs.getPropertyValue('--fg').trim(), BG=cs.getPropertyValue('--bg').trim();
      var cv=document.createElement('canvas'); cv.className='nm-dash';
      var kn=document.createElement('span'); kn.className='nm-knock'; kn.textContent=cName.textContent;
      cName.classList.add('live'); cName.append(cv,kn);
      var W=cv.offsetWidth, H=cv.offsetHeight, dpr=Math.min(window.devicePixelRatio||1,3), g=cv.getContext('2d');
      if(!W||!H||!g){ nameDone(); return 0; }
      cv.width=Math.round(W*dpr); cv.height=Math.round(H*dpr); g.setTransform(dpr,0,0,dpr,0,0);
      var cols=Math.ceil(W/CELL), rows=Math.ceil(H/ROW), w0=cName.offsetWidth, h0=cName.offsetHeight;
      var sm=function(x){ x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); };
      var spring=function(x){ x=Math.max(0,Math.min(1,x)); return 1+2.2*Math.pow(x-1,3)+1.2*Math.pow(x-1,2); };   // rises a touch past, then settles back
      if(window.ResizeObserver){                             // the layout changed under it (a late font, a rotation): show the plain name
        nameSize=new ResizeObserver(function(){ if(cName.offsetWidth!==w0||cName.offsetHeight!==h0) nameDone(); });
        nameSize.observe(cName);
      }
      var t0=performance.now()+START;
      nameRaf=requestAnimationFrame(function tick(now){
        var t=now-t0, ts=now/1000, b=(t-RISE-HOLD)/SETTLE;
        var s=sm(b), s1=sm(s/.6), s2=sm((s-.3)/.7);          // settling: the dashes join into lines, then the lines thicken
        var live=(1-s)*sm(t/500);                            // the ripple and shimmer, gone by the time it is solid
        var w=DW+(CELL+.6-DW)*s1, h=DH+(ROW+.6-DH)*s2;
        g.globalAlpha=1; g.fillStyle=BG; g.fillRect(0,0,W,H); g.fillStyle=FG;
        for(var c=0;c<cols;c++){
          var u=(c+.5)/cols; if(rtl) u=1-u;                  // 0 where reading starts
          var top=spring((t-u*RISE*.6)/(RISE*.4))*rows;      // how far this column has risen
          var dy=live*1.3*Math.sin(ts*2.4-u*9)*(1-s2), x=c*CELL+(CELL-w)/2;
          for(var r=0;r<rows;r++){
            var on=Math.max(0,Math.min(1,top-r)); if(on<=.01) break;
            g.globalAlpha=on*(1-live*.22*(.5+.5*Math.sin(ts*3.1+u*40+r*1.7)));
            g.fillRect(x, H-(r+.5)*ROW-h/2+dy, w, h);
          }
        }
        if(b<1) nameRaf=requestAnimationFrame(tick); else nameDone();
      });
      return START+RISE+HOLD+SETTLE;
    }

    function clear(els){ els.forEach(function(el){ el.getAnimations().forEach(function(an){ an.cancel(); }); }); }
    function contentEls(){ return [].slice.call(wrap.children).filter(function(el){ return !el.classList.contains('top'); }); }

    // the cover on load: the name fades gently up while the landscape rises
    function showCover(){
      state='cover';
      root.classList.add('cover-on'); cover.hidden=false; wrap.inert=true; nav.inert=true;
      customElements.whenDefined('wadi-pattern').then(function(){ cLand.setHero(0); });
      // wait (briefly) for the display font, so the name never swaps typeface while it is on show
      cName.style.opacity='0'; line.style.opacity='0';
      var shown=false, reveal=function(){
        if(shown) return; shown=true; cName.style.opacity=''; line.style.opacity='';
        var took=dashName();                                 // the name rises in dashes, then settles (or simply fades up where that is not possible)
        if(!took) cName.animate([{opacity:0,translate:'0 6px'},{opacity:1,translate:'0 0'}],{duration:900,delay:100,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
        line.animate([{opacity:0},{opacity:1}],{duration:900,delay:took?took*.8:700,easing:'ease',fill:'backwards'});
      };
      if(document.fonts&&document.fonts.ready) document.fonts.ready.then(reveal);
      setTimeout(reveal,900);
    }

    // where the cover's name and landscape sit, compared with their places in the top bar
    function offsets(){
      var a=cName.getBoundingClientRect(), b=hName.getBoundingClientRect();
      var la=cLand.getBoundingClientRect(), lb=hLand.getBoundingClientRect();   // zoomed about its bottom centre, so that point is true
      var s=b.width/a.width;
      return { s:s,
        name:'translate('+((b.left+b.width/2)-(a.left+a.width*s/2))+'px,'+((b.top+b.height/2)-(a.top+a.height*s/2))+'px) scale('+s+')',   // centre onto centre
        land:'translate('+((lb.left+lb.width/2)-(la.left+la.width/2))+'px,'+(lb.bottom-la.bottom-2*(1-SQUASH))+'px) scale(1,'+SQUASH+')' };          // ground line onto ground line, centred
    }

    function enter(){
      if(state!=='cover') return; state='moving';
      nameDone();                                            // if the name is still settling, it becomes solid at once
      clear([cName,cLand,bg,sky,line,enterBtn].concat(contentEls(),[nav]));
      var o=offsets(), t0=performance.now();
      // the birds and the swell settle as the move begins
      (function calmDown(now){ var k=Math.min(1,(now-t0)/220); cLand.setHero(k*.34); if(k<1) requestAnimationFrame(calmDown); })(t0);
      enterBtn.animate([{opacity:1},{opacity:0}],{duration:180,fill:'forwards'});
      sky.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease',fill:'forwards'});
      line.animate([{opacity:1},{opacity:0}],{duration:200,easing:'ease',fill:'forwards'});
      cName.animate([{transform:'none'},{transform:o.name}],{duration:D,easing:EASE,fill:'forwards'});
      cLand.animate([{transform:'scale('+zoom()+')'},{transform:o.land}],{duration:D,easing:EASE,fill:'forwards'});
      bg.animate([{opacity:1},{opacity:0}],{duration:D*.7,delay:D*.3,easing:'ease',fill:'forwards'});
      // the content and the menu slide in under it (the content waits until the range, rising from the bottom of
      // the screen, has passed over its place)
      contentEls().forEach(function(el,i){
        el.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'none'}],{duration:520,delay:D*.72+i*30,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
      });
      nav.animate([{transform:'translateY(120%)'},{transform:'none'}],{duration:560,delay:D*.5,easing:'cubic-bezier(.2,.7,.2,1)',fill:'backwards'});
      // hand over: the real name and landscape fade in as the travelling copies fade out (hides any sub-pixel difference)
      setTimeout(function(){
        root.classList.remove('cover-on');
        [hName,hLand].forEach(function(el){ el.animate([{opacity:0},{opacity:1}],{duration:220,easing:'ease'}); });
        [cName,cLand].forEach(function(el){ el.animate([{opacity:1},{opacity:0}],{duration:220,easing:'ease',fill:'forwards'}); });
      },D-120);
      setTimeout(function(){
        cover.hidden=true; wrap.inert=false; nav.inert=false;
        state='site';
      },D+120);
    }

    // back to the cover: the same move in reverse
    function back(){
      if(state!=='site') return; state='moving';
      window.scrollTo(0,0);
      clear([cName,cLand,bg,sky,line,enterBtn].concat(contentEls(),[nav]));
      cover.hidden=false; root.classList.add('cover-on'); wrap.inert=true; nav.inert=true;
      var o=offsets();
      contentEls().forEach(function(el){ el.animate([{opacity:1},{opacity:0,transform:'translateY(12px)'}],{duration:260,easing:'ease',fill:'forwards'}); });
      nav.animate([{transform:'none'},{transform:'translateY(120%)'}],{duration:320,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});
      bg.animate([{opacity:0},{opacity:1}],{duration:D*.6,easing:'ease',fill:'backwards'});
      cName.animate([{transform:o.name},{transform:'none'}],{duration:D,easing:EASE,fill:'backwards'});
      cLand.animate([{transform:o.land},{transform:'scale('+zoom()+')'}],{duration:D,easing:EASE,fill:'backwards'});
      sky.animate([{opacity:0},{opacity:1}],{duration:420,delay:D*.7,easing:'ease',fill:'backwards'});
      line.animate([{opacity:0},{opacity:1}],{duration:420,delay:D*.8,easing:'ease',fill:'backwards'});
      enterBtn.animate([{opacity:0},{opacity:1}],{duration:320,delay:D*.8,easing:'ease',fill:'backwards'});
      setTimeout(function(){
        state='cover';
        cLand.setHero(0);                                   // the birds and the swell come back
        clear(contentEls().concat([nav]));                  // the content waits, unseen, under the cover
      },D+40);
    }
  }

  window.addEventListener('hashchange',function(){show(location.hash.slice(1));window.scrollTo({top:0,behavior:calm.matches?'auto':'smooth'});});
  show(location.hash.slice(1)||'work');

  function tick(){
    var d=new Date(Date.now()+3*3600*1000);
    var p=function(n){return (n<10?'0':'')+n;};
    document.getElementById('clock').textContent=p(d.getUTCHours())+':'+p(d.getUTCMinutes());
  }
  tick(); setInterval(tick,30000);
})();
