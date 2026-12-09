export const ROOM = { width: 540, height: 420 };
export const GRID = 10;

export const FURNITURE = {
  sofa: { name: "Sofa", width: 220, height: 90, color: "#b86f58", light: "#d19480", stroke: "#7e4437" },
  table: { name: "Table", width: 130, height: 80, color: "#b6905e", light: "#d2b185", stroke: "#775934" },
  bed: { name: "Bed", width: 150, height: 200, color: "#7f9891", light: "#b8c5b7", stroke: "#4b6962" }
};

const original = [
  { id: "sofa-1", type: "sofa", x: 70, y: 80, rotation: 0 },
  { id: "table-1", type: "table", x: 90, y: 260, rotation: 0 },
  { id: "bed-1", type: "bed", x: 350, y: 160, rotation: 0 }
];

const initial = {
  active: "studio",
  layouts: [
    { id: "studio", name: "Studio layout", items: original },
    { id: "open", name: "Open floor plan", items: [
      { ...original[0], x: 40, y: 40 }, { ...original[1], x: 60, y: 250 },
      { ...original[2], x: 330, y: 240, rotation: 90 }
    ] }
  ]
};

const storageKey = "roomsketch-layouts-v1";

export function loadPlan() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(storageKey)); } catch { /* Start with samples. */ }
  const plan = Array.isArray(saved?.layouts) && saved.layouts.some((layout) => layout.id === saved.active)
    ? saved : initial;
  return { ...plan, history: {} };
}

export function persistPlan({ layouts, active }) {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ layouts, active }));
    return true;
  } catch {
    return false;
  }
}

export function planReducer(state, action) {
  if (action.type === "switch") return { ...state, active: action.id };
  if (action.type === "save") {
    return { ...state, active: action.layout.id, layouts: [...state.layouts, action.layout] };
  }
  const current = state.layouts.find((layout) => layout.id === state.active);
  const stack = state.history[current.id] || { past: [], future: [] };
  let items;
  let next;
  if (action.type === "edit") {
    items = action.items;
    next = { past: [...stack.past, current.items].slice(-60), future: [] };
  } else if (action.type === "undo" && stack.past.length) {
    items = stack.past.at(-1);
    next = { past: stack.past.slice(0, -1), future: [current.items, ...stack.future] };
  } else if (action.type === "redo" && stack.future.length) {
    items = stack.future[0];
    next = { past: [...stack.past, current.items], future: stack.future.slice(1) };
  } else {
    return state;
  }
  return {
    ...state,
    layouts: state.layouts.map((layout) => layout.id === current.id ? { ...layout, items } : layout),
    history: { ...state.history, [current.id]: next }
  };
}

export function snap(value) { return Math.round(value / GRID) * GRID; }

export function footprint({ type, rotation, x, y }) {
  const { width, height } = FURNITURE[type];
  return rotation % 180 === 0 ? { x, y, width, height } : { x, y, width: height, height: width };
}

const intervalOverlap = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;
const overlap = (a, b) => intervalOverlap(a.x, a.x + a.width, b.x, b.x + b.width) &&
  intervalOverlap(a.y, a.y + a.height, b.y, b.y + b.height);

export function conflicts(items) {
  const result = new Map();
  items.forEach((item, index) => {
    const rect = footprint(item);
    const outside = rect.x < 0 || rect.y < 0 ||
      rect.x + rect.width > ROOM.width || rect.y + rect.height > ROOM.height;
    if (outside) result.set(item.id, "Outside room");
    items.slice(index + 1).forEach((other) => {
      if (!overlap(rect, footprint(other))) return;
      if (!result.has(item.id)) result.set(item.id, "Overlaps furniture");
      if (!result.has(other.id)) result.set(other.id, "Overlaps furniture");
    });
  });
  return result;
}

export function freeArea(items) {
  const clipped = items.map((item) => {
    const { x, y, width, height } = footprint(item);
    return { left: Math.max(0, x), right: Math.min(ROOM.width, x + width),
      top: Math.max(0, y), bottom: Math.min(ROOM.height, y + height) };
  }).filter((rect) => rect.right > rect.left && rect.bottom > rect.top);
  const edges = [...new Set(clipped.flatMap((rect) => [rect.left, rect.right]))].sort((a, b) => a - b);
  let occupied = 0;
  edges.slice(1).forEach((right, index) => {
    const left = edges[index];
    const spans = clipped.filter((rect) => rect.left < right && rect.right > left).sort((a, b) => a.top - b.top);
    let end = 0;
    let covered = 0;
    for (const { top, bottom } of spans) {
      covered += Math.max(0, bottom - Math.max(top, end));
      end = Math.max(end, bottom);
    }
    occupied += (right - left) * covered;
  });
  return (ROOM.width * ROOM.height - occupied) / 10000;
}

export function clearances(item, items) {
  const { x, y, width, height } = footprint(item);
  const right = x + width;
  const bottom = y + height;
  const gaps = {
    left: { distance: x, x1: 0, y1: y + height / 2, x2: x, y2: y + height / 2 },
    right: { distance: ROOM.width - right, x1: right, y1: y + height / 2, x2: ROOM.width, y2: y + height / 2 },
    top: { distance: y, x1: x + width / 2, y1: 0, x2: x + width / 2, y2: y },
    bottom: { distance: ROOM.height - bottom, x1: x + width / 2, y1: bottom, x2: x + width / 2, y2: ROOM.height }
  };
  items.filter((other) => other.id !== item.id).forEach((other) => {
    const rect = footprint(other);
    const edgeX = rect.x + rect.width;
    const edgeY = rect.y + rect.height;
    if (intervalOverlap(y, bottom, rect.y, edgeY)) {
      const mid = (Math.max(y, rect.y) + Math.min(bottom, edgeY)) / 2;
      if (edgeX <= x && x - edgeX < gaps.left.distance) gaps.left = { distance: x - edgeX, x1: edgeX, y1: mid, x2: x, y2: mid };
      if (rect.x >= right && rect.x - right < gaps.right.distance) gaps.right = { distance: rect.x - right, x1: right, y1: mid, x2: rect.x, y2: mid };
    }
    if (intervalOverlap(x, right, rect.x, edgeX)) {
      const mid = (Math.max(x, rect.x) + Math.min(right, edgeX)) / 2;
      if (edgeY <= y && y - edgeY < gaps.top.distance) gaps.top = { distance: y - edgeY, x1: mid, y1: edgeY, x2: mid, y2: y };
      if (rect.y >= bottom && rect.y - bottom < gaps.bottom.distance) gaps.bottom = { distance: rect.y - bottom, x1: mid, y1: bottom, x2: mid, y2: rect.y };
    }
  });
  return gaps;
}
