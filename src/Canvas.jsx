import React, { useEffect, useRef } from "react";
import { FURNITURE, ROOM, footprint, snap } from "./plan.js";
import { FurnitureShape, Icon } from "./Graphics.jsx";

const origin = { x: 130, y: 107 };
const center = { x: 400, y: 310 };
export const fittedView = { zoom: 1, x: 0, y: 0 };

function pointIn(element, clientX, clientY) {
  return new DOMPoint(clientX, clientY).matrixTransform(element.getScreenCTM().inverse());
}

function Dimension({ x1, y1, x2, y2, text, vertical = false }) {
  const x = (x1 + x2) / 2;
  const y = (y1 + y2) / 2;
  return <g className="dimension">
    <line x1={x1} y1={y1} x2={x2} y2={y2} />
    <path d={vertical ? `M${x1 - 5} ${y1}h10M${x2 - 5} ${y2}h10` : `M${x1} ${y1 - 5}v10M${x2} ${y2 - 5}v10`} />
    <text x={x} y={y} dy="-8" textAnchor="middle" transform={vertical ? `rotate(-90 ${x} ${y})` : undefined}>{text}</text>
  </g>;
}

export default function Canvas({ items, selected, problems, gaps, readings, view, setView, mode, setMode,
  onSelect, setDraft, onMove, onAdd }) {
  const svg = useRef(null);
  const scene = useRef(null);
  const gesture = useRef(null);

  function zoomAt(factor, point = center) {
    setView((previous) => {
      const zoom = Math.max(.45, Math.min(3, previous.zoom * factor));
      const ratio = zoom / previous.zoom;
      return { zoom, x: point.x - origin.x - (point.x - origin.x - previous.x) * ratio,
        y: point.y - origin.y - (point.y - origin.y - previous.y) * ratio };
    });
  }

  useEffect(() => {
    const element = svg.current;
    const wheel = (event) => {
      event.preventDefault();
      zoomAt(event.deltaY < 0 ? 1.12 : 1 / 1.12, pointIn(element, event.clientX, event.clientY));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);

  function start(event, item) {
    if (event.button !== 0 && event.button !== 1) return;
    if (gesture.current) return;
    const pan = mode === "pan" || event.button === 1;
    if (pan) {
      gesture.current = { kind: "pan", pointer: event.pointerId,
        start: pointIn(svg.current, event.clientX, event.clientY), view };
    } else if (item) {
      const point = pointIn(scene.current, event.clientX, event.clientY);
      gesture.current = { kind: "move", pointer: event.pointerId, item, dx: point.x - item.x, dy: point.y - item.y };
      onSelect(item.id);
    } else {
      onSelect(null);
      return;
    }
    event.preventDefault();
    svg.current.setPointerCapture(event.pointerId);
  }

  function move(event) {
    const action = gesture.current;
    if (action?.pointer !== event.pointerId) return;
    if (action.kind === "pan") {
      const point = pointIn(svg.current, event.clientX, event.clientY);
      setView({ ...action.view, x: action.view.x + point.x - action.start.x, y: action.view.y + point.y - action.start.y });
    } else {
      const point = pointIn(scene.current, event.clientX, event.clientY);
      setDraft({ ...action.item, x: point.x - action.dx, y: point.y - action.dy });
    }
  }

  function finish(event, canceled) {
    const action = gesture.current;
    if (action?.pointer !== event.pointerId) return;
    gesture.current = null;
    if (action.kind === "move") {
      if (!canceled) {
        const point = pointIn(scene.current, event.clientX, event.clientY);
        onMove(action.item, snap(point.x - action.dx), snap(point.y - action.dy));
      }
      setDraft(null);
    }
  }

  function drop(event) {
    event.preventDefault();
    const type = event.dataTransfer.getData("application/x-roomsketch");
    if (!Object.hasOwn(FURNITURE, type)) return;
    const point = pointIn(scene.current, event.clientX, event.clientY);
    onAdd(type, point);
  }

  return <section className="canvas-panel" aria-label="Floor plan workspace">
    <div className="canvas-heading">
      <div><h2>Floor plan</h2><p>5.40 × 4.20 m</p></div>
      <div className="canvas-tools" aria-label="Canvas tools">
        <button className="icon-button" aria-label="Select and move" title="Select and move" aria-pressed={mode === "select"} onClick={() => setMode("select")}><Icon name="pointer" /></button>
        <button className="icon-button" aria-label="Pan canvas" title="Pan canvas" aria-pressed={mode === "pan"} onClick={() => setMode("pan")}><Icon name="hand" /></button>
      </div>
    </div>
    <div className="drawing">
      <svg ref={svg} className={`plan-svg ${mode === "pan" ? "panning" : ""}`} viewBox="0 0 800 620"
        aria-label="Top-down floor plan, 540 by 420 centimeters"
        onPointerDown={(event) => start(event)} onPointerMove={move}
        onPointerUp={(event) => finish(event, false)} onPointerCancel={(event) => finish(event, true)}
        onLostPointerCapture={(event) => finish(event, true)} onDragOver={(event) => event.preventDefault()} onDrop={drop}>
        <defs>
          <pattern id="grid-small" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#ded6c9" strokeWidth=".65" /></pattern>
          <pattern id="grid-large" width="50" height="50" patternUnits="userSpaceOnUse"><rect width="50" height="50" fill="url(#grid-small)" /><path d="M50 0H0V50" fill="none" stroke="#c5bdae" strokeWidth="1" /></pattern>
        </defs>
        <g ref={scene} transform={`translate(${origin.x + view.x} ${origin.y + view.y}) scale(${view.zoom})`}>
          <Dimension x1={0} y1={-25} x2={ROOM.width} y2={-25} text="5.40 m" />
          <Dimension x1={-25} y1={0} x2={-25} y2={ROOM.height} text="4.20 m" vertical />
          <rect x="0" y="0" width={ROOM.width} height={ROOM.height} fill="#f3ebdb" stroke="#9eacb3" strokeWidth="10" />
          <rect width={ROOM.width} height={ROOM.height} fill="url(#grid-large)" />
          <rect width={ROOM.width} height={ROOM.height} fill="none" stroke="#424c54" strokeWidth="2" />
          {items.map((item) => {
            const rect = footprint(item);
            const shape = FURNITURE[item.type];
            const active = selected === item.id;
            const invalid = problems.has(item.id);
            return <g key={item.id} className="plan-item" role="button" tabIndex={0}
              data-item={item.id} aria-label={shape.name + (invalid ? ", " + problems.get(item.id) : "")}
              aria-pressed={active} transform={`translate(${rect.x} ${rect.y})`}
              onPointerDown={(event) => { event.stopPropagation(); start(event, item); }}
              onFocus={() => onSelect(item.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSelect(item.id); }
              }}>
              <g transform={`translate(${rect.width / 2} ${rect.height / 2}) rotate(${item.rotation}) translate(${-shape.width / 2} ${-shape.height / 2})`}>
                <FurnitureShape type={item.type} invalid={invalid} />
              </g>
              {(active || invalid) && <rect className={invalid ? "problem-outline" : "selection-outline"} x="-5" y="-5"
                width={rect.width + 10} height={rect.height + 10} rx="5" />}
              {active && [[-5, -5], [rect.width + 5, -5], [-5, rect.height + 5], [rect.width + 5, rect.height + 5]].map(([x, y]) =>
                <rect key={`${x},${y}`} x={x - 3} y={y - 3} width="6" height="6" className={invalid ? "problem-handle" : "selection-handle"} />)}
            </g>;
          })}
          {readings && gaps && Object.entries(gaps).map(([key, { distance, x1, x2, y1, y2 }]) => distance >= 22 &&
            <g key={key} className="clearance-line">
              <line x1={x1} y1={y1} x2={x2} y2={y2} />
              <text x={(x1 + x2) / 2} y={(y1 + y2) / 2 - 6} textAnchor="middle">{Math.round(distance)} cm</text>
            </g>)}
        </g>
      </svg>
      <div className="zoom-controls" aria-label="Zoom controls">
        <button className="icon-button" title="Zoom out" aria-label="Zoom out" onClick={() => zoomAt(1 / 1.2)}><Icon name="minus" size={16} /></button>
        <output aria-label="Zoom level">{Math.round(view.zoom * 100)}%</output>
        <button className="icon-button" title="Zoom in" aria-label="Zoom in" onClick={() => zoomAt(1.2)}><Icon name="plus" size={16} /></button>
        <button className="icon-button fit" title="Fit room" aria-label="Fit room" onClick={() => setView(fittedView)}><Icon name="fit" size={16} /></button>
      </div>
    </div>
    <div className="canvas-footer"><span><Icon name="grid" size={15} /> 10 cm grid</span><span>Drag to move · Scroll to zoom</span></div>
  </section>;
}
