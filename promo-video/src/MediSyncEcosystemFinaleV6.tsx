import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import markPaths from "./medisync-finale-mark.json";

// V6 = V5 stretched to 12 s (360 frames) so the narration can run at +10% instead of +20%.
// Timeline (right end exclusive): 0–35 release · 36–120 waterfall · 121–200 convergence
// · 201–251 original logo morph · 252–359 sonic logo & lockup.
export const LOGO_LOCK_FRAME = 251;

const W=1920,H=1080;
const paper="#faf7f2",ink="#25221f";
const source=(name:string)=>staticFile(`medisync-ecosystem-finale-v2/${name}`);
const audio=(name:string)=>staticFile(`medisync-ecosystem-finale-v6/${name}`);
const ease=Easing.bezier(.33,0,.21,1);
const step=(f:number,a:number,b:number,e=ease)=>interpolate(f,[a,b],[0,1],{easing:e,extrapolateLeft:"clamp",extrapolateRight:"clamp"});
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const bezier=(a:number,b:number,c:number,d:number,t:number)=>a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3;

// Layer 0 = background, 1 = midground, 2 = foreground. Speeds follow the depth-layer-moves
// gradient (each layer ~2x the one behind it); each speed ramps in over RAMP frames so no layer
// starts or stops abruptly.
const SPEED=[1.2,2.3,4.0],FLOW_START=[18,10,6],RAMP=18,DRIFT=.26;
const travel=(f:number,layer:number)=>{
  const t=f-FLOW_START[layer];
  if(t<=0)return 0;
  return SPEED[layer]*(t<RAMP?t*t/(2*RAMP):t-RAMP/2);
};
const GATHER_START=[121,130,140];

// y120 = where the page sits (before camera) at f120, the densest moment of the wall.
const pages=[
  {id:"Overview · wide workspace",image:staticFile("dashboard-v4/native-hero.png"),layer:0,x:1090,y120:150,w:500,cue:10,end:[253,20,0],color:"#fa7900"},
  {id:"Task Dispatch · map selection state",image:staticFile("task-creation/opening-map.png"),layer:0,x:1765,y120:600,w:470,cue:14,end:[30,64,-20],color:"#ff9828"},
  {id:"Task Dispatch · completed scheduling state",image:staticFile("task-creation/success-base.png"),layer:0,x:760,y120:930,w:500,cue:18,end:[311,69,55],color:"#fa7900"},
  {id:"Robot Status · fleet workspace",image:staticFile("robot-status-phase-v9/native-page.png"),layer:0,x:150,y120:640,w:460,cue:22,end:[178,120,0],color:"#ff8100"},
  {id:"Dashboard",image:staticFile("dashboard-v3/native-overview.png"),layer:1,x:395,y120:330,w:600,cue:4,end:[49,120,-47],color:"#ff9828"},
  {id:"Task Dispatch",image:staticFile("task-creation/route-base.png"),layer:1,x:1530,y120:350,w:640,cue:8,end:[304,151,-30],color:"#fa7900"},
  {id:"Schedule History",image:source("history.png"),layer:1,x:960,y120:318,w:680,cue:0,end:[155,82,0],color:"#ff9828"},
  {id:"Live Map",image:source("live-map-content.png"),layer:2,x:430,y120:720,w:720,cue:12,end:[83,203,14],color:"#ff9828"},
  {id:"Robot Status",image:source("robot.png"),layer:2,x:1490,y120:760,w:720,cue:16,end:[184,120,90],color:"#ff8100"},
] as const;

const subtitles=[
  [3,67,"讓繁瑣的任務管理更簡單，"],[67,134,"讓醫護人員更專注於照護。"],
  [134,177,"透過高效派遣、"],[177,250,"直觀的視覺化介面與智慧調度，"],
  [257,344,"MediSync 將每一次協作，緊密連結。"],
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

// Camera glide: a slow push-in with a sideways drift that peaks mid-waterfall and returns to
// identity by the end of convergence, so the logo targets stay in true screen space.
const camera=(f:number)=>{
  const u=Math.sin(Math.PI*step(f,0,200,Easing.inOut(Easing.sin)));
  return {k:1+.07*u,dx:-46*u};
};

function Plane({page,f,index}:{page:(typeof pages)[number];f:number;index:number}) {
  const history=page.id==="Schedule History";
  const pullback=step(f,0,35,Easing.bezier(.45,0,.18,1));
  const entrance=history?pullback:step(f,page.cue,page.cue+30);
  const {k,dx}=camera(f);
  const T=travel(f,page.layer),yBase=page.y120+travel(120,page.layer);
  const flowX=page.x+T*DRIFT,flowY=yBase-T+(history?0:[240,300,0][page.layer]*(1-entrance));
  const wx=history?mix(W/2,flowX,pullback):flowX,wy=history?mix(H/2,flowY,pullback):flowY;
  const xs=W/2+(wx-W/2)*k+dx,ys=H/2+(wy-H/2)*k;
  const gatherStart=GATHER_START[page.layer]+index%3*2;
  // Pages keep flying until ~f226 and fade (to f250) while the chain wipes in under them, so
  // pieces, chain and cross all finish together on LOGO_LOCK_FRAME instead of landing early.
  const gather=step(f,gatherStart,224+index%5,Easing.bezier(.55,0,.45,1));
  const shape=step(f,184+index%5,214+index%5);
  const release=step(f,226+index%5,246+index%5);
  const [u,v,turn]=page.end;
  const tx=800+u*320/357,ty=391+v*320/357;
  const x=bezier(xs,xs+DRIFT*150,tx+(xs<W/2?-100:100),tx,gather);
  const y=bezier(ys,ys-150,ty+(ys>H/2?120:-110),ty,gather);
  const w0=(history?mix(W,page.w,pullback):page.w)*k;
  const w=mix(w0,page.color==="#ff8100"?37:91,gather)*(1-.35*release);
  const h=mix(w*9/16,26,shape)*(1-.19*release);
  const scale=Math.min(w/W,h/H);
  const settle=1-gather;
  const yaw=(page.x<W/2?7:-7)*entrance*settle;
  const pitch=6*entrance*settle;
  const depth=[-90,-18,39][page.layer]*entrance*settle;
  const reveal=history?1:Math.min(1,entrance*2.5);
  return <div aria-label={page.id} style={{
    position:"absolute",left:x-w/2,top:y-h/2,width:w,height:h,zIndex:history?4:[1,3,5][page.layer],
    opacity:reveal*(1-release)*(page.layer===0?.93:1),
    transform:`perspective(2250px) translateZ(${depth}px) rotateX(${pitch}deg) rotateY(${yaw}deg) rotate(${turn*shape}deg)`,
    borderRadius:mix(history?0:13,15,Math.max(entrance,shape)),overflow:"hidden",background:page.color,
    boxShadow:`0 ${[8,13,22][page.layer]}px ${[18,30,44][page.layer]}px rgba(46,35,27,${[.1,.17,.22][page.layer]*entrance*settle})`,
  }}>
    <div style={{position:"absolute",width:W,height:H,left:(w-W*scale)/2,top:(h-H*scale)/2,
      transformOrigin:"0 0",transform:`scale(${scale})`,opacity:1-shape,background:"#edf0ee",
      filter:page.layer===0?"saturate(.8)":undefined}}>
      {page.id==="Live Map"?<LiveMapPlate/>:<Img src={page.image} alt="" style={{width:W,height:H,objectFit:"contain"}}/>}
      {page.layer===0&&<div style={{position:"absolute",inset:0,background:paper,opacity:.2}}/>}
    </div>
  </div>;
}

// Brand is the V3/V4/V5 component, unchanged. V6 only re-times it through brandTime().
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

// Composition frame -> Brand's own frame. Brand's chain/cross reveals use a strong ease-out, so a
// linear mapping front-loads the change and leaves ~1 s of near-stillness before the lock. The
// morph (Brand 162 -> 211.5, the point where the cross is visually complete) is therefore mapped
// with an ease-in curve u^1.8 over f201–251: it starts gently and keeps moving until it lands on
// LOGO_LOCK_FRAME. The lockup (to Brand 294) then runs linearly over f251–321, leaving f321–359
// as a still brand hold. Brand's own code and geometry are untouched.
const MORPH_START=201;
const brandTime=(f:number)=>{
  if(f<MORPH_START)return 162+(f-MORPH_START);
  if(f<=LOGO_LOCK_FRAME)return 162+49.5*((f-MORPH_START)/(LOGO_LOCK_FRAME-MORPH_START))**1.8;
  return interpolate(f,[LOGO_LOCK_FRAME,321],[211.5,294],{extrapolateRight:"extend"});
};

export const MediSyncEcosystemFinaleV6=()=>{
  const f=useCurrentFrame();
  const caption=subtitles.find(([a,b])=>f>=a&&f<b);
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Droid Sans Fallback', sans-serif",overflow:"hidden"}}>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 58%,#f1e5d9,transparent 69%)",opacity:1-step(f,150,224)}}/>
    {f<252&&pages.map((page,index)=><Plane key={page.id} page={page} f={f} index={index}/>)}
    {f>=194&&<Brand f={brandTime(f)}/>}
    {caption&&<span lang="zh-Hant" style={{position:"absolute",bottom:21,left:"50%",transform:"translateX(-50%)",
      zIndex:10,color:"white",background:"#27221f",borderRadius:7,padding:"7px 16px",fontSize:28,whiteSpace:"nowrap"}}>{caption[2]}</span>}
    <Sequence durationInFrames={134} layout="none"><Audio src={audio("care.mp3")}/></Sequence>
    <Sequence from={134} durationInFrames={120} layout="none"><Audio src={audio("operations.mp3")}/></Sequence>
    <Sequence from={257} layout="none"><Audio src={audio("brand.mp3")}/></Sequence>
    {/* Sonic logo: rise from f239, chime on LOGO_LOCK_FRAME (t=0.4 s), eased down under "MediSync". */}
    <Sequence from={LOGO_LOCK_FRAME-12} layout="none">
      <Audio src={audio("medisync-sonic-logo.wav")} volume={(fr)=>interpolate(fr,[0,20,26],[.65,.65,.4],{extrapolateLeft:"clamp",extrapolateRight:"clamp"})}/>
    </Sequence>
    {/* Short music duck from the rise to the lock so the chime has room; plucks run until the rise. */}
    <Audio src={audio("score.wav")} volume={(fr)=>.9*interpolate(fr,[239,251,286,314],[1,.45,.45,.7],{extrapolateLeft:"clamp",extrapolateRight:"clamp"})}/>
  </AbsoluteFill>;
};
