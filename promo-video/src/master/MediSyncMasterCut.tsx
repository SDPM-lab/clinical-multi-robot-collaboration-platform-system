import {useState, type CSSProperties, type ReactNode} from "react";
import {AbsoluteFill, Audio, Easing, Freeze, Sequence, continueRender, delayRender, interpolate, staticFile, useCurrentFrame} from "remotion";
import {MasterCutContext} from "./MasterCut";
import timeline from "./timeline.json";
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

// MediSync master cut. Every chapter is introduced by a "Contents · 目錄" picker wheel that rolls to the
// next section; the previous page recedes into depth, and each menu hands over to its page with a
// different move (gradient wipe, 3D flip, crane tilt, 3D card, cube). Block lengths, PPO reading holds
// and joins live in timeline.json, shared with scripts/master-audio.py (music bed + UI sound effects).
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

type Spec = {id: string; duration: number; trim?: number; to?: number; holds?: number[][]};
const SPECS = timeline.blocks as Spec[];
const JOINS = timeline.joins as Join[];

// Reading holds: source frame `at` is held for `extra` frames. Master-local → source frame, and the reverse.
const holdsOf = (s: Spec) => (s.holds ?? []).map(([at, extra]) => ({at, extra}));
function toSource(s: Spec, g: number) {
  let shift = 0;
  for (const {at, extra} of holdsOf(s)) {
    if (g < at + shift) break;
    if (g < at + shift + extra) return at;
    shift += extra;
  }
  return g - shift;
}
const toLocal = (s: Spec, f: number) => f + holdsOf(s).filter(h => h.at < f).reduce((a, h) => a + h.extra, 0);
const LENGTHS = SPECS.map(s => s.duration + holdsOf(s).reduce((a, h) => a + h.extra, 0));
const STARTS = LENGTHS.reduce<number[]>((acc, _, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + LENGTHS[i - 1] - JOINS[i - 1].length);
  return acc;
}, []);
export const MASTER_CUT_FRAMES = STARTS[STARTS.length - 1] + LENGTHS[LENGTHS.length - 1];

const keystrokes = [  // Robot Status V3 typewriter keystrokes (same constants as its title)
  ...Array.from({length: 11}, (_, k) => 3 + k * 1.3), ...Array.from({length: 6}, (_, k) => 24 + k),
  ...Array.from({length: 6}, (_, k) => 30 + k * 1.4), ...Array.from({length: 12}, (_, k) => 40 + k * 1.1),
].map(Math.round);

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
    case "robot": return {render: () => <RobotStatusPhaseAuthenticUIV3/>,
      captions: robotStatusV3Captions.map(c => ({from: c.start, to: c.end, text: c.text})),
      sfx: [...keystrokes.map((f, i): Cue => [f, "type", i % 3 ? .5 : .62]), [40, "scroll", .7],
        [57, "check", .6], [69, "check", .6], [81, "check", .6],
        ...Array.from({length: 7}, (_, k): Cue => [Math.round(56 + (k + 1) * 44 / 7), `tick${k + 1}`, .45]),
        [106, "click", .8], [118, "zoom", .55], [142, "pop", .4], [152, "pop", .35]]};
    case "history": return {render: () => <ScheduleHistoryPhaseV9/>,
      captions: scheduleHistoryCaptions.map(([from, to, text]) => ({from, to, text})),
      sfx: [...historyTiming.cardCues.map((c, i): Cue => [c + historyTiming.cardTravel, `tick${i + 1}`, .35]),
        ...historyTiming.rowCues.slice(0, 6).map((c): Cue => [c + historyTiming.rowTravel, "type", .35]),
        [historyTiming.select, "click", .8]]};
    case "finale": return {render: () => <MediSyncEcosystemFinaleV8/>,
      // "MediSync。" is already on screen as the brand lock-up, so it gets no subtitle.
      captions: finaleV8Captions.filter(([, , t]) => t !== "MediSync。").map(([from, to, text]) => ({from, to, text, big: text.includes("專心照護")})),
      sfx: [[2, "push", .35], [timeline.finaleLock - 2, "chime", .7], [171, "shimmer", .45]]};
    case "toc": {
      const to = spec.to ?? 1;
      return {render: () => <ContentsMenu to={to}/>, captions: [{from: 6, to: spec.duration - 4, text: ANNOUNCE[to]}],
        sfx: [[4, "swipe", .32], [16, `tick${Math.min(7, to + 1)}`, .45], [40, "ping", .45]]};
    }
  }
  throw new Error(`Unknown block ${spec.id}`);
}
const BLOCKS = SPECS.map(blockFor);
const JOIN_SFX: Record<JoinKind, Cue[]> = {
  recede: [[0, "zoom", .3]], gradient: [[0, "push", .55]], flip: [[2, "cube", .55]], crane: [[0, "zoom", .5], [20, "pop", .35]],
  card3d: [[0, "swipe", .55]], cube: [[0, "cube", .6]], match: [[-6, "shimmer", .5]],
};

// ---- contents menu (picker-carousel-feature-cycle) ---------------------------------------------
const ROW = 118;
function ContentsMenu({to}: {to: number}) {
  const f = useCurrentFrame();
  const c = (to - 1) + brake(lin(f, 12, 42));
  const show = out(lin(f, 0, 16));
  const big = out(lin(f, 18, 40));
  return <AbsoluteFill style={{background: `radial-gradient(ellipse at 42% 48%, #fdf9f4, ${PAPER} 78%)`, fontFamily: FONT, color: INK, overflow: "hidden"}}>
    <div style={{position: "absolute", right: 120, top: 150, fontSize: 470, fontWeight: 900, lineHeight: 1, color: ORANGE, letterSpacing: -20,
      opacity: .12 * big, transform: `translateY(${60 * (1 - big)}px)`}}>{CHAPTERS[to][0]}</div>
    <div style={{position: "absolute", left: 300, top: 150, display: "flex", gap: 16, alignItems: "baseline", opacity: show,
      transform: `translateY(${-14 * (1 - show)}px)`}}>
      <span style={{fontSize: 26, fontWeight: 900, letterSpacing: 8}}>CONTENTS</span>
      <span lang="zh-Hant" style={{fontSize: 24, fontWeight: 600, color: MUTED, letterSpacing: 4}}>目錄</span>
    </div>
    <div style={{position: "absolute", left: 300, top: 196, width: 120 * show, height: 4, borderRadius: 2, background: ORANGE}}/>
    {/* fixed selection slot the wheel rolls through */}
    <div style={{position: "absolute", left: 270, top: 520 - ROW / 2, width: 1060, height: ROW, borderRadius: 26,
      background: "rgba(255,255,255,.92)", border: `2px solid rgba(229,135,72,${(.25 + .5 * lin(f, 38, 46)).toFixed(2)})`,
      boxShadow: "0 22px 50px rgba(33,28,25,.12)", opacity: show, transform: `scale(${.96 + .04 * show})`}}/>
    <div style={{position: "absolute", inset: 0, perspective: 1400, opacity: show}}>
      {CHAPTERS.map(([n, en, zh], i) => {
        const pos = i - c, d = Math.abs(pos);
        if (d > 3.2) return null;
        const active = Math.max(0, 1 - d * 1.6);
        return <div key={n} style={{position: "absolute", left: 310, top: 520 - ROW / 2, height: ROW, display: "flex", alignItems: "center", gap: 30,
          transform: `translateY(${pos * ROW * .92}px) rotateX(${-pos * 16}deg) scale(${1 - .1 * Math.min(d, 3)})`, transformOrigin: "0 50%",
          opacity: Math.max(.1, 1 - .32 * d)}}>
          <span style={{fontSize: 46, fontWeight: 900, width: 76, color: active > .5 ? ORANGE : MUTED}}>{n}</span>
          <span style={{fontSize: 48, fontWeight: 850, letterSpacing: 3, color: active > .5 ? INK : MUTED}}>{en}</span>
          <span lang="zh-Hant" style={{fontSize: 36, fontWeight: 700, color: active > .5 ? "#6c645b" : MUTED}}>{zh}</span>
        </div>;
      })}
    </div>
    <div style={{position: "absolute", left: 1250, top: 520 - 20, width: 40, height: 40, borderRadius: 20, background: ORANGE,
      transform: `scale(${out(lin(f, 40, 48))})`, display: "grid", placeItems: "center"}}>
      <svg width="22" height="22" viewBox="0 0 22 22"><path d="M5 11.5 L9.5 16 L17 6.5" fill="none" stroke="white" strokeWidth="3.2" strokeLinecap="round"
        strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - lin(f, 42, 50)}/></svg>
    </div>
  </AbsoluteFill>;
}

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
    case "flip": return p < .5 ? {transform: `perspective(2200px) rotateY(${-90 * inOut(p * 2)}deg) scale(${1 - .12 * inOut(p * 2)})`, backfaceVisibility: "hidden"} : {opacity: 0};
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
    case "flip": return p < .5 ? {opacity: 0} : {transform: `perspective(2200px) rotateY(${90 * (1 - inOut((p - .5) * 2))}deg) scale(${.88 + .12 * inOut((p - .5) * 2)})`, backfaceVisibility: "hidden"};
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
function KineticCaption({cap, f}: {cap: Cap; f: number}) {
  const local = f - cap.from;
  const exit = lin(f, cap.to - 7, cap.to);
  const k = KEYWORDS.filter(w => cap.text.includes(w)).sort((a, b) => b.length - a.length)[0];
  const ks = k ? cap.text.indexOf(k) : -1, ke = ks + (k?.length ?? 0);
  const chars = [...cap.text];
  const stagger = Math.min(1, 16 / chars.length);
  const markerAt = ke * stagger + 4;
  const big = !!cap.big;
  const glyphs = chars.map((ch, i) => {
    const c = out(lin(local, i * stagger, i * stagger + 9));
    const key = i >= ks && i < ke;
    return <span key={i} style={{display: "inline-block", opacity: c, transform: `translateY(${(big ? 34 : 20) * (1 - c)}px)`,
      filter: `blur(${(5 * (1 - c)).toFixed(2)}px)`, color: key ? (big ? ORANGE : "#ffa260") : undefined, fontWeight: key ? 900 : undefined,
      whiteSpace: "pre"}}>{ch}</span>;
  });
  const marker = ks >= 0 ? out(lin(local, markerAt, markerAt + 10)) : 0;
  const body = <span style={{position: "relative", display: "inline-block"}}>
    {ks >= 0 && <span style={{position: "absolute", bottom: big ? 2 : -4, height: big ? 14 : 5, borderRadius: 4, background: ORANGE,
      opacity: big ? .28 : .9, left: `${(ks / chars.length) * 100}%`, width: `${((ke - ks) / chars.length) * 100}%`,
      transform: `scaleX(${marker})`, transformOrigin: "0 50%"}}/>}
    <span style={{position: "relative"}}>{glyphs}</span>
  </span>;
  const pop = out(lin(local, 0, 8));
  if (big) {
    return <div lang="zh-Hant" style={{position: "absolute", left: 0, right: 0, bottom: 118, textAlign: "center", fontFamily: FONT,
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
  const [handle] = useState(() => delayRender("Load MediSync subtitle font"));
  useState(() => {
    const face = new FontFace("MediSync Sans", `url(${staticFile("fonts/NotoSansTC-VF.ttf")})`, {weight: "100 900"});
    face.load().then(loaded => {document.fonts.add(loaded); continueRender(handle);})
      .catch(() => continueRender(handle)); // fall back to the system CJK font rather than fail the render
    return null;
  });
}

const sfxSrc = (name: string) => staticFile(`master-audio/${name}.wav`);
const ALL_SFX = [
  ...BLOCKS.flatMap((b, i) => b.sfx.map(([f, name, v]) => ({at: STARTS[i] + toLocal(SPECS[i], f), name, volume: v ?? .6}))),
  ...JOINS.flatMap((j, i) => JOIN_SFX[j.kind].map(([f, name, v]) => ({at: STARTS[i + 1] + f, name, volume: v ?? .6}))),
].filter(c => c.at >= 0 && c.at < MASTER_CUT_FRAMES).sort((a, b) => a.at - b.at);
const CAPTIONS = BLOCKS.flatMap((b, i) => {
  const head = i > 0 ? Math.round(JOINS[i - 1].length * .6) : 0;
  const tail = LENGTHS[i] - (JOINS[i] ? Math.round(JOINS[i].length * .5) : 0);
  return b.captions.map(c => ({...c, from: Math.max(toLocal(SPECS[i], c.from), head) + STARTS[i],
    to: Math.min(toLocal(SPECS[i], c.to), tail) + STARTS[i]})).filter(c => c.to - c.from > 8);
});

export const MediSyncMasterCut = () => {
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
      {active && <KineticCaption key={`${active.from}-${active.text}`} cap={active} f={f}/>}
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
  const content = spec.holds ? <Freeze frame={toSource(spec, f)}>{children}</Freeze> : children;
  return <AbsoluteFill style={{transformOrigin: "50% 50%", ...style}}>{content}</AbsoluteFill>;
}
