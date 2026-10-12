import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults, solve, RAD } from '../lessons/phys_g2tx_lec19/optics.js';
const near=(a,b,eps=1e-9)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const cross=(a,b)=>a[0]*b[1]-a[1]*b[0];
test('内线满足折射定律，外两线平行，交点落在真实界面',()=>{
 for(const angle of[8,30,45,60,75])for(const n of[1.33,1.5,1.7])for(const thickness of[1.4,2.4,3.6]){
  const p={...defaults(),angle,n,thickness},g=solve(p);
  const dx=g.exit[0]-g.entry[0],dz=g.exit[1]-g.entry[1],sinr=dx/Math.hypot(dx,dz);
  near(Math.sin(angle*RAD)/sinr,n);near(g.entry[1],-thickness/2);near(g.exit[1],thickness/2);
  near(cross([g.entry[0]-g.start[0],g.entry[1]-g.start[1]],[g.end[0]-g.exit[0],g.end[1]-g.exit[1]]),0);
 }
});
test('单位圆两半径相等，投影比与选取的半径无关',()=>{
 for(const angle of[8,45,75])for(const radius of[1.8,2.8,3.3]){
  const p={...defaults(),angle,radius},g=solve(p);
  for(const point of[g.A,g.C])near(Math.hypot(point[0]-g.entry[0],point[1]-g.entry[1]),radius);
  near(g.a/g.b,p.n);
 }
});
test('针距改变不改变光线方向，对准后的四针分属两条外线',()=>{
 for(const gap of[.5,1.5,2.4]){
  const g=solve({...defaults(),gap,pin3:0,pin4:0});
  for(let j=0;j<4;j++){const o=j<2?g.entry:g.exit;near(cross([g.pins[j][0]-o[0],g.pins[j][1]-o[1]],g.u),0);}
 }
});
test('针像落在出射线的反向延长线上，并与邻近光线反向追迹相符',()=>{
 for(const angle of[15,45,65]){
  const p={...defaults(),angle},g=solve(p);
  g.images.forEach((im,j)=>{
   near(cross([im[0]-g.exit[0],im[1]-g.exit[1]],g.u),0);
   for(const h of[-1e-5,1e-5]){
    const i=g.i+h,r=Math.asin(Math.sin(i)/p.n),pin=g.pins[j];
    const xExit=pin[0]+(-p.thickness/2-pin[1])*Math.tan(i)+p.thickness*Math.tan(r);
    near(xExit+(im[1]-p.thickness/2)*Math.tan(i),im[0],1e-8);
   }
  });
 }
});
