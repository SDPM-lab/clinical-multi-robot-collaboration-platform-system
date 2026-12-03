import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import route from "./schedule-history-v1-route.json";
import "./schedule-history-v1.css";
import "./schedule-history-v2.css";

const asset = (file: string) => staticFile(`schedule-history-phase-v1/${file}`);
const ease = Easing.bezier(.33, 0, .23, 1);
const step = (f: number, a: number, b: number) => interpolate(f, [a,b], [0,1], {
  easing: ease, extrapolateLeft: "clamp", extrapolateRight: "clamp",
});
const blend = (a: number, b: number, t: number) => a + (b-a)*t;
const day = "2026/11/27";
const colors = {Total: "#ff965f", Completed: "#679a7b", Cancelled: "#6489c7", Failed: "#c47c70", Delayed: "#c28b44"};
type Status = Exclude<keyof typeof colors, "Total" | "Delayed">;
type Task = {id: string; type: string; robot: string; from: string; to: string; priority: string; status: Status; created: string; scheduled: string; start?: string; finish: string; capability: string; accent: string};
const tasks: Task[] = [
  {id:"MS-0248",type:"Medication Delivery",robot:"M01",from:"Pharmacy",to:"Ward A",priority:"High",status:"Completed",created:"09:02",scheduled:"09:10",start:"09:10",finish:"09:22",capability:"Medicine delivery",accent:"#ffe9d4"},
  {id:"MS-0245",type:"Specimen Transport",robot:"M02",from:"Ward B",to:"Laboratory",priority:"Urgent",status:"Completed",created:"08:46",scheduled:"08:50",start:"08:51",finish:"09:00",capability:"Delivery",accent:"#f0e4f7"},
  {id:"MS-0243",type:"Waste Collection",robot:"C01",from:"Ward B",to:"Waste Return",priority:"Normal",status:"Failed",created:"08:28",scheduled:"08:35",start:"08:35",finish:"08:40",capability:"Delivery",accent:"#f9e5e0"},
  {id:"MS-0241",type:"Supply Delivery",robot:"W01",from:"Pantry",to:"Ward A",priority:"Low",status:"Cancelled",created:"08:10",scheduled:"08:25",finish:"08:18",capability:"Delivery",accent:"#e0f2eb"},
  {id:"MS-0239",type:"Document Delivery",robot:"W02",from:"Nurse Station",to:"Ward B",priority:"Normal",status:"Completed",created:"07:48",scheduled:"08:00",start:"08:00",finish:"08:08",capability:"Delivery",accent:"#e6f0fb"},
  {id:"MS-0237",type:"Supply Delivery",robot:"W03",from:"Pantry",to:"Ward B",priority:"Low",status:"Completed",created:"07:25",scheduled:"07:34",start:"07:37",finish:"07:45",capability:"General delivery",accent:"#e0f2eb"},
  {id:"MS-0234",type:"Medication Delivery",robot:"M01",from:"Pharmacy",to:"Nurse Station",priority:"High",status:"Completed",created:"07:06",scheduled:"07:15",start:"07:15",finish:"07:24",capability:"Medicine delivery",accent:"#ffe9d4"},
  {id:"MS-0230",type:"Waste Collection",robot:"C02",from:"Ward A",to:"Waste Return",priority:"Normal",status:"Completed",created:"06:46",scheduled:"06:50",start:"06:52",finish:"07:03",capability:"General delivery",accent:"#f9e5e0"},
];
const selected = tasks[0];
const minute = (time: string) => Number(time.slice(0,2))*60+Number(time.slice(3));
const delay = (task: Task) => task.start ? Math.max(0,minute(task.start)-minute(task.scheduled)) : null;
const isDelayed = (task: Task) => (delay(task) ?? 0) > 0;
const metrics = [
  {label:"Total Tasks",key:"Total",value:tasks.length,mark:"≡"},
  {label:"Completed",key:"Completed",value:tasks.filter(t=>t.status==="Completed").length,mark:"✓"},
  {label:"Cancelled",key:"Cancelled",value:tasks.filter(t=>t.status==="Cancelled").length,mark:"−"},
  {label:"Delayed",key:"Delayed",value:tasks.filter(isDelayed).length,mark:"◷"},
] as const;
const timeline = [
  {label:"Task Created",time:selected.created,note:"",completed:true},
  ...(selected.start ? [{label:"Execution Started",time:selected.start,note:selected.from,completed:true}] : []),
  {label:`Task ${selected.status}`,time:selected.finish,note:selected.status==="Completed"?selected.to:"",completed:selected.status==="Completed"},
];
const captions = [
  [9,105,"每一次任務，都留下清楚的紀錄。"],
  [117,176,"從整體完成情況，"],
  [176,259,"到每筆任務的狀態與執行歷程，"],
  [259,332,"所有資訊，都能隨時回顧。"],
] as const;
const trend = (key: (typeof metrics)[number]["key"]) => {
  const ordered = [...tasks].sort((a,b) => minute(a.finish)-minute(b.finish));
  let count = 0;
  const points = ordered.map((task,i) => {
    if (key==="Total" || (key==="Delayed" ? isDelayed(task) : key===task.status)) count++;
    return `H${12 + i*15} V${27 - 2.7*count}`;
  });
  return `M1 27 ${points.join(" ")} H119`;
};
const rowStart = [83,94,105,115,124,132,140,147];

function Stats({f}:{f:number}) {
  return <div className="sh-stats">{metrics.map(({label,key,value,mark},i)=>
    <section key={key} style={{borderLeftColor:colors[key]}}>
      <div><span>{label}</span><span className="sh-stat-mark" style={{color:colors[key]}} aria-hidden>{mark}</span></div>
      <strong>{Math.round(value*step(f,31+i*4,51+i*4))}</strong>
      <svg className="sh-stat-line" viewBox="0 0 120 30" aria-hidden>
        <path d={trend(key)} fill="none" stroke={colors[key]} strokeWidth="2"/>
      </svg>
    </section>)}</div>;
}

function Route({f}:{f:number}) {
  return <>
    <div className="sh-panel-title">Task Route <small>· {selected.id}</small><span>1F</span></div>
    <div className="sh-map">
      <svg viewBox={route.viewBox} aria-label="Hospital navigation reference route">
        <path d={route.lanes} fill="none" stroke="#d9ded9" strokeWidth=".16"/>
        <path d={route.path} fill="none" stroke="#da743f" strokeWidth=".29" strokeLinejoin="round"
          strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-step(f,211,239)}/>
        {route.points.map((p,i)=><circle key={p.x} cx={p.x} cy={p.y} r=".53" fill={i?"#679a7b":"#ff965f"} stroke="white" strokeWidth=".22"/>)}
      </svg>
      <div className="sh-route-labels"><span><i/>{selected.from}</span><span><i/>{selected.to}</span></div>
    </div>
    <p className="sh-route-hint">Source and destination reference only. This map does not show the recorded execution path.</p>
  </>;
}

export const ScheduleHistoryPhaseV2 = () => {
  const f = useCurrentFrame();
  const handoff = step(f,9,33);
  const settle = step(f,59,82);
  const detail = step(f,181,208);
  const routeIn = step(f,201,228);
  const lift = step(f,312,339);
  const timelineFocus = step(f,249,268)*(1-lift);
  const introTitle = step(f,72,82);
  const titleLand = step(f,75,89);
  const hovered = f>=175;
  const clicked = f>=181;
  const caption = captions.find(([start,end])=>f>=start&&f<end);
  const zoom = 1 + .055*timelineFocus;
  const tableWidth = blend(1768,1190,step(f,178,208));
  const cursor = step(f,151,179);
  const badge = step(f,181,196);
  const journey = step(f,251,303);

  return <AbsoluteFill className="sh-film sh-v2">
    <div className="sh-world" style={{transformOrigin:"75% 79%",
      transform:`translate(${-6*timelineFocus}px,${-10*timelineFocus}px) scale(${zoom})`}}>
      <header className="sh-nav">
        <div><Img src={staticFile("dashboard-v2/brand-mark.svg")}/><b>Medi<em>Sync</em></b></div>
        <nav><span>Dashboard</span><span>Task Dispatch</span><strong>Schedule History</strong><span>Live Map</span><span>Robot Status</span></nav>
        <span className="sh-user">M</span>
      </header>
      <div className="sh-stats-space" style={{
        width:1190,opacity:step(f,17,36),transform:`perspective(2600px) translate(${(155-89*step(f,20,54))*(1-settle)}px,${301*(1-settle)}px) rotateY(${-8*(1-settle)}deg) rotateX(${4*(1-settle)}deg) scale(${1+.30*(1-settle)})`,transformOrigin:"left center",
      }}><Stats f={f}/></div>

      <div className="sh-product-title" style={{opacity:introTitle,left:74,top:blend(224,205,titleLand)}}>
        <strong style={{fontSize:blend(41,24,titleLand),letterSpacing:blend(-2.7,-.45,titleLand)}}>EVERY TASK. ACCOUNTED FOR.</strong>
        <span style={{fontSize:16,opacity:1-titleLand}}>A complete record of every operation.</span>
      </div>

      <section className="sh-records sh-panel" style={{width:tableWidth,opacity:step(f,74,87),transform:`translateY(${14*(1-step(f,72,89))}px)`}}>
        <header className="sh-toolbar">
          <span className="sh-search"><svg viewBox="0 0 20 20" width="17" height="17"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.5"/><path d="m12 12 4 4" stroke="currentColor" strokeWidth="1.5"/></svg> Search tasks</span>
          <span className="sh-filter"><svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 4h14l-5 6v5l-4 2v-7Z"/></svg> Filter</span><span className="sh-date">‹ &nbsp; {day} &nbsp; ›</span>
          <span className="sh-modes"><b>Daily</b><span>Weekly</span><span>Monthly</span></span>
        </header>
        <div className="sh-column-head sh-grid">{["Task Type","Actual Time","Start Delay","Robot","Source → Destination","Priority","Status","Duration"].map(h=><span key={h}>{h}</span>)}</div>
        <p className="sh-day">Fri, November 27, 2026 <small>{tasks.length} tasks</small></p>
        {tasks.map((t,i)=>{
          const cue=rowStart[i], land=cue+18, p=step(f,cue,land);
          return <div key={t.id} className={`sh-row sh-grid ${i===0&&hovered?"sh-row-active":""}`}
            style={{opacity:step(f,cue,cue+5),borderLeftColor:clicked&&i===0?"#ed8651":t.accent,
              transform:`perspective(1500px) translate3d(${-15*(1-p)}px,${-8*(1-p)}px,${22*(1-p)}px) rotateX(${5*(1-p)}deg)`}}>
            <span className="sh-task"><strong>{t.type}</strong><small>{t.id}</small></span>
            <span className="sh-time">{t.start?`${t.start}–${t.finish}`:"—"}</span>
            <span className={isDelayed(t)?"sh-delay":undefined}>{delay(t)===null?"—":`${delay(t)} min`}</span><span>{t.robot}</span>
            <span className="sh-endpoints">{t.from} <i>→</i> {t.to}</span>
            <span className={`sh-priority sh-${t.priority.toLowerCase()}`}>{t.priority}</span>
            <span className="sh-state" style={{color:colors[t.status]}}><i/>{t.status}</span>
            <span>{t.start?`${minute(t.finish)-minute(t.start)} min`:"—"}</span>
            <i className="sh-seam" style={{opacity:step(f,land-2,land)*(1-step(f,land+1,land+7))}}/>
          </div>;
        })}
      </section>

      <aside className="sh-details" style={{opacity:detail,transform:`translateX(${28*(1-detail)}px)`}}>
        <section className="sh-panel sh-facts">
          <div className="sh-panel-title">Task Details <small>· {selected.id}</small></div>
          <dl>{[["Robot ID",selected.robot],["Task Type",selected.type],["Priority",selected.priority],
            ["Required Capabilities",selected.capability],["Created At",`${day} ${selected.created}`],
            ["Scheduled Start",`${day} ${selected.scheduled}`]].map(([label,value])=>
            <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </section>
        <section className="sh-panel sh-route-timeline" style={{opacity:routeIn,transform:`translateY(${12*(1-routeIn)}px)`}}>
          <Route f={f}/>
          <div className="sh-timeline">
            <h3>Task Timeline</h3>
            <div className="sh-timeline-track"><i style={{height:`${100*journey}%`}}/></div>
            <ol>{timeline.map((item,i)=>{
              const on=step(f,251+i*19,260+i*19);
              return <li key={item.label} style={{opacity:on}}>
                <span className="sh-node">{item.completed?"✓":"!"}</span>
                <div><strong>{item.label}</strong>{item.note&&<small>{item.note}</small>}</div>
                <time>{item.time}</time>
              </li>;
            })}</ol>
          </div>
        </section>
      </aside>

      {f>=150&&f<199&&<svg width="34" height="40" viewBox="0 0 34 40" className="sh-pointer"
        style={{left:blend(750,273,cursor),top:blend(573,432,cursor),opacity:step(f,150,156)*(1-step(f,186,199))}}>
        {clicked&&<circle cx="5" cy="4" r={4+14*badge} fill="none" stroke="#eb8650" strokeWidth="2" opacity={1-badge}/>}
        <path d="M4 3v27l7-7 4 10 5-2-5-10h9Z" fill="#fff" stroke="#2d2d2c" strokeWidth="1.7"/>
      </svg>}
      {f>=182&&f<204&&<span className="sh-travel-id" style={{
        left:blend(97,1413,badge),top:blend(431,121,badge)-33*Math.sin(Math.PI*badge),
        opacity:step(f,182,184)*(1-step(f,190,203)),
      }}>{selected.id}</span>}
    </div>
    {f<33&&<Img className="sh-handoff" src={asset("phase5-handoff.png")}
      style={{opacity:1-handoff,transformOrigin:"86% 65%",transform:`translateX(${-87*handoff}px) scale(${1+.105*handoff})`}}/>}
    {caption&&<div className="sh-caption" lang="zh-Hant">{caption[2]}</div>}
    <Sequence from={6} layout="none"><Audio src={staticFile("schedule-history-phase-v2/voice.mp3")}/></Sequence>
    <Audio src={staticFile("schedule-history-phase-v2/sound.wav")} volume={.75}/>
  </AbsoluteFill>;
};
