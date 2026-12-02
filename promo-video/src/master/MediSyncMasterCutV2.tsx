import {useState, type CSSProperties, type ReactNode} from "react";
import {AbsoluteFill, Audio, Easing, Freeze, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from "remotion";
import {MasterCutContext} from "./MasterCut";
import timeline from "./timeline-v2.json";
import {DashboardRevealV5} from "../DashboardRevealV5";
import {TaskDispatchPhase_CancelUpdate} from "../TaskCreationPhaseVNext";
import {cancelCaption, cancelCue} from "../TaskDispatchCancelInteraction";
import {PPOSchedulingPrototypeV14, narration} from "../PPOSchedulingPrototypeV12";
import {LiveMapPhaseV3_3} from "../LiveMapPhaseV3_3";
import {RobotStatusPhaseAuthenticUIV3, robotStatusV3Captions} from "../RobotStatusPhaseAuthenticUIV3";
import {ScheduleHistoryPhaseV9, scheduleHistoryCaptions} from "../ScheduleHistoryPhaseV8";
import {MediSyncEcosystemFinaleV8, finaleV8Captions} from "../MediSyncEcosystemFinaleV7";
import dashboardCaptions from "../dashboard-v4-captions.json";
import taskCaptions from "../task-creation-v10-captions.json";
import liveMapCaptions from "../live-map-phase-v3-2-captions.json";
import historyTiming from "../../adapters/schedule-history-v8/timing.json";

// MediSync master cut V2. Every chapter is introduced by a "Contents · 目錄" menu, each in its own style
// (picker wheel, clock dial with arc + scatter, depth layers, progress rail, split-flap); the previous page
// recedes into depth and each menu hands over with a different move (gradient wipe, 3D flip, crane tilt,
// 3D card, cube). PPO plays its section endings in smooth slow motion instead of freezing. Block lengths,
// slow-motion ranges and joins live in timeline-v2.json, shared with scripts/master-audio-v2.py.
// Segments run with MasterCutContext on, so their own narration, captions, music and SFX are muted.

const ORANGE = "#e58748", INK = "#211c19", PAPER = "#ece6de", MUTED = "#8f877d";
const FONT = "'MediSync Sans', 'Noto Sans CJK TC', 'Droid Sans Fallback', sans-serif";
const clamp = {extrapolateLeft: "clamp", extrapolateRight: "clamp"} as const;
const lin = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);
const inOut = Easing.bezier(.65, 0, .35, 1);
const out = Easing.bezier(.16, 1, .3, 1);
const brake = Easing.bezier(.25, .1, .1, 1);

type JoinKind = "recede" | "gradient" | "flip" | "crane" | "card3d" | "cube" | "match";
type Join = {kind: JoinKind; length: number};
type Cap = {from: number; to: number; text: string; big?: boolean};
type Cue = [number, string, number?]; // [block-local frame, sound, volume]
type Block = {render: () => ReactNode; captions: Cap[]; sfx: Cue[]};

const CHAPTERS: [string, string, string][] = [
  ["01", "OVERVIEW", "平台總覽"], ["02", "TASK DISPATCH", "任務派遣"], ["03", "PPO SCHEDULING", "派工演算法"],
  ["04", "LIVE MAP", "即時地圖"], ["05", "ROBOT STATUS", "機器人狀態"], ["06", "SCHEDULE HISTORY", "排程紀錄"],
];
const ANNOUNCE = ["", "接下來，介紹「任務派遣」", "接下來，介紹系統所使用的派工演算法 PPO", "接下來，介紹「即時地圖」",
  "接下來，介紹「機器人狀態」", "接下來，介紹「排程紀錄」"];
const KEYWORDS = ["更智慧的安排", "任務派遣、智慧調度", "一目了然", "視覺化選點", "路線預覽、優先級設定", "彈性排程", "更加直觀",
  "取消", "即時狀態", "遮罩限制選項", "策略做選擇", "模擬回饋", "合格對象", "進入地圖", "跟隨", "三種觀察視角", "整個車隊",
  "機器人狀態", "七台機器人", "三維模型與詳細資訊", "即時掌握", "執行成果", "歷史紀錄", "清楚呈現", "任務詳情",
  "完整執行歷程", "高效派遣、直觀視覺化與智慧調度", "專心照護", "任務派遣", "派工演算法 PPO", "即時地圖", "排程紀錄"];

type Spec = {id: string; duration: number; trim?: number; to?: number; style?: string; slow?: number[][]; tail?: number};
const SPECS = timeline.blocks as Spec[];
const JOINS = timeline.joins as Join[];

// Slow motion: source range [a, b) plays k times slower. `tail` holds the last frame at the end.
const slowOf = (s: Spec) => (s.slow ?? []).map(([a, b, k]) => ({a, b, k}));
const extraOf = (s: Spec) => slowOf(s).reduce((acc, r) => acc + Math.round((r.b - r.a) * (r.k - 1)), 0) + (s.tail ?? 0);
function toSource(s: Spec, g: number) {
  let shift = 0;
  for (const {a, b, k} of slowOf(s)) {
    const la = a + shift, lb = la + (b - a) * k;
    if (g < la) break;
    if (g < lb) return a + (g - la) / k;
    shift += Math.round((b - a) * (k - 1));
  }
  return Math.min(g - shift, s.duration - 1);
}
const toLocal = (s: Spec, f: number) => Math.round(f + slowOf(s).reduce((acc, {a, b, k}) => acc + (f <= a ? 0 : (Math.min(f, b) - a) * (k - 1)), 0));
const LENGTHS = SPECS.map(s => s.duration + extraOf(s));
const STARTS = LENGTHS.reduce<number[]>((acc, _, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + LENGTHS[i - 1] - JOINS[i - 1].length);
  return acc;
}, []);
export const MASTER_CUT_V2_FRAMES = STARTS[STARTS.length - 1] + LENGTHS[LENGTHS.length - 1];
const MASTER_CUT_FRAMES = MASTER_CUT_V2_FRAMES;

function blockFor(spec: Spec): Block {
  const trim = spec.trim ?? 0;
  switch (spec.id) {
    case "phase1": return {render: () => <DashboardRevealV5 voiceover=""/>,
      captions: dashboardCaptions.map(c => ({from: c.start, to: c.end, text: c.text})),
      sfx: [[2, "shimmer", .5], [62, "zoom", .5], [76, "pop", .45], [150, "pop", .3]]};
    case "phase2": return {render: () => <TaskDispatchPhase_CancelUpdate/>,
      captions: [...taskCaptions, {from: 466, to: 566, text: cancelCaption}],
      sfx: [...[26, 48, 135, 245, 279, 391, 401, 422, 454, cancelCue.request, cancelCue.confirm].map((f): Cue => [f, "click", .8]),
        [300, "dingdong", .7], [359, "zoom", .4], [cancelCue.success, "check", .45]]};
    case "ppo": return {render: () => <PPOSchedulingPrototypeV14/>,
      captions: narration.map(n => ({from: n.from + 3, to: n.to, text: n.text})),
      sfx: [[60, "zoom", .4], [223, "pop", .4], [350, "pop", .4], [442, "pop", .4], [584, "pop", .4], [679, "check", .6]]};
    case "livemap": return {render: () => <Sequence from={-trim} layout="none"><LiveMapPhaseV3_3/></Sequence>,
      // The live map's own lead-in repeated the PPO result and is trimmed; its first line stays.
      captions: [{from: 0, to: 62, text: "任務進入地圖。"}, ...liveMapCaptions.slice(1).map(c => ({...c, from: c.from - trim, to: c.to - trim}))],
      sfx: [[150 - trim, "zoom", .4], [240 - trim, "zoom", .4], [288 - trim, "click", .8], [348 - trim, "click", .8],
        [420 - trim, "zoom", .45], [483 - trim, "pop", .4]]};
    case "robot": return {render: () => <RobotStatusPhaseAuthenticUIV3 robotDistance={.78} robotAngle={.36}/>,
      captions: robotStatusV3Captions.map(c => ({from: c.start, to: c.end, text: c.text})),
      // Light touch: one gradual rising tail under the checklist + counter instead of per-item ticks.
      sfx: [[40, "scroll", .45], [54, "rise", .5], [57, "check", .35], [69, "check", .35], [81, "check", .35],
        [106, "click", .7], [118, "zoom", .45], [142, "pop", .3]]};
    case "history": return {render: () => <ScheduleHistoryPhaseV9 fastReveal/>,
      captions: scheduleHistoryCaptions.map(([from, to, text]) => ({from, to, text})),
      sfx: [...historyTiming.cardCues.map((c, i): Cue => [c + historyTiming.cardTravel, `tick${i + 1}`, .35]),
        ...historyTiming.rowCues.slice(0, 6).map((c): Cue => [c + historyTiming.rowTravel, "type", .35]),
        [historyTiming.select, "click", .8]]};
    case "finale": return {render: () => <MediSyncEcosystemFinaleV8/>,
      // "MediSync。" is already on screen as the brand lock-up, so it gets no subtitle.
      captions: finaleV8Captions.filter(([, , t]) => t !== "MediSync。").map(([from, to, text]) => text.includes("專心照護")
        ? {from, to: spec.duration + extraOf(spec) - 4, text, big: true} : {from, to, text}),
      sfx: [[2, "push", .35], [timeline.finaleLock - 2, "chime", .7], [171, "shimmer", .45]]};
    case "toc": {
      const to = spec.to ?? 1;
      const style = spec.style ?? "wheel";
      return {render: () => {
        const Menu = MENUS[style];
        return <Menu to={to}/>;
      }, captions: [{from: 10, to: spec.duration - 6, text: ANNOUNCE[to]}],
        sfx: [[6, "swipe", .28], [48, "ping", .4]]};
    }
  }
  throw new Error(`Unknown block ${spec.id}`);
}
const BLOCKS = SPECS.map(blockFor);
const JOIN_SFX: Record<JoinKind, Cue[]> = {
  recede: [[0, "zoom", .3]], gradient: [[0, "push", .55]], flip: [[2, "cube", .55]], crane: [[0, "zoom", .5], [20, "pop", .35]],
  card3d: [[0, "swipe", .55]], cube: [[0, "cube", .6]], match: [[-6, "shimmer", .5]],
};

// ---- contents menus: five different styles -----------------------------------------------------
function MenuFrame({f, children}: {f: number; children: ReactNode}) {
  const show = out(lin(f, 0, 18));
  return <AbsoluteFill style={{background: `radial-gradient(ellipse at 45% 46%, #fdf9f4, ${PAPER} 78%)`, fontFamily: FONT, color: INK, overflow: "hidden"}}>
    {children}
    <div style={{position: "absolute", left: 160, top: 96, display: "flex", gap: 16, alignItems: "baseline", opacity: show,
      transform: `translateY(${-14 * (1 - show)}px)`}}>
      <span style={{fontSize: 26, fontWeight: 900, letterSpacing: 8}}>CONTENTS</span>
      <span lang="zh-Hant" style={{fontSize: 24, fontWeight: 600, color: MUTED, letterSpacing: 4}}>目錄</span>
    </div>
    <div style={{position: "absolute", left: 160, top: 142, width: 120 * show, height: 4, borderRadius: 2, background: ORANGE}}/>
  </AbsoluteFill>;
}
const Title = ({to, f, at, size = 1}: {to: number; f: number; at: number; size?: number}) => {
  const [n, en, zh] = CHAPTERS[to];
  const p = out(lin(f, at, at + 16));
  return <div style={{display: "flex", flexDirection: "column", alignItems: "center", opacity: p, transform: `translateY(${24 * (1 - p)}px)`}}>
    <span style={{fontSize: 30 * size, fontWeight: 900, color: ORANGE, letterSpacing: 6}}>{n}</span>
    <span style={{fontSize: 64 * size, fontWeight: 900, letterSpacing: 4, lineHeight: 1.1}}>{en}</span>
    <span lang="zh-Hant" style={{fontSize: 40 * size, fontWeight: 700, color: "#6c645b", marginTop: 6}}>{zh}</span>
  </div>;
};

// 1 · picker wheel (picker-carousel-feature-cycle)
const ROW = 118;
function WheelMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const c = (to - 1) + brake(lin(f, 16, 54));
  const show = out(lin(f, 0, 18)), big = out(lin(f, 22, 50));
  return <MenuFrame f={f}>
    <div style={{position: "absolute", right: 120, top: 190, fontSize: 470, fontWeight: 900, lineHeight: 1, color: ORANGE, letterSpacing: -20,
      opacity: .12 * big, transform: `translateY(${60 * (1 - big)}px)`}}>{CHAPTERS[to][0]}</div>
    <div style={{position: "absolute", left: 270, top: 520 - ROW / 2, width: 1060, height: ROW, borderRadius: 26,
      background: "rgba(255,255,255,.92)", border: `2px solid rgba(229,135,72,${(.25 + .5 * lin(f, 50, 58)).toFixed(2)})`,
      boxShadow: "0 22px 50px rgba(33,28,25,.12)", opacity: show}}/>
    <div style={{position: "absolute", inset: 0, perspective: 1400, opacity: show}}>
      {CHAPTERS.map(([n, en, zh], i) => {
        const pos = i - c, d = Math.abs(pos);
        if (d > 3.2) return null;
        const on = d < .5;
        return <div key={n} style={{position: "absolute", left: 310, top: 520 - ROW / 2, height: ROW, display: "flex", alignItems: "center", gap: 30,
          transform: `translateY(${pos * ROW * .92}px) rotateX(${-pos * 16}deg) scale(${1 - .1 * Math.min(d, 3)})`, transformOrigin: "0 50%",
          opacity: Math.max(.1, 1 - .32 * d)}}>
          <span style={{fontSize: 46, fontWeight: 900, width: 76, color: on ? ORANGE : MUTED}}>{n}</span>
          <span style={{fontSize: 48, fontWeight: 850, letterSpacing: 3, color: on ? INK : MUTED}}>{en}</span>
          <span lang="zh-Hant" style={{fontSize: 36, fontWeight: 700, color: on ? "#6c645b" : MUTED}}>{zh}</span>
        </div>;
      })}
    </div>
  </MenuFrame>;
}

// 2 · clock dial with sweeping arc and scatter (countdown-arc-scatter)
function DialMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const cx = 960, cy = 430, R = 260;
  const ang = (i: number) => -90 + i * 60;
  const sweep = brake(lin(f, 16, 52));
  const a = ang(to - 1) + 60 * sweep;
  const rad = (d: number) => d * Math.PI / 180;
  const show = out(lin(f, 0, 20));
  const arcStart = ang(to - 1), arcEnd = a;
  const pt = (d: number, r: number) => [cx + r * Math.cos(rad(d)), cy + r * Math.sin(rad(d))];
  const [ax, ay] = pt(arcStart, R + 36), [bx, by] = pt(arcEnd, R + 36);
  const burst = lin(f, 50, 72);
  return <MenuFrame f={f}>
    <svg width={1920} height={1080} style={{position: "absolute", inset: 0, opacity: show}}>
      <circle cx={cx} cy={cy} r={R} fill="rgba(255,255,255,.7)" stroke="rgba(33,28,25,.08)" strokeWidth={2}/>
      <circle cx={cx} cy={cy} r={R + 36} fill="none" stroke="rgba(33,28,25,.07)" strokeWidth={10}/>
      {/* arc already travelled (previous chapters) */}
      <path d={`M${pt(-90, R + 36).join(" ")} A${R + 36} ${R + 36} 0 ${arcStart - -90 > 180 ? 1 : 0} 1 ${ax} ${ay}`} fill="none" stroke="rgba(229,135,72,.35)" strokeWidth={10} strokeLinecap="round"/>
      {sweep > 0 && <path d={`M${ax} ${ay} A${R + 36} ${R + 36} 0 0 1 ${bx} ${by}`} fill="none" stroke={ORANGE} strokeWidth={10} strokeLinecap="round"/>}
      {CHAPTERS.map(([n], i) => {
        const [x, y] = pt(ang(i), R - 40), on = i === to && sweep > .95;
        return <g key={n}>
          <line x1={pt(ang(i), R - 8)[0]} y1={pt(ang(i), R - 8)[1]} x2={pt(ang(i), R + 8)[0]} y2={pt(ang(i), R + 8)[1]} stroke={i <= to ? ORANGE : "rgba(33,28,25,.25)"} strokeWidth={4}/>
          <text x={x} y={y + 12} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={on ? 38 : 30} fill={on ? ORANGE : MUTED}>{n}</text>
        </g>;
      })}
      <line x1={cx} y1={cy} x2={pt(a, R - 80)[0]} y2={pt(a, R - 80)[1]} stroke={INK} strokeWidth={6} strokeLinecap="round"/>
      <circle cx={cx} cy={cy} r={12} fill={ORANGE}/>
      {Array.from({length: 14}, (_, i) => {
        if (burst <= 0 || burst >= 1) return null;
        const d = ang(to) + (i - 7) * 7, r = R + 36 + 160 * out(burst) * (.6 + (i % 4) * .15);
        const [x, y] = pt(d, r);
        return <circle key={i} cx={x} cy={y} r={7 * (1 - burst)} fill={ORANGE}/>;
      })}
    </svg>
    <div style={{position: "absolute", left: 0, right: 0, top: 772}}><Title to={to} f={f} at={46} size={.8}/></div>
  </MenuFrame>;
}

// 3 · depth layers: the camera travels forward through the chapter cards (depth-layer-moves)
function DepthMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const c = (to - 1) + brake(lin(f, 14, 56));
  const show = out(lin(f, 0, 18));
  return <MenuFrame f={f}>
    <div style={{position: "absolute", inset: 0, perspective: 1100, perspectiveOrigin: "50% 42%", opacity: show}}>
      {CHAPTERS.map(([n, en, zh], i) => {
        const z = (c - i) * 620;
        if (z > 520 || z < -3200) return null;
        const on = Math.abs(i - to) < .01 && lin(f, 50, 58) > 0;
        const fade = z > 0 ? 1 - z / 520 : Math.max(.15, 1 + z / 3200);
        return <div key={n} style={{position: "absolute", left: 960 - 420, top: 470 - 95, width: 840, height: 190, borderRadius: 30,
          background: "linear-gradient(180deg,#fff,#f8f2ec)", border: `2px solid ${on ? ORANGE : "rgba(33,28,25,.08)"}`,
          boxShadow: `0 30px 70px rgba(33,28,25,${on ? .18 : .1})`, display: "flex", alignItems: "center", gap: 34, padding: "0 50px",
          transform: `translate3d(${230 * (i - c)}px, ${-150 * (i - c)}px, ${z}px)`, opacity: fade}}>
          <span style={{fontSize: 70, fontWeight: 900, color: ORANGE}}>{n}</span>
          <div style={{display: "flex", flexDirection: "column"}}>
            <span style={{fontSize: 50, fontWeight: 900, letterSpacing: 3}}>{en}</span>
            <span lang="zh-Hant" style={{fontSize: 34, fontWeight: 700, color: "#6c645b"}}>{zh}</span>
          </div>
        </div>;
      }).reverse()}
    </div>
  </MenuFrame>;
}

// 4 · progress rail: a dot travels the chapter timeline and the rail fills behind it
function RailMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const x0 = 260, x1 = 1660, y = 560;
  const nx = (i: number) => x0 + (x1 - x0) * i / 5;
  const pos = (to - 1) + brake(lin(f, 16, 52));
  const show = out(lin(f, 0, 18));
  const pulse = lin(f, 50, 70);
  return <MenuFrame f={f}>
    <svg width={1920} height={1080} style={{position: "absolute", inset: 0, opacity: show}}>
      <line x1={x0} y1={y} x2={x1} y2={y} stroke="rgba(33,28,25,.12)" strokeWidth={8} strokeLinecap="round"/>
      <line x1={x0} y1={y} x2={x0 + (x1 - x0) * pos / 5} y2={y} stroke={ORANGE} strokeWidth={8} strokeLinecap="round"/>
      {pulse > 0 && pulse < 1 && <circle cx={nx(to)} cy={y} r={20 + 50 * pulse} fill="none" stroke={ORANGE} strokeWidth={3} opacity={1 - pulse}/>}
      {CHAPTERS.map(([n, en, zh], i) => {
        const done = pos >= i - .02, on = Math.abs(pos - i) < .04;
        return <g key={n}>
          <circle cx={nx(i)} cy={y} r={on ? 20 : 13} fill={done ? ORANGE : "#fff"} stroke={done ? ORANGE : "rgba(33,28,25,.25)"} strokeWidth={4}/>
          <text x={nx(i)} y={y - 46} textAnchor="middle" fontFamily={FONT} fontWeight={900} fontSize={on ? 40 : 28} fill={on ? ORANGE : MUTED}>{n}</text>
          <text x={nx(i)} y={y + 66} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={on ? 26 : 20} letterSpacing={2} fill={on ? INK : MUTED}>{en}</text>
          <text x={nx(i)} y={y + 100} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={on ? 26 : 20} fill={on ? "#6c645b" : MUTED}>{zh}</text>
        </g>;
      })}
      <circle cx={x0 + (x1 - x0) * pos / 5} cy={y} r={9} fill="#fff"/>
    </svg>
    <div style={{position: "absolute", left: 0, right: 0, top: 250}}><Title to={to} f={f} at={44}/></div>
  </MenuFrame>;
}

// 5 · split-flap: the chapter number flips over like a departure board
function FlapDigit({from, to, p}: {from: string; to: string; p: number}) {
  const w = 230, h = 320;
  const half = (txt: string, top: boolean): CSSProperties => ({position: "absolute", left: 0, width: w, height: h / 2, overflow: "hidden",
    top: top ? 0 : h / 2, background: top ? "linear-gradient(180deg,#2b2420,#231d1a)" : "linear-gradient(180deg,#201b18,#2a231f)",
    borderRadius: top ? "22px 22px 4px 4px" : "4px 4px 22px 22px"});
  const glyph = (txt: string, top: boolean) => <div style={{position: "absolute", left: 0, width: w, height: h, top: top ? 0 : -h / 2,
    display: "grid", placeItems: "center", fontSize: 250, fontWeight: 900, color: "#fbefe4", lineHeight: 1}}>{txt}</div>;
  const a = p < .5 ? -180 * p : 0, b = p >= .5 ? 180 * (1 - p) : 90;
  return <div style={{position: "relative", width: w, height: h, perspective: 900}}>
    <div style={half(to, true)}>{glyph(to, true)}</div>
    <div style={half(from, false)}>{glyph(p >= .5 ? to : from, false)}</div>
    {p < .5 && <div style={{...half(from, true), transformOrigin: "50% 100%", transform: `rotateX(${a}deg)`, filter: `brightness(${1 - p})`}}>{glyph(from, true)}</div>}
    {p >= .5 && p < 1 && <div style={{...half(to, false), transformOrigin: "50% 0%", transform: `rotateX(${b}deg)`, filter: `brightness(${.6 + .4 * p})`}}>{glyph(to, false)}</div>}
    <div style={{position: "absolute", left: 0, right: 0, top: h / 2 - 2, height: 4, background: "#120f0d"}}/>
  </div>;
}
function FlapMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const [n] = CHAPTERS[to], [pn] = CHAPTERS[to - 1];
  const show = out(lin(f, 0, 18));
  return <MenuFrame f={f}>
    <div style={{position: "absolute", left: 0, right: 0, top: 200, display: "flex", justifyContent: "center", gap: 22, opacity: show,
      transform: `scale(${.94 + .06 * show})`}}>
      {[0, 1].map(k => <FlapDigit key={k} from={pn[k]} to={n[k]} p={inOut(lin(f, 18 + k * 8, 40 + k * 8))}/>)}
    </div>
    <div style={{position: "absolute", left: 0, right: 0, top: 580}}><Title to={to} f={f} at={48}/></div>
    <div style={{position: "absolute", left: 0, right: 0, top: 830, display: "flex", justifyContent: "center", gap: 12, opacity: show}}>
      {CHAPTERS.map(([cn], i) => <div key={cn} style={{width: i === to ? 46 : 12, height: 12, borderRadius: 6,
        background: i < to || (i === to && f > 48) ? ORANGE : "rgba(33,28,25,.18)"}}/>)}
    </div>
  </MenuFrame>;
}
const MENUS: Record<string, (p: {to: number}) => React.JSX.Element> = {wheel: WheelMenu, dial: DialMenu, depth: DepthMenu, rail: RailMenu, flap: FlapMenu};

// ---- joins ------------------------------------------------------------------------------------
function cubeFace(e: number, face: 0 | 1): CSSProperties {
  const a = 90 * e - (face ? 90 : 0);
  const shrink = 1 - .3 * Math.sin(Math.PI * e);
  return {transform: `perspective(2600px) scale(${shrink}) translateZ(-960px) rotateY(${-a}deg) translateZ(960px)`,
    backfaceVisibility: "hidden", filter: `brightness(${face ? .72 + .28 * e : 1 - .28 * e})`,
    borderRadius: 26 * Math.sin(Math.PI * e), overflow: "hidden", boxShadow: `0 50px 110px rgba(33,28,25,${(.3 * Math.sin(Math.PI * e)).toFixed(3)})`};
}
function card3d(t: number, side: 1 | -1): CSSProperties {
  const s = Math.min(1, t * 1.6);
  return {transform: `perspective(2400px) translateX(${side * 62 * t}%) rotateY(${-side * 30 * t}deg) scale(${1 - .3 * s})`,
    borderRadius: 30 * s, overflow: "hidden", boxShadow: `0 40px 90px rgba(33,28,25,${(.28 * s).toFixed(3)})`};
}
function exitStyle(j: Join, f: number): CSSProperties {
  const p = lin(f, 0, j.length), e = inOut(p);
  switch (j.kind) {
    case "recede": return {transform: `perspective(2200px) translateY(${-26 * e}px) rotateX(${9 * e}deg) scale(${1 - .28 * e})`,
      borderRadius: 28 * e, overflow: "hidden", boxShadow: `0 40px 90px rgba(33,28,25,${(.25 * e).toFixed(3)})`, filter: `blur(${(3 * e).toFixed(2)}px)`};
    case "gradient": return {transform: `scale(${1 - .04 * e})`, filter: `brightness(${1 - .1 * e})`};
    case "flip": return p < .55 ? {transform: `perspective(2200px) rotateY(${-90 * inOut(Math.min(1, p / .55))}deg) scale(${1 - .14 * inOut(Math.min(1, p / .55))})`} : {opacity: 0};
    case "crane": return {transform: `scale(${1 + .1 * e}) translateY(${-80 * e}px)`, filter: `blur(${(8 * e).toFixed(2)}px)`, opacity: 1 - lin(p, .35, .8)};
    case "card3d": return card3d(e, -1);
    case "cube": return cubeFace(e, 0);
    case "match": return {};
  }
}
function enterStyle(j: Join, f: number): CSSProperties {
  const p = lin(f, 0, j.length), e = inOut(p);
  switch (j.kind) {
    case "recede": return {opacity: lin(p, 0, .75), transform: `scale(${1.04 - .04 * out(p)})`};
    case "gradient": {
      const x = -25 + 150 * e;
      const m = `linear-gradient(100deg, #000 ${x - 18}%, transparent ${x + 18}%)`;
      return p >= 1 ? {} : {maskImage: m, WebkitMaskImage: m};
    }
    case "flip": {
      if (p < .45) return {opacity: 0};
      const q = inOut((p - .45) / .55);
      return {transform: `perspective(2200px) rotateY(${90 * (1 - q)}deg) scale(${.86 + .14 * q})`};
    }
    case "crane": {
      const k = out(p);
      return {transformOrigin: "50% 100%", transform: `perspective(1800px) translateY(${200 * (1 - k)}px) rotateX(${32 * (1 - k)}deg) scale(${.82 + .18 * k})`,
        opacity: lin(p, 0, .45)};
    }
    case "card3d": return card3d(1 - e, 1);
    case "cube": return cubeFace(e, 1);
    case "match": return {opacity: p};
  }
}
// Warm gradient band that leads the gradient wipe; light sheen across the finale match cut.
function JoinOverlay({j, f}: {j: Join; f: number}) {
  const p = lin(f, 0, j.length);
  if (j.kind === "gradient") {
    const x = -25 + 150 * inOut(p);
    return <AbsoluteFill style={{pointerEvents: "none", opacity: Math.sin(Math.PI * p),
      background: `linear-gradient(100deg, transparent ${x - 22}%, rgba(247,190,150,.55) ${x}%, transparent ${x + 22}%)`}}/>;
  }
  if (j.kind === "match") {
    const x = interpolate(inOut(lin(f, -10, 26)), [0, 1], [-40, 140]);
    return <AbsoluteFill style={{pointerEvents: "none", opacity: Math.sin(Math.PI * lin(f, -10, 26)),
      background: `linear-gradient(105deg, transparent ${x - 22}%, rgba(255,232,212,.75) ${x}%, transparent ${x + 22}%)`}}/>;
  }
  return null;
}

// ---- subtitles ---------------------------------------------------------------------------------
// Lines whose every phrase is a key point get one colour per phrase.
const MULTI: Record<string, [string, string][]> = {
  "高效派遣、直觀視覺化與智慧調度": [["高效派遣", "#ffa260"], ["直觀視覺化", "#7ed6c0"], ["智慧調度", "#aab9ff"]],
};
function KineticCaption({cap, f}: {cap: Cap; f: number}) {
  const local = f - cap.from;
  const exit = lin(f, cap.to - 7, cap.to);
  const chars = [...cap.text];
  const big = !!cap.big;
  // [start, end, colour] ranges to highlight
  const k = KEYWORDS.filter(w => cap.text.includes(w)).sort((a, b) => b.length - a.length)[0];
  const marks: [number, number, string][] = MULTI[cap.text]
    ? MULTI[cap.text].map(([w, c]) => [cap.text.indexOf(w), cap.text.indexOf(w) + w.length, c])
    : k ? [[cap.text.indexOf(k), cap.text.indexOf(k) + k.length, big ? ORANGE : "#ffa260"]] : [];
  const colourAt = (i: number) => marks.find(([a, b]) => i >= a && i < b)?.[2];
  const stagger = Math.min(1, 16 / chars.length);
  const glyphs = chars.map((ch, i) => {
    const c = out(lin(local, i * stagger, i * stagger + 9));
    const col = colourAt(i);
    return <span key={i} style={{display: "inline-block", opacity: c, transform: `translateY(${(big ? 34 : 20) * (1 - c)}px)`,
      filter: `blur(${(5 * (1 - c)).toFixed(2)}px)`, color: col, fontWeight: col ? 900 : undefined, whiteSpace: "pre"}}>{ch}</span>;
  });
  const body = <span style={{position: "relative", display: "inline-block"}}>
    {marks.map(([a, b, col], m) => {
      const at = b * stagger + 4 + m * 3;
      return <span key={m} style={{position: "absolute", bottom: big ? 2 : -4, height: big ? 14 : 5, borderRadius: 4,
        background: big && marks.length === 1 ? ORANGE : col, opacity: big ? .28 : .9,
        left: `${(a / chars.length) * 100}%`, width: `${((b - a) / chars.length) * 100}%`,
        transform: `scaleX(${out(lin(local, at, at + 10))})`, transformOrigin: "0 50%"}}/>;
    })}
    <span style={{position: "relative"}}>{glyphs}</span>
  </span>;
  const pop = out(lin(local, 0, 8));
  if (big) {
    return <div lang="zh-Hant" style={{position: "absolute", left: 0, right: 0, bottom: 96, textAlign: "center", fontFamily: FONT,
      fontSize: 74, fontWeight: 800, letterSpacing: 6, color: INK, opacity: 1 - exit, transform: `translateY(${-10 * exit}px)`}}>{body}</div>;
  }
  return <div style={{position: "absolute", left: 0, right: 0, bottom: 44, display: "flex", justifyContent: "center",
    opacity: 1 - exit, transform: `translateY(${-10 * exit}px)`}}>
    <div lang="zh-Hant" style={{padding: "13px 32px 15px", borderRadius: 18,
      background: "linear-gradient(180deg, rgba(38,32,28,.94), rgba(25,21,18,.94))", border: "1px solid rgba(255,255,255,.08)",
      boxShadow: "0 18px 40px rgba(20,16,14,.28)", color: "white", fontFamily: FONT, fontSize: 40, fontWeight: 700, letterSpacing: 2,
      transform: `scale(${.94 + .06 * pop})`, opacity: lin(local, 0, 5)}}>{body}</div>
  </div>;
}

// ---- master ------------------------------------------------------------------------------------
function useMasterFont() {
  const [handle] = useState(() => delayRender("Load MediSync subtitle font (V2)"));
  useState(() => {
    const face = new FontFace("MediSync Sans", `url(${staticFile("fonts/NotoSansTC-VF.ttf")})`, {weight: "100 900"});
    face.load().then(loaded => {document.fonts.add(loaded); continueRender(handle);})
      .catch(() => continueRender(handle)); // fall back to the system CJK font rather than fail the render
    return null;
  });
}

const sfxSrc = (name: string) => staticFile(`master-audio-v2/${name}.wav`);
const ALL_SFX = [
  ...BLOCKS.flatMap((b, i) => b.sfx.map(([f, name, v]) => ({at: STARTS[i] + toLocal(SPECS[i], f), name, volume: v ?? .6}))),
  ...JOINS.flatMap((j, i) => JOIN_SFX[j.kind].map(([f, name, v]) => ({at: STARTS[i + 1] + f, name, volume: v ?? .6}))),
].filter(c => c.at >= 0 && c.at < MASTER_CUT_FRAMES).sort((a, b) => a.at - b.at);
const CAPTIONS = BLOCKS.flatMap((b, i) => {
  const head = i > 0 ? Math.round(JOINS[i - 1].length * .6) : 0;
  const tail = LENGTHS[i] - (JOINS[i] ? Math.round(JOINS[i].length * .5) : 0);
  return b.captions.map(c => ({...c, text: c.text.replace(/[。.]$/, ""), from: Math.max(toLocal(SPECS[i], c.from), head) + STARTS[i],
    to: Math.min(toLocal(SPECS[i], c.to), tail) + STARTS[i]})).filter(c => c.to - c.from > 8);
});

export const MediSyncMasterCutV2 = () => {
  useMasterFont();
  const f = useCurrentFrame();
  // Newest caption wins where two blocks overlap inside a join.
  const active = CAPTIONS.filter(c => f >= c.from && f < c.to).sort((a, b) => b.from - a.from)[0];
  return <MasterCutContext.Provider value>
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 45%, #fbf6f0, ${PAPER} 75%)`, overflow: "hidden"}}>
      {BLOCKS.map((b, i) => <Sequence key={i} from={STARTS[i]} durationInFrames={LENGTHS[i]} premountFor={60} name={`${SPECS[i].id} ${i}`}>
        <BlockFrame spec={SPECS[i]} length={LENGTHS[i]} jin={JOINS[i - 1]} jout={JOINS[i]}>{b.render()}</BlockFrame>
      </Sequence>)}
      {JOINS.map((j, i) => (j.kind === "gradient" || j.kind === "match") &&
        <Sequence key={`j${i}`} from={STARTS[i + 1] - 12} durationInFrames={j.length + 40} layout="none" name={`Join ${j.kind}`}>
          <Local render={lf => <JoinOverlay j={j} f={lf - 12}/>}/>
        </Sequence>)}
      <AbsoluteFill style={{zIndex: 100, pointerEvents: "none"}}>
        {active && <KineticCaption key={`${active.from}-${active.text}`} cap={active} f={f}/>}
      </AbsoluteFill>
      <Audio src={sfxSrc("music")} volume={.5}/>
      {ALL_SFX.map((c, i) => <Sequence key={`s${i}`} from={c.at} durationInFrames={150} layout="none">
        <Audio src={sfxSrc(c.name)} volume={c.volume}/>
      </Sequence>)}
    </AbsoluteFill>
  </MasterCutContext.Provider>;
};

function Local({render}: {render: (f: number) => ReactNode}) {
  return <>{render(useCurrentFrame())}</>;
}
function BlockFrame({spec, length, jin, jout, children}: {spec: Spec; length: number; jin?: Join; jout?: Join; children: ReactNode}) {
  const f = useCurrentFrame();
  let style: CSSProperties = {};
  if (jin && f < jin.length) style = enterStyle(jin, f);
  else if (jout && f >= length - jout.length) style = exitStyle(jout, f - (length - jout.length));
  const content = spec.slow || spec.tail ? <Freeze frame={toSource(spec, f)}>{children}</Freeze> : children;
  return <AbsoluteFill style={{transformOrigin: "50% 50%", isolation: "isolate", zIndex: 1, ...style}}>{content}</AbsoluteFill>;
}
