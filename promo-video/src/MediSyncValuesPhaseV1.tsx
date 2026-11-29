import { AbsoluteFill, Audio, Easing, Freeze, Img, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";

const width=1920, height=1080;
const ink="#211d19", orange="#e96327", paper="#faf6f1";
const media=(name:string)=>staticFile(`medisync-values-phase-v1/${name}`);
const logo=staticFile("schedule-history-phase-v6/medisync-wordmark.png");
const step=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],{
  easing:Easing.bezier(.35,0,.27,1),extrapolateLeft:"clamp",extrapolateRight:"clamp",
});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const accents=[
  {title:"EFFICIENT.",line:"Connected task operations.",voice:"efficient",zh:"效率",frame:9},
  {title:"INTUITIVE.",line:"Visual control, made simple.",voice:"intuitive",zh:"直觀",frame:40},
  {title:"INTELLIGENT.",line:"Learning-driven scheduling.",voice:"intelligent",zh:"智慧",frame:75},
] as const;
type Rect = readonly [x:number,y:number,w:number,h:number];
const table:Rect=[28,214,1310,820];
const stats:Rect=[28,94,1310,104];
const right:Rect=[1354,94,538,595];

function Tile({crop,dest,progress}:{crop:Rect;dest:Rect;progress:number}) {
  const [cx,cy,cw,ch]=crop;
  const x=mix(cx,dest[0],progress),y=mix(cy,dest[1],progress);
  const w=mix(cw,dest[2],progress),h=mix(ch,dest[3],progress);
  const scale=Math.max(w/cw,h/ch);
  return <div style={{position:"absolute",left:x,top:y,width:w,height:h,overflow:"hidden",
    borderRadius:12,boxShadow:`0 14px 38px rgba(37,28,21,${.10*progress})`}}>
    <Img src={media("history.png")} alt="" style={{position:"absolute",
      width:width*scale,height:height*scale,left:-cx*scale+(w-cw*scale)/2,top:-cy*scale+(h-ch*scale)/2}}/>
  </div>;
}

function Heading({index,f,start,end}:{index:number;f:number;start:number;end?:number}) {
  const {title,line}=accents[index];
  const p=step(f,start,start+6);
  return <div style={{position:"absolute",left:84,top:77,color:ink,lineHeight:1,
    opacity:p*(end===undefined?1:1-step(f,end-4,end)),clipPath:`inset(0 ${(1-p)*45}% 0 0)`}}>
    <strong style={{fontSize:94,letterSpacing:-4}}>{title}</strong>
    <div style={{fontSize:28,color:"#66594f",marginTop:10}}>{line}</div>
  </div>;
}

export const MediSyncValuesPhaseV1=()=>{
  const f=useCurrentFrame();
  const settled=step(f,105,113);
  const mapIn=step(f,36,41);
  const ppoIn=step(f,72,79);
  const ppoOut=step(f,105,110);
  const handoff=step(f,2,11);
  const active=accents.find(({frame},i)=>f>=frame&&f<(i<2?accents[i+1].frame:112));

  return <AbsoluteFill style={{background:paper,color:ink,fontFamily:"Arial, 'Noto Sans CJK TC', sans-serif",overflow:"hidden"}}>
    {f<42&&<AbsoluteFill>
      <Tile crop={table} dest={[84,314,1040,650]} progress={step(f,3,22)}/>
      <Tile crop={stats} dest={[84,224,1040,82]} progress={step(f,4,23)}/>
      <Tile crop={right} dest={[1144,204,690,733]} progress={step(f,6,24)}/>
      <Heading index={0} f={f} start={8} end={36}/>
    </AbsoluteFill>}
    {f<11&&<Img src={media("history.png")} alt="" style={{position:"absolute",inset:0,width,height,opacity:1-handoff}}/>}
    <Sequence from={36} durationInFrames={42} layout="none">
      <AbsoluteFill style={{background:paper,
        clipPath:`inset(0 ${100*(1-mapIn)}% 0 0)`}}>
        <Heading index={1} f={f} start={36} end={72}/>
        <div style={{position:"absolute",left:190,top:192,width:1540,height:802,overflow:"hidden",borderRadius:13}}>
          <Freeze frame={37} active={f>=73}><OffthreadVideo src={media("dispatch.mp4")} muted playbackRate={1.8}
            style={{position:"absolute",width:1540,height:802,left:0,top:0}}/></Freeze>
        </div>
      </AbsoluteFill>
    </Sequence>
    {f>=33&&f<43&&<span aria-hidden style={{position:"absolute",zIndex:2,width:mix(3,9,mapIn),
      height:mix(55,12,mapIn),borderRadius:4,background:orange,left:mix(104,575,mapIn),top:mix(297,346,mapIn),
      opacity:step(f,33,36)*(1-step(f,38,43))}}/>}
    {f>=72&&f<110&&<AbsoluteFill style={{background:"#fcf7f1",opacity:1-ppoOut,clipPath:`inset(0 ${100*(1-ppoIn)}% 0 0)`}}>
      <Heading index={2} f={f} start={72}/>
      <div style={{position:"absolute",left:84,top:264,right:84,fontSize:33,fontWeight:720}}>
        98D State <span style={{color:orange}}>→</span> PPO Policy <span style={{color:orange}}>→</span> Robot Assignment
      </div>
      <Img src={media("policy.png")} alt="98D State Input, Action Mask, and PPO network"
        style={{position:"absolute",left:84,top:360,width:1090,height:"auto",
          clipPath:`inset(0 ${100*(1-step(f,72,82))}% 0 0)`}}/>
      <Img src={media("assignment.png")} alt="Assigned Robot M01, demo assignment"
        style={{position:"absolute",left:1204,top:540,width:630,height:"auto",opacity:step(f,78,86)}}/>
    </AbsoluteFill>}
    {f>=11&&f<105&&<Img src={logo} alt="MediSync" style={{
      position:"absolute",right:84,top:62,width:189,opacity:step(f,11,17),
    }}/>}
    {f>=105&&<AbsoluteFill style={{opacity:settled,background:paper}}>
      <Img src={logo} alt="MediSync" style={{position:"absolute",top:325,left:865,width:189}}/>
      <div style={{position:"absolute",inset:"455px 80px auto",display:"flex",justifyContent:"center",gap:32}}>
        {accents.map(({title},i)=><strong key={title} style={{fontSize:84,letterSpacing:-4,whiteSpace:"nowrap",
          transform:`translateY(${(1-step(f,105+i,113+i))*22}px)`,opacity:step(f,105+i,110+i),
          color:i===2?orange:ink}}>{title}</strong>)}
      </div>
    </AbsoluteFill>}
    {active&&<span lang="zh-Hant" style={{position:"absolute",bottom:19,left:"50%",transform:"translateX(-50%)",
      font:"550 28px 'Noto Sans CJK TC','Droid Sans Fallback',sans-serif",color:"white",background:"#282622",
      borderRadius:7,padding:"5px 15px"}}>{active.zh}</span>}
    {accents.map(({frame,voice})=><Sequence key={voice} from={frame} durationInFrames={28} layout="none">
      <Audio src={media(`${voice}.mp3`)}/>
    </Sequence>)}
    <Audio src={media("accents.wav")}/>
    <Audio src={staticFile("robot-status-phase-v13/score.wav")} volume={.38}/>
  </AbsoluteFill>;
};
