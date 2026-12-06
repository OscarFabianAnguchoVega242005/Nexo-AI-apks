/* ===== CONFIGURA AQUÍ =====
   /descargar (functions/descargar.js) entrega el APK de la última release desde
   este dominio: Android usa su gestor de descargas (notificación con progreso
   y tocar para instalar) sin salir de la página. */
const APK_URL = "/descargar";
/* ========================= */
const toast = document.getElementById('toast');
function show(msg){toast.textContent=msg;toast.classList.add('show');clearTimeout(show.t);show.t=setTimeout(()=>toast.classList.remove('show'),3500)}
['dl','dl2'].forEach(id=>{
  const a=document.getElementById(id);
  if(APK_URL){a.href=APK_URL;a.setAttribute('download','NexoAI.apk')}
  else a.addEventListener('click',e=>{e.preventDefault();show('El APK aún no está enlazado a esta página.')});
});

/* ===== Auto-actualización =====
   1) Versión: consulta el último release público de GitHub cada ~90 s mientras
      la pestaña está visible y al volver a verla. No consulta si está oculta.
      Si GitHub responde 403/429 (límite de 60 consultas/hora por IP) o falla,
      se queda el último valor bueno y espera más (retroceso hasta 15 min).
   2) Contenido: cada ~3 min compara el index.html publicado con el que se abrió;
      si cambió, recarga la página (el navegador conserva el scroll).
   No se guarda nada en el navegador. */
(function(){
  const API="https://api.github.com/repos/OscarFabianAnguchoVega242005/Nexo-AI-apks/releases/latest";
  const POLL_MS=90*1000, HTML_MS=3*60*1000, MIN_GAP=30*1000, MAX_BACKOFF=15*60*1000;
  const badge=document.getElementById('badge-txt');
  const shaRow=document.getElementById('sha-row'), shaCode=document.getElementById('apk-sha');
  let lastTry=0, backoff=0, timer=null, busy=false;

  /* El título de la release se sincroniza con el manifiesto del APK por GitHub Actions. */
  function paint(r){
    const titleVersion=String(r.name||'').match(/(?:^|\s)v?(\d+(?:\.\d+){1,3})\s*$/i);
    const ver=titleVersion?titleVersion[1]:String(r.tag_name||'').replace(/^[vV]/,'').trim();
    if(!ver) return;
    const asset=(r.assets||[]).find(a=>a.name==='NexoAI.apk');
    const mb=asset&&asset.size?Math.max(1,Math.round(asset.size/1e6)):0;
    const t='Versión '+ver+' · Android'+(mb?' · '+mb+' MB':'');
    if(badge.textContent!==t) badge.textContent=t;
    /* Huella publicada por GitHub para el asset (la Action la comprueba y sube NexoAI.apk.sha256). */
    const digest=asset&&typeof asset.digest==='string'?asset.digest.match(/^sha256:([0-9a-f]{64})$/):null;
    if(digest&&shaCode.textContent!==digest[1]){ shaCode.textContent=digest[1]; shaRow.hidden=false; }
  }
  async function checkRelease(){
    if(document.hidden||busy) return;
    busy=true; lastTry=Date.now();
    try{
      const res=await fetch(API,{cache:'no-cache',headers:{Accept:'application/vnd.github+json'}});
      if(res.status===403||res.status===429){
        backoff=Math.min(MAX_BACKOFF,Math.max(5*60*1000,backoff*2));
        const reset=+res.headers.get('x-ratelimit-reset');
        if(reset) backoff=Math.min(MAX_BACKOFF,Math.max(backoff,reset*1000-Date.now()+2000));
      }else if(res.ok){ backoff=0; paint(await res.json()); }
      else backoff=Math.min(MAX_BACKOFF,Math.max(POLL_MS*2,backoff*2));
    }catch(e){ backoff=Math.min(MAX_BACKOFF,Math.max(POLL_MS*2,backoff*2)); }
    busy=false; schedule();
  }
  function schedule(){
    clearTimeout(timer);
    timer=setTimeout(checkRelease,(backoff||POLL_MS)*(0.9+Math.random()*0.2));
  }

  /* contenido del propio HTML */
  let baseHash=null, htmlBusy=false;
  async function pageHash(){
    const res=await fetch(location.pathname,{cache:'no-store'});
    if(!res.ok) throw new Error('http '+res.status);
    const t=await res.text(); let h=5381;
    for(let i=0;i<t.length;i++) h=((h<<5)+h+t.charCodeAt(i))|0;
    return t.length+':'+h;
  }
  async function checkHtml(){
    if(document.hidden||htmlBusy) return;
    htmlBusy=true;
    try{
      const h=await pageHash();
      if(baseHash===null) baseHash=h;
      else if(h!==baseHash) location.reload();
    }catch(e){}
    htmlBusy=false;
  }

  document.addEventListener('visibilitychange',()=>{
    if(document.hidden) return;
    if(Date.now()-lastTry>=MIN_GAP) checkRelease(); else schedule();
    checkHtml();
  });
  checkRelease(); checkHtml();
  setInterval(checkHtml,HTML_MS);
})();
