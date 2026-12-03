import { useMasterCut } from "./master/MasterCut";
import {AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame} from "remotion";
import {Intro, FeatureMatrix} from "./PPOSchedulingPrototypeV10";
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

const iconPaths=[
  "M8 28h31m-11-11 11 11-11 11M8 16v24",
  "M8 42V19h9V9h16v10h9v23M5 42h40M21 28h8m-4-4v8",
  "M7 34a18 18 0 1 1 36 0M25 34l9-12M13 41h24",
  "M40 17a17 17 0 1 0 0 19m0-28v10H30M18 28h14m-7-7v14",
];
function Mark({kind,x,y}:{kind:number;x:number;y:number}) {
  return <g transform={`translate(${x} ${y})`}>
    <rect width="68" height="68" rx="16" fill="#ffe3d1"/>
    <path d={iconPaths[kind]} transform="translate(9 8)" stroke={orange} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </g>;
}
function Heading({title,sub,opacity=1}:{title:string;sub:string;opacity?:number}) {
  return <g opacity={opacity}>
    <text x="126" y="216" fontSize="62" fontWeight="850">{title}</text>
    <text x="129" y="271" fontSize="29" fill={brown}>{sub}</text>
  </g>;
}
function Ribbon({text,y=860,opacity=1}:{text:string;y?:number;opacity?:number}) {
  return <g opacity={opacity}>
    <rect x="126" y={y} width="1668" height="72" rx="13" fill="#f6e9df"/>
    <path d={`M149 ${y+19}v34`} stroke={orange} strokeWidth="5" strokeLinecap="round"/>
    <text x="174" y={y+45} fontSize="25" fontWeight="700">{text}</text>
  </g>;
}

function InkStroke({d,progress,width=3,opacity=.85}:{d:string;progress:number;width?:number;opacity?:number}) {
  return <path d={d} fill="none" stroke={orange} strokeWidth={width} strokeLinecap="round"
    strokeLinejoin="round" pathLength="1" strokeDasharray="1 1" strokeDashoffset={1-progress}
    opacity={progress>0?opacity:0}/>;
}

function YellowMarker({d,progress,width=19,opacity=.49}:{d:string;progress:number;width?:number;opacity?:number}) {
  return <path d={d} fill="none" stroke="#F6D75A" strokeWidth={width} strokeLinecap="round"
    pathLength="1" strokeDasharray="1 1" strokeDashoffset={1-progress}
    opacity={progress>0?opacity:0}/>;
}

function MatrixNote({f, polished = false}:{f:number; polished?:boolean}) {
  if (polished) {
    const stages = [
      {x: 126, text: "先比對任務需求", at: 144},
      {x: 417, text: "再確認能力與即時狀態", at: 163},
    ];
    return <g fontFamily="'MediSync Sans', 'Noto Sans CJK TC', sans-serif">
      {stages.map(({x, text, at}, i) => {
        const progress = go(f, at, at + 15);
        return <g key={text} opacity={progress} transform={`translate(${x} ${18 * (1 - progress)})`}>
          <text x="0" y="894" fill="#a44120" fontSize="21" fontWeight="850">{i + 1}</text>
          <text x="34" y="894" fontSize="28" fontWeight="680">{text}</text>
        </g>;
      })}
      <text x="126" y="928" fontSize="21" fill={brown} opacity={go(f, 168, 184)}>負載、接近時間及前方任務數，作為模型的狀態資訊</text>
      <text x="1793" y="894" textAnchor="end" fontSize="22" fontWeight="700" opacity={go(f, 145, 160)}>1 = Allowed　／　0 = Blocked</text>
    </g>;
  }
  const rise=go(f,173,187);
  return <g>
    <InkStroke d="M142 868l2 31m-15-24 28 15m-27 3 26-17" progress={go(f,168,182)} width={2.8}/>
    <g opacity={rise}>
      <YellowMarker d="M474 889q88-3 180 0" progress={go(f,182,198)} width={17} opacity={.5-.15*go(f,207,220)}/>
      <text x="173" y="891" fontSize="27" fontWeight="750">先比對任務需求，再確認能力與即時狀態</text>
      <text x="173" y="929" fontSize="22" fill={brown}>＊ 負載、接近時間及前方任務數，作為模型的狀態資訊</text>
      <text x="1793" y="891" textAnchor="end" fontSize="22" fontWeight="700">1 = Allowed　／　0 = Blocked</text>
    </g>
  </g>;
}

function InputsNote({f}:{f:number}) {
  return <>
    <g opacity={go(f,278,287)}>
      <YellowMarker d="M696 891q70-3 170 0" progress={go(f,288,300)} width={22}/>
      <text x="543" y="897" textLength="336" lengthAdjust="spacing" fontSize="31" fontWeight="750">State → PPO Policy</text>
    </g>
    <g opacity={go(f,300,307)}>
      <YellowMarker d="M1137 891q117-3 225 0" progress={go(f,308,320)} width={22}/>
      <text x="987" y="897" textLength="390" lengthAdjust="spacing" fontSize="31" fontWeight="750">Mask → Action Selection</text>
    </g>
  </>;
}

function PolicyNote({f}:{f:number}) {
  if(f>=576)return <g opacity={go(f,586,601)*(1-go(f,650,669))}>
    <text x="414" y="902" textAnchor="middle" fontSize="26" fill={brown}>Observation + Action Mask</text>
    <text x="690" y="902" textAnchor="middle" fontSize="28" fill={orange}>→</text>
    <YellowMarker d="M782 893q180-5 355 1" progress={go(f,602,616)} width={27}/>
    <text x="960" y="902" textAnchor="middle" fontSize="43" fontWeight="850">TRAINED POLICY</text>
    <text x="1230" y="902" textAnchor="middle" fontSize="28" fill={orange}>→</text>
    <text x="1510" y="902" textAnchor="middle" fontSize="26" fill={brown} opacity={go(f,612,631)}>Selected Robot · {demo.robotId}</text>
  </g>;
  return <g opacity={go(f,370,387)*(1-go(f,425,438))}>
    <text x="520" y="899" textAnchor="middle" fontSize="27" fill={brown}>Observation + Mask</text>
    <text x="747" y="899" textAnchor="middle" fontSize="25" fill={orange}>→</text>
    <YellowMarker d="M840 903q118-4 239-2" progress={go(f,386,399)} width={11} opacity={.44}/>
    <text x="960" y="897" textAnchor="middle" fontSize="31" fontWeight="850">Policy Network</text>
    <text x="1173" y="899" textAnchor="middle" fontSize="25" fill={orange}>→</text>
    <text x="1400" y="899" textAnchor="middle" fontSize="27" fill={brown}>Action / Value</text>
  </g>;
}

// Data packets that keep travelling along the observation → action-mask connector.
function FlowDots({f,start}:{f:number;start:number}) {
  const on=go(f,start,start+8);
  if(on<=0) return null;
  const at=(t:number)=>{ // quadratic bezier M924 601 Q956 597 991 602
    const u=1-t; return [u*u*924+2*u*t*956+t*t*991, u*u*601+2*u*t*597+t*t*602];
  };
  return <g opacity={on}>{[0,1,2].map(k=>{
    const t=(((f-start)/22+k/3)%1+1)%1;
    const [x,y]=at(t);
    const edge=Math.min(1,t/.15,(1-t)/.15);
    return <g key={k} opacity={edge}>
      <circle cx={x} cy={y} r="9" fill={orange} opacity=".18"/>
      <circle cx={x} cy={y} r="4.6" fill={orange}/>
    </g>;
  })}</g>;
}
function Inputs({f,refined,editorial}:{f:number;refined:boolean;editorial:boolean}) {
  const settle=go(f,228,274);
  const sweep=go(f,289,307);
  const sweepAlpha=go(f,289,294)*(1-go(f,303,307));
  return <>
    <Heading title="Two inputs, two roles" sub="完整狀態提供決策依據，動作遮罩限制可選對象"/>
    <rect x="126" y="326" width="803" height="483" rx="25" fill="#fff0e5" stroke={line} opacity={refined?go(f,223,235):1}/>
    <rect x="990" y="326" width="804" height="483" rx="25" fill="#fffdfa" stroke={line}/>
    <text x="167" y="397" fontSize="45" fontWeight="800">98D Observation</text>
    <text x="1034" y="397" fontSize="45" fontWeight="800">Action Mask</text>
    {demo.observation.map((value,i)=>{
      const column=i%14, row=Math.floor(i/14);
      const batch=230+Math.floor(column/4)*7+row*2+column%4;
      const reveal=refined?go(f,batch,batch+12):settle;
      const shift=refined?1-reveal:1-go(f,234+column,260+column);
      const tone=refined && value>.8 ? .13*go(f,batch+12,batch+16)*(1-go(f,batch+18,batch+23)) : 0;
      return <rect key={i} x={167+column*51+shift*(refined?-8:20)} y={463+row*36+shift*(refined?6:24)}
        width="40" height="25" rx="5" opacity={Math.min(1,reveal*(.43+.57*value)+tone)}
        fill={i<41?orange:i<97?"#b9836f":ink}/>;
    })}
    <text x="167" y="749" fontSize="25" fill={brown}>41 任務 ＋ 56 車隊 ＋ 1 負載不均衡</text>
    {demo.robots.map(({id},i)=>{
      const allow=demo.actionMask[i], p=go(f,245+i*5,262+i*5);
      const x=1034+(i%4)*176, y=461+Math.floor(i/4)*112;
      return <g key={id} opacity={p} transform={`translate(${x} ${y+14*(1-p)})`}>
        <rect width="158" height="88" rx="15" fill={allow?"#ffe2d0":"#f3eae4"}/>
        <text x="17" y="38" fontSize="29" fontWeight="800">{id}</text>
        <text x="17" y="67" fontSize="21" fill={allow?"#a43c16":brown}>{allow?"1 · Allowed":"0 · Blocked"}</text>
      </g>;
    })}
    {refined ? <>
      <path d="M924 601Q956 597 991 602" fill="none" stroke={line} strokeWidth="2"/>
      <InkStroke d="M924 601Q956 597 991 602" progress={go(f,273,292)} width={2.5} opacity={.65}/>
      <circle cx={924+67*sweep} cy={601-2*Math.sin(Math.PI*sweep)} r="3.8" fill={orange} opacity={sweepAlpha}/>
      {editorial&&<FlowDots f={f} start={296}/>}
      {editorial?<InputsNote f={f}/>:<g opacity={go(f,278,294)}>
        <InkStroke d="M269 900q108-7 214-2" progress={go(f,292,308)} width={10} opacity={.22}/>
        <InkStroke d="M664 900q111-8 243-2" progress={go(f,301,319)} width={10} opacity={.22}/>
        <text x="166" y="895" fontSize="29" fontWeight="680">State → PPO Policy</text>
        <path d="M553 874v27" stroke="#bba99e" strokeWidth="1.5"/>
        <text x="604" y="895" fontSize="29" fontWeight="680">Mask → Action Selection</text>
      </g>}
    </> : <>
      <Track d="M923 602H993" amount={go(f,278,312)} width={3}/>
      <Ribbon text="State → PPO Policy   ｜   Mask → Action Selection" opacity={go(f,276,308)}/>
    </>}
  </>;
}

const loop=[
  {title:"Allowed Action",zh:"採用有效的派工動作",x:183,y:363},
  {title:"Simulation",zh:"模擬環境執行任務",x:1040,y:363},
  {title:"Reward Feedback",zh:"回傳新狀態與獎勵",x:1040,y:610},
  {title:"PPO Policy Update",zh:"用累積經驗調整策略",x:183,y:610},
];
function Training({f,opacity,refined,editorial}:{f:number;opacity:number;refined:boolean;editorial:boolean}) {
  const carry=go(f,501,532);
  return <g opacity={opacity}>
    <rect x="147" y="293" width="410" height="43" rx="12" fill="#f6e9df"/>
    <text x="163" y="321" fontSize="22" fill={brown} fontWeight="700">OFFLINE TRAINING · 一次循環示意</text>
    {loop.map(({title,zh,x,y},i)=>{
      const p=go(f,448+i*16,463+i*16);
      return <g key={title} transform={`translate(${x} ${y+14*(1-p)})`} opacity={p}>
        <rect width="690" height="162" rx="21" fill={i===2?"#ffeadb":"#fff6ef"} stroke={editorial&&i===3&&f>=524?orange:line} strokeWidth="2"/>
        <Mark kind={i} x={26} y={31}/>
        <text x="119" y="61" fontSize="33" fontWeight="800">{title}</text>
        <text x="119" y="104" fontSize="25" fill={brown}>{zh}</text>
      </g>;
    })}
    {[
      ["M886 444H1027","M1015 435l12 9-12 9"],
      ["M1385 537V599","M1376 587l9 12 9-12"],
      ["M1027 691H886","M898 682l-12 9 12 9"],
      ["M509 598 C509 556 106 589 106 471 Q106 443 171 443","M160 434l11 9-11 9"],
    ].map(([d,tip],i)=><g key={d} opacity={go(f,460+i*21,470+i*21)}>
      {editorial&&i===2 ? <InkStroke d="M1027 691q-67-3-141 0" progress={go(f,502,524)} width={4}/> : refined&&i===3
        ? <InkStroke d="M509 598C505 552 100 590 106 471Q108 441 171 443" progress={go(f,523,545)} width={4}/>
        : <Track d={d} amount={go(f,460+i*21,482+i*21)} width={5}/>}
      <path d={tip} stroke={orange} strokeWidth="4" fill="none" opacity={go(f,478+i*21,482+i*21)}/>
    </g>)}
    {editorial&&<g opacity={go(f,499,510)*(1-go(f,542,552))}>
      <text x={mix(1280,588,carry)} y="553" textAnchor="middle" fontSize="24" fontWeight="700" fill={brown}
        opacity={1-go(f,514,520)}>Training Experience｜訓練經驗</text>
      <text x={mix(1280,588,carry)} y="553" textAnchor="middle" fontSize="24" fontWeight="700" fill={brown}
        opacity={go(f,520,527)}>Policy Improvement｜策略更新</text>
    </g>}
    <g opacity={go(f,497,519)}>
      <text x="1043" y="818" fontSize="24" fill={brown}>等待、接近時間、前方任務數、負載不均衡</text>
      {editorial
        ? <text x="184" y="818" fontSize="22" fill={brown} opacity={go(f,527,540)}>Advantage → Clipped PPO update</text>
        : <>
      <rect x="1189" y="842" width="541" height="70" rx="13" fill="#f6e9df"/>
      <text x="1210" y="871" fontSize="21" fontWeight="750">Training experience · 訓練經驗</text>
      <text x="1210" y="897" fontSize="21" fill={brown}>Advantage → Clipped PPO update</text>
      </>}
    </g>
  </g>;
}

function Policy({f,refined=false,editorial=false,polished=false}:{f:number;refined?:boolean;editorial?:boolean;polished?:boolean}) {
  const training=go(f,441,452)*(1-go(f,551,569));
  const inference=go(f,576,592);
  const criticVisible=1-go(f,555,575);
  const actor=go(f,358,372)*(1-go(f,393,410));
  const critic=go(f,387,405)*(1-go(f,426,438));
  const choice=go(f,610,643);
  const leave=go(f,650,677);
  const result=go(f,677,699);
  const transfer=go(f,651,704);
  const model=(1-go(f,441,452)+go(f,569,584))*(1-leave);
  const [title,sub,alpha]=f<441?["Inside MaskablePPO","Observation 提供依據，Mask 約束策略選擇",1-go(f,430,440)]:
    f<576?["Training","透過模擬回饋，逐步改善派工策略",go(f,441,452)*(1-go(f,563,575))]:
    f<677?["Inference","已訓練的策略從允許的動作中選擇",inference*(1-go(f,665,676))]:
    ["Assignment Confirmed","模型已選出符合條件的執行機器人",go(f,677,693)];
  return <>
    <Heading title={title} sub={sub} opacity={alpha}/>
    <g opacity={model}>
      <rect x="126" y="332" width="312" height="456" rx="22" fill="#fff3e8" stroke={line}/>
      <text x="153" y="391" fontSize="29" fontWeight="800">98D Observation</text>
      {demo.observation.map((v,i)=><rect key={i} x={154+(i%14)*17} y={431+Math.floor(i/14)*21}
        width="13" height="15" rx="3" opacity={.47+.53*v} fill={i<41?orange:i<97?"#ae745d":ink}/>)}
      <text x="153" y="638" fontSize="28" fontWeight="800">Action Mask</text>
      {demo.actionMask.map((ok,i)=><g key={i}>
        <rect x={154+i*37} y="666" width="29" height="37" rx="7" fill={ok?orange:line}/>
        <text x={168+i*37} y="692" textAnchor="middle" fontSize="21" fontWeight="750" fill={ok?white:ink}>{Number(ok)}</text>
      </g>)}
      <rect x="487" y="332" width="670" height="456" rx="22" fill="#fff0e5" stroke={line}/>
      <text x="520" y="393" fontSize="26" fill={brown} fontWeight="700">MASKABLEPPO NETWORK · 示意</text>
      <Track d="M439 487H516" amount={go(f,350,367)}/>
      <g opacity={criticVisible}><Track d="M439 520Q465 520 477 652H516" amount={go(f,350,373)}/></g>
      <PolicyBranch f={f} y={487} focus={Math.max(actor,inference)}/>
      <PolicyBranch f={f} y={652} focus={critic} opacity={criticVisible}/>
      <Track d="M439 687H460Q473 687 473 737H1148Q1172 737 1172 680V661 M1172 641V490H1201" amount={go(f,356,380)} width={3}/>
      {/* the hop over the Critic branch is only needed while the Critic is shown; close it otherwise */}
      {editorial&&<path d="M1172 662V640" stroke={orange} strokeWidth={3} opacity={(1-criticVisible)*go(f,356,380)}/>}
      <Track d="M1068 487H1215" amount={Math.max(actor,inference)}/>
      <g opacity={criticVisible}><Track d="M1068 652H1215" amount={critic}/></g>
      <rect x="1216" y="332" width="578" height="222" rx="20" fill="#fff6ef" stroke={actor>.28||inference>.5?orange:line} strokeWidth="2"/>
      <text x="1245" y="393" fontSize="35" fontWeight="800">Actor｜策略決策</text>
      {refined&&<InkStroke d="M1246 404q53-4 104-1" progress={go(f,367,382)}
        width={3} opacity={.72*(1-go(f,392,407))}/>}
      <text x="1245" y="434" fontSize="25" fill={brown}>從遮罩允許的動作中選擇</text>
      {demo.robots.map(({id},i)=>{
        if(id===demo.robotId)return null;
        const ok=demo.actionMask[i];
        return <text key={id} x={1270+i*72} y="518" textAnchor="middle" fontSize="22" fontWeight="750"
          fill={ok?orange:brown} opacity={ok?1-.82*choice:.32-.23*choice}>{id}</text>;
      })}
      <g opacity={criticVisible}>
        <rect x="1216" y="583" width="578" height="205" rx="20" fill="#fff6ef" stroke={critic>.28?orange:line} strokeWidth="2"/>
        <text x="1245" y="652" fontSize="35" fontWeight="800">Critic｜價值評估</text>
        <text x="1245" y="697" fontSize="25" fill={brown}>估計狀態價值，協助訓練</text>
      </g>
      {editorial?<PolicyNote f={f}/>:<Ribbon text={f<576?"Observation + Mask → Policy Network → Selected Action / State Value":
        "Observation + Mask → Trained Policy → Selected Robot"}/>}
    </g>
    <Training f={f} opacity={training} refined={refined} editorial={editorial}/>
    <g opacity={result}>
      <rect x="126" y="365" width="540" height="444" rx="28" fill={ink}/>
      <text x="173" y="433" fill="#ffc3a6" fontSize="25" fontWeight="700">TASK INPUT</text>
      <text x="172" y="552" fill={white} fontSize="73" fontWeight="850">{demo.taskCode}</text>
      <text x="174" y="630" fill={white} fontSize="41" fontWeight="750">Medication Delivery</text>
      <text x="175" y="694" fill="#ffc3a6" fontSize="31">Pharmacy → Ward A</text>
      <Track d="M665 587H1251" amount={go(f,681,704)} width={5}/>
      <rect x="736" y="476" width="410" height="218" rx="26" fill="#fff2e7" stroke={line} strokeWidth="2"/>
      <Mark kind={0} x={767} y={501}/>
      <text x="858" y="545" fontSize="28" fontWeight="800">Policy output</text>
      <text x="771" y="626" fontSize="28" fill={brown}>Selected eligible action</text>
      <rect x="1204" y="365" width="590" height="444" rx="28" fill="#ffe8d8" stroke="#f2c3a7" strokeWidth="2"/>
      <text x="1252" y="433" fontSize="25" fill={brown} fontWeight="750">ASSIGNED ROBOT</text>
      {polished ? <AssignmentStamp f={f}/> : refined ? <InkStroke d="M1658 503q9 6 17 17q12-16 31-36" progress={go(f,699,716)} width={6}/>
        : <path d="M1660 505l15 15 30-35" stroke={orange} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity={go(f,699,716)}/>}
      <text x="1252" y="708" fontSize="29" fontWeight="700">Ready for task execution</text>
      <text x="1252" y="761" fontSize="22" fill={brown}>Demo assignment · 示範模型輸入</text>
      {!editorial&&<Ribbon text="Trained policy selects an eligible robot for execution"/>}
    </g>
    <g opacity={(1-training)*Math.max(model,choice)} transform={`translate(${mix(1414,1378,transfer)} ${mix(510,580,transfer)})`}>
      <rect x={mix(-32,-125,transfer)} y={mix(-25,-70,transfer)} width={mix(64,250,transfer)} height={mix(43,140,transfer)}
        rx={mix(7,20,transfer)} fill={orange} opacity={Math.max(choice,transfer)}/>
      <text x="0" y={mix(8,24,transfer)} textAnchor="middle" fontSize={mix(22,83,transfer)} fontWeight="850"
        fill={choice>.5?white:orange}>{demo.robotId}</text>
    </g>
  </>;
}

function AssignmentStamp({f}:{f:number}) {
  const ring = go(f, 681, 696);
  const draw = go(f, 686, 705);
  const ripple = go(f, 698, 723);
  const scale = interpolate(f, [681, 693, 708], [.78, 1.08, 1], clamp);
  return <g transform={`translate(1678 523) rotate(-9) scale(${scale})`} fill="none" stroke="#187448">
    <circle r={55 + 27 * ripple} strokeWidth="3" opacity={draw * (1 - ripple) * .45}/>
    <circle r="54" fill="#dff5e7" stroke="none" opacity={ring}/>
    <circle r="54" transform="rotate(-90)" pathLength="1" strokeDasharray="1 1"
      strokeDashoffset={1 - ring} strokeWidth="5" strokeLinecap="round" opacity={ring}/>
    <path d="M-27 4 Q-17 10 -8 20 Q8 1 31 -23" pathLength="1" strokeDasharray="1 1"
      strokeDashoffset={1 - draw} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" opacity={draw}/>
  </g>;
}

export const narration=[
  {dir:"ppo-v10",file:"matrix",from:60,to:222,text:"系統先檢查任務需求、機器人的能力與即時狀態。"},
  {dir:"ppo-v12",file:"mask",from:223,to:320,text:"狀態提供資訊，遮罩限制選項。"},
  {dir:"ppo-v12",file:"policy",from:350,to:441,text:"策略做選擇，價值輔助學習。"},
  {dir:"ppo-v11",file:"training",from:442,to:582,text:"訓練時，模型從模擬回饋中更新策略。"},
  {dir:"ppo-v11",file:"inference",from:584,to:743,text:"派工時，已訓練的模型只在合格對象中做選擇。"},
];
// V14: sections dissolve into each other (outgoing drifts left and softens, incoming rises in)
// instead of hard cuts at frames 223 and 350.
function EditorialSections({f,polished}:{f:number;polished:boolean}) {
  const xfade=(a:number,b:number)=>go(f,a,b);
  const t2m=xfade(50,66), m2i=xfade(213,233), i2p=xfade(340,362);
  const mf=Math.max(f,60);
  return <>
    {f<66&&<g opacity={1-t2m} transform={`translate(${-40*t2m} 0)`}><Intro f={Math.min(f,59)}/></g>}
    {f>=50&&f<233&&<g opacity={t2m*(1-m2i)} transform={`translate(${40*(1-t2m)-40*m2i} ${12*(1-go(mf,60,81))})`}>
      <FeatureMatrix compactLegend hideLegend roomyMask f={interpolate(mf,[60,223],[60,300],clamp)}/>
      <MatrixNote f={mf} polished={polished}/>
    </g>}
    {f>=213&&f<362&&<g opacity={m2i*(1-i2p)} transform={`translate(${40*(1-m2i)-40*i2p} ${16*(1-m2i)})`}>
      <Inputs f={Math.max(f,223)} refined editorial/>
    </g>}
    {f>=340&&<g opacity={i2p} transform={`translate(${40*(1-i2p)} ${16*(1-i2p)})`}>
      <Policy f={Math.max(f,350)} refined editorial polished={polished}/>
    </g>}
  </>;
}
const PPOSchedulingFilm=({refined=false,editorial=false,polished=false}:{refined?:boolean;editorial?:boolean;polished?:boolean})=>{
  const f=useCurrentFrame();
  const master=useMasterCut();
  const caption=master?undefined:narration.find(({from,to})=>f>=from+3&&f<to);
  return <AbsoluteFill style={{background:white,fontFamily:"Inter, Arial, Noto Sans CJK TC, sans-serif"}}>
    <svg width="1920" height="1080" fill={ink}>
      {editorial ? <EditorialSections f={f} polished={polished}/> : f<60?<Intro f={f}/>:f<223?<g transform={`translate(0 ${12*(1-go(f,60,81))})`}>
        <FeatureMatrix compactLegend hideLegend={editorial} roomyMask={editorial} f={interpolate(f,[60,223],[60,300],clamp)}/>
        {editorial&&<MatrixNote f={f}/>}
      </g>:f<350?<Inputs f={f} refined={refined} editorial={editorial}/>:<Policy f={f} refined={refined} editorial={editorial}/>}
    </svg>
    <div style={{position:"absolute",left:126,top:58,display:"flex",alignItems:"center",gap:10,color:ink,fontSize:32,fontWeight:750}}>
      <Img src={staticFile("dashboard-v2/brand-mark.svg")} style={{width:45,height:37}} alt=""/><span>Medi<span style={{color:orange}}>Sync</span></span>
    </div>
    {caption&&<div lang="zh-Hant" style={{position:"absolute",alignSelf:"center",bottom:36,background:ink,color:white,fontSize:31,borderRadius:8,padding:"9px 22px"}}>{caption.text}</div>}
    {!master&&narration.map(({dir,file,from,to})=><Sequence key={file} from={from} durationInFrames={to-from} layout="none">
      <Audio src={staticFile(`${dir}/${file}.mp3`)}/>
    </Sequence>)}
    {!master&&<Audio src={staticFile("ppo-v9/score.wav")} volume={(frame)=>.59*(1-go(frame,696,719))}/>}
  </AbsoluteFill>;
};

export const PPOSchedulingPrototypeV12=()=> <PPOSchedulingFilm/>;
export const PPOSchedulingPrototypeV13=()=> <PPOSchedulingFilm refined/>;

export const PPOSchedulingPrototypeV14=({polished=false}:{polished?:boolean}={})=> <PPOSchedulingFilm refined editorial polished={polished}/>;
