(()=>{
const R=11025,N=4096,H=1024,F=256;
let D=null,off=0,shift=0,bars=[],edits={};
window.resetGrid=()=>{D=null;edits={};$('gctl').hidden=true;$('gbox').hidden=false};
const down=list=>{const o=new Float32Array(Math.floor(len/4));for(const t of list)for(let c=0;c<t.buf.numberOfChannels;c++){const x=t.buf.getChannelData(c),g=t.vol/t.buf.numberOfChannels;
  for(let i=0;i<o.length&&i*4+3<x.length;i++)o[i]+=g*(x[4*i]+x[4*i+1]+x[4*i+2]+x[4*i+3])/4}return o};
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j|=b;if(i<j){[re[i],re[j]]=[re[j],re[i]]}}
  for(let l=2;l<=n;l*=2){const a=-2*Math.PI/l,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=l){let cr=1,ci=0;for(let k=0;k<l/2;k++){const p=i+k,q=p+l/2,xr=re[q]*cr-im[q]*ci,xi=re[q]*ci+im[q]*cr;
    re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t}}}}
const pause=()=>new Promise(r=>setTimeout(r));
async function peaks(x){const win=Float32Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N)),out=[];
  for(let s=0,n=0;s<x.length;s+=H,n++){const re=new Float64Array(N),im=new Float64Array(N);
    for(let i=0;i<N;i++){const k=s+i-N/2;re[i]=(k>=0&&k<x.length?x[k]:0)*win[i]}fft(re,im);
    const m=new Float64Array(700);for(let k=0;k<700;k++)m[k]=Math.hypot(re[k],im[k]);
    let top=0;for(let k=20;k<660;k++)top=Math.max(top,m[k]);const p=[];
    for(let k=20;k<660;k++)if(m[k]>top*.05&&m[k]>1&&m[k]>m[k-1]&&m[k]>=m[k+1]){const a=Math.log(m[k-1]+1e-9),b=Math.log(m[k]),c=Math.log(m[k+1]+1e-9),d=.5*(a-c)/(a-2*b+c),f=(k+d)*R/N;
      p.push([69+12*Math.log2(f/440),Math.sqrt(m[k]),f])}
    out.push(p);if(n%100===0)await pause()}
  let sx=0,sy=0;for(const p of out)for(const[m,w]of p){sx+=w*Math.cos(2*Math.PI*m);sy+=w*Math.sin(2*Math.PI*m)}
  const tune=Math.atan2(sy,sx)/(2*Math.PI);
  return out.map(p=>{const c=new Float64Array(12),b=new Float64Array(12);for(const[m,w,f]of p){const n=Math.round(m-tune),pc=((n%12)+12)%12;c[pc]+=w;if(f<220)b[pc]+=w}return{c,b}})}
function onsets(x){const e=[];let prev=0;for(let s=0;s+F<=x.length;s+=F){let v=0;for(let i=s;i<s+F;i++){const d=x[i]-(i?x[i-1]:0);v+=d*d+x[i]*x[i]*.3}v=Math.log(1+100*Math.sqrt(v/F));e.push(Math.max(0,v-prev));prev=v}return e}
const at=(e,i)=>{const k=Math.floor(i),f=i-k;return(e[k]||0)*(1-f)+(e[k+1]||0)*f};
function comb(e,bpm){const p=60*R/F/bpm;let best=[0,0];for(let ph=0;ph<p;ph+=.5){let v=0,n=0;for(let i=ph;i<e.length;i+=p){v+=at(e,i);n++}if(v/n>best[0])best=[v/n,ph]}return best}
function tempo(e){const fps=R/F,m=e.reduce((a,b)=>a+b,0)/e.length,z=e.map(v=>v-m);let best=0,bpm=120;
  for(let l=Math.floor(fps*60/190);l<=Math.ceil(fps*60/70);l++){let v=0;for(let i=l;i<z.length;i++)v+=z[i]*z[i-l];const b=60*fps/l,w=Math.exp(-.5*(Math.log2(b/120)/.9)**2);if(v*w>best){best=v*w;bpm=b}}
  let sc=0,fine=bpm;for(let b=bpm*.96;b<=bpm*1.04;b+=.05){const v=comb(e,b)[0];if(v>sc){sc=v;fine=b}}return Math.round(fine*10)/10}
function compute(){
  const bpm=+$('bpm').value,bpb=+$('bpb').value;if(!(bpm>=40&&bpm<=240))return;
  const per=60/bpm,first=(comb(D.on,bpm)[1]*F/R)%per,dur=len/SR,times=[];
  for(let t=first;t<dur-per/2;t+=per)times.push(t);
  const beats=times.map(t=>{const c=new Float64Array(12),b=new Float64Array(12);let a=Math.round(t*R/H),z=Math.max(a+1,Math.round((t+per)*R/H));
    for(let i=a;i<z&&i<D.ch.length;i++)for(let k=0;k<12;k++){c[k]+=D.ch[i].c[k];b[k]+=D.ch[i].b[k]}return{c,b,e:c.reduce((x,y)=>x+y,0)/(z-a)}});
  const loud=[...beats.map(b=>b.e)].sort((a,b)=>a-b)[Math.floor(beats.length*.7)]||1;
  const em=beats.map(({c,b,e})=>{const n=Math.hypot(...c)||1,bn=Math.hypot(...b)||1,s=[];
    for(let q=0;q<2;q++)for(let r=0;r<12;r++)s.push((c[r]+c[(r+(q?3:4))%12]*.8+c[(r+7)%12]*.8)/(n*1.51)+.25*b[r]/bn);
    s.push(e<loud*.12?2:0);return s});
  let sc=em[0]?.slice()||[];const back=[];
  for(let i=1;i<em.length;i++){let j=0;sc.forEach((v,k)=>{if(v>sc[j])j=k});const top=sc[j];
    back[i]=[];sc=sc.map((v,k)=>{const stay=v>=top-.12;back[i][k]=stay?k:j;return em[i][k]+(stay?v:top-.12)})}
  const path=[];let k=0;sc.forEach((v,i)=>{if(v>sc[k])k=i});for(let i=em.length-1;i>=0;i--){path[i]=k;if(i)k=back[i][k]}
  const hist=Array(bpb).fill(0);path.forEach((v,i)=>{if(i&&v!==path[i-1])hist[i%bpb]++});
  off=(hist.indexOf(Math.max(...hist))+shift)%bpb;
  const names=path.map((v,i)=>{if(v===24)return null;const r=v%12;let a=i,z=i;while(a>0&&path[a-1]===v)a--;while(z<path.length-1&&path[z+1]===v)z++;
    let rt=0,th=0;for(let j=a;j<=z;j++){rt+=beats[j].c[r];th+=Math.max(beats[j].c[(r+3)%12],beats[j].c[(r+4)%12])}
    return{r,q:th<rt*.2?'5':v>11?'m':''}});
  bars=[];for(let i=off?off-bpb:0;i<names.length;i+=bpb){const chords=[];for(let j=Math.max(0,i);j<Math.min(names.length,i+bpb);j++){const n=names[j];if(!chords.length||JSON.stringify(n)!==JSON.stringify(chords[chords.length-1]))chords.push(n)}
    bars.push({t:times[Math.max(0,i)],chords})}
  edits={};show();
}
const EN=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'],FR=['Do','Do#','Ré','Mib','Mi','Fa','Fa#','Sol','Lab','La','Sib','Si'];
const txt=(b,i)=>edits[i]??b.chords.map(c=>c?($('nota').value==='1'?FR:EN)[c.r]+c.q:'–').join(' ');
function show(){const g=$('grid');g.textContent='';bars.forEach((b,i)=>{const d=document.createElement('div'),n=document.createElement('small'),c=document.createElement('div');d.className='bar';n.textContent=i+1;
  for(const w of txt(b,i).split(' ')){const sp=document.createElement('span');sp.textContent=w;c.append(sp)}d.append(n,c);
  d.onclick=()=>{if(!$('edit').checked){au.currentTime=b.t;return}if(d.querySelector('input'))return;const inp=document.createElement('input');inp.value=txt(b,i);c.replaceWith(inp);inp.focus();
    inp.onblur=()=>{edits[i]=inp.value.trim()||'–';show()};inp.onkeydown=e=>{if(e.key==='Enter')inp.blur()}};g.append(d)});mark()}
let cur=-1;function mark(){const t=au.currentTime+.05;let i=-1;while(i+1<bars.length&&bars[i+1].t<=t)i++;const c=$('grid').children;
  if(c[cur])c[cur].classList.remove('now');if(c[i])c[i].classList.add('now');cur=i}
au.addEventListener('timeupdate',mark);au.addEventListener('seeked',mark);
(function follow(){if(!au.paused)mark();requestAnimationFrame(follow)})();
$('find').onclick=async()=>{const b=$('find');b.disabled=true;say('Analyse des accords, patiente un peu…');await pause();
  const harm=T.filter(t=>!['Batterie','Chant'].includes(t.name)),dr=T.filter(t=>t.name==='Batterie'),src=T.slice();
  const ch=await peaks(down(harm.length?harm:T)),on=onsets(down(dr.length?dr:T));
  b.disabled=false;say('');if(src.length!==T.length)return;
  D={ch,on};shift=0;$('bpm').value=tempo(on);$('gctl').hidden=false;compute()};
$('bpm').onchange=compute;$('bpb').onchange=()=>{shift=0;compute()};
$('half').onclick=()=>{$('bpm').value=+$('bpm').value/2;compute()};$('dbl').onclick=()=>{$('bpm').value=+$('bpm').value*2;compute()};
$('shift').onclick=()=>{shift++;compute()};$('nota').onchange=show;
$('cg').onclick=async()=>{let out='';bars.forEach((b,i)=>{out+='| '+txt(b,i).padEnd(10)+(i%4===3?'|\n':'')});try{await navigator.clipboard.writeText(out);say('Grille copiée.')}catch(e){say('Copie impossible ici.')}};
})();
