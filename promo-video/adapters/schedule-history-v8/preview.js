import { createApp } from "vue";
import ScheduleHistory from "@/views/ScheduleHistoryView.vue";
import { installVisualTokens } from "@/config/visualTokens.js";
import { i18n, setLocale } from "@/i18n/index.js";
import "@/styles/theme.css";
import "@/app.css";
import "./preview.css";
import timing from "./timing.json";

// The film takes place on the reference date. Keep the parent Remotion clock untouched.
const BrowserDate = window.Date;
const referenceTime = new BrowserDate(2026, 10, 29, 17, 5).valueOf();
window.Date = class extends BrowserDate {
  constructor(...args) { super(...(args.length ? args : [referenceTime])); }
  static now() { return referenceTime; }
};
installVisualTokens(document.documentElement);
setLocale("en");
createApp(ScheduleHistory).use(i18n).mount("#app");

const clamp = value => Math.max(0, Math.min(1, value));
const ease = value => value * value * (3 - 2 * value);
const step = (frame, from, to) => ease(clamp((frame - from) / (to - from)));
const blend = (a, b, amount) => a + (b - a) * amount;
const elements = selector => [...document.querySelectorAll(selector)];
const cursor = document.createElement("div");
cursor.id = "film-cursor";
cursor.innerHTML = '<svg viewBox="0 0 32 38" aria-hidden="true"><path d="M4 3v27l7-7 4 10 5-2-5-10h9Z" fill="#fff" stroke="#2d2d2c" stroke-width="1.7" stroke-linejoin="round"/></svg>';
document.body.append(cursor);
let hasClicked = false;
let settledValues;

function ready() {
  return elements(".history-row").length === 11 &&
    elements(".task-route-steps li").length >= 3 &&
    elements(".map-controls button").length === 3 &&
    !document.querySelector(".map-loading") &&
    (!__SCHEDULE_HISTORY_REVEAL_V9__ || Boolean(document.querySelector(".history-detail .estimate-route[points]"))) &&
    elements(".metric-value").map(node => node.textContent).join(",") === "11,6,1,0,4";
}

function renderFrame(frame) {
  const page = document.querySelector(".schedule-history-page");
  const cards = elements(".history-metric");
  const values = elements(".metric-value");
  settledValues ??= values.map(node => Number(node.textContent));
  const rows = elements(".history-row");
  const assemble = step(frame, 91, 114);
  const reflow = step(frame, 240, 290);
  const glide = 1 - step(frame, 4, 91);
  const sideWidth = Math.max(330, window.innerWidth * .27);
  const workspaceTop = 150;
  page.style.top = `${blend(525, workspaceTop, assemble)}px`;
  page.style.bottom = "150px";
  page.style.left = `${blend(80, 24, reflow)}px`;
  page.style.right = `${blend(80, 24, reflow)}px`;
  page.style.gridTemplateColumns = `minmax(0, 1fr) ${sideWidth * reflow}px`;
  page.style.columnGap = `${14 * reflow}px`;
  page.style.setProperty("--history-metric-height", `${blend(148, 88, assemble)}px`);
  document.body.toggleAttribute("data-selected", frame >= timing.select);

  const stats = page.querySelector(".history-stats");
  stats.style.transform = glide
    ? `perspective(2300px) translateX(${13 * glide}px) rotateY(${5 * glide}deg) rotateX(${4 * glide}deg)`
    : "none";
  cards.forEach((card, index) => {
    const cue = timing.cardCues[index];
    const air = 1 - step(frame, cue, cue + timing.cardTravel);
    card.style.opacity = step(frame, cue, cue + 8);
    values[index].textContent = Math.round(settledValues[index] * step(frame, cue + 9, cue + 35));
    card.style.transform = air
      ? `perspective(1800px) translate3d(${-15 * air}px,${50 * air}px,${-58 * air}px) rotateY(${-16 * air}deg) rotateX(${9 * air}deg)`
      : "none";
    card.style.filter = air ? `drop-shadow(0 ${8 * air}px ${8 * air}px rgba(50,47,39,${.10 * air}))` : "none";
  });
  page.querySelector(".history-list-panel").style.opacity = step(frame, 101, 115);
  rows.forEach((row, index) => {
    const cue = timing.rowCues[index];
    const air = 1 - step(frame, cue, cue + timing.rowTravel);
    row.style.opacity = step(frame, cue, cue + 5);
    row.style.transform = air ? `perspective(1500px) translate3d(${-15 * air}px,${-8 * air}px,${22 * air}px) rotateX(${5 * air}deg)` : "none";
    row.style.boxShadow = air ? `0 ${3 * air}px ${8 * air}px rgba(48,42,34,${.045 * air * air})` : "none";
  });

  const details = page.querySelector(".task-record-panel");
  const route = page.querySelector(".history-detail");
  const routeLine = route.querySelector(".estimate-route");
  if (__SCHEDULE_HISTORY_REVEAL_V9__) {
    // Retain native panel dimensions while the parent column opens.
    const side = route.parentElement;
    side.style.gridTemplateColumns = `${sideWidth}px`;
    // ?fast=1 (master cut): panels open right after the row click instead of ~1.2 s later.
    const fast = new URLSearchParams(location.search).get("fast") === "1";
    const T = fast ? (a, b) => step(frame, 229 + (a - 262) * .5, 229 + (b - 262) * .5) : (a, b) => step(frame, a, b);
    const detailsProgress = T(262, 300);
    const routeProgress = T(279, 326);
    details.style.clipPath = detailsProgress === 1 ? "none"
      : `inset(0 ${100 * (1 - detailsProgress)}% 0 0 round 14px)`;
    details.style.opacity = T(262, 271);
    route.style.clipPath = routeProgress === 1 ? "none"
      : `inset(0 0 ${100 * (1 - routeProgress)}% 0 round 14px)`;
    route.style.opacity = T(279, 287);
    route.querySelector(".route-map").style.opacity = T(289, 315);
    elements(".task-route-steps li").forEach((row, index) => {
      row.style.opacity = T(321 + index * 11, 335 + index * 11);
    });
    if (routeLine) {
      routeLine.style.strokeDasharray = "1";
      routeLine.style.strokeDashoffset = 1 - T(302, 335);
    }
  } else {
    details.style.clipPath = `inset(0 0 0 ${100 * (1 - step(frame, 269, 304))}% round 14px)`;
    route.style.opacity = step(frame, 303, 329);
    route.style.transform = `translateY(${12 * (1 - step(frame, 303, 329))}px)`;
    elements(".task-route-steps li").forEach((row, index) => {
      row.style.opacity = step(frame, 338 + index * 8, 348 + index * 8);
    });
    if (routeLine) {
      routeLine.setAttribute("pathLength", "1");
      routeLine.style.strokeDasharray = "1";
      routeLine.style.strokeDashoffset = 1 - step(frame, 325, 346);
    }
  }

  if (frame >= timing.select && !hasClicked) {
    rows[0].click();
    hasClicked = true;
  } else if (frame < timing.select) hasClicked = false;
  if (frame < 196 || frame >= 244) {
    cursor.style.opacity = "0";
  } else {
    const target = rows[0].getBoundingClientRect();
    const travel = step(frame, 196, 222);
    cursor.style.opacity = step(frame, 196, 202) * (1 - step(frame, 231, 244));
    cursor.style.left = `${blend(630, target.left + 175, travel)}px`;
    cursor.style.top = `${blend(650, target.top + 27, travel)}px`;
  }
}

window.scheduleHistoryFilm = { ready, renderFrame };
