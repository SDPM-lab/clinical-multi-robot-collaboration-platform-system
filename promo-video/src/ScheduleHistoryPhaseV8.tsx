import { useMasterCut } from "./master/MasterCut";
import { useLayoutEffect, useRef, useState } from "react";
import {
  AbsoluteFill, Audio, Easing, IFrame, Img, Sequence, cancelRender, continueRender,
  delayRender, interpolate, staticFile, useCurrentFrame,
} from "remotion";
import timing from "../adapters/schedule-history-v8/timing.json";
import "./schedule-history-v1.css";
import "./schedule-history-v3.css";
import "./schedule-history-v4.css";
import "./schedule-history-v6.css";

type FilmWindow = Window & {
  scheduleHistoryFilm?: {
    ready: () => boolean;
    renderFrame: (frame: number) => void;
  };
};

export const scheduleHistoryCaptions = [
  [24, 65, "不只即時掌握任務，"],
  [65, 121, "更能回顧每一次執行成果。"],
  [139, 192, "從整體統計到歷史紀錄，"],
  [192, 240, "每筆任務都清楚呈現。"],
  [258, 335, "選取紀錄，即可查看任務詳情、"],
  [335, 388, "路線資訊與完整執行歷程。"],
] as const;
const step = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], {
    easing: Easing.bezier(.33, 0, .23, 1),
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

const ScheduleHistoryIframe = ({frame, version, fastReveal = false, stagedDetails = false, twinkleRouteNodes = false}: {frame: number; version: 8 | 9; fastReveal?: boolean; stagedDetails?: boolean; twinkleRouteNodes?: boolean}) => {
  const iframe = useRef<HTMLIFrameElement>(null);
  const initialized = useRef(false);
  const [handle] = useState(() => delayRender("Loading Vue history and MediSync navigation graph"));

  useLayoutEffect(() => {
    let request: number;
    const begin = performance.now();
    const paint = () => {
      try {
        const api = (iframe.current?.contentWindow as FilmWindow | null)?.scheduleHistoryFilm;
        if (api && (initialized.current || api.ready())) {
          const panelFrame = stagedDetails && frame >= 225
            ? interpolate(frame, [225, 245, 265, 396], [225, 278, 297, 396], {extrapolateRight: "clamp"})
            : frame;
          api.renderFrame(panelFrame);
          if (stagedDetails) {
            const doc = iframe.current?.contentDocument;
            const route = doc?.querySelector<HTMLElement>(".history-detail");
            const line = route?.querySelector<SVGPolylineElement>(".estimate-route");
            if (line) {
              const draw = step(frame, 285, 360);
              line.style.strokeDasharray = "1 1";
              line.style.strokeDashoffset = String(1 - draw);
            }
            route?.querySelectorAll<HTMLElement>(".task-route-steps li").forEach((row, i, rows) => {
              const at = 338 + i * 32 / Math.max(1, rows.length - 1);
              const reveal = step(frame, at, at + 12);
              row.style.opacity = String(reveal);
              row.style.transform = `translateX(${14 * (1 - reveal)}px)`;
            });
          }
          if (!initialized.current) {
            initialized.current = true;
            continueRender(handle);
          }
        } else if (performance.now() - begin < 10000) {
          request = requestAnimationFrame(paint);
        } else {
          cancelRender(new Error("Schedule History did not load its weekly fixtures or Map route"));
        }
        if (twinkleRouteNodes) {
          const dots = iframe.current?.contentDocument?.querySelectorAll<SVGCircleElement>(
            ".history-detail .route-map .location-node circle:not(.station-hit):not(.station-halo), .history-detail .route-map .compact-endpoint circle",
          );
          const rightToLeft = Array.from(dots ?? [])
            .map(dot => ({dot, left: dot.getBoundingClientRect().left}))
            .sort((a, b) => b.left - a.left);
          rightToLeft.forEach(({dot}, index) => {
            const age = frame - 292 - index * 0.55;
            const phase = ((age % 34) + 34) % 34;
            const pulse = age < 0 || phase > 12 ? 0 : Math.sin(Math.PI * phase / 12);
            dot.style.opacity = String(0.68 + 0.32 * pulse);
            dot.style.filter = pulse > 0.02
              ? `drop-shadow(0 0 ${7 * pulse}px rgba(255,182,133,${0.8 * pulse}))`
              : "none";
            dot.style.transformBox = "fill-box";
            dot.style.transformOrigin = "center";
            dot.style.transform = `scale(${1 + 0.38 * pulse})`;
          });
        }
      } catch (error) {
        cancelRender(error);
      }
    };
    paint();
    return () => cancelAnimationFrame(request);
  }, [frame, handle, stagedDetails, twinkleRouteNodes]);

  return <IFrame
    ref={iframe}
    src={`${staticFile(`schedule-history-phase-v${version}/index.html`)}${fastReveal ? "?fast=1" : ""}`}
    title="MediSync Schedule History"
    style={{width: "100%", height: "100%", border: 0}}
  />;
};

const ScheduleHistoryFilm = ({version, fastReveal = false, stagedDetails = false, twinkleRouteNodes = false}: {version: 8 | 9; fastReveal?: boolean; stagedDetails?: boolean; twinkleRouteNodes?: boolean}) => {
  const frame = useCurrentFrame();
  const title = step(frame, 5, 25) * (1 - step(frame, 88, 104));
  const master = useMasterCut();
  const caption = master ? undefined : scheduleHistoryCaptions.find(([from, to]) => frame >= from && frame < to);
  const sound = (name: string) => staticFile(`schedule-history-phase-v7/${name}.wav`);
  return <AbsoluteFill className="sh-film sh-v3 sh-v4 sh-v6" durationInFrames={414}>
    <ScheduleHistoryIframe frame={frame} version={version} fastReveal={fastReveal} stagedDetails={stagedDetails} twinkleRouteNodes={twinkleRouteNodes}/>
    {frame < 105 && <Img className="sh4-stage-brand"
      src={staticFile("schedule-history-phase-v6/medisync-wordmark.png")}
      style={{opacity: 1 - step(frame, 95, 105)}} alt="MediSync"/>}
    {frame < 104 && <div className="sh3-title sh4-title" style={{opacity: title}}>
      <strong style={{clipPath: `inset(0 ${(1 - step(frame, 7, 24)) * 100}% 0 0)`}}>EVERY TASK. EVERY DETAIL.</strong>
      <span className="sh6-support" style={{opacity: step(frame, 14, 25)}}>A complete record of every operation.</span>
      <span className="sh6-secondary" style={{opacity: step(frame, 20, 33)}}>Review task outcomes, execution history, and operational details — all in one place.</span>
    </div>}
    {caption && <div className="sh-caption" lang="zh-Hant">{caption[2]}</div>}
    {!master && <Sequence from={21} layout="none"><Audio src={staticFile("schedule-history-phase-v4/voice.mp3")}/></Sequence>}
    {!master && timing.cardCues.map((cue, index) => <Sequence key={cue} from={cue + timing.cardTravel} layout="none">
      <Audio src={sound(`card-${index}`)}/>
    </Sequence>)}
    {!master && timing.rowCues.slice(0, 6).map(cue => <Sequence key={cue} from={cue + timing.rowTravel} layout="none">
      <Audio src={sound("row")}/>
    </Sequence>)}
    {!master && <Sequence from={timing.select} layout="none"><Audio src={sound("click")}/></Sequence>}
  </AbsoluteFill>;
};

export const ScheduleHistoryPhaseV8 = () => <ScheduleHistoryFilm version={8}/>;
export const ScheduleHistoryPhaseV9 = ({fastReveal = false, stagedDetails = false, twinkleRouteNodes = false}: {fastReveal?: boolean; stagedDetails?: boolean; twinkleRouteNodes?: boolean} = {}) => <ScheduleHistoryFilm version={9} fastReveal={fastReveal} stagedDetails={stagedDetails} twinkleRouteNodes={twinkleRouteNodes}/>;
