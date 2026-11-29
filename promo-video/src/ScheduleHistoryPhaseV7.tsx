import type { CSSProperties } from "react";
import { AbsoluteFill, Audio, Easing, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import route from "./schedule-history-v1-route.json";
import "./schedule-history-v1.css";
import "./schedule-history-v3.css";
import "./schedule-history-v4.css";
import "./schedule-history-v6.css";
import "./schedule-history-v7.css";

const asset = (file: string) => staticFile(`schedule-history-phase-v3/${file}`);
const ease = Easing.bezier(.33, 0, .23, 1);
const step = (f: number, a: number, b: number) => interpolate(f, [a,b], [0,1], {
  easing: ease, extrapolateLeft: "clamp", extrapolateRight: "clamp",
});
const blend = (a: number, b: number, t: number) => a + (b-a)*t;
const day = "2026/11/29";
const detailDate = "11/29/2026";
const colors = {Total: "#ff965f", Completed: "#679a7b", Cancelled: "#6489c7", Delayed: "#a87434", Failed: "#c47c70"};
type Status = Exclude<keyof typeof colors, "Total">;
type Task = {id: string; type: string; robot: string; from: string; to: string; priority: string; status: Status; created: string; scheduled: string; start?: string; finish: string; note?: string; referenceRoute?: {path: string; stops: {role: string; location: string; x: number; y: number}[]}};
const tasks: Task[] = [
  {id:"T0009",type:"Medication Delivery",robot:"M02",from:"Pharmacy",to:"Ward A",priority:"High",status:"Completed",created:"16:48",scheduled:"16:51",start:"16:52",finish:"17:04",referenceRoute:{
    path:route.path, stops:[
      {role:"Robot start",location:"",...route.points[0]},
      {role:"Source",location:"Pharmacy",x:20.121,y:16.228},
      {role:"Destination",location:"Ward A",...route.points[1]},
    ],
  }},
  {id:"MS-0245",type:"Specimen Transport",robot:"M02",from:"Ward B",to:"Laboratory",priority:"Urgent",status:"Completed",created:"08:46",scheduled:"08:50",start:"08:51",finish:"09:00"},
  {id:"MS-0243",type:"Waste Collection",robot:"C01",from:"Ward B",to:"Waste Return",priority:"Normal",status:"Failed",created:"08:28",scheduled:"08:35",start:"08:35",finish:"08:40"},
  {id:"MS-0241",type:"Supply Delivery",robot:"W01",from:"Pantry",to:"Ward A",priority:"Low",status:"Cancelled",created:"08:10",scheduled:"08:25",finish:"08:18"},
  {id:"MS-0239",type:"Document Delivery",robot:"W02",from:"Nurse Station",to:"Ward B",priority:"Normal",status:"Completed",created:"07:48",scheduled:"08:00",start:"08:00",finish:"08:08"},
  {id:"MS-0237",type:"Supply Delivery",robot:"W03",from:"Pantry",to:"Ward B",priority:"Low",status:"Completed",created:"07:25",scheduled:"07:34",start:"07:37",finish:"07:45"},
  {id:"MS-0234",type:"Medication Delivery",robot:"M01",from:"Pharmacy",to:"Nurse Station",priority:"High",status:"Completed",created:"07:06",scheduled:"07:15",start:"07:15",finish:"07:24"},
  {id:"MS-0230",type:"Waste Collection",robot:"C02",from:"Ward A",to:"Waste Return",priority:"Normal",status:"Completed",created:"06:46",scheduled:"06:50",start:"06:52",finish:"07:03"},
  {id:"T0003",type:"Specimen Transport",robot:"M02",from:"Ward A",to:"Laboratory",priority:"High",status:"Failed",created:"06:09",scheduled:"06:15",start:"06:15",finish:"06:18"},
  {id:"T0002",type:"Supply Delivery",robot:"W01",from:"Pantry",to:"Ward B",priority:"Low",status:"Failed",created:"05:49",scheduled:"06:00",start:"06:00",finish:"06:05"},
  {id:"T0001",type:"Document Delivery",robot:"W02",from:"Ward A",to:"Nurse Station",priority:"Normal",status:"Failed",created:"05:29",scheduled:"05:35",start:"05:36",finish:"05:40"},
];
const selected = tasks[0];
const minute = (time: string) => Number(time.slice(0,2))*60+Number(time.slice(3));
const delay = (task: Task) => task.start ? Math.max(0,minute(task.start)-minute(task.scheduled)) : null;

const metricKeys = ["Total", "Completed", "Cancelled", "Delayed", "Failed"] as const;
const comparisonStatuses: Status[] = ["Completed", "Failed", "Cancelled", "Completed", "Completed", "Failed"];
const countFor = (key: keyof typeof colors, statuses: Status[]) =>
  key === "Total" ? statuses.length : statuses.filter(status => status === key).length;
const currentStatuses = tasks.map(task => task.status);
const cardCues = [23, 31, 39, 47, 55];
const rowCues = [117, 124, 131, 138, 145, 152, 159, 166, 173, 180, 187];
const rowLandingFrames = 18;
const selectionFrame = 225;

const captions = [
  [24,65,"不只即時掌握任務，"],
  [65,121,"更能回顧每一次執行成果。"],
  [139,192,"從整體統計到歷史紀錄，"],
  [192,240,"每筆任務都清楚呈現。"],
  [258,335,"選取紀錄，即可查看任務詳情、"],
  [335,388,"路線資訊與完整執行歷程。"],
] as const;
const rowLandingEase = Easing.bezier(.28, 0, .32, 1);

function Stats({f,opening}:{f:number;opening:number}) {
  const glide = step(f,4,91);
  return <div className="sh3-metric-plane" style={{
    transform:`perspective(2300px) translateX(${13*(1-glide)}px) rotateY(${5*(1-glide)}deg) rotateX(${4*(1-glide)}deg)`,
  }}>
    {metricKeys.map((key, i) => {
      const cue = cardCues[i];
      const value = countFor(key, currentStatuses);
      const trend = value - countFor(key, comparisonStatuses);
      const favorable = key === "Delayed" || key === "Failed" ? trend < 0 : trend > 0;
      const air = 1 - step(f, cue, cue + 27);
      const count = Math.round(value * step(f, cue + 9, cue + 35));
      const color = colors[key];
      return <div className="sh3-metric-slot" key={key} style={{height:blend(88,148,opening)}}>
        <i className="sh3-contact" style={{
          opacity: .065 * air * step(f, cue, cue + 8),
          transform: `translate(${4 * air}px,${10 * air}px) scale(${1 + .035 * air})`,
        }}/>
        <section className={`sh3-metric ${key === "Total" ? "sh3-metric-active" : ""}`} style={{
          "--metric-color": color,
          opacity:step(f,cue,cue+8),padding:`${blend(8,19,opening)}px ${blend(15,22,opening)}px`,
          transform:`translate3d(${-15 * air}px,${50 * air}px,${-58 * air}px) rotateY(${-16 * air}deg) rotateX(${9 * air}deg)`,
        } as CSSProperties}>
          <div className="sh3-metric-top"><span>{key === "Total" ? "Total tasks" : key}</span><MetricIcon index={i}/></div>
          <div className="sh3-reading">
            <strong style={{fontSize:blend(42,58,opening)}}>{count}</strong>
            <span className="sh7-trend" data-tone={trend === 0 ? "flat" : favorable ? "good" : "bad"}>
              <span aria-hidden>{trend > 0 ? "↑" : trend < 0 ? "↓" : "→"}</span>
              <b>{trend > 0 ? "+" : ""}{trend}</b><small>{trend === 0 ? "no change" : "vs yesterday"}</small>
            </span>
          </div>
        </section>
      </div>;
    })}
  </div>;
}

function MetricIcon({index}:{index:number}) {
  const paths = [
    "M9 5H7a2 2 0 0 0-2 2v13h14V7a2 2 0 0 0-2-2h-2M9 4h6v4H9zM9 12h6m-6 4h6",
    "M8 12l3 3 5-6",
    "M6 6l12 12",
    "M12 7v5l3 2",
    "M12 8v5m0 3h.01",
  ];
  return <svg className="sh3-metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {index > 0 && <circle cx="12" cy="12" r="9"/>}
    <path d={paths[index]}/>
  </svg>;
}

function Route({f,task}:{f:number;task:Task}) {
  const reference = task.referenceRoute;
  if (!reference) return null;
  return <>
    <div className="sh-panel-title">Task route <small>· {task.id}</small><span>1F</span></div>
    <div className="sh-map">
      <svg viewBox={route.viewBox} aria-label="Hospital navigation reference route">
        <path d={route.lanes} fill="none" stroke="#d9ded9" strokeWidth=".16"/>
        <path d={reference.path} fill="none" stroke="#e58d60" strokeWidth=".29" strokeLinejoin="round"
          strokeLinecap="round" pathLength="1" strokeDasharray="1" strokeDashoffset={1-step(f,325,341)}/>
        {reference.stops.map((p,i)=><circle key={p.role} cx={p.x} cy={p.y} r=".53" fill={i === 0 ? "#5c6962" : i === 1 ? "#fff" : "#dc855b"} stroke={i?"white":"#dc855b"} strokeWidth=".22"/>)}
      </svg>
      <div className="sh-route-labels"><span><i/>{task.from}</span><span><i/>{task.to}</span></div>
    </div>
    <p className="sh-route-hint">Source and destination reference only; this map does not show the recorded execution path.</p>
    <div className="sh-timeline">
      <h3>Route</h3>
      <ol>{reference.stops.map((stop,i)=>
        <li key={stop.role} style={{opacity:step(f,338+i*8,348+i*8)}}>
          <span className="sh-node">✓</span>
          <div><strong>{stop.role}</strong>{stop.location && <small>{stop.location}</small>}</div>
        </li>
      )}</ol>
    </div>
  </>;
}

export const ScheduleHistoryPhaseV7 = () => {
  const f = useCurrentFrame();
  const detail = step(f,271,304);
  const routeIn = step(f,303,325);
  const overview = step(f,258,289);
  const assembly = step(f,91,114);
  const reflow = step(f,240,290);
  const workspaceLeft = blend(80,24,reflow);
  const workspaceWidth = blend(1760,1340,reflow);
  const title = step(f,5,25)*(1-step(f,88,104));
  const hovered = f>=217;
  const clicked = f>=selectionFrame;
  const caption = captions.find(([start,end])=>f>=start&&f<end);
  const cursor = step(f,196,222);
  const badge = step(f,selectionFrame,240);

  return <AbsoluteFill className="sh-film sh-v3 sh-v4 sh-v6 sh-v7">
      {f<105&&<Img className="sh4-stage-brand" src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")}
        style={{opacity:1-step(f,95,105)}} alt="MediSync"/>}
      {f>=258&&<header className="sh-nav" aria-label="MediSync navigation" style={{opacity:overview}}>
        <Img className="sh3-brand" src={asset("nav-brand.png")} alt="MediSync"/>
        <nav><span>Dashboard</span><span>Task Dispatch</span><strong>Schedule History</strong><span>Live Map</span><span>Robot Status</span></nav>
        <Img className="sh3-nav-controls" src={asset("nav-controls.png")} alt="Notifications, connection, theme, fullscreen and user"/>
      </header>}
    <div className="sh-world" >
      <div className="sh-stats-space" style={{
        left:workspaceLeft,width:workspaceWidth,top:blend(546,blend(94,78,reflow),assembly),
      }}><Stats f={f} opening={1-assembly}/></div>

      <section className="sh-records sh-panel" style={{
        left:workspaceLeft,width:workspaceWidth,top:blend(200,180,reflow),opacity:step(f,101,115),
        transform:`translateY(${18*(1-step(f,101,115))}px)`,
      }}>
        <header className="sh-toolbar">
          <span className="sh-search"><svg viewBox="0 0 20 20" width="17" height="17"><circle cx="8" cy="8" r="5" fill="none" stroke="currentColor" strokeWidth="1.5"/><path d="m12 12 4 4" stroke="currentColor" strokeWidth="1.5"/></svg> Search tasks</span>
          <span className="sh3-control" aria-label="Filter"><svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M3 4h14l-5 6v5l-4 2v-7Z"/></svg></span>
          <span className="sh3-date-controls"><span aria-label="Previous">‹</span><span className="sh-date" aria-label="Date picker"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5"><rect x="3" y="5" width="14" height="12" rx="2"/><path d="M3 9h14M7 3v4m6-4v4"/></svg> {day}</span><span aria-label="Next">›</span></span>
          <span className="sh3-control" aria-label="Refresh">↻</span>
          <span className="sh-modes"><b>Daily</b><span>Weekly</span><span>Monthly</span></span>
        </header>
        <div className="sh3-range">Sun, November 29, 2026 – Sun, November 29, 2026</div>
        <div className="sh-column-head sh-grid">{["Task type","Actual time","Start delay","Robot","Source → Destination","Priority","Status","Duration"].map(h=><span key={h}>{h}</span>)}</div>
        <p className="sh-day">Sun, November 29, 2026 <small>{tasks.length} tasks</small></p>
        {tasks.map((t,i)=>{
          const cue = rowCues[i];
          const remaining = interpolate(f, [cue, cue + rowLandingFrames], [1, 0], {
            easing: rowLandingEase,
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const contactShadow = .045 * remaining ** 2;
          return <div key={t.id} className={`sh-row sh-grid ${i===0&&(clicked?"sh-row-active":hovered?"sh3-hover":"")}`}
            style={{opacity:step(f,cue,cue+5),boxShadow:`0 ${3 * remaining}px ${8 * remaining}px rgba(48,42,34,${contactShadow})`,
              transform:`perspective(1500px) translate3d(${-15 * remaining}px,${-8 * remaining}px,${22 * remaining}px) rotateX(${5 * remaining}deg)`}}>
            <span className="sh-task"><strong>{t.type}</strong><small>{t.id}</small></span>
            <span className="sh-time">{t.start?`${t.start}–${t.finish}`:"—"}</span>
            <span className={(delay(t)??0)>0?"sh3-delay":undefined}>{delay(t)===null?"—":`${delay(t)} min`}</span><span>{t.robot}</span>
            <span className="sh-endpoints">{t.from} <i>→</i> {t.to}</span>
            <span className={`sh-priority sh-${t.priority.toLowerCase()}`}>{t.priority}</span>
            <span className="sh-state" style={{"--sh3-status":colors[t.status]} as CSSProperties}><i/>{t.status}</span>
            <span>{t.start?`${minute(t.finish)-minute(t.start)} min`:"—"}</span>
          </div>;
        })}
      </section>

      {f>=271&&<aside className="sh-details">
        <section className="sh-panel sh-facts" style={{clipPath:`inset(0 0 0 ${100*(1-detail)}% round 14px)`}}>
          <div className="sh-panel-title">Task details <small>· {selected.id}</small></div>
          <dl>{[["Robot",selected.robot],["Note",selected.note ?? "Unavailable"],
            ["Created at",`${detailDate}, ${selected.created}`],
            ["Scheduled start",`${detailDate}, ${selected.scheduled}`]].map(([label,value],i)=>
            <div key={label} style={{opacity:step(f,283+i*3,296+i*3)}}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </section>
        <section className="sh-panel sh-route-timeline" style={{opacity:routeIn,transform:`translateY(${12*(1-routeIn)}px)`}}>
          <Route f={f} task={selected}/>
        </section>
      </aside>}

      {f>=196&&f<244&&<svg width="34" height="40" viewBox="0 0 34 40" className="sh-pointer"
        style={{left:blend(615,325,cursor),top:blend(555,389,cursor),opacity:step(f,196,202)*(1-step(f,231,244))}}>
        {clicked&&<circle cx="5" cy="4" r={4+14*badge} fill="none" stroke="#eb8650" strokeWidth="2" opacity={1-badge}/>}
        <path d="M4 3v27l7-7 4 10 5-2-5-10h9Z" fill="#fff" stroke="#2d2d2c" strokeWidth="1.7"/>
      </svg>}
    </div>
    {f<104&&<div className="sh3-title sh4-title" style={{opacity:title}}>
      <strong style={{clipPath:`inset(0 ${(1-step(f,7,24))*100}% 0 0)`}}>EVERY TASK. EVERY DETAIL.</strong>
      <span className="sh6-support" style={{opacity:step(f,14,25)}}>A complete record of every operation.</span>
      <span className="sh6-secondary" style={{opacity:step(f,20,33),letterSpacing:blend(.5,0,step(f,20,44))}}>Review task outcomes, execution history, and operational details — all in one place.</span>
    </div>}
    {caption&&<div className="sh-caption" lang="zh-Hant">{caption[2]}</div>}
    <Sequence from={21} layout="none"><Audio src={staticFile("schedule-history-phase-v4/voice.mp3")}/></Sequence>
    {cardCues.map((cue,i)=><Sequence key={cue} from={cue+27} layout="none">
      <Audio src={staticFile(`schedule-history-phase-v7/card-${i}.wav`)}/>
    </Sequence>)}
    {rowCues.map(cue=><Sequence key={cue} from={cue+rowLandingFrames} layout="none">
      <Audio src={staticFile("schedule-history-phase-v7/row.wav")}/>
    </Sequence>)}
    <Sequence from={selectionFrame} layout="none"><Audio src={staticFile("schedule-history-phase-v7/click.wav")}/></Sequence>
  </AbsoluteFill>;
};
