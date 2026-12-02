import {useLayoutEffect,useRef,useState} from "react";
import {AbsoluteFill, Audio, IFrame, Img, Sequence, cancelRender, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from "remotion";

type FilmWindow=Window & {
  robotStatusFilm?: {ready:()=>boolean;renderFrame:(frame:number)=>void};
};
const clamp={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
const step=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],clamp);
const source=(name:string)=>staticFile(`robot-status-authentic-ui/${name}`);

function RobotStatusFrame({frame,v2}:{frame:number;v2:boolean}) {
  const ref=useRef<HTMLIFrameElement>(null);
  const started=useRef(false);
  const [handle]=useState(()=>delayRender("Load MediSync Robot Status with native Agibot viewport"));
  useLayoutEffect(()=>{
    let next=0;
    const start=performance.now();
    const paint=()=>{
      try {
        const api=(ref.current?.contentWindow as FilmWindow|null)?.robotStatusFilm;
        if(api&&(started.current||api.ready())){
          api.renderFrame(frame);
          if(!started.current){
            started.current=true;
            continueRender(handle);
          }
        }else if(performance.now()-start<18000){
          next=requestAnimationFrame(paint);
        }else{
          cancelRender(new Error("Robot Status did not load seven native cards and the Agibot viewport"));
        }
      }catch(error){cancelRender(error);}
    };
    paint();
    return()=>cancelAnimationFrame(next);
  },[frame,handle]);
  return <IFrame ref={ref} title="MediSync Robot Status" src={v2?staticFile("robot-status-authentic-ui-v2/index.html"):source("index.html")}
    style={{position:"absolute",inset:0,width:"100%",height:"100%",border:0}}/>;
}

const captions=[
  {start:24,end:79,text:"在機器人狀態頁面，"},
  {start:79,end:144,text:"可以快速瀏覽七台機器人，"},
  {start:144,end:250,text:"並查看三維模型與詳細資訊。"},
];

const RobotStatusFilm=({v2=false}:{v2?:boolean})=>{
  const frame=useCurrentFrame();
  // The title clears before the crash zoom (f136) pushes the selected card into the frame centre.
  const title=step(frame,22,43)*(1-step(frame,108,134));
  const caption=captions.find(({start,end})=>frame>=start&&frame<end);
  return <AbsoluteFill style={{background:"radial-gradient(ellipse at 54% 35%, #f7f8f6, #e8ecea 95%)",
    fontFamily:"Inter, Arial, 'Noto Sans CJK TC', sans-serif",color:"#343434"}}>
    {frame<28&&<Img src={staticFile("live-map-tracking-v2/overhead-handoff.jpg")}
      style={{position:"absolute",inset:0,width:"100%",height:"100%",objectFit:"cover",opacity:1-step(frame,0,27)}} alt=""/>}
    <RobotStatusFrame frame={frame} v2={v2}/>
    <Img src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")} alt="MediSync"
      style={{position:"absolute",left:25,top:22,width:171,opacity:step(frame,8,24)}}/>
    {v2?<div style={{position:"absolute",left:1033,top:280,opacity:1-step(frame,124,149)}}>
      <div style={{fontSize:67,letterSpacing:-2.6,fontWeight:850,lineHeight:1.06,opacity:step(frame,19,34)}}>YOUR FLEET.</div>
      <div style={{position:"relative",fontSize:67,letterSpacing:-2.6,fontWeight:850,lineHeight:1.06,
        opacity:step(frame,28,44),transform:`translateY(${14*(1-step(frame,28,44))}px)`}}>
        <svg width="465" height="35" viewBox="0 0 465 35" style={{position:"absolute",left:3,bottom:1}}>
          <path d="M6 25Q238 13 446 19" fill="none" stroke="#F6D75A" strokeWidth="20" strokeLinecap="round"
            opacity=".57" pathLength="1" strokeDasharray="1 1" strokeDashoffset={1-step(frame,45,57)}/>
        </svg><span style={{position:"relative"}}>AT A GLANCE.</span>
      </div>
      <div lang="zh-Hant" style={{marginTop:25,fontSize:33,color:"#615d56",opacity:step(frame,38,53)}}>七台機器人，一目了然。</div>
      <div style={{display:"flex",gap:27,marginTop:43,fontSize:21,fontWeight:630}}>
        {["Browse Robots","3D Model","Status Details"].map((text,i)=><span key={text} style={{opacity:step(frame,51+i*7,62+i*7)}}>
          <span style={{color:"#e58748",marginRight:8}}>—</span>{text}</span>)}
      </div>
      <div style={{marginTop:28,fontSize:21,letterSpacing:2,fontWeight:700,opacity:step(frame,64,79)}}>
        {String(Math.floor(7*step(frame,65,90))).padStart(2,"0")} / ROBOTS
      </div>
    </div>:<div style={{position:"absolute",left:1054,top:350,opacity:title,transform:`translateY(${12*(1-step(frame,22,43))}px)`}}>
      <div style={{fontSize:68,letterSpacing:-2.4,fontWeight:850,lineHeight:1.07}}>YOUR FLEET.<br/>AT A GLANCE.</div>
      <div lang="zh-Hant" style={{marginTop:20,fontSize:34,color:"#615d56"}}>七台機器人，一目了然。</div>
    </div>}
    {v2&&frame>=172&&<div style={{position:"absolute",right:30,top:31,fontSize:17,color:"#615d56",letterSpacing:.8,
      opacity:step(frame,172,189)}}>DEMO DATA · 示範資料</div>}
    {caption&&<div lang="zh-Hant" style={{position:"absolute",bottom:31,left:"50%",transform:"translateX(-50%)",
      borderRadius:7,padding:"8px 17px",fontSize:31,whiteSpace:"nowrap",background:"#24201e",color:"white"}}>{caption.text}</div>}
    <Sequence from={21} layout="none"><Audio src={staticFile("robot-status-authentic-voice/voice.mp3")}/></Sequence>
  </AbsoluteFill>;
};

export const RobotStatusPhaseAuthenticUI=()=> <RobotStatusFilm/>;
export const RobotStatusPhaseAuthenticUIV2=()=> <RobotStatusFilm v2/>;
