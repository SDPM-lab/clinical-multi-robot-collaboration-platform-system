import {createApp,nextTick} from "vue";
import RobotFleet from "@/views/RobotFleetView.vue";
import {i18n,setLocale} from "@/i18n/index.js";
import {installVisualTokens} from "@/config/visualTokens.js";
import {demoClock} from "./demo-source.js";
import "@/styles/theme.css";
import "@/app.css";
import "./preview.css";

Date.now=()=>demoClock;
installVisualTokens(document.documentElement);
setLocale("en");
createApp(RobotFleet).use(i18n).mount("#app");

const clamp=x=>Math.max(0,Math.min(1,x));
const progress=(f,a,b)=>clamp((f-a)/(b-a));
const blend=(a,b,t)=>a+(b-a)*t;
const smooth=(f,a,b)=>{
  const t=progress(f,a,b);
  return t*t*(3-2*t);
};
// cubic-bezier(x1,y1,x2,y2) solved for y at x=t (same curve family as CSS / Remotion Easing.bezier).
const cubicBezier=(x1,y1,x2,y2)=>t=>{
  const bx=u=>3*x1*u*(1-u)**2+3*x2*u*u*(1-u)+u**3;
  const by=u=>3*y1*u*(1-u)**2+3*y2*u*u*(1-u)+u**3;
  let lo=0,hi=1;
  for(let i=0;i<40;i++){const mid=(lo+hi)/2;if(bx(mid)<t)lo=mid;else hi=mid;}
  return by((lo+hi)/2);
};
// changelog-scroll-brake: build speed through the middle, then a long decelerating tail that
// lands exactly on the target card with zero velocity (no overshoot, no bounce).
// Peak speed ~11.5 content px/frame (~18 px on screen at the panel's 1.56x) stays under the
// ~22 px text height, so card text remains readable at full speed.
const v2=__ROBOT_FILM_V2__, v3=__ROBOT_FILM_V3__;
// Optional ?dist= override of the final camera distance (smaller = larger robot); used by the master cut.
const DIST_OVERRIDE=Number(new URLSearchParams(location.search).get("dist"))||0;
// Optional ?angle= final yaw (fraction of π) so a closer camera keeps the outstretched arms in frame.
const END_ANGLE=Number(new URLSearchParams(location.search).get("angle"))*Math.PI||0;
// V3 (8 s cut): scroll 40–106, select 106–114, crash zoom 118–125, stage builds 131–190, push-in to 239.
const FINAL_PUSH=.015; // V3 end push-in (page scale); tuned against the page margins
const SCROLL_START=v3?40:44,SCROLL_END=v3?106:v2?137:118,SELECT_START=SCROLL_END,SELECT_END=SELECT_START+9;
const brakeCurve=cubicBezier(.4,0,.25,1);
const brake=f=>brakeCurve(progress(f,SCROLL_START,SCROLL_END));
const TARGET=5; // W02 · Charging · 48%
// Scroll offset (in list content px) that centres the target card in the list viewport. Uses layout
// offsets, so the perspective/scale transform on the panel does not affect it.
const targetScroll=(list,card)=>{
  // Each card sits in a positioned .robot-list-entry wrapper, so measure the wrappers.
  const entry=card.closest(".robot-list-entry")||card;
  const first=list.querySelector(".robot-list-entry")||list.querySelector(".robot-list-item");
  const pad=parseFloat(getComputedStyle(list).paddingTop)||0;
  const top=entry.offsetTop-first.offsetTop+pad;
  const want=top-(list.clientHeight-card.offsetHeight)/2;
  return Math.max(0,Math.min(list.scrollHeight-list.clientHeight,want));
};
const out=(f,a,b)=>1-(1-progress(f,a,b))**3;
const query=selector=>document.querySelector(selector);
let lastSelected=false, lastScroll, lastCenter;

// ---- Timeline (composition frames) -------------------------------------------------------------
// 4–44 list enters · 44–118 scroll brake · 118–127 selected state · 96–132 perspective settles
// 128–136 slight pull-back · 136–144 crash zoom onto W02 · 144–156 thumbnail lifts out of the card
// onto the 3D robot's silhouette · 150–155 3D stage in · 152–156 thumbnail dissolves (match cut)
// 150–236 robot turns to the site's default view and settles · 182–218 list returns in its real
// layout · 205–244 gauges · 221–260 robot information · 260–329 hold.
const ZOOM_START=v3?118:v2?152:136,ZOOM_END=ZOOM_START+(v3?7:8),LIFT_END=ZOOM_END+10;
const STAGE_IN=ZOOM_END+6,MATCH_END=ZOOM_END+12,BROWSE_END=MATCH_END+2;
const zoomCurve=cubicBezier(.65,0,.25,1);   // crash-zoom-punch: hard acceleration, short impact stop
const liftCurve=cubicBezier(.45,0,.2,1);
const SCREEN_CENTER=v2?[872,519]:[960,520];
const CARD_WIDTH_ON_SCREEN=(v2?.57:.62)*1920;         // card fills ~62% of the frame width; its text stays whole
// The card thumbnail (agibot_g1.png, 1037x1383) shows the robot from its front-right; the 3D model
// enters at the same yaw, then turns to the site's default view.
const MATCH_ANGLE=.24*Math.PI;
// Silhouette of agibot_g1.png as fractions of the image (pixel scan: x 193–809, y 38–1308).
const THUMB_ASPECT=1037/1383, SIL={cx:(193+809)/2/1037, top:38/1383, h:(1308-38)/1383};

function thumbClone(src){
  let img=document.getElementById("film-thumb");
  if(!img){
    img=document.createElement("img");
    img.id="film-thumb";img.alt="";
    img.style.cssText="position:fixed;z-index:50;pointer-events:none;left:0;top:0;transform-origin:0 0;will-change:transform";
    document.body.appendChild(img);
  }
  if(img.src!==src) img.src=src;
  return img;
}
// The <img> uses object-fit: contain, so find where the picture itself sits inside its box.
const containRect=(r)=>{
  const h=Math.min(r.height,r.width/THUMB_ASPECT), w=h*THUMB_ASPECT;
  return {left:r.left+(r.width-w)/2, top:r.top+(r.height-h)/2, width:w, height:h};
};

function ready() {
  return document.querySelectorAll(".robot-list-item").length===7 &&
    !!query(".robot-hmi.stage-ready .robot-viewport canvas") &&
    document.querySelectorAll(".robot-info-card__structure button:not(:disabled)").length===5 &&
    !!query(".robot-list-item__avatar")?.naturalWidth;
}

function renderFrame(f) {
  const panel=query(".robot-left-hmi"), list=query(".robot-picker");
  const cards=[...document.querySelectorAll(".robot-list-item")];
  const stage=query(".robot-digital-twin-stage");
  const viewport=query(".robot-viewport");
  const info=query(".robot-info-card");
  const targetCard=cards[TARGET];
  const target=targetCard.querySelector(".robot-list-item__avatar");
  const browse=f<BROWSE_END;
  const camera=v3?0:v2?smooth(f,STAGE_IN,258):0;
  document.body.toggleAttribute("data-film-v2",v2);
  document.body.toggleAttribute("data-film-v3",v3);
  stage.parentElement.style.transform=camera?`scale(${1+.115*camera})`:"";
  stage.parentElement.style.transformOrigin="right 49%";
  // V3: frontal, whole-page framing (list, robot and inspector all in frame) with a slow push-in and a
  // slight focus shift toward the inspector.
  if (v3) {
    const hmi=query(".robot-hmi"), push=smooth(f,BROWSE_END,239);
    hmi.style.transformOrigin="50% 42%";
    hmi.style.transform=f<BROWSE_END?"":`scale(${(1+FINAL_PUSH*push).toFixed(4)})`;
  }
  const selected=f>=SELECT_START;
  document.body.toggleAttribute("data-film-browse",browse);
  document.body.toggleAttribute("data-film-selected",selected);
  if (lastSelected!==selected || (browse&&targetCard.classList.contains("is-active")!==selected)) {
    cards[selected?TARGET:0].click();
    lastSelected=selected;
  }
  // Selected state fades in over SELECT_START–SELECT_END (a class toggle would snap in one frame).
  // A data attribute, not a class: Vue rewrites the card's class list when the selection changes.
  cards.forEach(c=>c.toggleAttribute("data-film-target",c===targetCard));
  targetCard.style.setProperty("--film-sel",String(smooth(f,SELECT_START,SELECT_END)));
  // V3: a light punch on the chosen card as it is selected (up and back over ~10 frames).
  targetCard.style.transform=v3&&browse?`scale(${(1+.04*Math.sin(Math.PI*progress(f,SELECT_START,SELECT_START+10))).toFixed(4)})`:"";

  // 3D camera first, so the robot's projected silhouette for this frame is known (film hook).
  const turn=v3?smooth(f,MATCH_END-3,196):v2?smooth(f,MATCH_END-3,236):out(f,STAGE_IN,236);
  viewport.dispatchEvent(new CustomEvent("film-camera",{detail:{
    visible:f>=STAGE_IN,
    angle:END_ANGLE+((v2?.41*Math.PI:MATCH_ANGLE)-END_ANGLE)*(1-turn),
    distance:blend(1.24,DIST_OVERRIDE||(v3?1.1:1.16),out(f,STAGE_IN,v3?200:220)),
  }}));
  const robot=window.__filmRobot;

  const thumb=thumbClone(target.currentSrc||target.src);
  if (browse) {
    panel.style.transform="none";
    // The cards move inside the list's own clipping box (search and filter stay fixed above it),
    // but by translate rather than native scrollTop: scrollTop only takes whole pixels (the slow
    // braking tail stepped every other frame), and at the crash-zoom scale Remotion's capture
    // painted the native scroll offset ~50 px behind the DOM, misplacing the card under the camera.
    const scroll=targetScroll(list,targetCard)*brake(f);
    list.scrollTop=0;
    list.querySelectorAll(".robot-list-entry").forEach(e=>{e.style.transform=scroll?`translateY(${(-scroll).toFixed(3)}px)`:"";});
    // Layout (untransformed) geometry, relative to the panel's top-left transform origin.
    const base=panel.getBoundingClientRect(), card=targetCard.getBoundingClientRect(), av=target.getBoundingClientRect();
    const T=[card.left-base.left+card.width/2, card.top-base.top+card.height/2];
    const place=v3?out(f,0,28):out(f,4,44), face=v3?smooth(f,0,30):v2?smooth(f,12,58):smooth(f,96,132);
    const z=zoomCurve(progress(f,ZOOM_START,ZOOM_END));
    const pull=.035*smooth(f,ZOOM_START-8,ZOOM_START)*(1-z);
    const s0=blend(v3?1.42:1.23,v3?1.6:v2?1.86:1.56,place)*(1-pull), s1=CARD_WIDTH_ON_SCREEN/card.width;
    const s=s0*(s1/s0)**z;
    const d0=v3?[0,70*(1-place)]:[-95*(1-place), 94*(1-place)];
    // Target-locked: the card centre travels from where it sits to the frame centre while the
    // scale grows about it.
    const p0=[base.left+d0[0]+T[0]*s0, base.top+d0[1]+T[1]*s0];
    const want=[blend(p0[0],SCREEN_CENTER[0],z), blend(p0[1],SCREEN_CENTER[1],z)];
    const d=[want[0]-base.left-T[0]*s, want[1]-base.top-T[1]*s];
    // Perspective tilt only while it is non-zero.
    const tilt=face<1?` perspective(2300px) rotateY(${(v3?-1.2:v2?-2.5:-7)*(1-face)}deg) rotateX(${(v3?.6:v2?1.25:3)*(1-face)}deg)`:"";
    panel.style.transform=`translate(${d[0]}px,${d[1]}px)${tilt} scale(${s})`;
    panel.style.opacity=(v3?out(f,0,14):out(f,1,22))*(1-smooth(f,ZOOM_END,v2?BROWSE_END:ZOOM_END+6));
    // Match cut: the thumbnail leaves the card and lands on the 3D robot's silhouette.
    if (f>=ZOOM_END && robot) {
      const a=containRect({left:base.left+d[0]+(av.left-base.left)*s, top:base.top+d[1]+(av.top-base.top)*s, width:av.width*s, height:av.height*s});
      const h1=(robot.bottom-robot.top)/SIL.h, w1=h1*THUMB_ASPECT;
      const b={left:robot.cx-SIL.cx*w1, top:robot.top-SIL.top*h1, width:w1, height:h1};
      const q=liftCurve(progress(f,ZOOM_END,LIFT_END));
      const h=a.height*(b.height/a.height)**q, w=h*THUMB_ASPECT;
      const cx=blend(a.left+a.width*SIL.cx,b.left+b.width*SIL.cx,q), top=blend(a.top+a.height*SIL.top,b.top+b.height*SIL.top,q);
      thumb.style.width=`${w}px`;thumb.style.height=`${h}px`;
      thumb.style.transform=`translate(${cx-SIL.cx*w}px,${top-SIL.top*h}px)`;
      thumb.style.opacity=String(1-smooth(f,v2?STAGE_IN:STAGE_IN+2,v2?STAGE_IN+4:MATCH_END));
      thumb.style.display=f<MATCH_END?"block":"none";
    } else thumb.style.display="none";
    // The card's own thumbnail hides while its lifted copy is on screen (no double robot).
    target.style.visibility=f>=ZOOM_END?"hidden":"";
    lastScroll=scroll;
    lastCenter=SCREEN_CENTER;
  } else {
    thumb.style.display="none";
    target.style.visibility="";
    panel.style.transform="none";
    list.scrollTop=0;
    list.querySelectorAll(".robot-list-entry").forEach(e=>{e.style.transform="";});
    panel.style.opacity=v3?smooth(f,BROWSE_END,BROWSE_END+22):v2?smooth(f,169,198):smooth(f,182,218);
  }
  stage.style.opacity=f<STAGE_IN?0:out(f,STAGE_IN,STAGE_IN+5);
  stage.querySelector(".robot-stage-status").style.opacity=v3?smooth(f,140,158):v2?smooth(f,168,188):smooth(f,170,189);
  const gauges=stage.parentElement.querySelectorAll(".robot-side-metrics .hmi-gauge");
  gauges.forEach((g,i)=>{
    const reveal=v3?out(f,142+i*6,166+i*6):v2?out(f,162+i*7,192+i*7):out(f,205+i*7,230+i*7);
    g.style.opacity=reveal;
    g.style.transform=`translateX(${30*(1-reveal)}px)`;
  });
  const p=v3?out(f,152,192):v2?out(f,182,234):out(f,221,260);
  info.style.opacity=v3?out(f,152,166):v2?out(f,182,200):out(f,221,230);
  info.style.clipPath=p===1?"none":`inset(0 0 ${100*(1-p)}% 0 round 12px)`;
}
window.robotStatusFilm={ready,renderFrame,diagnostics:()=>({lastScroll,lastCenter,robot:window.__filmRobot})};
await nextTick();
