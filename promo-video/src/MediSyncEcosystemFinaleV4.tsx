import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import markPaths from "./medisync-finale-mark.json";

const W=1920,H=1080;
const paper="#faf7f2",ink="#25221f";
const source=(name:string)=>staticFile(`medisync-ecosystem-finale-v2/${name}`);
const audio=(name:string)=>staticFile(`medisync-ecosystem-finale-v4/${name}`);
const ease=Easing.bezier(.33,0,.21,1);
const step=(f:number,a:number,b:number,e=ease)=>interpolate(f,[a,b],[0,1],{easing:e,extrapolateLeft:"clamp",extrapolateRight:"clamp"});
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const bezier=(a:number,b:number,c:number,d:number,t:number)=>a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3;

const pages=[
  {id:"Overview · wide workspace",image:staticFile("dashboard-v4/native-hero.png"),layer:0,x:1080,y:185,w:516,cue:29,end:[253,20,0],color:"#fa7900"},
  {id:"Task Dispatch · completed scheduling state",image:staticFile("task-creation/success-base.png"),layer:0,x:765,y:1048,w:512,cue:37,end:[311,69,55],color:"#fa7900"},
  {id:"Robot Status · fleet workspace",image:staticFile("robot-status-phase-v9/native-page.png"),layer:0,x:155,y:1130,w:460,cue:52,end:[178,120,0],color:"#ff8100"},
  {id:"Dashboard",image:staticFile("dashboard-v3/native-overview.png"),layer:1,x:379,y:344,w:590,cue:8,end:[49,120,-47],color:"#ff9828"},
  {id:"Task Dispatch",image:staticFile("task-creation/route-base.png"),layer:1,x:1552,y:344,w:651,cue:15,end:[304,151,-30],color:"#fa7900"},
  {id:"Live Map",image:source("live-map-content.png"),layer:2,x:387,y:781,w:701,cue:23,end:[83,203,14],color:"#ff9828"},
  {id:"Robot Status",image:source("robot.png"),layer:2,x:1558,y:820,w:710,cue:30,end:[184,120,90],color:"#ff8100"},
  {id:"Schedule History",image:source("history.png"),layer:2,x:955,y:544,w:744,cue:0,end:[155,82,0],color:"#ff9828"},
] as const;

const subtitles=[
  [12,61,"讓任務管理更簡單，"],[61,102,"讓醫護更專注照護。"],
  [106,149,"透過高效派遣、"],[149,204,"直觀視覺化與智慧調度，"],
  [221,295,"MediSync 緊密連結每一次協作。"],
] as const;

function LiveMapPlate() {
  return <div style={{position:"absolute",inset:0,background:"#e9edeb"}}>
    <div style={{height:76,display:"flex",alignItems:"center",justifyContent:"space-between",background:"#f4f7f6"}}>
      <Img src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")} alt="MediSync" style={{width:189,marginLeft:20}}/>
      <div style={{display:"flex",gap:40,fontSize:18,color:"#655e57"}}>
        <span>Dashboard</span><span>Task Dispatch</span><span>Schedule History</span><span style={{color:"#c36132"}}>Live Map</span><span>Robot Status</span>
      </div>
      <Img src={staticFile("schedule-history-phase-v3/nav-controls.png")} alt="" style={{height:76,width:300}}/>
    </div>
    <Img src={source("live-map-content.png")} alt="Original Live Map product view"
      style={{position:"absolute",left:53,top:102,width:1814,height:943,objectFit:"contain"}}/>
  </div>;
}

function Plane({page,f,index}:{page:(typeof pages)[number];f:number;index:number}) {
  const history=page.id==="Schedule History";
  const pullback=step(f,0,59);
  const entrance=history?pullback:step(f,page.cue,61+page.cue*.68);
  const flowStart=[74,64,56][page.layer];
  const travel=Math.max(0,f-flowStart)*[1.07,1.84,2.72][page.layer];
  const gatherStart=127+page.layer*8+index%4;
  const gather=step(f,gatherStart,187+index%6,Easing.bezier(.62,.025,.78,1));
  const shape=step(f,159+index%5,186+index%6);
  const release=step(f,179+index%6,206+index%6);
  const [u,v,turn]=page.end;
  const tx=800+u*320/357,ty=391+v*320/357;
  const x0=mix(history?W/2:page.x+145,page.x,entrance)+travel*.26;
  const y0=mix(history?H/2:1450+index*41,page.y,entrance)-travel;
  const x=bezier(x0,x0+44,tx+(page.x<960?-102:109),tx,gather);
  const y=bezier(y0,y0-135,ty+(page.y>560?125:-110),ty,gather);
  const w0=mix(history?W:page.w*1.08,page.w,pullback);
  const w=mix(w0,page.color==="#ff8100"?37:91,gather)*(1-.35*release);
  const h=mix(w*9/16,26,shape)*(1-.19*release);
  const scale=Math.min(w/W,h/H);
  const settle=1-gather;
  const yaw=(page.x<960?7:-7)*entrance*settle;
  const pitch=6*entrance*settle;
  const depth=[-90,-18,39][page.layer]*entrance*settle;
  return <div aria-label={page.id} style={{
    position:"absolute",left:x-w/2,top:y-h/2,width:w,height:h,zIndex:history?6:page.layer+1,
    opacity:history?1-release:(1-release)*(page.layer===0?.91:1),
    transform:`perspective(2250px) translateZ(${depth}px) rotateX(${pitch}deg) rotateY(${yaw}deg) rotate(${turn*shape}deg)`,
    borderRadius:mix(history?0:13,15,Math.max(entrance,shape)),overflow:"hidden",background:page.color,
    boxShadow:`0 13px 30px rgba(46,35,27,${.17*entrance*settle})`,
  }}>
    <div style={{position:"absolute",width:W,height:H,left:(w-W*scale)/2,top:(h-H*scale)/2,
      transformOrigin:"0 0",transform:`scale(${scale})`,opacity:1-shape,background:"#edf0ee"}}>
      {page.id==="Live Map"?<LiveMapPlate/>:<Img src={page.image} alt="" style={{width:W,height:H,objectFit:"contain"}}/>}
    </div>
  </div>;
}

function Brand({f}:{f:number}) {
  const seat=step(f,220,248);
  const word=step(f,231,249);
  const tagline=step(f,249,273);
  const a=step(f,162,199),b=step(f,171,209),c=step(f,191,219);
  const left=mix(800,513,seat),top=mix(391,385,seat),w=mix(320,240,seat);
  const mask=[{x:0,y:54,width:357*a,height:184},{x:357*(1-b),y:0,width:357*b,height:186},
    {x:178.5-28*c,y:117-25*c,width:56*c,height:52*c}];
  return <div style={{position:"absolute",inset:0,zIndex:8}}>
    <svg viewBox="0 0 357 238" width={w} height={w*238/357} aria-label="Original MediSync chain and cross"
      style={{position:"absolute",left,top}}>
      <defs>{mask.map((r,i)=><clipPath key={i} id={`ecosystem-v3-mark-${i}`}><rect {...r}/></clipPath>)}</defs>
      {markPaths.map(({d,fill},i)=><path key={fill} d={d} fill={fill} clipPath={`url(#ecosystem-v3-mark-${i})`}/>)}
    </svg>
    <div style={{position:"absolute",left:left+w+31,top:385+9*(1-word),fontFamily:"'DejaVu Sans', sans-serif",
      fontSize:120,fontWeight:680,lineHeight:1.333,letterSpacing:"-.025em",color:"#363636",
      clipPath:`inset(0 ${100*(1-word)}% 0 0)`,opacity:word}}>
      Medi<span style={{color:"#f77900"}}>Sync</span>
    </div>
    <div style={{position:"absolute",top:600+9*(1-tagline),left:0,right:0,textAlign:"center",
      fontSize:58,fontWeight:750,letterSpacing:-1.8,opacity:tagline}}>Intelligent Care, Connected.</div>
    <div style={{position:"absolute",top:698,left:0,right:0,display:"flex",gap:21,justifyContent:"center"}}>
      {["EFFICIENT.","INTUITIVE.","INTELLIGENT."].map((value,i)=>{
        const p=step(f,273+i*5,284+i*5);
        return <strong key={value} style={{fontSize:28,letterSpacing:1.55,color:i===2?"#d65b25":"#544b45",
          transform:`translateY(${9*(1-p)}px)`,opacity:p}}>{value}</strong>;
      })}
    </div>
  </div>;
}

export const MediSyncEcosystemFinaleV4=()=>{
  const f=useCurrentFrame();
  const brandFrame=f-12*(1-step(f,194,229));
  const caption=subtitles.find(([a,b])=>f>=a&&f<b);
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Droid Sans Fallback', sans-serif",overflow:"hidden"}}>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 58%,#f1e5d9,transparent 69%)",opacity:1-step(f,149,223)}}/>
    {f<214&&pages.map((page,index)=><Plane key={page.id} page={page} f={f} index={index}/>)}
    {f>=174&&<Brand f={brandFrame}/>}
    {caption&&<span lang="zh-Hant" style={{position:"absolute",bottom:21,left:"50%",transform:"translateX(-50%)",
      zIndex:10,color:"white",background:"#27221f",borderRadius:7,padding:"7px 16px",fontSize:28,whiteSpace:"nowrap"}}>{caption[2]}</span>}
    <Sequence from={11} durationInFrames={94} layout="none"><Audio src={audio("care.mp3")}/></Sequence>
    <Sequence from={105} durationInFrames={110} layout="none"><Audio src={audio("operations.mp3")}/></Sequence>
    <Sequence from={220} layout="none"><Audio src={audio("brand.mp3")}/></Sequence>
    <Audio src={staticFile("medisync-ecosystem-finale-v3/score.wav")} volume={.91}/>
  </AbsoluteFill>;
};
