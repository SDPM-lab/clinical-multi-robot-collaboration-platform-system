import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from "remotion";
import {Intro, FeatureMatrix, StateMask} from "./PPOSchedulingPrototypeV10";
import demo from "./ppo-v10-observation.json";

const white="#fffaf6", ink="#211b18", orange="#ee531c", brown="#63564e", peach="#ffe6d9", line="#eadbd0";
const clamp={extrapolateLeft:"clamp",extrapolateRight:"clamp"} as const;
const go=(f:number,a:number,b:number)=>interpolate(f,[a,b],[0,1],{...clamp,easing:Easing.bezier(.32,0,.25,1)});
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const nodes=[{x:520,y:[-35,0,35]},{x:699,y:[-42,0,42]},{x:886,y:[-35,0,35]},{x:1051,y:[0]}];

function Track({d,amount,width=4}:{d:string;amount:number;width?:number}) {
  return <><path d={d} stroke={line} strokeWidth={width} fill="none"/>
    <path d={d} stroke={orange} strokeWidth={width} fill="none" pathLength="1"
      strokeDasharray={`${amount} 1`} strokeLinecap="round"/></>;
}

function PolicyBranch({f,y,focus,opacity=1}:{f:number;y:number;focus:number;opacity?:number}) {
  return <g opacity={opacity}>
    {nodes.slice(0,-1).flatMap(({x,y:levels},column)=>levels.map((height,index)=>{
      const next=nodes[column+1];
      const stop=next.y[index%next.y.length];
      return <Track key={`${column}-${index}`}
        d={`M${x} ${y+height} Q${(x+next.x)/2} ${y+height} ${next.x} ${y+stop}`}
        amount={go(f,352+column*4+index,368+column*4+index)*(.26+.74*focus)} width={3}/>;
    }))}
    {nodes.flatMap(({x,y:levels},i)=>levels.map((height,j)=>
      <circle key={`${x}-${height}`} cx={x} cy={y+height} r={i===3?15:9} fill={(i+j)%3===0?orange:peach}
        stroke={orange} strokeWidth="2" opacity={mix(.52,1,focus)}/>))}
  </g>;
}

const flow=[
  ["Action","允許的派工動作"],
  ["Simulation","模擬環境執行"],
  ["Reward","新狀態與獎勵"],
  ["Policy update","用累積經驗更新策略"],
];

function RewardFlow({f,opacity}:{f:number;opacity:number}) {
  return <g opacity={opacity}>
    <rect x="125" y="361" width="1670" height="493" rx="28" fill="#fbefe5" stroke={line} strokeWidth="2"/>
    <text x="179" y="435" fontSize="25" fill={brown}>OFFLINE · 一次訓練循環示意</text>
    {flow.map(([title,zh],i)=>{
      const x=184+i*408;
      const start=447+i*18;
      return <g key={title} opacity={go(f,start,start+12)}>
        <text x={x} y="553" fontSize="41" fontWeight="800">{title}</text>
        <text x={x} y="605" fontSize="28" fill={brown}>{zh}</text>
        <Track d={`M${x} 644H${x+327}`} amount={go(f,start+8,start+23)}/>
        {i<3&&<path d={`M${x+318} 635L${x+330} 644L${x+318} 653`} fill="none" stroke={orange} strokeWidth="3"/>}
      </g>;
    })}
    <g opacity={go(f,476,497)}>
      <text x="184" y="726" fontSize="28" fontWeight="700">Reward feedback</text>
      <text x="184" y="770" fontSize="24" fill={brown}>等待時間 · 接近時間 · 前方任務數 · 負載不均衡</text>
    </g>
    <g opacity={go(f,501,526)}>
      <text x="1408" y="726" fontSize="25" fontWeight="700">Experience → PPO update</text>
      <text x="1408" y="770" fontSize="24" fill={brown}>優勢估計 · 限制更新幅度</text>
    </g>
    <Track d="M1719 800 H822 Q740 800 740 824 H479" amount={go(f,516,554)} width={3}/>
  </g>;
}

function PolicyAndAssignment({f}:{f:number}) {
  const training=go(f,437,451)*(1-go(f,560,582));
  const isTraining=f>=438&&f<584;
  const inference=go(f,584,598);
  const selected=go(f,619,637);
  const travel=go(f,658,691);
  const seated=go(f,673,702);
  const actor=go(f,365,380)*(1-go(f,399,414));
  const critic=go(f,396,411)*(1-go(f,427,438));
  const header=f<438?["INSIDE MASKABLEPPO","從完整狀態到有效動作"]:isTraining
    ?["TRAINING","模擬訓練｜從回饋中學習"]:f<678
    ?["INFERENCE","以已訓練的策略派工"]:["ASSIGNMENT CONFIRMED","示範任務指派"];
  const titleAlpha=f<438?1-go(f,428,437):isTraining?go(f,438,449)*(1-go(f,572,583)):
    f<678?inference*(1-go(f,668,677)):go(f,678,691);
  const gridSeat=go(f,350,371);
  const modelOpacity=(1-.91*training)*(1-go(f,661,683));
  return <>
    <g opacity={titleAlpha}>
      <text x="126" y="218" fontSize="62" fontWeight="850">{header[0]}</text>
      <text x="129" y="273" fontSize="29" fill={brown}>{header[1]}</text>
    </g>
    <g opacity={modelOpacity}>
      <text x="129" y="375" fontSize="32" fontWeight="800">98D OBSERVATION</text>
      {demo.observation.map((value,i)=><rect key={i} x={129+(i%14)*21} y={mix(459,401,gridSeat)+Math.floor(i/14)*mix(26,23,gridSeat)}
        width="16" height={mix(19,16,gridSeat)} rx="3" opacity={.47+.53*value} fill={i<41?orange:i<97?"#ae745d":ink}/>)}
      <text x="129" y="624" fontSize="28" fontWeight="800" opacity={gridSeat}>ACTION MASK</text>
      {demo.actionMask.map((ok,i)=><g key={i}>
        <rect x={129+i*42} y="646" width="34" height="35" rx="6" fill={ok?orange:line}/>
        <text x={146+i*42} y="671" textAnchor="middle" fill={ok?white:brown} fontSize="20" fontWeight="750">{Number(ok)}</text>
      </g>)}
      <rect x="478" y="333" width="652" height="392" rx="24" fill="#fff0e5" stroke={line} strokeWidth="2"/>
      <Track d="M431 483 H459 Q473 483 480 447 H503" amount={go(f,350,373)}/>
      <g opacity={1-inference}><Track d="M431 500 H459 Q473 500 482 605 H503" amount={go(f,350,373)}/></g>
      <PolicyBranch f={f} y={447} focus={Math.max(actor,inference)}/>
      <PolicyBranch f={f} y={605} focus={critic} opacity={1-inference}/>
      <Track d="M432 664H1144Q1171 664 1182 599V467H1220" amount={go(f,356,381)} width={3}/>
      <Track d="M1068 447H1216" amount={Math.max(actor,inference)}/>
      <g opacity={1-inference}><Track d="M1068 605H1216" amount={critic}/></g>
      <text x="1240" y="397" fontSize="42" fontWeight="800" fill={actor>.2||inference>.5?orange:ink}>Actor｜策略決策</text>
      <text x="1240" y="443" fontSize="26" fill={brown}>從遮罩允許的動作中選擇</text>
      {demo.robots.map(({id},i)=>{
        const ok=demo.actionMask[i];
        if(id===demo.robotId)return null;
        return <text key={id} x={1265+i*72} y="522" fontSize="22" textAnchor="middle" fontWeight="700"
          opacity={ok?1-.77*selected:.32-.20*selected} fill={ok?orange:brown}>{id}</text>;
      })}
      <g opacity={1-inference}>
        <text x="1240" y="590" fontSize="42" fontWeight="800" fill={critic>.22?orange:ink}>Critic｜價值評估</text>
        <text x="1240" y="638" fontSize="26" fill={brown}>估計狀態價值，協助訓練</text>
      </g>
    </g>
    <RewardFlow f={f} opacity={training}/>
    <g opacity={seated}>
      <rect x="126" y="376" width="728" height="368" rx="26" fill={ink}/>
      <text x="179" y="447" fontSize="27" fill="#ffc3a6">TASK · 影片示範</text>
      <text x="178" y="529" fontSize="72" fill={white} fontWeight="850">{demo.taskCode}</text>
      <text x="181" y="598" fontSize="37" fill={white}>Medication Delivery</text>
      <text x="181" y="662" fontSize="30" fill="#ffc3a6">Pharmacy → Ward A</text>
      <Track d="M875 559H1017" amount={go(f,687,704)} width={5}/>
      <path d="M1006 550L1018 559L1006 568" stroke={orange} strokeWidth="4" fill="none"/>
      <rect x="1043" y="376" width="750" height="368" rx="26" fill="#ffeee4" stroke={line} strokeWidth="2"/>
      <text x="1096" y="449" fontSize="27" fill={brown}>ASSIGNED ROBOT</text>
      <text x="1096" y="660" fontSize="30" fill={brown} opacity={go(f,696,711)}>Ready for task execution</text>
      <text x="1096" y="706" fontSize="22" fill={brown}>DEMO ASSIGNMENT · 部署模型推論</text>
    </g>
    <g opacity={(1-training)*Math.max(modelOpacity,travel)}
      transform={`translate(${mix(1409,1209,travel)} ${mix(515,554,travel)})`}>
      <rect x={mix(-32,-113,travel)} y={mix(-27,-66,travel)} width={mix(64,226,travel)} height={mix(45,125,travel)}
        rx={mix(8,19,travel)} fill={orange} opacity={Math.max(selected,travel)}/>
      <text x="0" y={mix(7,20,travel)} textAnchor="middle" fontSize={mix(22,68,travel)} fontWeight="850"
        fill={selected>.45?white:orange}>{demo.robotId}</text>
    </g>
  </>;
}

const narration=[
  {dir:"ppo-v10",file:"matrix",from:60,to:225,text:"系統先檢查任務需求、機器人的能力與即時狀態。"},
  {dir:"ppo-v10",file:"mask",from:240,to:426,text:"九十八維的完整狀態搭配動作遮罩，策略只會選擇允許的對象。"},
  {dir:"ppo-v11",file:"training",from:438,to:581,text:"訓練時，模型從模擬回饋中更新策略。"},
  {dir:"ppo-v11",file:"inference",from:584,to:746,text:"派工時，已訓練的模型只在合格對象中做選擇。"},
];

export const PPOSchedulingPrototypeV11=()=>{
  const f=useCurrentFrame();
  const caption=narration.find(({from,to})=>f>=from+3&&f<to);
  return <AbsoluteFill style={{background:white,fontFamily:"Inter, Arial, Noto Sans CJK TC, sans-serif"}}>
    <svg width="1920" height="1080" fill={ink}>
      {f<60?<Intro f={f}/>:f<240?<FeatureMatrix f={interpolate(f,[60,240],[60,300],clamp)}/>:
        f<350?<StateMask f={interpolate(f,[240,350],[300,390],clamp)}/>:<PolicyAndAssignment f={f}/>}
    </svg>
    <div style={{position:"absolute",left:126,top:58,display:"flex",alignItems:"center",gap:10,color:ink,fontSize:32,fontWeight:750}}>
      <Img src={staticFile("dashboard-v2/brand-mark.svg")} style={{width:45,height:37}} alt=""/><span>Medi<span style={{color:orange}}>Sync</span></span>
    </div>
    {caption&&<div lang="zh-Hant" style={{position:"absolute",alignSelf:"center",bottom:43,background:ink,color:white,fontSize:32,borderRadius:8,padding:"9px 22px"}}>{caption.text}</div>}
    {narration.map(({dir,file,from})=><Sequence key={file} from={from} layout="none">
      <Audio src={staticFile(`${dir}/${file}.mp3`)}/>
    </Sequence>)}
    <Audio src={staticFile("ppo-v9/score.wav")} volume={(frame)=>.59*(1-go(frame,696,719))}/>
  </AbsoluteFill>;
};
