import { geometry as G, scenes, BEAT, STOP_EPSILON, advanceTimeline } from './module_one.js';

const C = { first:'#b81d2c', second:'#2563a5', total:'#ac7418', third:'#3f8071', ink:'#2e1519', muted:'#97817c', line:'#c9bab0' };
const FONT = '-apple-system,"PingFang SC","Microsoft YaHei",sans-serif';
const clamp = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp(x); return x*x*(3-2*x); };
const mix = (a,b,t) => a+(b-a)*t;
const point = (a,b,t) => [mix(a[0],b[0],t),mix(a[1],b[1],t)];
const add = (a,b) => [a[0]+b[0],a[1]+b[1]];
const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
const stepOf = (a,t) => Math.min(scenes[a].steps.length-1,Math.floor(t/BEAT));
function text(g,str,p,size=30,color=C.ink,align='left') {
  g.fillStyle=color;g.font=`500 ${size}px ${FONT}`;g.textAlign=align;g.fillText(str,...p);g.textAlign='left';
}
function line(g,a,b,color=C.line,progress=1,dashed=false,width=3) {
  const end=point(a,b,clamp(progress));g.strokeStyle=color;g.lineWidth=width;g.setLineDash(dashed?[9,9]:[]);
  g.beginPath();g.moveTo(...a);g.lineTo(...end);g.stroke();g.setLineDash([]);
}
function arrow(g,a,b,color,name='',progress=1,offset=[16,-15]) {
  progress=clamp(progress);if(progress<.002||Math.hypot(...sub(b,a))<2)return;
  const end=point(a,b,progress),angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
  line(g,a,end,color,1,false,5);
  g.save();g.translate(...end);g.rotate(angle);g.fillStyle=color;
  g.beginPath();g.moveTo(0,0);g.lineTo(-20,-9);g.lineTo(-20,9);g.closePath();g.fill();g.restore();
  if(name&&progress>.65){g.save();g.globalAlpha*=clamp((progress-.65)/.35);text(g,name,add(b,offset),35,color);g.restore();}
}
function dot(g,p,name='O') {g.fillStyle=C.ink;g.beginPath();g.arc(...p,5,0,Math.PI*2);g.fill();if(name)text(g,name,add(p,[-25,35]),26);}
function alpha(g,value,draw){if(value<=0)return;g.save();g.globalAlpha*=clamp(value);draw();g.restore();}
function rubber(g,y,stretch,twoAlpha,oneAlpha,forces=true) {
  const A=[230,y],O=[mix(385,510,stretch),y];
  line(g,[210,y-32],[210,y+32],C.ink,1,false,4);line(g,[210,y],A,C.ink,1,false,3);
  g.strokeStyle=C.third;g.lineWidth=6;g.beginPath();g.moveTo(...A);
  for(let i=1;i<20;i++)g.lineTo(mix(A[0],O[0],i/20),y+(i%2?8:-8));g.lineTo(...O);g.stroke();
  dot(g,A,'A');dot(g,O);
  alpha(g,twoAlpha,()=>{
    const height=(850-O[0])*140/255,end1=[850,y-height],end2=[850,y+height];
    line(g,O,end1,'#b7aaa0',1,false);line(g,O,end2,'#b7aaa0',1,false);
    for(const end of[end1,end2]){g.strokeStyle='#a89b90';g.lineWidth=4;g.beginPath();g.arc(...end,13,0,Math.PI*2);g.stroke();}
    if(forces){arrow(g,O,add(O,[255,-140]),C.first,'F₁');arrow(g,O,add(O,[255,140]),C.second,'F₂',1,[12,35]);}
  });
  alpha(g,oneAlpha,()=>{line(g,O,[1090,y],'#b7aaa0',1,false);arrow(g,O,add(O,[510,0]),C.total,'F');});
}

function drawScene(g,act,time) {
  const id=scenes[act].id,s=stepOf(act,time),u=clamp((time-s*BEAT)/BEAT),p=ease(u),O=G.origin,A=G.first,B=G.second,R=G.result;
  g.lineCap=g.lineJoin='round';
  if(id==='effect') {
    if(s===0){rubber(g,330,p,1,0,false);line(g,[510,130],[510,520],'#bac9bd',1,true);text(g,'O',[500,100],28,C.third);}
    if(s===1){rubber(g,330,1,1-p,p);}
    if(s===2){rubber(g,mix(330,190,p),1,p,1-p);alpha(g,p,()=>rubber(g,490,1,0,1));line(g,[510,70],[510,575],'#b9c8bf',p,true);}
    if(s===3){const swap=ease((u-.2)/.65);alpha(g,1-p,()=>rubber(g,490,1,0,1));rubber(g,mix(190,330,p),1,1-swap,swap);arrow(g,[520,90],[650,90],C.muted,'',p);}
  } else if(id==='arrow') {
    const start=[150,430],end=[1030,180],delta=sub(end,start);dot(g,start);
    arrow(g,start,end,C.first,'F',s===0?p:1);
    if(s===0){alpha(g,1-p,()=>{g.strokeStyle=C.first;g.lineWidth=3;g.beginPath();g.arc(...start,18,0,Math.PI*2);g.stroke();});}
    if(s>=1){
      const unit=Math.hypot(...delta)/3;
      line(g,[290,530],[290+unit,530],C.ink,s===1?p:1,false);
      text(g,'1 cm : 2 N',[280,585],27,C.muted);
      for(let i=0;i<3;i++)alpha(g,s===1?ease(u*3-i):1,()=>{
        const a=point(start,end,i/3),b=point(start,end,(i+1)/3);line(g,add(a,[0,-28]),add(b,[0,-28]),C.total,1,false,3);dot(g,add(a,[0,-28]),'');
      });
      alpha(g,s===1?ease((u-.65)*3):1,()=>text(g,'3 cm → 6 N',[600,400],31,C.total));
    }
    if(s===2){line(g,end,[1030,530],C.line,p,true);}
  } else if(id==='common') {
    if(s===0){
      const P=[570,340];dot(g,P);
      arrow(g,P,[180,150],C.first,'F₁',ease(u*2));arrow(g,P,[1080,230],C.second,'F₂',ease((u-.2)*2));arrow(g,P,[700,580],C.third,'F₃',ease((u-.4)*2));
    }else{
      const P=[200,340];alpha(g,p,()=>{g.fillStyle='#eee6dc';g.fillRect(590,180,280,320);});dot(g,P);
      for(const[start,color,name]of[[[650,220],C.first,'F₁'],[[700,340],C.second,'F₂'],[[650,460],C.third,'F₃']]){
        const end=add(start,sub(start,P).map(v=>v*.8));
        arrow(g,point(P,start,p),point(add(P,sub(end,start)),end,p),color,name);
        line(g,start,P,color,p,true);dot(g,start,'');
      }
      
    }
  } else if(id==='parallelogram') {
    dot(g,O);arrow(g,O,A,C.first,'F₁',s===0?ease(u*1.5):1);arrow(g,O,B,C.second,'F₂',s===0?ease((u-.2)*1.5):1, [12,35]);
    if(s>=1){line(g,A,R,C.line,s===1?ease(u*1.5):1,true);line(g,B,R,C.line,s===1?ease((u-.25)*1.5):1,true);}
    if(s>=2)arrow(g,O,R,C.total,'F',s===2?p:1,[30,-20]);
    if(s===3){
      
      const P=point(O,R,p);g.strokeStyle='#ac741866';g.lineWidth=3;g.beginPath();g.arc(...P,15,0,Math.PI*2);g.stroke();
    }
  } else if(id==='triangle') {
    dot(g,O);arrow(g,O,A,C.first,'F₁');
    const shift=s===0?[0,0]:sub(A,O).map(v=>v*(s===1?p:1));
    arrow(g,add(O,shift),add(B,shift),C.second,'F₂',1,[12,35]);
    line(g,A,R,C.line,s===0?1:1-p,true);line(g,B,R,C.line,1,true);
    if(s===1){alpha(g,.4,()=>line(g,O,B,C.second,1,true));}
    if(s===0||s===2)arrow(g,O,R,C.total,'F',s===2?p:1,[30,-20]);
    
  } else if(id==='inverse') {
    dot(g,O);arrow(g,O,R,C.total,'F',1,[30,-18]);
    let endA=A;
    if(s===0){alpha(g,1-p,()=>{arrow(g,O,A,C.first,'F₁');arrow(g,O,B,C.second,'F₂',1,[12,35]);});}
    else{
      if(s===1)endA=point(R,A,p);
      else endA=point(A,[510,190],p);
      const endB=sub(add(O,R),endA);
      arrow(g,O,endA,C.first,'F₁');arrow(g,O,endB,C.second,'F₂',1,[12,35]);
      line(g,endA,R,C.line,1,true);line(g,endB,R,C.line,1,true);
      
    }
  } else if(id==='multiple') {
    dot(g,O);
    if(s===0){arrow(g,O,A,C.first,'F₁');arrow(g,O,B,C.second,'F₂',1,[12,35]);arrow(g,O,add(O,G.third),C.third,'F₃',1,[-35,-20]);line(g,A,R,C.line,p,true);line(g,B,R,C.line,p,true);arrow(g,O,R,C.total,'F₁₂',p,[20,30]);}
    if(s===1){alpha(g,1-p,()=>{arrow(g,O,A,C.first,'F₁');arrow(g,O,B,C.second,'F₂',1,[12,35]);});arrow(g,O,R,C.total,'F₁₂',1,[20,30]);const start=point(O,R,p);arrow(g,start,add(start,G.third),C.third,'F₃');alpha(g,.3,()=>line(g,O,add(O,G.third),C.third,1,true));}
    if(s===2){alpha(g,1-ease((u-.6)/.4),()=>{arrow(g,O,R,C.total,'F₁₂',1,[20,35]);arrow(g,R,G.total,C.third,'F₃');});arrow(g,O,G.total,C.first,'F',p,[20,-20]);}
  }
}

export function forceLesson(questions) {
  let api,surface,title,formula,problem;
  let state={act:0,time:0,playing:false},lastStep=0,previous=null,blend=1,blocked=false,camera=null;
  function framing() {
    const id=scenes[state.act].id,s=stepOf(state.act,state.time);
    const bounds=id==='effect'?(s===2?[185,-35,1130,665]:[185,90,1130,600]):id==='arrow'?[100,100,1130,650]:id==='common'?[120,65,1160,650]:id==='multiple'?[120,100,1290,650]:[120,150,1200,670];
    const scale=Math.min(1760/(bounds[2]-bounds[0]),940/(bounds[3]-bounds[1]));
    return {scale,x:960-(bounds[0]+bounds[2])/2*scale,y:510-(bounds[1]+bounds[3])/2*scale};
  }
  const history=[];
  function refresh() {
    if(!surface)return;
    const scene=scenes[state.act],s=stepOf(state.act,state.time);
    surface.dataset.scene=scene.id;surface.dataset.step=String(s);surface.dataset.playing=String(state.playing);
    title.textContent=scene.question||'';title.parentElement.hidden=!scene.question;
    const showFormula=['parallelogram','triangle'].includes(scene.id)&&s>=2||scene.id==='inverse'||scene.id==='multiple'&&s===2;
    formula.innerHTML=showFormula?window.katex.renderToString(scene.id==='multiple'?String.raw`\vec F=\vec F_1+\vec F_2+\vec F_3`:String.raw`\vec F=\vec F_1+\vec F_2`,{throwOnError:true}):'';
    problem.hidden=!scene.question;
    if(scene.question){
      const item=questions.find(q=>q.label===scene.question);problem.innerHTML=item.html;
      problem.querySelector('.q').classList.toggle('has-image',!!item.images.length);
      for(const el of problem.querySelectorAll('.tex[data-tex]'))window.katex.render(el.dataset.tex,el,{throwOnError:true});
    }
    lastStep=s;api.sync(state.act,s);
  }
  function navigate(act,time=0,playing=true,remember=true) {
    if(remember)history.push({...state});
    previous={...state};blend=0;state={act,time,playing:playing&&!scenes[act].question};refresh();
  }
  function next() {
    const scene=scenes[state.act],s=stepOf(state.act,state.time);
    if(!scene.question&&state.time<(s+1)*BEAT-STOP_EPSILON){
      if(state.playing){state.time=(s+1)*BEAT-STOP_EPSILON;state.playing=false;}
      else state.playing=true;
      refresh();return;
    }
    if(s+1<scene.steps.length)navigate(state.act,(s+1)*BEAT,true);
    else if(state.act+1<scenes.length)navigate(state.act+1);
  }
  function back() {
    const old=history.pop();
    if(old)navigate(old.act,old.time,false,false);
    else if(state.act>0)navigate(state.act-1,0,false,false);
  }
  function pause(){if(scenes[state.act].question||state.time>=(stepOf(state.act,state.time)+1)*BEAT-STOP_EPSILON)return;state.playing=!state.playing;refresh();}
  function mount({stage,canvas}) {
    surface=document.createElement('main');surface.className='force-page';
    surface.innerHTML='<header class="force-heading" hidden><h1></h1></header><div class="force-formula"></div><article class="force-problem" hidden></article>';
    stage.insertBefore(surface,canvas);title=surface.querySelector('h1');formula=surface.querySelector('.force-formula');problem=surface.querySelector('.force-problem');
    addEventListener('classroom:blackboard',e=>{blocked=e.detail.open;});
    addEventListener('keydown',e=>{
      if(blocked||e.target.matches?.('input,textarea,select,[contenteditable="true"]'))return;
      if(e.key===' '){e.preventDefault();e.stopImmediatePropagation();pause();}
      else if(e.key==='End'){e.preventDefault();e.stopImmediatePropagation();navigate(state.act,scenes[state.act].steps.length*BEAT-.001,false);}
    },true);
  }
  const acts=scenes.map((scene,a)=>({name:scene.name,steps:scene.steps.map(([hint,,note],s)=>({id:`force-${a}-${s}`,hint,note,auto:()=>[{at:0,call:next}]}))}));
  return {acts,layered:true,notes:false,dot:'transparent',mount,
    attach(value){api=value;refresh();},
    sim(dt){
      if(blocked)return;
      const target=framing(),k=1-Math.exp(-dt*4.5);
      if(!camera)camera=target;
      else for(const key of['scale','x','y'])camera[key]=mix(camera[key],target[key],k);
      blend=Math.min(1,blend+dt/1.0);
      const old={...state},updated=advanceTimeline(state,dt);
      const changedAct=old.act!==updated.act,changedStep=lastStep!==stepOf(updated.act,updated.time);
      state=updated;
      if(changedAct){previous=old;blend=0;history.push(old);}
      else if(changedStep)history.push({...old,time:Math.max(0,(lastStep)*BEAT)});
      if(changedAct||changedStep||old.playing!==updated.playing)refresh();
    },
    render(g){
      const {ox,oy,scale}=api.view();surface.style.transform=`translate(${ox}px,${oy}px) scale(${scale})`;
      const view=camera||framing();g.save();g.translate(view.x,view.y);g.scale(view.scale,view.scale);
      if(previous&&blend<1&&!scenes[previous.act].question)alpha(g,1-ease(blend),()=>drawScene(g,previous.act,previous.time));
      if(!scenes[state.act].question)alpha(g,previous?ease(blend):1,()=>drawScene(g,state.act,state.time));
      g.restore();
    },
    tap:pause,truncate(){},seek(act){navigate(act);},back,restart(){navigate(state.act,0,false);},
  };
}
