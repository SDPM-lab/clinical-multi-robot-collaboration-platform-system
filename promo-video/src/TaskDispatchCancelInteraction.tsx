import { AbsoluteFill } from "remotion";
import type { CSSProperties } from "react";
import type { ScheduleRow } from "./TaskCreationV6Schedule";

export const cancelCue = {
  reveal: 473, request: 493, confirm: 519, success: 525, settled: 542, voice: 463,
} as const;
export const cancelDuration = 568;
export const cancelCaption = "未派遣的任務可以取消。";
export const cancellationTask: ScheduleRow = {
  code: "T0180", title: "Supply delivery", route: "Pantry → Ward A", robot: "Unassigned",
  status: "Pending", priority: "normal", start: "15:40",
};

export const TrashButton = ({hovered}: {hovered: boolean}) => <button
  type="button"
  aria-label={`Cancel task ${cancellationTask.code}`}
  style={{
    position: "absolute", top: 5, right: 5, display: "grid", placeItems: "center",
    width: 21, height: 21, padding: 0, border: "1px solid #e8ded8", borderRadius: 6,
    color: hovered ? "#a93c32" : "#a26360", background: hovered ? "#fff1ee" : "#fffcfa",
  }}>
  <svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M10 11v6M14 11v6M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
  </svg>
</button>;

const dialogButton: CSSProperties = {
  minWidth: 96, height: 42, padding: "0 12px", border: 0, borderRadius: 7, font: "inherit",
};

export const CancelDialog = ({opacity, submitting, clean = false}: {opacity: number; submitting: boolean; clean?: boolean}) =>
  <AbsoluteFill style={{display: "grid", placeItems: "center", background: "#24313c5c", backdropFilter: clean ? "blur(2px)" : "blur(5px)", opacity}}>
    <section role="alertdialog" aria-label="Cancel this task?" aria-busy={submitting}
      style={{
        position: "relative", width: 480, height: 186, boxSizing: "border-box", padding: 28,
        transform: "scale(1.4)", color: "#343434", background: "#fffdfb", border: "1px solid #e8ded8",
        borderRadius: 18, boxShadow: "0 20px 60px #17222e35", fontSize: 14,
      }}>
      <h2 style={{fontSize: 21, margin: "0 0 12px"}}>Cancel this task?</h2>
      <p style={{margin: 0, color: "#6d6d6d", lineHeight: 1.7}}>
        Cancel {cancellationTask.code} “{cancellationTask.title}”? It will appear in Schedule History.
      </p>
      <div style={{position: "absolute", bottom: 28, right: 28, display: "flex", gap: 12}}>
        <button type="button" style={{...dialogButton, background: "#f3efec", outline: clean || submitting ? "none" : "2px solid #fb9966", outlineOffset: 2}} disabled={submitting}>Keep task</button>
        <button type="button" style={{...dialogButton, color: "#fff", background: "#c85c50", opacity: submitting ? .65 : 1}} disabled={submitting}>{submitting ? "Cancelling…" : "Cancel task"}</button>
      </div>
    </section>
  </AbsoluteFill>;

export const CancelToast = ({opacity}: {opacity: number}) => <div role="status"
  style={{
    position: "absolute", top: 78, right: 28, padding: "12px 16px", opacity,
    border: "1px solid #bad7ef", borderRadius: 8, background: "#eaf4ff", color: "#285c80",
    boxShadow: "0 8px 28px #386f9620", fontSize: 16,
  }}>
  Cancelled {cancellationTask.code}<span style={{marginLeft: 12}}>×</span>
</div>;
