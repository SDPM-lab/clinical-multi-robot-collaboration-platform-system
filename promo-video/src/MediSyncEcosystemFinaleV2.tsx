import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import markPaths from "./medisync-finale-mark.json";

const W=1920,H=1080;
const paper="#faf7f2",ink="#25221f";
const media=(name:string)=>staticFile(`medisync-ecosystem-finale-v2/${name}`);
const ease=Easing.bezier(.38,0,.23,1);
const step=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],{easing:ease,extrapolateLeft:"clamp",extrapolateRight:"clamp"});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const bezier=(a:number,b:number,c:number,d:number,t:number)=>a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3;
const fullLogo=staticFile("schedule-history-phase-v6/medisync-wordmark.png");
const pages=[
  {id:"Dashboard",image:staticFile("dashboard-v3/native-overview.png"),x:342,y:376,z:-42,angle:7,cue:4,orange:"#ff9828",slice:[84,125,365,212],end:[843,491],turn:[622,346]},
  {id:"Schedule History",image:media("history.png"),x:960,y:376,z:38,angle:0,cue:0,orange:"#ff9828",slice:[92,389,570,100],end:[918,584],turn:[878,628]},
  {id:"Task Dispatch",image:staticFile("task-creation/route-base.png"),x:1578,y:376,z:-40,angle:-7,cue:11,orange:"#fa7900",slice:[1225,620,381,220],end:[1069,419],turn:[1274,314]},
  {id:"Live Map",image:media("live-map-content.png"),x:650,y:735,z:-25,angle:4,cue:19,orange:"#fa7900",slice:[885,301,520,119],end:[1086,512],turn:[1016,655]},
  {id:"Robot Status",image:media("robot.png"),x:1270,y:735,z:-28,angle:-4,cue:25,orange:"#ff8100",slice:[85,453,321,145],end:[960,498],turn:[1140,697]},
] as const;

const captions=[
  [9,64,"從任務建立、智慧調度，"],
  [65,112,"到即時監控與歷史追蹤，"],
  [113,193,"所有功能，匯聚成一個智慧協作平台。"],
  [201,248,"MediSync，讓智慧協作，"],
  [251,297,"連結每一次醫療運作。"],
] as const;

function LiveMapHeader() {
  return <div style={{height:76,display:"flex",justifyContent:"space-between",alignItems:"center",background:"#f5f7f6"}}>
    <Img src={fullLogo} style={{width:189,marginLeft:20}} alt="MediSync"/>
    <div style={{display:"flex",gap:40,fontSize:18,color:"#666"}}>
      <span>Dashboard</span><span>Task Dispatch</span><span>Schedule History</span>
      <span style={{color:"#ee8650",borderBottom:"2px solid #ee8650",paddingBottom:6}}>Live Map</span><span>Robot Status</span>
    </div>
    <Img src={staticFile("schedule-history-phase-v3/nav-controls.png")} alt="" style={{width:300,height:76}}/>
  </div>;
}

function Page({page,f,index}:{page:(typeof pages)[number];f:number;index:number}) {
  const history=page.id==="Schedule History";
  const arrive=step(f,page.cue,61+page.cue*.42);
  const retreat=step(f,0,75);
  const gather=step(f,90+index*3,169+index*3);
  const crop=step(f,101+index*3,152+index*3);
  const tint=step(f,133+index*3,165+index*3);
  const dissolve=step(f,168+index*3,203+index*2);
  const x=mix(history?W/2:page.x+(index<2?-230:208),page.x,arrive);
  const y=mix(history?H/2:page.y+160,page.y,arrive);
  const cx=bezier(x,x+(page.x<960?85:-85),page.turn[0],page.end[0],gather);
  const cy=bezier(y,y+(index<3?-37:59),page.turn[1],page.end[1],gather);
  const idleScale=1+.085*(1-retreat);
  const w=mix(history?W:602*idleScale,602,arrive);
  const h=mix(history?H:339*idleScale,339,arrive);
  const panelWidth=mix(w,index===4?41:114,gather)*(1-.33*dissolve);
  const panelHeight=mix(h,index===4?32:29,gather);
  const left=mix(0,page.slice[0],crop),top=mix(0,page.slice[1],crop);
  const sourceW=mix(W,page.slice[2],crop),sourceH=mix(H,page.slice[3],crop);
  const scale=Math.max(panelWidth/sourceW,panelHeight/sourceH);
  const yaw=page.angle*arrive*(1-gather);
  const pitch=5*arrive*(1-gather);
  let opacity=1-dissolve;
  if(!history) opacity*=step(f,page.cue,page.cue+16);

  return <div aria-label={page.id} style={{position:"absolute",left:cx-panelWidth/2,top:cy-panelHeight/2,
    width:panelWidth,height:panelHeight,transform:`perspective(2200px) translateZ(${page.z*arrive*(1-gather)}px) rotateX(${pitch}deg) rotateY(${yaw}deg)`,
    opacity,borderRadius:mix(history?0:12,16,Math.max(arrive,crop)),
    overflow:"hidden",background:page.orange,boxShadow:`0 13px 31px rgba(53,41,31,${.15*(1-gather)*arrive})`}}>
    <div style={{position:"absolute",width:W,height:H,left:-left*scale+(panelWidth-sourceW*scale)/2,
      top:-top*scale+(panelHeight-sourceH*scale)/2,transformOrigin:"0 0",transform:`scale(${scale})`,opacity:1-tint,
      background:"#edf0ee"}}>
      {page.id==="Live Map"?<><LiveMapHeader/><div style={{padding:"22px 72px"}}><Img src={page.image}
        alt="Live Map with active routes" style={{width:1776,height:908,objectFit:"contain"}}/></div></>:
        <Img src={page.image} alt="" style={{width:W,height:H,objectFit:"fill"}}/>}
    </div>
  </div>;
}

function Brand({f}:{f:number}) {
  const lock=step(f,202,233);
  const word=step(f,211,233);
  const tagline=step(f,226,240);
  const drawFirst=step(f,157,189),drawSecond=step(f,170,199),drawCross=step(f,187,207);
  const sx=mix(800,513,lock), sy=mix(397,385,lock), sw=mix(320,240,lock);
  const fragments=[
    {x:0,y:54,w:357*drawFirst,h:184},
    {x:357*(1-drawSecond),y:0,w:357*drawSecond,h:186},
    {x:178.5-28*drawCross,y:117-25*drawCross,w:56*drawCross,h:52*drawCross},
  ];
  return <>
    <svg viewBox="0 0 357 238" width={sw} height={sw*238/357}
      style={{position:"absolute",left:sx,top:sy}} aria-label="Original MediSync chain and cross">
      <defs>{fragments.map(({x,y,w,h},i)=><clipPath key={i} id={`finale-mark-${i}`}><rect x={x} y={y} width={w} height={h}/></clipPath>)}</defs>
      {markPaths.map(({d,fill},i)=><path key={fill} d={d} fill={fill} clipPath={`url(#finale-mark-${i})`}/>)}
    </svg>
    <div style={{position:"absolute",left:sx+sw+31,top:385+11*(1-word),fontFamily:"'DejaVu Sans', sans-serif",
      fontSize:120,fontWeight:680,lineHeight:1.333,letterSpacing:"-.025em",color:"#363636",whiteSpace:"nowrap",
      clipPath:`inset(0 ${(1-word)*100}% 0 0)`,opacity:word}}>
      Medi<span style={{color:"#f77900"}}>Sync</span>
    </div>
    <div style={{position:"absolute",left:0,right:0,top:604+12*(1-tagline),textAlign:"center",opacity:tagline}}>
      <strong style={{fontSize:57,letterSpacing:-1.7}}>Intelligent Care, Connected.</strong>
      <div style={{marginTop:21,fontSize:28,letterSpacing:.35,color:"#625853"}}>Efficient. Intuitive. Intelligent.</div>
    </div>
  </>;
}

export const MediSyncEcosystemFinaleV2=()=>{
  const f=useCurrentFrame();
  const title=step(f,22,49)*(1-step(f,82,101));
  const caption=captions.find(([a,b])=>f>=a&&f<b);
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Droid Sans Fallback', sans-serif",overflow:"hidden"}}>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 65%, #f4ebe1, transparent 64%)",opacity:1-step(f,143,221)}}/>
    {f<214&&pages.map((p,i)=><Page key={p.id} page={p} f={f} index={i}/>)}
    {f<101&&<div style={{position:"absolute",top:66,left:0,right:0,textAlign:"center",opacity:title,fontWeight:800,
      fontSize:56,letterSpacing:-1.9}}>EVERY OPERATION<span style={{color:"#ef722a"}}>.</span> CONNECTED.</div>}
    {f>=157&&<Brand f={f}/>}
    {caption&&<span lang="zh-Hant" style={{position:"absolute",bottom:25,left:"50%",transform:"translateX(-50%)",
      color:"white",background:"#27221f",borderRadius:7,padding:"8px 16px",fontSize:29,whiteSpace:"nowrap"}}>{caption[2]}</span>}
    <Sequence from={6} durationInFrames={197} layout="none"><Audio src={media("operations.mp3")}/></Sequence>
    <Sequence from={199} layout="none"><Audio src={media("brand.mp3")}/></Sequence>
    <Audio src={media("finale.wav")}/>
  </AbsoluteFill>;
};
