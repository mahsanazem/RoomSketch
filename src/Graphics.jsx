import React from "react";
import { FURNITURE } from "./plan.js";

const paths = {
  plan: "M3 20V4h18v16h-9m-9 0h5m5-16v8h8",
  undo: "M9 5 4 10l5 5M4 10h10a5 5 0 0 1 0 10h-2",
  redo: "m15 5 5 5-5 5m5-5H10a5 5 0 0 0 0 10h2",
  save: "M5 3h12l4 4v14H3V3h2Zm2 0v7h10V3M7 21v-7h10v7",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  pointer: "m5 3 14 9-7 1-3 7-4-17Z",
  hand: "M8 12V6a1.5 1.5 0 0 1 3 0v4-6a1.5 1.5 0 0 1 3 0v6-4a1.5 1.5 0 0 1 3 0v5-2a1.5 1.5 0 0 1 3 0v5a7 7 0 0 1-7 7h-1c-3 0-5-2-7-5l-2-3a1.5 1.5 0 0 1 2-2l3 2",
  fit: "M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6",
  rotate: "M4 11a8 8 0 1 1 2 6M4 5v6h6",
  trash: "M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5",
  grid: "M3 3h18v18H3zM3 9h18M3 15h18M9 3v18m6-18v18",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  ruler: "M3 8h18v8H3zM7 8v4m5-4v3m5-3v4",
  check: "m5 12 4 4L19 6",
  close: "m6 6 12 12M18 6 6 18",
  alert: "M12 3 2 21h20L12 3Zm0 6v5m0 3v1"
};

export function Icon({ name, size = 18 }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function FurnitureShape({ type, invalid = false }) {
  const shape = FURNITURE[type];
  const fill = invalid ? "#e98983" : shape.color;
  const light = invalid ? "#f5a49d" : shape.light;
  const stroke = invalid ? "#a43339" : shape.stroke;
  return <g stroke={stroke} strokeWidth="2" strokeLinejoin="round">
    <rect x="1" y="1" width={shape.width - 2} height={shape.height - 2} rx="8" fill={fill} />
    {type === "sofa" && <>
      <rect x="7" y="7" width="206" height="22" rx="6" fill={light} />
      <rect x="24" y="31" width="85" height="51" rx="6" fill={light} />
      <rect x="111" y="31" width="85" height="51" rx="6" fill={light} />
      <rect x="7" y="27" width="16" height="55" rx="5" fill={fill} />
      <rect x="197" y="27" width="16" height="55" rx="5" fill={fill} />
    </>}
    {type === "table" && <>
      <rect x="6" y="6" width="118" height="68" rx="7" fill={light} />
      <path d="M22 20h86M17 61h96" opacity=".4" />
    </>}
    {type === "bed" && <>
      <rect x="8" y="13" width="134" height="178" rx="7" fill={light} />
      <rect x="16" y="21" width="56" height="40" rx="8" fill="#eee7d7" />
      <rect x="78" y="21" width="56" height="40" rx="8" fill="#eee7d7" />
      <path d="M8 70h134v115a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6Z" fill={fill} />
      <path d="M8 83h134m-25 13v79" opacity=".6" />
    </>}
  </g>;
}

export function FurnitureIcon({ type }) {
  const { width, height } = FURNITURE[type];
  return <svg viewBox={`-5 -5 ${width + 10} ${height + 10}`} aria-hidden="true"><FurnitureShape type={type} /></svg>;
}
