const $=i=>document.getElementById(i),au=$('au'),SR=44100;
let T=[],len=0,mix=null,url=null,A=null,B=null,timer,dl=null;
const names=[['guitar|guitare','Guitare'],['drums|batterie','Batterie'],['bass|basse','Basse'],['vocals|chant|voix','Chant'],['piano','Piano'],['other|autre','Autres']];
const label=f=>{const b=f.replace(/\.[^.]+$/,''),n=names.find(x=>new RegExp('(^|[^a-zé])('+x[0]+')([^a-zé]|$)','i').test(b));return n?n[1]:b};
const fmt=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const say=t=>$('msg').textContent=t;
const active=()=>{const s=T.some(t=>t.solo);return T.filter(t=>s?t.solo:!t.mute)};
async function add(files){
  const ctx=new OfflineAudioContext(2,1,SR);
  for(const f of files){
    say('Lecture de '+f.name+'…');
    try{const buf=await ctx.decodeAudioData(await f.arrayBuffer());
      T.push({name:label(f.name),buf,vol:1,mute:false,solo:false});}
    catch(e){say('Fichier illisible : '+f.name);return finish()}
  }
  say('');finish();
}
function finish(){if(!T.length)return;if(window.resetGrid)resetGrid();len=Math.max(...T.map(t=>t.buf.length));draw();render();
  $('presets').hidden=false;['play','a','b','clr','exp','seek','rw'].forEach(i=>$(i).disabled=false)}
function draw(){
  const box=$('tracks');box.textContent='';
  T.forEach((t,i)=>{
    const d=document.createElement('div');d.className='tr';
    d.innerHTML='<div class="row"><b></b><button class="s">Isoler</button><button class="m">Couper</button><input type="range" min="0" max="150" aria-label="Volume"><button class="x" aria-label="Retirer">✕</button></div><canvas width="900" height="44"></canvas>';
    d.querySelector('b').textContent=t.name;
    if(t.name==='Guitare'&&t.buf.numberOfChannels>1){const box=d.querySelector('.x');
      for(const[k,txt]of[[0,'Guitare gauche'],[1,'Guitare droite']]){const btn=document.createElement('button');btn.textContent=txt;btn.className=t.side===k?'on':'';
        btn.onclick=()=>{t.side=t.side===k?undefined:k;draw();render()};box.before(btn)}}
    const v=d.querySelector('input');v.value=t.vol*100;
    v.oninput=()=>{t.vol=v.value/100;later()};
    d.querySelector('.s').onclick=()=>{t.solo=!t.solo;sync()};
    d.querySelector('.m').onclick=()=>{t.mute=!t.mute;sync()};
    d.querySelector('.x').onclick=()=>{T.splice(i,1);if(!T.length)return location.reload();finish()};
    const c=d.querySelector('canvas'),g=c.getContext('2d'),x=t.buf.getChannelData(0),step=len/900;
    g.fillStyle='#6d28d9';
    for(let p=0;p<900;p++){let m=0;for(let k=Math.floor(p*step);k<Math.min(x.length,(p+1)*step);k+=16)m=Math.max(m,Math.abs(x[k]));g.fillRect(p,22-m*21,1,Math.max(1,m*42))}
    c.onclick=e=>{au.currentTime=e.offsetX/c.clientWidth*len/SR};
    t.el=d;box.append(d);
  });
  paint();
}
function paint(){const on=active();T.forEach(t=>{t.el.classList.toggle('off',!on.includes(t));t.el.querySelector('.s').classList.toggle('on',t.solo);t.el.querySelector('.m').classList.toggle('on',t.mute)})}
function sync(){paint();render()}
function later(){clearTimeout(timer);timer=setTimeout(render,250)}
function render(){
  const L=new Float32Array(len),R=new Float32Array(len);
  for(const t of active()){const l=t.buf.getChannelData(t.side??0),r=t.side!==undefined?l:t.buf.numberOfChannels>1?t.buf.getChannelData(1):l;
    for(let i=0;i<l.length;i++){L[i]+=l[i]*t.vol;R[i]+=r[i]*t.vol}}
  let pk=1;for(let i=0;i<len;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));
  const pcm=new Int16Array(len*2);
  for(let i=0;i<len;i++){pcm[2*i]=L[i]/pk*32767;pcm[2*i+1]=R[i]/pk*32767}
  mix=pcm;
  const h=new DataView(new ArrayBuffer(44)),w=(o,s)=>[...s].forEach((c,i)=>h.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF');h.setUint32(4,36+pcm.byteLength,true);w(8,'WAVEfmt ');h.setUint32(16,16,true);h.setUint16(20,1,true);h.setUint16(22,2,true);
  h.setUint32(24,SR,true);h.setUint32(28,SR*4,true);h.setUint16(32,4,true);h.setUint16(34,16,true);w(36,'data');h.setUint32(40,pcm.byteLength,true);
  const pos=au.currentTime,was=!au.paused,old=url;
  url=URL.createObjectURL(new Blob([h,pcm],{type:'audio/wav'}));
  au.src=url;if(old)URL.revokeObjectURL(old);
  au.onloadedmetadata=()=>{au.currentTime=pos;speed();if(was)au.play()};
}
function speed(){au.preservesPitch=true;au.playbackRate=$('speed').value/100;$('sv').textContent=$('speed').value+'%'}
function loop(){if(B!==null&&A!==null&&au.currentTime>=B)au.currentTime=A;
  if(len)$('seek').value=au.currentTime/(len/SR)*1000;
  $('time').textContent=fmt(au.currentTime)+' / '+fmt(len/SR)}
function tick(){loop();if(!au.paused)requestAnimationFrame(tick)}
function marks(){$('a').textContent=A===null?'Début boucle':'Début '+fmt(A);$('b').textContent=B===null?'Fin boucle':'Fin '+fmt(B);
  $('a').classList.toggle('on',A!==null);$('b').classList.toggle('on',B!==null)}
au.onplay=()=>{$('play').textContent='❚❚ Pause';tick()};au.onpause=()=>$('play').textContent='▶ Lecture';
au.ontimeupdate=loop;au.onended=()=>{if(A!==null){au.currentTime=A;au.play()}};
$('play').onclick=()=>au.paused?au.play():au.pause();
$('speed').oninput=speed;
$('seek').oninput=()=>{au.currentTime=$('seek').value/1000*len/SR;$('time').textContent=fmt(au.currentTime)+' / '+fmt(len/SR)};
$('rw').onclick=()=>{au.currentTime=0;loop()};
au.onseeked=loop;
$('a').onclick=()=>{A=au.currentTime;if(B!==null&&B<=A)B=null;marks()};
$('b').onclick=()=>{if(au.currentTime>(A??0)+.3){B=au.currentTime;A??=0;marks()}};
$('clr').onclick=()=>{A=B=null;marks()};
const preset=f=>{T.forEach(t=>{t.solo=false;t.mute=f(t)});sync()};
const hasG=()=>T.some(t=>t.name==='Guitare')||(say('Aucune piste nommée « guitare ».'),false);
$('pBack').onclick=()=>hasG()&&preset(t=>t.name==='Guitare');
$('pSolo').onclick=()=>hasG()&&preset(t=>t.name!=='Guitare');
$('pAll').onclick=()=>preset(()=>false);
$('exp').onclick=async()=>{
  clearTimeout(timer);render();
  const from=A===null?0:Math.floor(A*SR),to=B===null?len:Math.min(len,Math.floor(B*SR)),enc=new lamejs.Mp3Encoder(2,SR,192),out=[];
  say('Encodage du MP3…');$('exp').disabled=true;
  for(let i=from,n=0;i<to;i+=1152,n++){const c=Math.min(1152,to-i),l=new Int16Array(c),r=new Int16Array(c);
    for(let k=0;k<c;k++){l[k]=mix[2*(i+k)];r[k]=mix[2*(i+k)+1]}
    out.push(new Uint8Array(enc.encodeBuffer(l,r)));if(n%500===0)await new Promise(s=>setTimeout(s))}
  out.push(new Uint8Array(enc.flush()));
  try{await dl.save({filename:'mix-repet.mp3',data:new Blob(out)});say('MP3 enregistré.')}
  catch(e){say(e.code==='declined'?'Export annulé.':'Export impossible ici.')}
  $('exp').disabled=false;
};
$('file').onchange=e=>{add([...e.target.files]);e.target.value=''};
const dr=$('drop');
addEventListener('dragover',e=>{e.preventDefault();dr.classList.add('over')});
addEventListener('drop',e=>{e.preventDefault();dr.classList.remove('over');add([...e.dataTransfer.files])});
document.querySelectorAll('[data-copy]').forEach(b=>b.onclick=async()=>{try{await navigator.clipboard.writeText($(b.dataset.copy).textContent);b.textContent='Copié'}catch(e){b.textContent='Sélectionne et copie à la main'}});
dl={save:async({filename,data})=>{const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000)}};
$('exp').hidden=false;
