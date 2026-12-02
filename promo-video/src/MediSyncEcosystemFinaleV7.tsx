import { useMasterCut } from "./master/MasterCut";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import markPaths from "./medisync-finale-mark.json";

export const FINALE_V7_LOCK = 158;
const W=1920,H=1080;
const paper="#faf7f2",ink="#25221f";
const source=(name:string)=>staticFile(`medisync-ecosystem-finale-v2/${name}`);
const asset=(name:string)=>staticFile(`medisync-ecosystem-finale-v7/${name}`);
const originalChime=staticFile("medisync-ecosystem-finale-v6/medisync-sonic-logo.wav");
const ease=Easing.bezier(.33,0,.21,1);
const step=(f:number,a:number,b:number,e=ease)=>interpolate(f,[a,b],[0,1],{
  easing:e,extrapolateLeft:"clamp",extrapolateRight:"clamp",
});
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const smooth=(t:number)=>t*t*(3-2*t);
const SPEED=[1.75,3.2,5.35], FLOW_START=[12,7,3], RAMP=12, DRIFT=.28;
const travel=(f:number,layer:number)=>{
  const t=Math.max(0,f-FLOW_START[layer]);
  return SPEED[layer]*(t<RAMP?t*t/(2*RAMP):t-RAMP/2);
};
const GATHER_START=[75,83,91];

const pages=[
  {id:"Overview · wide workspace",image:staticFile("dashboard-v4/native-hero.png"),layer:0,x:1090,y78:150,w:500,cue:10,end:[253,20,0],color:"#fa7900"},
  {id:"Task Dispatch · map selection state",image:staticFile("task-creation/opening-map.png"),layer:0,x:1765,y78:600,w:470,cue:14,end:[30,64,-20],color:"#ff9828"},
  {id:"Task Dispatch · completed scheduling state",image:staticFile("task-creation/success-base.png"),layer:0,x:760,y78:930,w:500,cue:18,end:[311,69,55],color:"#fa7900"},
  {id:"Robot Status · fleet workspace",image:staticFile("robot-status-phase-v9/native-page.png"),layer:0,x:150,y78:640,w:460,cue:22,end:[178,120,0],color:"#ff8100"},
  {id:"Dashboard",image:staticFile("dashboard-v3/native-overview.png"),layer:1,x:395,y78:330,w:600,cue:7,end:[49,120,-47],color:"#ff9828"},
  {id:"Task Dispatch",image:staticFile("task-creation/route-base.png"),layer:1,x:1530,y78:350,w:640,cue:9,end:[304,151,-30],color:"#fa7900"},
  {id:"Schedule History",image:asset("history.png"),layer:1,x:960,y78:318,w:680,cue:0,end:[155,82,0],color:"#ff9828"},
  {id:"Live Map",image:source("live-map-content.png"),layer:2,x:430,y78:720,w:720,cue:3,end:[83,203,14],color:"#ff9828"},
  {id:"Robot Status",image:source("robot.png"),layer:2,x:1490,y78:760,w:720,cue:6,end:[184,120,90],color:"#ff8100"},
] as const;

const voiceStart={operations:0,brand:110};
const subtitles=[
  [3,110,"高效派遣、直觀視覺化與智慧調度。"],
  [113,240,"MediSync，簡化繁瑣任務，讓醫護更專注照護。"],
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

// The tiles and SVG both use this original viewBox-to-screen transform.
const brandBox=(f:number)=>{
  const seat=step(f,159,173);
  return {left:mix(800,513,seat),top:mix(391,385,seat),width:mix(320,240,seat)};
};

function Plane({page,f,index}:{page:(typeof pages)[number];f:number;index:number}) {
  const history=page.id==="Schedule History";
  const pullback=step(f,0,29,Easing.bezier(.4,0,.22,1));
  const entrance=history?pullback:step(f,page.cue,page.cue+22);
  const cameraArc=Math.sin(Math.PI*step(f,0,134,smooth))**2;
  const camera=1+.053*cameraArc;
  const distance=travel(f,page.layer);
  const flowX=page.x+distance*DRIFT;
  const flowY=page.y78+travel(78,page.layer)-distance+(history?0:[220,175,115][page.layer]*(1-entrance));
  const sourceX=history?mix(W/2,flowX,pullback):flowX;
  const sourceY=history?mix(H/2,flowY,pullback):flowY;
  const x0=W/2+(sourceX-W/2)*camera-34*cameraArc;
  const y0=H/2+(sourceY-H/2)*camera;
  const gather=step(f,GATHER_START[page.layer]+index%3,134+index%5,smooth);
  const arc=Math.sin(Math.PI*gather);
  const shape=step(f,100+index%5,133+index%5,smooth);
  const handoff=step(f,131+index%5,FINALE_V7_LOCK,smooth);
  const [u,v,turn]=page.end;
  const box=brandBox(f);
  const targetX=box.left+u*box.width/357;
  const targetY=box.top+v*box.width/357;
  const x=mix(x0,targetX,gather)+(page.x<W/2?-64:64)*arc;
  const y=mix(y0,targetY,gather)-66*arc;
  const initialWidth=(history?mix(W,page.w,pullback):page.w)*camera;
  const width=mix(initialWidth,page.color==="#ff8100"?37:91,gather);
  const height=mix(width*9/16,page.color==="#ff8100"?22:26,shape);
  const scale=Math.min(width/W,height/H);
  const attitude=entrance*(1-gather);
  const fade=history?1:step(f,page.cue,page.cue+11);
  return <div aria-label={page.id} style={{
    position:"absolute",left:x-width/2,top:y-height/2,width,height,zIndex:history?4:[1,3,5][page.layer],
    opacity:fade*(1-handoff)*(page.layer===0?.93:1),
    transform:`perspective(2250px) translateZ(${[-90,-18,39][page.layer]*attitude}px) rotateX(${6*attitude}deg) rotateY(${(page.x<W/2?7:-7)*attitude}deg) rotate(${turn*shape}deg)`,
    borderRadius:mix(history?0:13,13,Math.max(entrance,shape)),overflow:"hidden",background:page.color,
    boxShadow:`0 ${[8,13,22][page.layer]}px ${[18,30,44][page.layer]}px rgba(46,35,27,${[.1,.17,.22][page.layer]*attitude})`,
  }}>
    <div style={{
      position:"absolute",width:W,height:H,left:(width-W*scale)/2,top:(height-H*scale)/2,
      transformOrigin:"0 0",transform:`scale(${scale})`,opacity:1-shape,background:"#edf0ee",
      filter:page.layer===0?"saturate(.8)":undefined,
    }}>
      {page.id==="Live Map"?<LiveMapPlate/>:<Img src={page.image} alt="" style={{width:W,height:H,objectFit:"contain"}}/>}
      {page.layer===0&&<div style={{position:"absolute",inset:0,background:paper,opacity:.2}}/>}
    </div>
  </div>;
}

function Brand({f}:{f:number}) {
  const {left,top,width}=brandBox(f);
  const first=step(f,122,150,smooth),second=step(f,128,155,smooth),cross=step(f,139,FINALE_V7_LOCK,smooth);
  const word=step(f,159,172);
  const tagline=step(f,171,192);
  const mask=[
    {x:0,y:54,width:357*first,height:184},
    {x:357*(1-second),y:0,width:357*second,height:186},
    {x:178.5-28*cross,y:117-25*cross,width:56*cross,height:52*cross},
  ];
  return <div style={{position:"absolute",inset:0,zIndex:8}}>
    <svg viewBox="0 0 357 238" width={width} height={width*238/357} aria-label="Original MediSync chain and cross"
      style={{position:"absolute",left,top}}>
      <defs>{mask.map((rect,index)=><clipPath key={index} id={`ecosystem-v7-mark-${index}`}><rect {...rect}/></clipPath>)}</defs>
      {markPaths.map(({d,fill},index)=><path key={fill} d={d} fill={fill} clipPath={`url(#ecosystem-v7-mark-${index})`}/>)}
    </svg>
    <div style={{position:"absolute",left:left+width+31,top:385+9*(1-word),fontFamily:"'DejaVu Sans', sans-serif",
      fontSize:120,fontWeight:680,lineHeight:1.333,letterSpacing:"-.025em",color:"#363636",
      clipPath:`inset(0 ${100*(1-word)}% 0 0)`}}>
      Medi<span style={{color:"#f77900"}}>Sync</span>
    </div>
    <div style={{position:"absolute",top:600+9*(1-tagline),left:0,right:0,textAlign:"center",
      fontSize:58,fontWeight:750,letterSpacing:-1.8,opacity:tagline}}>Intelligent Care, Connected.</div>
    <div style={{position:"absolute",top:698,left:0,right:0,display:"flex",gap:21,justifyContent:"center"}}>
      {["EFFICIENT","INTUITIVE","INTELLIGENT"].map((value,index)=>{
        const p=step(f,189+index*5,197+index*5);
        return <strong key={value} style={{fontSize:28,letterSpacing:1.55,color:index===2?"#d65b25":"#544b45",
          transform:`translateY(${9*(1-p)}px)`,opacity:p}}>{index>0&&"·　"}{value}</strong>;
      })}
    </div>
  </div>;
}

export const finaleV8Captions=[
  [6,93,"高效派遣、直觀視覺化與智慧調度。"],
  [113,149,"MediSync。"],
  [167,220,"讓醫護專心照護。"],
] as const;

const EcosystemFinale=({revisedVoice=false}:{revisedVoice?:boolean})=>{
  const f=useCurrentFrame();
  const master=useMasterCut();
  const caption=master?undefined:(revisedVoice?finaleV8Captions:subtitles).find(([a,b])=>f>=a&&f<b);
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Droid Sans Fallback', sans-serif",overflow:"hidden"}}>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 58%,#f1e5d9,transparent 69%)",opacity:1-step(f,107,151)}}/>
    {f<FINALE_V7_LOCK&&pages.map((page,index)=><Plane key={page.id} page={page} f={f} index={index}/>)}
    {f>=122&&<Brand f={f}/>}
    {caption&&<span lang="zh-Hant" style={{position:"absolute",bottom:21,left:"50%",transform:"translateX(-50%)",
      zIndex:10,color:"white",background:"#27221f",borderRadius:7,padding:"7px 16px",fontSize:28,whiteSpace:"nowrap"}}>{caption[2]}</span>}
    {!master&&<Sequence from={voiceStart.operations} layout="none"><Audio src={asset("operations.mp3")}/></Sequence>}
    {!master&&<Sequence from={revisedVoice?108:voiceStart.brand} layout="none">
      <Audio src={revisedVoice?staticFile("medisync-ecosystem-finale-v8/brand.mp3"):asset("brand.mp3")}/>
    </Sequence>}
    {!master&&<Sequence from={FINALE_V7_LOCK-12} layout="none">
      <Audio src={originalChime} volume={(fr)=>mix(.52,.34,step(fr,20,33))}/>
    </Sequence>}
    {!master&&<Audio src={asset("score.wav")} volume={(fr)=>mix(.82,.40,step(fr,144,158))}/>}
  </AbsoluteFill>;
};

export const MediSyncEcosystemFinaleV7=()=> <EcosystemFinale/>;
export const MediSyncEcosystemFinaleV8=()=> <EcosystemFinale revisedVoice/>;
