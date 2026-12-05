// Dark Maestro – skeleton / IK core. Pure math (no three.js) so it can be unit-tested in Node.
// vectors: [x,y,z]; quaternions: [x,y,z,w]; mat3: row-major 9 array.
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const len=a=>Math.hypot(a[0],a[1],a[2]),norm=a=>{const l=len(a)||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const QI=[0,0,0,1];
export const qmul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const qinv=a=>[-a[0],-a[1],-a[2],a[3]];
export const qaxis=(ax,an)=>{const s=Math.sin(an/2),n=norm(ax);return[n[0]*s,n[1]*s,n[2]*s,Math.cos(an/2)]};
export const qrot=(q,v)=>{const t=mul(cross([q[0],q[1],q[2]],v),2);return add(add(v,mul(t,q[3])),cross([q[0],q[1],q[2]],t))};
export const qnorm=q=>{const l=Math.hypot(q[0],q[1],q[2],q[3])||1;return[q[0]/l,q[1]/l,q[2]/l,q[3]/l]};
export const qslerp0=(q,t)=>{ // identity -> q by fraction t
 if(q[3]<0)q=[-q[0],-q[1],-q[2],-q[3]];const a=2*Math.acos(Math.min(1,q[3]));const s=Math.sin(a/2);if(s<1e-6)return QI;return qaxis([q[0]/s,q[1]/s,q[2]/s],a*t)};
function m3mul(a,b){const r=new Array(9);for(let i=0;i<3;i++)for(let j=0;j<3;j++)r[i*3+j]=a[i*3]*b[j]+a[i*3+1]*b[3+j]+a[i*3+2]*b[6+j];return r}
const m3T=a=>[a[0],a[3],a[6],a[1],a[4],a[7],a[2],a[5],a[8]];
const basis=(x,y,z)=>[x[0],y[0],z[0],x[1],y[1],z[1],x[2],y[2],z[2]]; // columns
function qfromM(m){const t=m[0]+m[4]+m[8];let x,y,z,w;
 if(t>0){const s=Math.sqrt(t+1)*2;w=s/4;x=(m[7]-m[5])/s;y=(m[2]-m[6])/s;z=(m[3]-m[1])/s}
 else if(m[0]>m[4]&&m[0]>m[8]){const s=Math.sqrt(1+m[0]-m[4]-m[8])*2;w=(m[7]-m[5])/s;x=s/4;y=(m[1]+m[3])/s;z=(m[2]+m[6])/s}
 else if(m[4]>m[8]){const s=Math.sqrt(1+m[4]-m[0]-m[8])*2;w=(m[2]-m[6])/s;x=(m[1]+m[3])/s;y=s/4;z=(m[5]+m[7])/s}
 else{const s=Math.sqrt(1+m[8]-m[0]-m[4])*2;w=(m[3]-m[1])/s;x=(m[2]+m[6])/s;y=(m[5]+m[7])/s;z=s/4}
 return qnorm([x,y,z,w])}
// rotation that maps frame (a1,a2) -> frame (b1,b2) (a2,b2 only fix roll)
export function frameRot(a1,a2,b1,b2){
 const f=(p,q)=>{const x=norm(p);let y=sub(q,mul(x,dot(q,x)));y=norm(y);return basis(x,y,cross(x,y))};
 return qfromM(m3mul(f(b1,b2),m3T(f(a1,a2))))}
export function twistAngle(q,ax){ // rotation about unit ax contained in q = twist*swing (twist first)
 const p=dot([q[0],q[1],q[2]],ax);let a=2*Math.atan2(p,q[3]);if(a>Math.PI)a-=2*Math.PI;if(a<-Math.PI)a+=2*Math.PI;return a}
const sm=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
export const lerp=(a,b,t)=>a+(b-a)*t;

export class Skeleton{
 constructor(defs){this.n=defs.length;this.names=defs.map(b=>b.name);this.idx={};this.names.forEach((n,i)=>this.idx[n]=i);
  this.parent=defs.map(b=>b.parent);this.t=defs.map(b=>b.t.slice());this.q=defs.map(()=>QI.slice());
  this.wp=[];this.wq=[];this.update();this.rest=this.wp.map(p=>p.slice())}
 update(){for(let i=0;i<this.n;i++){const p=this.parent[i];
   if(p<0){this.wq[i]=this.q[i].slice();this.wp[i]=this.t[i].slice()}
   else{this.wq[i]=qmul(this.wq[p],this.q[i]);this.wp[i]=add(this.wp[p],qrot(this.wq[p],this.t[i]))}}}
 pos(n){return this.wp[this.idx[n]]}
}
export function solveIK(S,T,a,b,pole){const v=sub(T,S);let d=len(v);const n=mul(v,1/(d||1));d=Math.max(Math.abs(a-b)+.001,Math.min(d,a+b-.001));
 const x=(a*a-b*b+d*d)/(2*d),h=Math.sqrt(Math.max(0,a*a-x*x));let pp=sub(pole,mul(n,dot(pole,n)));pp=norm(pp);
 return{E:add(add(S,mul(n,x)),mul(pp,h)),W:add(S,mul(n,d)),dir:n,pp}}

export class Conductor{
 constructor(boneDefs,extras){this.sk=new Skeleton(boneDefs);this.ex=extras;this.arm={};
  const sk=this.sk;
  for(const sg of['R','L']){const S0=sk.rest[sk.idx['upperArm'+sg]],E0=sk.rest[sk.idx['foreArm'+sg]],W0=sk.rest[sk.idx['hand'+sg]];
   const u0=sub(E0,S0),f0=sub(W0,E0),a=len(u0),b=len(f0),n0=norm(cross(u0,f0));
   const d0=norm(sub(W0,S0));let pp0=sub(sub(E0,S0),mul(d0,dot(sub(E0,S0),d0)));pp0=norm(pp0);
   const sign=Math.sign(dot(n0,cross(d0,pp0)))||1;
   const h=extras['hand'+sg];
   this.arm[sg]={a,b,u0:norm(u0),f0:norm(f0),n0,sign,fing:h.fingertipLocal,fwd:norm(h.forward),palm:norm(h.palm),
    iU:sk.idx['upperArm'+sg],iF:sk.idx['foreArm'+sg],iT:[1,2,3].map(k=>sk.idx[`tw${sg}${k}`]),iH:sk.idx['hand'+sg],iFg:sk.idx['fingers'+sg],iTip:sk.idx['fingertip'+sg]}}
  this.lean=0;this.maxReach=.0}
 // torso pose: lean (rad, forward), yaw (rad), roll (side bend), head nod/turn
 torso(p){const sk=this.sk,I=n=>sk.idx[n];
  sk.q[I('hips')]=qmul(qaxis([1,0,0],-p.lean*.3),qaxis([0,1,0],p.yaw*.25));
  sk.q[I('spine')]=qmul(qmul(qaxis([1,0,0],-p.lean*.4),qaxis([0,1,0],p.yaw*.35)),qaxis([0,0,1],p.roll||0));
  sk.q[I('chest')]=qmul(qaxis([1,0,0],-p.lean*.3),qaxis([0,1,0],p.yaw*.4));
  sk.q[I('neck')]=qmul(qaxis([1,0,0],-(p.nod||0)*.4),qaxis([0,1,0],(p.headYaw||0)*.4));
  sk.q[I('head')]=qmul(qaxis([1,0,0],-(p.nod||0)*.6),qaxis([0,1,0],(p.headYaw||0)*.6));
  sk.update()}
 // desired hand orientation quaternion (world) for forward/palm directions
 handQ(sg,fwd,palm){const A=this.arm[sg];return frameRot(A.fwd,A.palm,fwd,palm)}
 // wrist target for a given contact point and hand orientation
 tipLocal(sg,curl){const A=this.arm[sg],k=this.sk.t[A.iFg],s0=cross(A.fwd,A.palm);return add(k,qrot(qaxis(s0,curl||0),sub(A.fing,k)))}
 wristFor(sg,contact,Q,curl){return sub(contact,qrot(Q,this.tipLocal(sg,curl)))}
 // returns shoulder position for current torso pose
 shoulder(sg){return this.sk.wp[this.arm[sg].iU]}
 reachable(sg,contact,fwd,palm,margin=.97){const A=this.arm[sg],Q=this.handQ(sg,fwd,palm),W=this.wristFor(sg,contact,Q,.3);return len(sub(W,this.shoulder(sg)))/((A.a+A.b)*margin)}
 // full arm solve. h={contact,fwd,palm,curl,pole}
 arm_(sg,h){const sk=this.sk,A=this.arm[sg],Qd=this.handQ(sg,h.fwd,h.palm);
  const S=this.shoulder(sg);let Qa=Qd,res;
  for(let it=0;it<3;it++){
   const Wt=this.wristFor(sg,h.contact,Qa,h.curl);res=solveIK(S,Wt,A.a,A.b,h.pole);
   const uD=mul(sub(res.E,S),1/A.a),fD=norm(sub(res.W,res.E));
   // hinge axis from pole so it is stable when the arm is nearly straight
   let nD=norm(cross(res.dir,res.pp));nD=mul(nD,A.sign);
   const Ru=frameRot(A.u0,A.n0,uD,nD),Rf=frameRot(A.f0,A.n0,fD,nD);
   const pU=sk.parent[A.iU];sk.q[A.iU]=qmul(qinv(sk.wq[pU]),Ru);sk.q[A.iF]=qmul(qinv(Ru),Rf);
   const qrel=qmul(qinv(Rf),Qd);const th=twistAngle(qrel,A.f0),T=qaxis(A.f0,th);let Sw=qmul(qinv(T),qrel);
   // clamp wrist swing to 55deg
   const ang=2*Math.acos(Math.min(1,Math.abs(Sw[3])));const lim=.96;if(ang>lim)Sw=qslerp0(Sw,lim/ang);
   const qt=qaxis(A.f0,th/4);A.iT.forEach(i=>sk.q[i]=qt);sk.q[A.iH]=qmul(qt,Sw);
   // actual hand orientation -> refine wrist target
   Qa=qmul(qmul(Rf,T),Sw);
  }
  const s0=cross(A.fwd,A.palm);sk.q[A.iFg]=qaxis(s0,h.curl||0);
  sk.update();return res}
 pose(p){ // p:{lean,yaw,roll,nod,headYaw, L:{...}, R:{...}}
  this.torso(p);for(const sg of['R','L'])this.arm_(sg,p[sg]);return this}
 tip(sg){return this.sk.wp[this.arm[sg].iTip]}
}
