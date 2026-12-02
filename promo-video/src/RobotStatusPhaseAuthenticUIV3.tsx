import { useMasterCut } from "./master/MasterCut";
import {useLayoutEffect,useRef,useState} from "react";
import {AbsoluteFill, Audio, Easing, IFrame, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, interpolateColors, spring, staticFile, useCurrentFrame} from "remotion";

// Robot Status V3 — 8 s cut. The website itself (adapters/robot-status-authentic, built with
// `node adapters/robot-status-authentic/build.mjs ../frontend 3`) drives the list, crash zoom and
// stage build; this file only adds the opening typography, checklist and fleet counter.
type FilmWindow=Window & {robotStatusFilm?: {ready:()=>boolean;renderFrame:(frame:number)=>void}};
const clamp={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
const step=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],clamp);
const ORANGE="#e58748", INK="#24201e", MUTED="#8f897f";
const FPS=30;
// Bump when the adapter bundle is rebuilt, so Studio does not keep a cached older page in the iframe.
const BUNDLE_BUILD="v3-layout-5";

function RobotStatusFrame({frame,robotDistance,robotAngle,brisk}:{frame:number;robotDistance?:number;robotAngle?:number;brisk:boolean}) {
  const ref=useRef<HTMLIFrameElement>(null);
  const started=useRef(false);
  const [handle]=useState(()=>delayRender("Load MediSync Robot Status V3 with native Agibot viewport"));
  useLayoutEffect(()=>{
    let next=0;
    const start=performance.now();
    const paint=()=>{
      try {
        const api=(ref.current?.contentWindow as FilmWindow|null)?.robotStatusFilm;
        if(api&&(started.current||api.ready())){
          const sourceFrame = brisk ? interpolate(frame, [0, 106, 126, 150, 192], [0, 106, 142, 182, 239], clamp) : frame;
          api.renderFrame(sourceFrame);
          if (brisk && frame >= 126) {
            const doc = ref.current?.contentDocument;
            const metrics = doc?.querySelector<HTMLElement>(".robot-side-metrics");
            if (metrics) {
              const sweep = step(frame, 151, 181);
              metrics.style.filter = `drop-shadow(0 0 ${12 * Math.sin(Math.PI * sweep)}px rgba(67,135,105,.25))`;
            }
          }
          if(!started.current){started.current=true;continueRender(handle);}
        }else if(performance.now()-start<18000){
          next=requestAnimationFrame(paint);
        }else{
          cancelRender(new Error("Robot Status did not load seven native cards and the Agibot viewport"));
        }
      }catch(error){cancelRender(error);}
    };
    paint();
    return()=>cancelAnimationFrame(next);
  },[frame,handle,brisk]);
  return <IFrame ref={ref} title="MediSync Robot Status" src={`${staticFile("robot-status-authentic-ui-v3/index.html")}?build=${BUNDLE_BUILD}${robotDistance?`&dist=${robotDistance}`:""}${robotAngle?`&angle=${robotAngle}`:""}`}
    style={{position:"absolute",inset:0,width:"100%",height:"100%",border:0}}/>;
}

// typewriter-moves (error-retype): type "YOUR ROBOTS", hesitate with the wrong word selected,
// delete it, retype "FLEET.", then type the second line. Keywords land in brand orange.
const L1_TYPO="YOUR ROBOTS", L1_KEEP="YOUR ", L1_FIX="FLEET.", L2="AT A ", L2_KEY="GLANCE.";
const TYPE_AT=3, TYPE_RATE=1.3, SELECT_AT=19, DELETE_AT=24, RETYPE_AT=30, RETYPE_RATE=1.4, L2_AT=40, L2_RATE=1.1;
const typed=(f:number,at:number,rate:number,text:string)=>text.slice(0,Math.max(0,Math.floor((f-at)/rate)+1)*(f>=at?1:0));
const Caret=({frame,typing}:{frame:number;typing:boolean})=>
  <span style={{display:"inline-block",width:7,height:68,marginLeft:6,verticalAlign:"-6px",borderRadius:2,background:ORANGE,
    opacity:typing||Math.floor(frame/8)%2===0?1:0}}/>;
const TypewriterTitle=({frame}:{frame:number})=>{
  let l1:React.ReactNode, l1Typing=true;
  if(frame<DELETE_AT){
    const t=typed(frame,TYPE_AT,TYPE_RATE,L1_TYPO);
    const selected=frame>=SELECT_AT;
    l1Typing=t.length<L1_TYPO.length;
    l1=<>{t.slice(0,5)}<span style={{background:selected?"rgba(229,135,72,.22)":"transparent",borderRadius:6}}>{t.slice(5)}</span></>;
  }else if(frame<RETYPE_AT){
    l1=<>{L1_TYPO.slice(0,Math.max(5,L1_TYPO.length-(frame-DELETE_AT+1)))}</>;
  }else{
    const fix=typed(frame,RETYPE_AT,RETYPE_RATE,L1_FIX);
    l1Typing=fix.length<L1_FIX.length;
    l1=<>{L1_KEEP}<span style={{color:ORANGE}}>{fix}</span></>;
  }
  const l2Text=typed(frame,L2_AT,L2_RATE,L2+L2_KEY);
  const onL2=frame>=L2_AT;
  const l2Typing=l2Text.length<(L2+L2_KEY).length;
  const caretOn=frame<L2_AT+(L2+L2_KEY).length*L2_RATE+18;
  return <div style={{fontSize:76,fontWeight:880,letterSpacing:-2.8,lineHeight:1.04,whiteSpace:"pre"}}>
    <div style={{height:79}}>{l1}{!onL2&&<Caret frame={frame} typing={l1Typing&&frame>=TYPE_AT}/>}</div>
    <div style={{height:79}}>{l2Text.slice(0,L2.length)}<span style={{color:ORANGE}}>{l2Text.slice(L2.length)}</span>
      {onL2&&caretOn&&<Caret frame={frame} typing={l2Typing}/>}</div>
  </div>;
};

// SaaS checklist row: row slides in, then a big circle pops and fills, then the tick draws.
const CheckRow=({frame,at,label,icon}:{frame:number;at:number;label:string;icon:string})=>{
  const show=spring({frame:frame-at,fps:FPS,config:{damping:18,stiffness:200}});
  const tickAt=at+7;
  const pop=spring({frame:frame-tickAt,fps:FPS,config:{damping:9,stiffness:320,mass:.6}});
  const fill=step(frame,tickAt,tickAt+3);
  const draw=step(frame,tickAt+1,tickAt+7);
  const done=frame>=tickAt;
  return <div style={{display:"flex",alignItems:"center",gap:20,height:78,padding:"0 26px 0 16px",marginBottom:18,width:430,
    borderRadius:22,background:"rgba(255,255,255,.92)",boxShadow:`0 10px 28px rgba(36,32,30,${(.05+.05*fill).toFixed(3)})`,
    border:`2px solid ${done?`rgba(229,135,72,${(.18+.3*fill).toFixed(2)})`:"rgba(36,32,30,.06)"}`,
    opacity:step(frame,at,at+5),transform:`translateX(${(40*(1-show)).toFixed(2)}px)`}}>
    <div style={{width:52,height:52,borderRadius:"50%",flex:"none",position:"relative",
      border:`3px solid ${done?ORANGE:"#d9d4cc"}`,background:`rgba(229,135,72,${fill})`,
      transform:`scale(${done?.6+.4*pop:1})`}}>
      <svg viewBox="0 0 56 56" width="52" height="52" style={{position:"absolute",left:-3,top:-3}}>
        <path d="M16 29 L25 38 L41 19" fill="none" stroke="white" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round"
          pathLength={1} strokeDasharray="1 1" strokeDashoffset={1-draw}/>
      </svg>
    </div>
    <span style={{fontSize:20,color:done?ORANGE:MUTED,width:26,textAlign:"center"}}>{icon}</span>
    <span style={{fontSize:33,fontWeight:760,letterSpacing:-.5,color:done?INK:MUTED}}>{label}</span>
  </div>;
};

// Fleet counter: each new number rises into place (old one lifts out) and the colour warms from
// grey to brand orange as the count climbs. No bounce.
const COUNT_START=56, COUNT_END=100, RISE=7;
const tickAt=(k:number)=>COUNT_START+k*(COUNT_END-COUNT_START)/7;
const riseEase=Easing.bezier(.2,.8,.2,1);
const countColor=(v:number)=>interpolateColors(v,[0,3.5,7],["#c9c0b6","#efb07e",ORANGE]);
const FleetCounter=({frame}:{frame:number})=>{
  let n=0; for(let k=1;k<=7;k++) if(frame>=tickAt(k)) n=k;
  const r=n>0?riseEase(step(frame,tickAt(n),tickAt(n)+RISE)):1;
  const color=countColor(n-1+r);
  const digit=(v:number,y:number,o:number)=><span style={{position:"absolute",left:0,right:0,bottom:0,textAlign:"center",
    transform:`translateY(${y.toFixed(2)}%)`,opacity:o}}>{v}</span>;
  return <div style={{width:300,opacity:step(frame,50,58),transform:`translateY(${(18*(1-step(frame,50,60))).toFixed(2)}px)`}}>
    <div style={{display:"flex",alignItems:"flex-end",fontWeight:860,lineHeight:1}}>
      <div style={{position:"relative",width:116,height:166,overflow:"hidden",fontSize:172,letterSpacing:-4,color,
        fontVariantNumeric:"tabular-nums"}}>
        {n>0&&r<1&&digit(n-1,-100*r,1-r)}
        {digit(n,n>0?100*(1-r):0,n>0?r:1)}
      </div>
      <span style={{fontSize:84,marginLeft:18,marginBottom:10,letterSpacing:0,color:n===7?INK:"#a39c92"}}>/ 7</span>
    </div>
    <div style={{display:"flex",gap:7,marginTop:22}}>
      {Array.from({length:7},(_,i)=><div key={i} style={{flex:1,height:9,borderRadius:5,background:"#e4dfd8",overflow:"hidden"}}>
        <div style={{height:"100%",borderRadius:5,background:countColor(i+1),
          width:`${100*(i<n-1?1:i===n-1?r:0)}%`}}/></div>)}
    </div>
    <div style={{marginTop:18,fontSize:26,fontWeight:800,letterSpacing:5,color:INK}}>ROBOTS</div>
    <div style={{marginTop:4,fontSize:20,color:MUTED,letterSpacing:.4}}>Active fleet overview</div>
  </div>;
};

// Voice starts at frame 4; caption times are V2's, shifted with it.
const VOICE_AT=4;
export const robotStatusV3Captions=[
  {start:7,end:62,text:"在機器人狀態頁面，"},
  {start:62,end:127,text:"可以快速瀏覽七台機器人，"},
  {start:127,end:236,text:"並查看三維模型與詳細資訊。"},
];

export const RobotStatusPhaseAuthenticUIV3=({robotDistance,robotAngle,brisk=false}:{robotDistance?:number;robotAngle?:number;brisk?:boolean}={})=>{
  const frame=useCurrentFrame();
  const exit=step(frame,108,120);
  const master=useMasterCut();
  const caption=master?undefined:robotStatusV3Captions.find(({start,end})=>frame>=start&&frame<end);
  return <AbsoluteFill style={{background:"radial-gradient(ellipse at 54% 35%, #f7f8f6, #e8ecea 95%)",
    fontFamily:"Inter, Arial, 'Noto Sans CJK TC', sans-serif",color:INK}}>
    {frame<12&&<Img src={staticFile("live-map-tracking-v2/overhead-handoff.jpg")}
      style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",opacity:1-step(frame,0,11)}} alt=""/>}
    <RobotStatusFrame frame={frame} robotDistance={robotDistance} robotAngle={robotAngle} brisk={brisk}/>
    <Img src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")} alt="MediSync"
      style={{position:"absolute",left:162,top:34,width:160,opacity:step(frame,4,16)}}/>
    {frame<120&&<div style={{position:"absolute",left:950,top:200,opacity:1-exit,transform:`translateX(${(36*exit).toFixed(2)}px)`}}>
      <TypewriterTitle frame={frame}/>
      <div lang="zh-Hant" style={{marginTop:20,fontSize:34,color:"#615d56",opacity:step(frame,50,60),
        transform:`translateY(${(10*(1-step(frame,50,60))).toFixed(2)}px)`}}>七台機器人，一目了然。</div>
      <div style={{display:"flex",marginTop:48,alignItems:"center"}}>
        <div>
          <CheckRow frame={frame} at={50} icon="☰" label="Browse Robots"/>
          <CheckRow frame={frame} at={62} icon="◇" label="3D Model"/>
          <CheckRow frame={frame} at={74} icon="▤" label="Status Details"/>
        </div>
        <div style={{width:2,height:250,margin:"0 56px 0 60px",borderRadius:1,background:"rgba(36,32,30,.1)",
          transform:`scaleY(${step(frame,48,60)})`,transformOrigin:"50% 0"}}/>
        <FleetCounter frame={frame}/>
      </div>
    </div>}
    {caption&&<div lang="zh-Hant" style={{position:"absolute",bottom:31,left:"50%",transform:"translateX(-50%)",
      borderRadius:7,padding:"8px 17px",fontSize:31,whiteSpace:"nowrap",background:INK,color:"white"}}>{caption.text}</div>}
    {!master&&<Sequence from={VOICE_AT} layout="none"><Audio src={staticFile("robot-status-authentic-voice/voice.mp3")}/></Sequence>}
  </AbsoluteFill>;
};
