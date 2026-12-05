// Performer: decides what the two hands do and turns it into a pose for rig.js (shared by the app and the Node tests)
import {Conductor,len,sub,add,mul,norm} from './rig.js';
export const STAGE={Ys:1.0,zc:.36,pod:.12};
const FW={pad:[0,-.55,-.83],key:[0,-.35,-.94],knob:[0,-.6,-.8],hover:[0,-.15,-.99]};
const POLE={R:[.25,-.9,.45],L:[-.25,-.9,.45]};
const ease=(a,b,k)=>a+(b-a)*k;
export class Performer{
 constructor(boneDefs,condExtras,st){this.c=new Conductor(boneDefs,condExtras);this.st=st;
  this.H={L:this.mk(-.22,-.05),R:this.mk(.2,.05)};this.lean=.15;this.bx=0;this.yaw=0;this.nod=0;this.headYaw=0;this.sway=0;this.t=0}
 mk(x,z){return{kind:'hover',i:0,x,z,p:0,until:0,c:[x,.237,z],curl:.1}}
 // target point (station coordinates) for a hand
 point(h){const s=this.st;
  if(h.kind=='pad'){const p=s.pads[h.i];return[p[0],s.padTop-.006*h.p+.075*(1-h.p),p[1]]}
  if(h.kind=='wkey'){const k=s.whiteKeys[h.i];return[k[0],s.ytop-.006*h.p+.075*(1-h.p),s.keyZ1-.035]}
  if(h.kind=='bkey'){const k=s.blackKeys[h.i];return[k[0],s.ytop+.012-.006*h.p+.075*(1-h.p),.05]}
  if(h.kind=='knob'){const k=s.knobs[h.i];return[k[0],s.padTop+.022-.004*h.p+.07*(1-h.p),k[1]]}
  return[h.x,s.ytop+.09+.03*(1-h.p),h.z]}
 trigger(sg,kind,i,t){const h=this.H[sg];h.kind=kind;h.i=i;h.p=1;h.until=t+(kind=='knob'?1.2:.35);
  const q=this.point({...h,p:0});h.x=q[0];h.z=q[2]}
 hover(sg,x,z){const h=this.H[sg];h.kind='hover';h.x=x;h.z=z;h.p=0}
 step(dt,t,E){this.t=t;const k3=1-Math.exp(-dt*3);
  for(const sg of['L','R']){const h=this.H[sg];
   if(h.kind!='hover'&&t>h.until&&h.p<.05){h.kind='hover'}
   h.p*=Math.exp(-dt*(h.kind=='knob'?1.2:7));
   const q=this.point(h),kxz=1-Math.exp(-dt*(h.p>.3?24:10)),ky=1-Math.exp(-dt*(q[1]<h.c[1]?30:11));
   h.c[0]+=(q[0]-h.c[0])*kxz;h.c[2]+=(q[2]-h.c[2])*kxz;h.c[1]+=(q[1]-h.c[1])*ky;
   h.curl+=((.12+.5*h.p)-h.curl)*(1-Math.exp(-dt*25))}
  const ax=(this.H.L.c[0]+this.H.R.c[0])/2;
  // kūnas slenka prie aktyvesnės rankos
  const wL=.3+1.6*this.H.L.p+(this.H.L.kind!='hover'?.6:0),wR=.3+1.6*this.H.R.p+(this.H.R.kind!='hover'?.6:0);
  const bt=((this.H.L.c[0]+.12)*wL+(this.H.R.c[0]-.12)*wR)/(wL+wR);
  this.bx+=(Math.max(-.55,Math.min(.55,bt))-this.bx)*(1-Math.exp(-dt*3.5));
  this.yaw+=(-Math.atan(ax*.5)*.35-this.yaw)*k3;
  this.nod*=Math.exp(-dt*6);
  this.headYaw+=(-Math.atan((ax-this.bx)*1.5)*.5-this.headYaw)*k3;
  // frame conversion: station coords -> conductor-local
  const o=[this.bx,STAGE.pod,STAGE.zc],S=[0,STAGE.Ys,0];
  const loc=c=>[c[0]+S[0]-o[0],c[1]+S[1]-o[1],c[2]+S[2]-o[2]];
  const hs={};for(const sg of['L','R']){const h=this.H[sg];const f=FW[h.kind=='wkey'||h.kind=='bkey'?'key':h.kind].slice();
   hs[sg]={contact:loc(h.c),fwd:norm(f),palm:[0,-1,0],curl:h.curl,pole:POLE[sg]}}
  // minimal lean so both hands can reach (search), smoothed
  const c=this.c;let need=0;
  for(let l=0;l<=.7;l+=.02){c.torso({lean:l,yaw:this.yaw});need=l;if(c.reachable('L',hs.L.contact,hs.L.fwd,hs.L.palm,.98)<=1&&c.reachable('R',hs.R.contact,hs.R.fwd,hs.R.palm,.98)<=1)break}
  this.lean+=(need+.05*(E||0)-this.lean)*(1-Math.exp(-dt*(need>this.lean?9:3)));
  c.pose({lean:this.lean,yaw:this.yaw,roll:Math.sin(t*.6)*.02*Math.min(1,E*3),nod:this.nod*.25+.05,headYaw:this.headYaw,L:hs.L,R:hs.R});
  return this}
}
