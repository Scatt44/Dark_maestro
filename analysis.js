// Offline music analysis: drums (pads), bass + melody (keys), slow timbre changes (knobs).
// Pure JS (no DOM) so it runs in the browser and in Node tests.
function makeFFT(N){const lv=Math.log2(N)|0,rev=new Uint32Array(N),cs=new Float64Array(N/2),sn=new Float64Array(N/2);
 for(let i=0;i<N;i++){let r=0;for(let b=0;b<lv;b++)if(i&(1<<b))r|=1<<(lv-1-b);rev[i]=r}
 for(let i=0;i<N/2;i++){cs[i]=Math.cos(2*Math.PI*i/N);sn[i]=-Math.sin(2*Math.PI*i/N)}
 return(re,im)=>{for(let i=0;i<N;i++){const j=rev[i];if(j>i){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
  for(let s=2;s<=N;s<<=1){const h=s>>1,st=N/s;for(let k=0;k<N;k+=s)for(let j=0,t=0;j<h;j++,t+=st){const a=k+j,b=a+h,xr=re[b]*cs[t]-im[b]*sn[t],xi=re[b]*sn[t]+im[b]*cs[t];re[b]=re[a]-xr;im[b]=im[a]-xi;re[a]+=xr;im[a]+=xi}}}}
const hann=N=>{const w=new Float64Array(N);for(let i=0;i<N;i++)w[i]=.5-.5*Math.cos(2*Math.PI*i/N);return w};
function decimate(x,f){if(f<=1)return x;const n=Math.floor(x.length/f),y=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let k=0;k<f;k++)s+=x[i*f+k];y[i]=s/f}return y}
function median(a){const b=Array.from(a).sort((x,y)=>x-y);return b[b.length>>1]||0}
function peaks(flux,hopSec,{minGap,k=1.4,win=22,floor=.02}){ // adaptive threshold peak picking
 const n=flux.length,out=[];let mx=0;for(let i=0;i<n;i++)mx=Math.max(mx,flux[i]);if(mx<=0)return out;let lastT=-9;
 for(let i=2;i<n-2;i++){const v=flux[i];if(v<flux[i-1]||v<flux[i+1]||v<flux[i-2]||v<flux[i+2])continue;
  const a=Math.max(0,i-win),b=Math.min(n,i+win);let s=0;for(let j=a;j<b;j++)s+=flux[j];const mean=s/(b-a);
  if(v>mean*k+floor*mx){const t=i*hopSec;if(t-lastT>=minGap){out.push({t,v:v/mx});lastT=t}else if(out.length&&v>out[out.length-1].v*mx){out[out.length-1]={t,v:v/mx};lastT=t}}}
 return out}
export async function analyze(mono,sr,opt={},progress=()=>{}){
 const yieldUI=()=>new Promise(r=>setTimeout(r,0));
 const maxSec=opt.maxSec||1200,n=Math.min(mono.length,Math.floor(maxSec*sr)),x=mono.subarray(0,n);
 const d2=Math.max(1,Math.round(sr/22050)),fs2=sr/d2,x2=decimate(x,d2);
 const d4=d2*2,fs4=sr/d4,x4=decimate(x,d4);
 // ---------- drums + timbre (fs2) ----------
 const N2=1024,H2=512,fft2=makeFFT(N2),w2=hann(N2),hop2=H2/fs2,F2=Math.max(0,Math.floor((x2.length-N2)/H2));
 const bin2=f=>Math.max(1,Math.min(N2/2-1,Math.round(f/(fs2/N2))));
 const bL=[bin2(30),bin2(150)],bM=[bin2(300),bin2(3000)],bH=[bin2(5500),Math.min(N2/2-1,bin2(10500))];
 const fl={L:new Float32Array(F2),M:new Float32Array(F2),H:new Float32Array(F2)},en={L:new Float32Array(F2),M:new Float32Array(F2),H:new Float32Array(F2)};
 const cent=new Float32Array(F2),rms=new Float32Array(F2);
 let prev=new Float32Array(N2/2),re=new Float64Array(N2),im=new Float64Array(N2);
 for(let f=0;f<F2;f++){const o=f*H2;let e=0;for(let i=0;i<N2;i++){const v=x2[o+i];re[i]=v*w2[i];im[i]=0;e+=v*v}rms[f]=Math.sqrt(e/N2);fft2(re,im);
  const cur=new Float32Array(N2/2);let cs=0,cw=0;for(let k=1;k<N2/2;k++){const m=Math.hypot(re[k],im[k]);cur[k]=Math.log1p(m*20);cs+=m*k;cw+=m}cent[f]=cw>0?cs/cw*(fs2/N2):0;
  for(const [nm,b] of[['L',bL],['M',bM],['H',bH]]){let s=0,ee=0;for(let k=b[0];k<=b[1];k++){const d=cur[k]-prev[k];if(d>0)s+=d;ee+=cur[k]}fl[nm][f]=s/(b[1]-b[0]+1);en[nm][f]=ee/(b[1]-b[0]+1)}
  prev=cur;if(f%400==0){progress(.4*f/F2);await yieldUI()}}
 const kicks=peaks(fl.L,hop2,{minGap:.1,k:1.5}),mids=peaks(fl.M,hop2,{minGap:.11,k:1.5}),hats=peaks(fl.H,hop2,{minGap:.06,k:1.45});
 const near=(arr,t,d)=>arr.some(p=>Math.abs(p.t-t)<d);
 // klasifikacija: kick = žemų dažnių smūgis be aukštų; snare = aukšti+vidutiniai; hat = aukšti be stipraus vidurio
 const mxn=a=>{let m=1e-9;for(let i=0;i<a.length;i++)m=Math.max(m,a[i]);return m},nL=mxn(fl.L),nM=mxn(fl.M),nH=mxn(fl.H);
 const at=(a,t,nn)=>{const i=Math.round(t/hop2);let m=0;for(let j=i-2;j<=i+2;j++)m=Math.max(m,a[j]||0);return m/nn};
 const events=[],BIAS=opt.bias??-.026;
 for(const k of kicks){if(at(fl.H,k.t,nH)<.3&&at(en.L,k.t,mxn(en.L))>.15)events.push({t:k.t-BIAS,kind:'pad',idx:12,vel:k.v,dur:.09,pref:'L',src:'kick'})}
 for(const h of hats){const m=at(fl.M,h.t,nM);if(m<.38)events.push({t:h.t-BIAS,kind:'pad',idx:15,vel:h.v,dur:.07,pref:'R',src:'hat'});else events.push({t:h.t-BIAS,kind:'pad',idx:13,vel:h.v,dur:.09,pref:'L',src:'snare'})}
 // ---------- pitch (fs4): bass + melody ----------
 const N4=4096,H4=512,fft4=makeFFT(N4),w4=hann(N4),hop4=H4/fs4,F4=Math.max(0,Math.floor((x4.length-N4)/H4));
 const df=fs4/N4,regs={bass:[40,220],mel:[220,1400]};const track={bass:new Array(F4),mel:new Array(F4)};
 const mag=new Float32Array(N4/2);let gmax={bass:1e-9,mel:1e-9};const raw={bass:[],mel:[]};
 re=new Float64Array(N4);im=new Float64Array(N4);
 for(let f=0;f<F4;f++){const o=f*H4;for(let i=0;i<N4;i++){re[i]=x4[o+i]*w4[i];im[i]=0}fft4(re,im);for(let k=1;k<N4/2;k++)mag[k]=Math.log1p(Math.hypot(re[k],im[k])*8);
  let bassF0=0;
  for(const r of['bass','mel']){const [lo,hi]=regs[r];let best=-1,bs=-1,sum=0,cnt=0,lvl=0;
   if(r=='mel'&&bassF0>0){for(let h=1;h<=10;h++){const kc=Math.round(bassF0*h/df);for(let q=kc-1;q<=kc+1;q++)if(q>0&&q<N4/2)mag[q]*=.45}}
   const kmin=Math.max(2,Math.floor(lo/df)),kmax=Math.min(N4/2-1,Math.ceil(hi/df));
   for(let k=kmin;k<=kmax;k++){let s=0,wt=1;for(let h=1;h<=4;h++){const kk=Math.round(k*h);if(kk>=N4/2-1)break;s+=wt*Math.max(mag[kk],.5*(mag[kk-1]||0),.5*(mag[kk+1]||0));wt*=.8}
    sum+=s;cnt++;if(s>bs){bs=s;best=k}}
   // parabolic refine
   let kf=best;if(best>1&&best<N4/2-1){const a=mag[best-1],b=mag[best],c=mag[best+1],d=a-2*b+c;if(d<0)kf=best+.5*(a-c)/d}
   const f0=kf*df,mean=sum/cnt;lvl=mag[best];
   raw[r].push({midi:69+12*Math.log2(f0/440),score:bs-mean,lvl,f0});gmax[r]=Math.max(gmax[r],bs-mean);
   if(r=='bass')bassF0=(bs-mean>(gmax.bass*.38))?f0:0}
  if(f%200==0){progress(.4+.5*f/F4);await yieldUI()}}
 for(const r of['bass','mel']){const arr=raw[r],thr=gmax[r]*(r=='bass'?.38:.42);
  const midi=arr.map(a=>a.score>thr?Math.round(a.midi):-1);
  // 3-frame median smoothing of note numbers
  const sm=midi.map((m,i)=>{const w=[midi[i-1]??-1,m,midi[i+1]??-1].sort((a,b)=>a-b);return w[1]});
  const split=r=='bass'?kicks:mids;let i=0;
  while(i<sm.length){if(sm[i]<0){i++;continue}let j=i;while(j<sm.length&&sm[j]===sm[i])j++;
   const t0=i*hop4,t1=j*hop4,dur=t1-t0;
   if(dur>=.09){let m=sm[i];if(r=='bass'){while(m>59)m-=12;while(m<36)m+=12}else{while(m>96)m-=12;while(m<60)m+=12}
    const lead=i*hop4+N4/2/fs4*(r=='bass'?.55:.95);let starts=[lead];
    for(const p of split){if(r=='mel'&&(dur<.55||p.v<.45||near(hats,p.t,.045)))continue;if(p.t>lead+.2&&p.t<t1+N4/2/fs4*.5-.1&&starts.every(q=>Math.abs(q-p.t)>.18))starts.push(p.t)}
    starts.sort((a,b)=>a-b);
    starts.forEach((st,qi)=>{let t=st;if(qi==0){let bd=.16,bt=-1;for(const p of split.concat(mids)){const d=Math.abs(p.t-t);if(d<bd){bd=d;bt=p.t}}if(bt>=0)t=bt}
     const nxt=starts[qi+1]??(t1+N4/2/fs4*.5);events.push({t:Math.max(0,t),kind:'key',idx:m-36,vel:.7,dur:Math.max(.08,Math.min(nxt-t-.03,1.5)),pref:r=='bass'?'L':'R',src:r})})}
   i=j}}
 // ---------- knobs: slow timbre / loudness moves ----------
 const feats=[cent,Float32Array.from(en.H),Float32Array.from(en.L),rms];
 const norm=feats.map(a=>{const s=Array.from(a).sort((p,q)=>p-q),lo=s[Math.floor(s.length*.05)],hi=s[Math.floor(s.length*.95)]||1;return{lo,span:Math.max(1e-6,hi-lo)}});
 const wSec=1.0,stepF=Math.round(wSec/hop2),knobs=[];
 for(let ki=0;ki<4;ki++){const a=feats[ki],{lo,span}=norm[ki];const smv=new Float32Array(a.length);let acc=a[0];const al=1-Math.exp(-hop2/.5);for(let i=0;i<a.length;i++){acc+=(a[i]-acc)*al;smv[i]=Math.max(0,Math.min(1,(acc-lo)/span))}
  let lastT=-9;for(let i=0;i+stepF<smv.length;i+=Math.round(.25/hop2)){const d=smv[i+stepF]-smv[i];const t=i*hop2;
   if(Math.abs(d)>.22&&t-lastT>2.2){events.push({t,kind:'knob',idx:ki,vel:Math.abs(d),dur:wSec,from:smv[i],to:smv[i+stepF],pref:'R'});lastT=t}}}
 events.sort((a,b)=>a.t-b.t);progress(1);if(opt.debug)return{fl,en,hop2,kicks,mids,hats};
 return{events,duration:n/sr,stats:{kicks:kicks.length,mids:mids.length,hats:hats.length,bass:events.filter(e=>e.src=='bass').length,mel:events.filter(e=>e.src=='mel').length,knobs:events.filter(e=>e.kind=='knob').length}}}
