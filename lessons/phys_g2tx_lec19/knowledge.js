import { defaults, solve, RAD } from './optics.js';
import { experimentScene, AREA } from './scene.js';

const C = { ink:'#203743', muted:'#66808c', line:'#dbe5e9', red:'#b65336', blue:'#176c91', teal:'#187e78', gold:'#aa772c' };
const FONT='-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
// 分镜K01—K15。每个数组项都是一次手动停顿，公式只在对应步骤出现。
const LESSON = [
 ['实验任务',[
  ['玻璃里面的光，怎样找出来？','只能在外面插针，怎样确定玻璃内那一段光线？','先观察装置，暂不揭示内部光路。'],
  ['把实验装置摆好','木板与白纸固定位置；玻璃砖、大头针、直尺和量角器各有什么作用？','木板 · 白纸 · 玻璃砖 · 大头针\n图钉 · 直尺 · 量角器 · 铅笔']]],
 ['界面与法线',[
  ['先把界面的位置留下','玻璃移走以后，怎样知道光从哪里进入、从哪里射出？','标记位置，用直尺连线；不把玻璃砖当尺。'],
  ['从入射点作法线','角度应该相对界面，还是相对法线测量？','法线经过 O，并与入射界面垂直。']]],
 ['两针定入射线',[
  ['两点，确定一条入射直线','为什么只插一根针还不能确定入射方向？','沿预设入射方向，竖直插 P₁、P₂；针距适当大。']]],
 ['观察针的像',[
  ['走到玻璃的另一侧','左右移动观察位置，怎样让两针的像重合？','拖动观察位置；这里显示沿观察方向的针像示意。'],
  ['让两个像重合','看见的两个像重合时，眼睛锁定了哪一条方向？','保持这一观察方向，准备在眼睛这一侧插针。']]],
 ['第三针挡像',[
  ['把 P₃ 插在观察侧','P₃ 应挡住真针的上端，还是透过玻璃看到的两个像？','移动 P₃，直到针身挡住前两针的像。'],
  ['P₃ 挡住两个像','现在有了出射方向上的一个点，够不够确定一条直线？','P₃ 挡住 P₁、P₂ 的像；观察方向保持不变。']]],
 ['第四针定方向',[
  ['还需要第四根针','P₄ 要同时挡住哪些对象？','移动 P₄，让它挡住 P₃ 和前两针的像。'],
  ['出射方向也确定了','P₃、P₄ 的两个针孔，接下来能留下什么？','两根观察侧实针，确定出射光线的方向。']]],
 ['从装置到纸面',[
  ['回到同一张纸的上方','移去玻璃和针以前，哪些位置必须保留下来？','镜头转为正交俯视；针孔位置保持不变。'],
  ['装置移走，几何留下','只凭两条界面和四个针孔，你会先画哪两条线？','移去玻璃与大头针，留下界面和四个针孔。']]],
 ['重建内部光路',[
  ['先画外面的两条线','入射线和出射线，分别与哪个界面相交？','连 P₁P₂、P₃P₄，找到 O 和 O′。'],
  ['再连接两个界面交点','为什么内部光线必须是 OO′，而不是连接两个针孔？','玻璃内的光线连接实际入射点 O 与出射点 O′。']]],
 ['测量两个角',[
  ['入射角，从法线量','与界面的夹角，能直接当入射角 i 吗？','量角器零线对齐法线；入射角位于空气一侧。'],
  ['折射角，也从法线量','进入玻璃后，光是靠近法线，还是远离法线？','折射角 r 位于玻璃一侧；本例 r 小于 i。']]],
 ['折射定律',[
  ['先把两侧介质写清楚','空气的折射率近似为 1，玻璃的折射率记为 n。','空气 → 玻璃',String.raw`$\sin i=n\sin r$`],
  ['比的是正弦，不是角度','能用 i/r 代替 sin i/sin r 吗？','由同一界面的一对入射角与折射角求 n。',String.raw`$n=\frac{\sin i}{\sin r}$`]]],
 ['计算法',[
  ['换一个入射角，再测一次','同一块玻璃、同一种光，改变入射角会改变 n 吗？','拖动入射角，观察三段光路同步改变。',String.raw`$n=\frac{\sin i}{\sin r}$`],
  ['每组先求 n，再取平均','重复实验主要帮助减小哪一类误差？','下面是理想演示数据，不是真实实验记录。',String.raw`$\bar n=\frac{n_1+n_2+n_3}{3}$`]]],
 ['图像法',[
  ['先看清横轴与纵轴','横轴 sin r、纵轴 sin i，这张图应该有什么关系？','同一块玻璃：改变 i，同时得到对应的 r。'],
  ['这一组坐标，斜率是 n','直线的纵向变化量除以横向变化量，是什么？','纵 sin i，横 sin r。',String.raw`$k=\frac{\Delta\sin i}{\Delta\sin r}=n$`],
  ['如果把两个坐标轴交换','仍是同一批数据，斜率还会是 n 吗？','先判断，再按下一步揭示。'],
  ['交换轴，斜率变为倒数','为什么不能只背“斜率就是折射率”？','纵 sin r，横 sin i。',String.raw`$k=\frac{\sin r}{\sin i}=\frac{1}{n}$`]]],
 ['单位圆法',[
  ['让两个方向落在同一个圆上','为什么两个截取点必须在同一个圆上？','以 O 为圆心，在入射线与内部线延长线上取点。'],
  ['向法线作两条垂线','两条垂线长度 a、b，分别对应哪个角的正弦？','两段长度都垂直于法线。'],
  ['正弦有同一个分母 R','知道了两条长度，半径还一定要测出来吗？','两个直角三角形的斜边都是 R。',String.raw`$\sin i=\frac{a}{R}\quad \sin r=\frac{b}{R}$`],
  ['半径约去，只剩长度比','拖大这个圆，a、b 的比值会改变吗？','改变半径，两条投影同比变化。',String.raw`$n=\frac{a/R}{b/R}=\frac{a}{b}$`]]],
 ['误差与注意事项',[
  ['针距适当大，方向更好定','同样大小的位置误差，哪一组针更容易确定方向？','拖动针距；淡色扇形表示固定定位误差造成的方向范围。'],
  ['内部光段不要太短','玻璃砖在光路平面内更宽一些，为什么有利？','改变两平行界面的间距，比较内光段的长度。'],
  ['入射角取适当大小','为什么接近 0°或 90°都不合适？','接近 0°时偏折难分；接近 90°时光路与观察不便。'],
  ['保持装置与纸的位置','刚才哪些操作会影响针孔和界面的对应？','针要竖直 · 不触摸光学面\n不拿玻璃当尺 · 实验中不移动玻璃与纸']]],
 ['回到空白图自查',[
  ['只留下针孔，你来完成光路','第一步应该连接哪两对点？','每按一次下一步，只揭示一层。'],
  ['两条外线，两个交点','下一条线应该连哪两点？','O 与 O′ 分别位于两条界面上。'],
  ['内部光路已经确定','要量 i 和 r，还缺哪一条辅助线？','连接 O 与 O′。'],
  ['同一条法线，两侧的角','现在能写出折射率表达式了吗？','两个角都从法线量起。'],
  ['从遮挡，到折射率','用一句话说明：插针法怎样确定玻璃内的光线？','知识点样段结束，可从目录重讲任意一段。',String.raw`$n=\frac{\sin i}{\sin r}$`]]]
];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const copy=x=>structuredClone(x);

export function knowledge() {
  let api, scene, controls, a=0, s=0, p=defaults(), free=false, complete=false, prevTime=performance.now(), changed=true;
  let history=[], parameterStart=null, orbitStart=null;
  let visual={}, destination={}, fade=1;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const current=()=>LESSON[a][1][Math.min(s,LESSON[a][1].length-1)];
  const snap=()=>({a,s,p:copy(p),complete});
  const standardView=()=>a>=3&&a<=5?'eye':a>=6?'top':'desk';
  function preset(act,step) {
    const q=defaults(); q.eye=act===3&&step===0?0.8:0;
    q.pin3=act===4&&step===0?0.8:0; q.pin4=act===5&&step===0?-0.7:0;
    if(act===13&&step===0)q.gap=0.65;
    return q;
  }
  function visuals() {
    const quiz=a===14;
    return {
      glass:a<6||a===6&&s===0||a===13&&s===1?1:0,
      height:a<6||a===6&&s===0?1:0,
      pin1:a>=2?1:0,pin2:a>=2?1:0,pin3:a>=4?1:0,pin4:a>=5?1:0,
      bounds:a>=1?1:0, incident:a>=7&&(!quiz||s>=1)?1:0, outgoing:a>=7&&(!quiz||s>=1)?1:0,
      internal:(a>=7&&(a!==7||s>=1)&&(!quiz||s>=2))?1:0,
      normal:a===1&&s===1||a>=8&&(!quiz||s>=3)?1:0,
      angles:a>=8&&(!quiz||s>=3)?1:0,
      circle:a===12?1:0, projection:a===12&&s>=1?1:0,
    };
  }
  function updateView(instant=false) { scene.view(standardView(),p,solve(p),instant); }
  function stateChanged(instant=false) {
    free=false; destination=visuals(); if(!Object.keys(visual).length||instant)visual={...destination};
    changed=true; fade=instant?1:0; updateView(instant); refresh();
  }
  function setState(act,step,keep=false) {
    if(!keep)history.push(snap());
    a=act;s=step;p=preset(a,s);complete=false;api.sync(a,s);stateChanged();
  }
  function next() { if(free||complete)return; api.done(api.stepId); }
  function back() {
    if(free){free=false;updateView();refresh();return;}
    const old=history.pop();if(!old)return;
    ({a,s,complete}=old);p=old.p;api.sync(a,complete?LESSON[a][1].length:s);stateChanged();
  }
  function parameter() {
    if(free)return null;
    if(a===3)return ['eye','观察位置',-1.2,1.2,0.02,''];
    if(a===4)return ['pin3','移动 P₃',-1.2,1.2,0.02,''];
    if(a===5)return ['pin4','移动 P₄',-1.2,1.2,0.02,''];
    if(a===10&&s===0||a===13&&s===2)return ['angle','入射角 i',8,75,0.5,'°'];
    if(a===12&&s===3)return ['radius','圆半径 R',1.8,3.3,0.02,''];
    if(a===13&&s===0)return ['gap','两针间距',0.5,2.4,0.02,''];
    if(a===13&&s===1)return ['thickness','两界面间距',1.4,3.6,0.02,''];
    return null;
  }
  function refresh() {
    if(!controls)return;
    controls.querySelector('.next').textContent=complete?'知识点已讲完':a===14&&s===4?'结束知识点':'下一步 →';
    controls.querySelector('.next').disabled=free||complete;
    controls.querySelector('[data-action="back"]').disabled=!free&&!history.length;
    controls.querySelector('[data-action="free"]').classList.toggle('active',free);
    controls.querySelector('[data-action="return"]').hidden=!free;
    controls.querySelector('.step-count').textContent=`K${String(a+1).padStart(2,'0')} · ${s+1} / ${LESSON[a][1].length}`;
    const conf=parameter(),bar=controls.querySelector('.lab-parameter');bar.hidden=!conf;
    if(conf){const [key,label,min,max,step,unit]=conf,range=bar.querySelector('input');bar.querySelector('label').textContent=label;
      Object.assign(range,{min,max,step,value:p[key]});range.setAttribute('aria-label',label);
      bar.querySelector('output').textContent=key==='angle'?p[key].toFixed(1)+unit:['eye','pin3','pin4'].includes(key)?Math.abs(p[key])<0.03?'对齐':'偏移 '+p[key].toFixed(2):p[key].toFixed(2);
    }
  }
  const acts=LESSON.map(([name,stages],act)=>({name:`K${String(act+1).padStart(2,'0')} · ${name}`,steps:stages.map(([title,question],step)=>({id:`K${String(act+1).padStart(2,'0')}-${step+1}`,hint:title,note:question,auto:()=>[{at:0,call:next}]}))}));
  function mount({stage,canvas,ui}) {
    scene=experimentScene(stage,canvas);
    controls=document.createElement('div');controls.className='lab-controls';
    controls.innerHTML=`<div class="lab-cameras"><button data-view="desk">实验台</button><button data-view="eye">沿光路观察</button><button data-view="top">俯视</button><button data-action="free">自由观察</button><button data-action="return" hidden>返回讲解</button></div>
      <div class="lab-parameter" hidden><label for="lab-range"></label><input id="lab-range" type="range"><output></output><button data-action="reset">本步复位</button></div>
      <div class="lab-bottom"><button data-action="back">← 上一步</button><button data-action="restart">重讲本段</button><span class="step-count"></span><span class="spacer"></span><button class="next" data-action="next">下一步 →</button></div>`;
    ui.appendChild(controls);
    for(const type of ['keydown','keyup'])controls.addEventListener(type,e=>{if(e.target.tagName==='INPUT'||e.key==='Enter'||e.key===' ')e.stopPropagation();});
    controls.querySelectorAll('[data-view]').forEach(button=>button.onclick=()=>{free=true;scene.view(button.dataset.view,p,solve(p));refresh();});
    const actions={next,back,restart:()=>setState(a,0),return:()=>{free=false;updateView();refresh();},free:()=>{free=!free;if(!free)updateView();refresh();},reset:()=>{history.push(snap());p=preset(a,s);changed=true;updateView();refresh();}};
    controls.querySelectorAll('[data-action]').forEach(button=>button.onclick=actions[button.dataset.action]);
    const range=controls.querySelector('input');
    range.onpointerdown=()=>parameterStart=snap();
    range.oninput=()=>{const conf=parameter();if(!conf)return;parameterStart??=snap();p[conf[0]]=Number(range.value);changed=true;
      if(scene.mode==='eye')scene.view('eye',p,solve(p),true);refresh();};
    const finish=()=>{if(parameterStart&&JSON.stringify(parameterStart.p)!==JSON.stringify(p))history.push(parameterStart);parameterStart=null;refresh();};
    range.onchange=finish;range.onpointercancel=finish;
  }
  function text(ctx,str,x,y,size=26,color=C.ink,weight=400) {ctx.font=`${weight} ${size}px ${FONT}`;ctx.fillStyle=color;ctx.fillText(str,x,y);}
  function wrap(ctx,str,x,y,width,size=27,color=C.ink,lineHeight=42) {
    ctx.font=`400 ${size}px ${FONT}`;let line='';
    for(const ch of str){if(ch==='\n'||ctx.measureText(line+ch).width>width){text(ctx,line,x,y,size,color);y+=lineHeight;line=ch==='\n'?'':ch;}else line+=ch;}
    if(line)text(ctx,line,x,y,size,color);return y+lineHeight;
  }
  function line(ctx,A,B,color=C.ink,alpha=1,dashed=false,progress=1,arrow=false) {
    if(alpha<0.01||progress<0.001)return;
    const from=scene.project(A),end=scene.project([mix(A[0],B[0],progress),mix(A[1],B[1],progress)]);
    ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=3.5;ctx.setLineDash(dashed?[8,7]:[]);
    ctx.beginPath();ctx.moveTo(...from);ctx.lineTo(...end);ctx.stroke();ctx.setLineDash([]);
    if(arrow){const m=[mix(from[0],end[0],0.7),mix(from[1],end[1],0.7)],angle=Math.atan2(end[1]-from[1],end[0]-from[0]);ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(...m);ctx.lineTo(m[0]-13*Math.cos(angle-.4),m[1]-13*Math.sin(angle-.4));ctx.lineTo(m[0]-13*Math.cos(angle+.4),m[1]-13*Math.sin(angle+.4));ctx.closePath();ctx.fill();}ctx.restore();
  }
  function label(ctx,str,point,color=C.ink,dx=12,dy=-12,y=.17) {
    const [x,z]=scene.project(point,y);ctx.font=`600 25px ${FONT}`;const w=ctx.measureText(str).width;
    ctx.fillStyle='rgba(255,255,255,.93)';ctx.fillRect(x+dx-5,z+dy-25,w+10,33);text(ctx,str,x+dx,z+dy,25,color,600);
  }
  function dot(ctx,point,color=C.ink){const q=scene.project(point);ctx.fillStyle=color;ctx.beginPath();ctx.arc(...q,5,0,Math.PI*2);ctx.fill();}
  function curve(ctx,points,color,alpha=1,dashed=false){if(alpha<.01)return;ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.lineWidth=2.6;ctx.setLineDash(dashed?[7,7]:[]);ctx.beginPath();points.forEach((p,i)=>{const q=scene.project(p);i?ctx.lineTo(...q):ctx.moveTo(...q);});ctx.stroke();ctx.restore();}
  function protractor(ctx,g) {
    const sign=s===0?-1:1,R=2.22,E=g.entry;
    const at=(deg,r)=>[E[0]+sign*r*Math.sin(deg*RAD),E[1]+sign*r*Math.cos(deg*RAD)];
    curve(ctx,Array.from({length:91},(_,j)=>at(j*2,R)),'#b7cbd3',0.75);
    line(ctx,at(0,R),at(180,R),'#b7cbd3',0.75);
    for(let d=0;d<=180;d+=5){line(ctx,at(d,R),at(d,R-(d%30===0?.18:.08)),'#b7cbd3',0.8);
      if(d%30===0){const q=scene.project(at(d,R+.26));text(ctx,String(d),q[0]-10,q[1]+6,17,C.muted);}}
  }
  function diagram(ctx,g) {
    const v=visual, E=g.entry, X=g.exit;
    ctx.save();ctx.beginPath();ctx.rect(AREA.x,AREA.y,AREA.w,AREA.h);ctx.clip();
    if(v.bounds>.01){line(ctx,[-4.85,-p.thickness/2],[4.85,-p.thickness/2],C.muted,v.bounds,true);line(ctx,[-4.85,p.thickness/2],[4.85,p.thickness/2],C.muted,v.bounds,true);}
    if(scene.mode!=='eye'&&(a<8||a===13||a===14&&s<3))g.pins.forEach((pt,i)=>{if(v['pin'+(i+1)]>.8){dot(ctx,pt,i<2?C.red:C.blue);label(ctx,'P'+['₁','₂','₃','₄'][i],pt,i<2?C.red:C.blue,12,-12,v.height>0.8?1.4:.17);}});
    else if(scene.mode==='eye'&&visual.glass>.5) {text(ctx,'透过玻璃观察 · 琥珀色为针像示意',AREA.x+35,AREA.y+42,23,C.gold);}
    if(a===8&&!free)protractor(ctx,g);
    if(v.normal>.01)line(ctx,[E[0],E[1]-3.3],[E[0],E[1]+3.6],C.muted,v.normal,true);
    line(ctx,g.start,E,C.red,v.incident,false,v.incident,true);
    line(ctx,X,g.end,C.blue,v.outgoing,false,v.outgoing,true);
    line(ctx,E,X,C.teal,v.internal,false,v.internal,true);
    if(a>=1&&scene.mode!=='eye'){dot(ctx,E);label(ctx,'O',E);if(v.outgoing>.5){dot(ctx,X);label(ctx,'O′',X,C.ink,17,-15);}}
    if(v.angles>.01){
      curve(ctx,Array.from({length:40},(_,j)=>{const q=g.i*j/39;return[E[0]-.85*Math.sin(q),E[1]-.85*Math.cos(q)];}),C.red,v.angles);
      label(ctx,'i', [E[0]-.98*Math.sin(g.i/2),E[1]-.98*Math.cos(g.i/2)],C.red,-8,-6);
      if(a!==8||s>=1){curve(ctx,Array.from({length:40},(_,j)=>{const q=g.r*j/39;return[E[0]+1.13*Math.sin(q),E[1]+1.13*Math.cos(q)];}),C.teal,v.angles);label(ctx,'r',[E[0]+1.33*Math.sin(g.r/2),E[1]+1.33*Math.cos(g.r/2)],C.teal,12,5);}
    }
    if(v.circle>.01){
      curve(ctx,Array.from({length:101},(_,j)=>{const q=j*Math.PI*2/100;return[E[0]+p.radius*Math.sin(q),E[1]+p.radius*Math.cos(q)];}),C.gold,v.circle);
      if(p.radius>Math.hypot(X[0]-E[0],X[1]-E[1]))line(ctx,X,g.C,C.teal,v.circle,true);
      label(ctx,'R',[mix(E[0],g.C[0],.65),mix(E[1],g.C[1],.65)],C.gold,22,10);label(ctx,'R',[mix(E[0],g.A[0],.5),mix(E[1],g.A[1],.5)],C.gold,-26,14);
      if(v.projection>.01){const B=[E[0],g.A[1]],D=[E[0],g.C[1]];line(ctx,g.A,B,C.red,v.projection);line(ctx,g.C,D,C.teal,v.projection);
        label(ctx,'a',[mix(g.A[0],B[0],.5),B[1]],C.red,-5,-10);label(ctx,'b',[mix(g.C[0],D[0],.5),D[1]],C.teal,-5,32);}
    }
    if(a===13&&s===0){
      const start=g.pins[1],base=Math.atan2(g.u[1],g.u[0]),spread=Math.atan(.09/p.gap);
      for(const sign of[-1,1])line(ctx,start,[start[0]-4*Math.cos(base+sign*spread),start[1]-4*Math.sin(base+sign*spread)],C.gold,.55,true);
      for(const pin of g.pins.slice(0,2))curve(ctx,Array.from({length:33},(_,j)=>[pin[0]+.09*Math.cos(j*Math.PI/16),pin[1]+.09*Math.sin(j*Math.PI/16)]),C.gold);
    }
    ctx.restore();
  }
  function graph(ctx,g) {
    ctx.fillStyle='#fff';ctx.fillRect(AREA.x,AREA.y,AREA.w,AREA.h);
    const x0=290,y0=810,w=700,h=455,swap=s>=2;
    ctx.strokeStyle=C.line;ctx.lineWidth=1;
    for(let j=1;j<=5;j++){ctx.beginPath();ctx.moveTo(x0,y0-h*j/5);ctx.lineTo(x0+w,y0-h*j/5);ctx.stroke();text(ctx,(j/5).toFixed(1),x0-50,y0-h*j/5+8,20,C.muted);text(ctx,(j/5).toFixed(1),x0+w*j/5-12,y0+32,20,C.muted);}
    ctx.strokeStyle=C.ink;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x0,y0-h-25);ctx.lineTo(x0,y0);ctx.lineTo(x0+w+30,y0);ctx.stroke();
    api.tex(ctx,swap?'$\\sin i$':'$\\sin r$',x0+w+35,y0+10,{size:28,color:C.ink});api.tex(ctx,swap?'$\\sin r$':'$\\sin i$',x0-10,y0-h-42,{size:28,color:C.ink});
    if(s===1||s===3){ctx.strokeStyle=C.teal;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x0+w*(swap?1:1/p.n),y0-h*(swap?1/p.n:1));ctx.stroke();}
    for(const deg of[20,30,40,50,60,70]){const si=Math.sin(deg*RAD),sr=si/p.n;ctx.fillStyle=C.red;ctx.beginPath();ctx.arc(x0+w*(swap?si:sr),y0-h*(swap?sr:si),7,0,Math.PI*2);ctx.fill();}
    text(ctx,'同一组理想演示数据',x0+25,AREA.y+36,25,C.muted);
  }
  function render(ctx) {
    const now=performance.now(),dt=Math.min(.05,(now-prevTime)/1000);prevTime=now;
    let anim=false;for(const key in destination){const old=visual[key];visual[key]=reduced.matches?destination[key]:mix(old,destination[key],Math.min(1,dt*9));if(Math.abs(visual[key]-destination[key])<.002)visual[key]=destination[key];else anim=true;}
    fade=Math.min(1,fade+dt*5);
    const g=solve(p),view=api.view();
    controls.style.transform=`translate(${view.ox}px,${view.oy}px) scale(${view.scale})`;
    scene.draw(p,g,{...visual,changed:changed||anim},dt,view);changed=false;
    const item=current();
    text(ctx,free?'自由观察 · 讲解已暂停':item[0],130,143,46,C.ink,650);
    text(ctx,free?'拖动实验台旋转；返回讲解后继续当前步骤。':`实验知识 / ${String(a+1).padStart(2,'0')}　${LESSON[a][0]}`,132,188,25,C.muted);
    if(a===11&&!free)graph(ctx,g);else diagram(ctx,g);
    ctx.fillStyle='#fff';ctx.fillRect(1400,250,475,650);
    ctx.strokeStyle=C.line;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(1397,280);ctx.lineTo(1397,862);ctx.stroke();
    text(ctx,'先想一想',1440,314,22,C.teal,600);
    wrap(ctx,item[1],1440,367,380,31,C.ink,47);
    ctx.strokeStyle=C.line;ctx.beginPath();ctx.moveTo(1440,552);ctx.lineTo(1825,552);ctx.stroke();
    wrap(ctx,item[2],1440,603,380,25,C.muted,39);
    if(item[3])api.tex(ctx,item[3],1440,775,{size:30,color:C.teal,weight:600});
    if((a===8||a===10&&s===0||a===13&&s===2)&&!free){text(ctx,`i = ${p.angle.toFixed(a===8?0:1)}°`,1090,355,30,C.red,600);if(a!==8||s>=1)text(ctx,`r ${a===8?'≈':'='} ${(g.r/RAD).toFixed(a===8?0:2)}°`,1090,405,30,C.teal,600);}
    if(a===10&&s===1&&!free){
      ctx.fillStyle='#fff';ctx.fillRect(280,365,810,365);text(ctx,'入射角 i',310,415,27,C.muted);text(ctx,'折射角 r',580,415,27,C.muted);text(ctx,'每组 n',855,415,27,C.muted);
      [30,45,60].forEach((deg,j)=>{const row=485+j*68;const r=Math.asin(Math.sin(deg*RAD)/p.n)/RAD;text(ctx,deg.toFixed(0)+'°',325,row,32);text(ctx,r.toFixed(2)+'°',590,row,32);text(ctx,'1.50',873,row,32,C.teal,600);});
      text(ctx,'理想数据：三组先求 n，再取平均值 1.50',315,756,26,C.muted);
    }
    if(a===12&&s>=1)text(ctx,`a = ${g.a.toFixed(2)}　　b = ${g.b.toFixed(2)}`,1440,835,25,C.muted);
    if(a===12&&s===3)text(ctx,`a / b = ${(g.a/g.b).toFixed(2)}`,1440,883,28,C.teal,600);
    if(a===0&&s===1){label(ctx,'玻璃砖',[2,0],C.teal,0,-20,1.45);label(ctx,'白纸',[-4,3.2]);label(ctx,'刻度尺',[6.2,1]);}
    if(a!==11)text(ctx,scene.mode==='eye'?'针像为沿当前观察方向的示意；实线光路尚未揭示。':a<7?'先观察装置；光路随讲解逐步揭示。':'实线：实际光路　　虚线：法线、轮廓或辅助延长线',140,879,20,C.muted);
    if(free)text(ctx,'返回讲解后恢复本步标准镜头',1440,842,22,C.teal);
  }
  const content={acts,layered:true,notes:false,dot:'transparent',mount,
    attach(x){api=x;p=preset(a,s);stateChanged(true);},
    sim(){},render,
    onStep(act,step){history.push(snap());a=act;s=Math.min(step,LESSON[a][1].length-1);complete=step>=LESSON[a][1].length;p=preset(a,s);stateChanged();},
    seek(act){setState(act,0);},back,restart(){setState(a,0);},truncate(){},
    hit(x,y){
      const inside=x>=AREA.x&&x<=AREA.x+AREA.w&&y>=AREA.y&&y<=AREA.y+AREA.h;
      if(free&&inside)return 'orbit';
      const key=parameter()?.[0];
      if(key==='eye'&&inside)return 'eye';
      if(key==='pin3'||key==='pin4'){
        const g=solve(p),pin=g.pins[key==='pin3'?2:3],q=scene.project(pin,.8);
        if(Math.hypot(x-q[0],y-q[1])<95)return key;
      }
      return null;
    },
    grab(h,x,y){orbitStart=[x,y];if(h!=='orbit')parameterStart=snap();},
    drag(h,x,y){
      if(!orbitStart)return;
      const dx=x-orbitStart[0],dy=y-orbitStart[1];
      if(h==='orbit')scene.orbit(dx,dy);
      else {
        let delta=dx*.005;
        if(h!=='eye'){const g=solve(p),pin=g.pins[h==='pin3'?2:3],v=scene.project(pin,.8),w=scene.project([pin[0]+1,pin[1]],.8),sx=w[0]-v[0],sy=w[1]-v[1];delta=(dx*sx+dy*sy)/(sx*sx+sy*sy);}
        p[h]=clamp(p[h]+delta,-1.2,1.2);changed=true;
        if(h==='eye')scene.view('eye',p,solve(p),true);refresh();
      }
      orbitStart=[x,y];
    },
    release(){orbitStart=null;if(parameterStart&&JSON.stringify(parameterStart.p)!==JSON.stringify(p))history.push(parameterStart);parameterStart=null;refresh();},
    get state(){return{a,s,complete,free,parameters:copy(p),history:history.length,view:scene?.mode,renderFrames:scene?.frames,totalSteps:LESSON.reduce((n,x)=>n+x[1].length,0)};},
  };
  return content;
}
