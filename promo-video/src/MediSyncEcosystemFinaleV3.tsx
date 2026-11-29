import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import markPaths from "./medisync-finale-mark.json";

const W=1920, H=1080;
const paper="#faf7f2", ink="#25221f";
const source=(name:string)=>staticFile(`medisync-ecosystem-finale-v2/${name}`);
const audio=(name:string)=>staticFile(`medisync-ecosystem-finale-v3/${name}`);
const ease=Easing.bezier(.33,0,.21,1);
const accelerated=Easing.bezier(.68,.03,.78,1);
const step=(f:number,a:number,b:number,e=ease)=>interpolate(f,[a,b],[0,1],{easing:e,extrapolateLeft:"clamp",extrapolateRight:"clamp"});
const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
const bezier=(a:number,b:number,c:number,d:number,t:number)=>a*(1-t)**3+3*b*(1-t)**2*t+3*c*(1-t)*t*t+d*t**3;
type Crop=readonly [number,number,number,number];
const groups=[
  {name:"Dashboard",image:staticFile("dashboard-v3/native-overview.png"),detail:[
    {name:"Completion rate",crop:[9,205,426,425]},
    {name:"Daily schedule",crop:[1470,178,430,522]},
    {name:"Battery trend",crop:[350,706,1115,342]},
  ]},
  {name:"Task Dispatch",image:staticFile("task-creation/route-base.png"),detail:[
    {name:"Create task",crop:[26,140,392,525]},
    {name:"Priority selector",crop:[41,610,367,141]},
    {name:"2D route preview",crop:[707,245,1090,650]},
  ]},
  {name:"Schedule History",image:source("history.png"),detail:[
    {name:"Statistics",crop:[28,94,1310,105]},
    {name:"History records",crop:[31,384,1289,472]},
    {name:"Details, route and timeline",crop:[1354,94,537,940]},
  ]},
  {name:"Live Map",image:source("live-map-content.png"),detail:[
    {name:"Hospital overview",crop:[230,116,1270,579]},
    {name:"Floor and robot labels",crop:[343,234,864,301]},
    {name:"Active route segment",crop:[557,423,844,279]},
  ]},
  {name:"Robot Status",image:source("robot.png"),detail:[
    {name:"Fleet list",crop:[26,101,430,674]},
    {name:"Agibot model",crop:[548,253,774,655]},
    {name:"Battery and temperature",crop:[1419,139,475,239]},
  ]},
] as const;

const slots=[
  [58,96,-19],[32,144,-60],[55,196,38],[111,217,0],[163,210,-13],[192,81,12],[149,82,0],[99,81,0],
  [203,20,0],[257,20,0],[310,39,34],[336,89,70],[317,139,-37],[269,158,0],[210,158,0],[165,154,19],
  [173,116,90],[178,121,0],[187,120,90],[180,132,0],
] as const;
const full=[0,0,1920,1080] as const;
const liveFull=[0,0,1774,798] as const;
const tiles=groups.flatMap((group,col)=>{
  const fullRow=col%2===0?1:2;
  let detail=0;
  return Array.from({length:4},(_,row)=>{
    const isFull=row===fullRow;
    const entry=isFull?null:group.detail[detail++];
    const layer=isFull?0:row===0||row===3?2:1;
    const size=isFull?[349,196]:row===0?[298+13*(col%3),137+8*(col%2)]:
      row===3?[316+7*(col%3),142]:[303,154+12*(col%2)];
    return {id:`${group.name} / ${entry?.name??"Full page"}`,image:group.image,crop:(entry?.crop??(col===3?liveFull:full)) as Crop,
      live:col===3&&isFull,first:col===2&&isFull,full:isFull,col,row,layer,w:size[0],h:size[1],
      x:214+col*373+(row%2?10:-7),y:[196,405,622,826][row]+((col%3)-1)*13};
  });
});
const subtitles=[
  [12,54,"讓醫護專注照護，"],[54,93,"把繁瑣交給系統。"],
  [94,145,"MediSync 以高效派遣、"],[145,201,"直觀視覺化與智慧調度，"],
  [234,294,"串聯每一次醫療任務。"],
] as const;

function Tile({tile,f,index}:{tile:(typeof tiles)[number];f:number;index:number}) {
  const cue=tile.first?0:4+tile.col*3+tile.row*4+(tile.layer===2?3:0);
  const arrival=step(f,cue,tile.first?56:cue+29);
  const convergeStart=74+(2-tile.layer)*11+(tile.col*5+tile.row*3)%11;
  const convergeEnd=165+(2-tile.layer)*6+index%7;
  const gather=step(f,convergeStart,convergeEnd,accelerated);
  const tint=step(f,135+(2-tile.layer)*6,166+(2-tile.layer)*6);
  const fade=step(f,172+index%8,204+index%10);
  const drift=(tile.layer===0?20:tile.layer===1?37:62)*Math.min(f,178)/75;
  const [u,v,rotation]=slots[index];
  const targetX=800+u*320/357, targetY=391+v*320/357;
  const x0=mix(tile.first?W/2:tile.x+(tile.col<2?-95:65),tile.x,arrival);
  const y0=mix(tile.first?H/2:tile.y-107,tile.y+drift,arrival);
  const x=bezier(x0,x0+(tile.col<2?66:-66),targetX+(tile.col<2?-112:112),targetX,gather);
  const y=bezier(y0,y0+77,targetY+(tile.row<2?-85:113),targetY,gather);
  const initialW=mix(tile.first?W:tile.w*.94,tile.w,arrival);
  const initialH=mix(tile.first?H:tile.h*.94,tile.h,arrival);
  const w=mix(initialW,index>=16?27:74+(index%3)*10,gather)*(1-.43*fade);
  const h=mix(initialH,index>=16?20:26,gather)*(1-.24*fade);
  const [cx,cy,cw,ch]=tile.crop;
  const scale=Math.max(w/cw,h/ch);
  const yaw=(tile.col-2)*-2.8*arrival*(1-gather);
  const pitch=(tile.layer===0?4:6)*arrival*(1-gather);
  const z=[-38,0,46][tile.layer]*arrival*(1-gather);
  const color=index<8?"#ff9828":index<16?"#fa7900":"#ff8100";

  return <div aria-label={tile.id} style={{position:"absolute",left:x-w/2,top:y-h/2,width:w,height:h,
    zIndex:tile.first?5:tile.layer+1,opacity:(tile.first?1:step(f,cue,cue+9))*(1-fade),
    overflow:"hidden",borderRadius:mix(tile.first?0:10,14,Math.max(arrival,gather)),
    background:color,boxShadow:`0 12px 27px rgba(51,37,27,${.13*arrival*(1-gather)})`,
    transform:`perspective(2200px) translateZ(${z}px) rotateX(${pitch}deg) rotateY(${yaw}deg) rotate(${rotation*gather}deg)`}}>
    <Img src={tile.image} alt="" style={{position:"absolute",maxWidth:"none",width:(tile.col===3?1774:W)*scale,
      height:(tile.col===3?798:H)*scale,left:-cx*scale+(w-cw*scale)/2,
      top:-cy*scale+(h-ch*scale)/2,opacity:1-tint}}/>
    {tile.live&&<div style={{position:"absolute",inset:"0 0 auto",height:h*.11,alignItems:"center",display:"flex",
      gap:8,padding:"0 7px",background:"#f3f5f4",opacity:1-tint,fontSize:Math.max(5,h*.030),color:"#68625a"}}>
      <Img src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")} alt="" style={{width:h*.17}}/>
      <span>Dashboard</span><span>Task Dispatch</span><span>Schedule History</span><span style={{color:"#c96c3a"}}>Live Map</span><span>Robot Status</span>
    </div>}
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

export const MediSyncEcosystemFinaleV3=()=>{
  const f=useCurrentFrame();
  const caption=subtitles.find(([a,b])=>f>=a&&f<b);
  const title=step(f,21,43)*(1-step(f,67,91));
  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Droid Sans Fallback', sans-serif",overflow:"hidden"}}>
    <AbsoluteFill style={{background:"radial-gradient(ellipse at 50% 56%,#f1e5d9,transparent 69%)",opacity:1-step(f,149,223)}}/>
    {f<214&&tiles.map((tile,i)=><Tile key={tile.id} tile={tile} f={f} index={i}/>)}
    {f>=162&&<Brand f={f}/>}
    {f<91&&<div style={{position:"absolute",left:0,right:0,top:42,textAlign:"center",
      fontWeight:800,fontSize:44,letterSpacing:-1.05,zIndex:6,opacity:title}}>EVERY OPERATION<span style={{color:"#df6c31"}}>.</span> CONNECTED.</div>}
    {caption&&<span lang="zh-Hant" style={{position:"absolute",bottom:21,left:"50%",transform:"translateX(-50%)",
      zIndex:10,color:"white",background:"#27221f",borderRadius:7,padding:"7px 16px",fontSize:28,whiteSpace:"nowrap"}}>{caption[2]}</span>}
    <Sequence from={11} durationInFrames={84} layout="none"><Audio src={audio("care.mp3")}/></Sequence>
    <Sequence from={93} durationInFrames={110} layout="none"><Audio src={audio("operations.mp3")}/></Sequence>
    <Sequence from={231} layout="none"><Audio src={audio("mission.mp3")}/></Sequence>
    <Audio src={audio("score.wav")}/>
  </AbsoluteFill>;
};
