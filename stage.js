// Stage: station layout, hand planner and performer (shared by the app and Node tests)
import {Conductor,norm} from './rig.js';
export const STAGE={Ys:1.0,zc:.36,pod:.12,tilt:.22};
const TC=Math.cos(STAGE.tilt),TS=Math.sin(STAGE.tilt);
// stoties koordinatės -> pasvirusi stotis (pasukta apie X: nugarinė pusė pakelta)
export const tiltPt=p=>[p[0],p[1]*TC-p[2]*TS,p[1]*TS+p[2]*TC];
const FW={pad:[0,-.55,-.83],key:[0,-.35,-.94],knob:[0,-.6,-.8],hover:[0,-.15,-.99]};
const POLE={R:[.25,-.9,.45],L:[-.25,-.9,.45]};
const sstep=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
// ---------- layout (station coordinates, metres) ----------
export function makeLayout(ex){
 const [XL,XR]=ex.keyX,w=(XR-XL)/36,WH=ex.keybed+.013,BH=WH+.013,keys=new Array(61);
 const ws=[0,2,4,5,7,9,11];
 for(let wi=0;wi<36;wi++){const midi=36+Math.floor(wi/7)*12+ws[wi%7];keys[midi-36]={black:false,midi,x:XL+(wi+.5)*w,w,top:WH,z:ex.keyZ1-.035,wi}}
 const bd=[[1,-.09,1],[2,.09,3],[4,-.12,6],[5,0,8],[6,.12,10]];
 for(let o=0;o<5;o++)bd.forEach(([pos,off,semi],bi)=>{const midi=36+o*12+semi;keys[midi-36]={black:true,midi,x:XL+(o*7+pos+off)*w,w:w*.6,top:BH,z:.052,bi:o*5+bi}});
 const [PX0,PX1,PZ0,PZ1]=ex.pads,cw=(PX1-PX0)/4,ch=(PZ1-PZ0)/4,pads=[];
 for(let i=0;i<16;i++)pads.push({x:PX0+(i%4+.5)*cw,z:PZ0+(Math.floor(i/4)+.5)*ch,top:ex.padBed+.008,size:Math.min(cw,ch)-.003});
 const knobs=ex.knobs.map((k,i)=>({x:k[0],z:k[1],r:k[2],top:ex.panel+(i==3?.010:.012)}));
 return{keys,pads,knobs,WH,BH,XL,XR,w,ex}}
export function keyPoint(L,i){const k=L.keys[i];return[k.x,k.top,k.z]}
// ---------- planner: which hand plays what ----------
export function canReach(L,sg,ev){
 if(ev.kind=='pad')return sg=='L'||ev.idx%4==3;
 if(ev.kind=='key'){const x=L.keys[ev.idx].x;return sg=='L'?x<.14:x>-.2}
 if(ev.kind=='knob')return sg=='R';return false}
function evX(L,ev){return ev.kind=='pad'?L.pads[ev.idx].x:ev.kind=='key'?L.keys[ev.idx].x:L.knobs[ev.idx].x}
const PRI={kick:3,snare:3,bass:3,mel:3,knob:2,hat:1};
export function plan(events,L,{speed=2.3}={}){
 const hs={L:{free:-9,x:-.2},R:{free:-9,x:.25}},seq={L:[],R:[]};let dropped=0;
 const state=sg=>{const s=seq[sg],last=s[s.length-1],prev=s[s.length-2];return last?{last,prevFree:prev?prev.t+prev.dur:-9,prevX:prev?evX(L,prev):(sg=='L'?-.2:.25)}:null};
 const fits=(sg,ev,free,x0)=>ev.t-free>=.05+Math.abs(evX(L,ev)-x0)/speed;
 for(const ev of events){const x=evX(L,ev),ok=[];
  for(const sg of['L','R']){if(canReach(L,sg,ev)&&fits(sg,ev,hs[sg].free,hs[sg].x))ok.push(sg)}
  if(ok.length){const sg=ok.includes(ev.pref)?ev.pref:ok.sort((a,b)=>Math.abs(hs[a].x-x)-Math.abs(hs[b].x-x))[0];
   seq[sg].push({...ev,hand:sg});hs[sg].free=ev.t+ev.dur;hs[sg].x=x;continue}
  // visi užimti: pakeisti mažesnio prioriteto paskutinį įvykį
  let done=false;
  for(const sg of['L','R']){if(!canReach(L,sg,ev))continue;const st=state(sg);
   if(st&&(PRI[st.last.src]||2)<(PRI[ev.src]||2)&&fits(sg,ev,st.prevFree,st.prevX)){seq[sg].pop();seq[sg].push({...ev,hand:sg});hs[sg].free=ev.t+ev.dur;hs[sg].x=x;done=true;break}}
  if(!done)dropped++}
 return{seq,dropped}}
// ---------- performer ----------
export class Performer{
 constructor(boneDefs,condExtras,layout){this.c=new Conductor(boneDefs,condExtras);this.L=layout;
  this.H={L:this.mk(-.2,-.02),R:this.mk(.22,.04)};this.lean=.15;this.bx=0;this.yaw=0;this.nod=0;this.headYaw=0}
 mk(x,z){return{kind:'hover',i:0,x,z,p:0,pre:0,hold:0,until:0,c:[x,.237,z],curl:.1}}
 point(h){const L=this.L,e=Math.max(h.p,h.pre*.97),up=.075*(1-e);
  if(h.kind=='pad'){const p=L.pads[h.i];return[p.x,p.top-.004*h.p+up,p.z]}
  if(h.kind=='key'){const k=L.keys[h.i];return[k.x,k.top-(k.black?.004:.005)*h.p+up,k.z]}
  if(h.kind=='knob'){const k=L.knobs[h.i];return[k.x,k.top+.003+.06*(1-e)*.8,k.z]}
  return[h.x,L.WH+.09,h.z]}
 approach(sg,ev,until){const h=this.H[sg];if(h.kind!=ev.kind||h.i!=ev.idx){h.kind=ev.kind;h.i=ev.idx;h.p=0;}h.until=until}
 trigger(sg,kind,i,t,dur){const h=this.H[sg];h.kind=kind;h.i=i;h.p=1;h.pre=0;h.hold=t+dur;h.until=t+dur+.3}
 hover(sg,x,z){const h=this.H[sg];if(h.kind!='hover'&&(h.p>.05||this.t<h.until))return;h.kind='hover';h.x=x;h.z=z;h.p=0;h.pre=0}
 step(dt,t,E){this.t=t;const k3=1-Math.exp(-dt*3);
  for(const sg of['L','R']){const h=this.H[sg];
   if(h.kind!='hover'&&t>h.until&&h.p<.05)h.kind='hover';
   if(t>h.hold)h.p*=Math.exp(-dt*(h.kind=='knob'?3:9));
   const q=this.point(h),moving=h.p>.3?26:9,kxz=1-Math.exp(-dt*moving),ky=1-Math.exp(-dt*(q[1]<h.c[1]?34:12));
   h.c[0]+=(q[0]-h.c[0])*kxz;h.c[2]+=(q[2]-h.c[2])*kxz;h.c[1]+=(q[1]-h.c[1])*ky;
   h.curl+=((.12+.5*h.p)-h.curl)*(1-Math.exp(-dt*25))}
  const A=this.H,wL=.3+1.6*Math.max(A.L.p,A.L.pre)+(A.L.kind!='hover'?.6:0),wR=.3+1.6*Math.max(A.R.p,A.R.pre)+(A.R.kind!='hover'?.6:0);
  const ax=(A.L.c[0]+A.R.c[0])/2,bt=((A.L.c[0]+.12)*wL+(A.R.c[0]-.12)*wR)/(wL+wR);
  this.bx+=(Math.max(-.55,Math.min(.55,bt))-this.bx)*(1-Math.exp(-dt*3.5));
  this.yaw+=(-Math.atan(ax*.5)*.35-this.yaw)*k3;this.nod*=Math.exp(-dt*6);
  this.headYaw+=(-Math.atan((ax-this.bx)*1.5)*.5-this.headYaw)*k3;
  const o=[this.bx,STAGE.pod,STAGE.zc],S=[0,STAGE.Ys,0],loc=c=>{const q=tiltPt(c);return[q[0]+S[0]-o[0],q[1]+S[1]-o[1],q[2]+S[2]-o[2]]},hs={};
  for(const sg of['L','R']){const h=this.H[sg];hs[sg]={contact:loc(h.c),fwd:norm(FW[h.kind].slice()),palm:[0,-1,0],curl:h.curl,pole:POLE[sg]}}
  const c=this.c;let need=0;
  for(let l=0;l<=.7;l+=.02){c.torso({lean:l,yaw:this.yaw});need=l;if(c.reachable('L',hs.L.contact,hs.L.fwd,hs.L.palm,.98)<=1&&c.reachable('R',hs.R.contact,hs.R.fwd,hs.R.palm,.98)<=1)break}
  this.lean+=(need+.05*(E||0)-this.lean)*(1-Math.exp(-dt*(need>this.lean?9:3)));
  c.pose({lean:this.lean,yaw:this.yaw,roll:Math.sin(t*.6)*.02*Math.min(1,(E||0)*3),nod:this.nod*.25+.05,headYaw:this.headYaw,L:hs.L,R:hs.R});return this}
}
// ---------- playback: follows audio time, presses exactly when the sound happens ----------
export class Playback{
 constructor(perf,seq,onPress,{look=.5,preT=.12}={}){this.p=perf;this.seq=seq;this.cb=onPress;this.look=look;this.preT=preT;this.i={L:0,R:0};this.prevEnd={L:-9,R:-9};this.last=-1}
 seek(now){for(const sg of['L','R']){const s=this.seq[sg];let a=0;while(a<s.length&&s[a].t<now-.05)a++;this.i[sg]=a}}
 update(now){if(this.last<0||now<this.last-.3||now>this.last+1)this.seek(now);this.last=now;
  for(const sg of['L','R']){const s=this.seq[sg],ev=s[this.i[sg]];if(!ev)continue;const h=this.p.H[sg];
   if(now-ev.t>.25){this.i[sg]++;continue}
   if(ev.t-now<this.look&&now>=this.prevEnd[sg]){this.p.approach(sg,ev,ev.t+.3);h.pre=sstepd((now-(ev.t-this.preT))/this.preT)}
   if(now>=ev.t){this.p.trigger(sg,ev.kind,ev.idx,now,ev.kind=='knob'?ev.dur:Math.max(.06,ev.dur));this.cb(sg,ev,now);this.prevEnd[sg]=ev.t+ev.dur;this.i[sg]++}}}
}
const sstepd=sstep;
