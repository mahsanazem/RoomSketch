import React, { useEffect, useReducer, useRef, useState } from "react";
import Canvas, { fittedView } from "./Canvas.jsx";
import { FurnitureIcon, Icon } from "./Graphics.jsx";
import { ROOM, GRID, FURNITURE, clearances, conflicts, footprint, freeArea, loadPlan, persistPlan, planReducer, snap } from "./plan.js";

const directions = [["left", "Left"], ["right", "Right"], ["top", "Top"], ["bottom", "Bottom"]];
const steps = { ArrowLeft: [-GRID, 0], ArrowRight: [GRID, 0], ArrowUp: [0, -GRID], ArrowDown: [0, GRID] };
const roomArea = ROOM.width * ROOM.height / 10000;
const areaText = (value) => value.toLocaleString("en", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function IconButton({ icon, label, ...props }) {
  return <button type="button" className="icon-button" title={label} aria-label={label} {...props}><Icon name={icon} /></button>;
}

function App() {
  const [plan, dispatch] = useReducer(planReducer, undefined, loadPlan);
  const layout = plan.layouts.find(({ id }) => id === plan.active);
  const history = plan.history[layout.id];
  const [selectedId, setSelectedId] = useState(() => layout.items[0]?.id ?? null);
  const [draft, setDraft] = useState(null);
  const [mode, setMode] = useState("select");
  const [view, setView] = useState(fittedView);
  const [readings, setReadings] = useState(true);
  const [stored, setStored] = useState(true);
  const [message, setMessage] = useState("");
  const inputRef = useRef(null);
  const saveDialog = useRef(null);
  const [name, setName] = useState("");

  useEffect(() => { setStored(persistPlan(plan)); }, [plan]);

  const items = draft ? layout.items.map((item) => item.id === draft.id ? draft : item) : layout.items;
  const selected = items.find((item) => item.id === selectedId);
  const problems = conflicts(items);
  const issue = selected ? problems.get(selected.id) : null;
  const gaps = selected && !issue ? clearances(selected, items) : null;
  const area = freeArea(items);

  function edit(nextItems) { dispatch({ type: "edit", items: nextItems }); }

  function update(item, changes) {
    if (Object.entries(changes).every(([key, value]) => item[key] === value)) return;
    edit(layout.items.map((entry) => entry.id === item.id ? { ...entry, ...changes } : entry));
  }

  function rotate() {
    if (!selected || draft) return;
    const { width, height } = FURNITURE[selected.type];
    const offset = snap((width - height) / 2) * (selected.rotation % 180 === 0 ? 1 : -1);
    update(selected, {
      x: selected.x + offset,
      y: selected.y - offset,
      rotation: (selected.rotation + 90) % 360
    });
  }

  function remove() {
    if (!selected || draft) return;
    edit(layout.items.filter((item) => selected.id !== item.id));
  }

  function add(type, point) {
    const { width, height, name: furnitureName } = FURNITURE[type];
    const item = { id: crypto.randomUUID(), type, rotation: 0,
      x: snap((point?.x ?? ROOM.width / 2) - width / 2), y: snap((point?.y ?? ROOM.height / 2) - height / 2) };
    if (!point && conflicts([...layout.items, item]).has(item.id)) {
      outer: for (let y = GRID; y + height <= ROOM.height; y += GRID) {
        for (let x = GRID; x + width <= ROOM.width; x += GRID) {
          const candidate = { ...item, x, y };
          if (!conflicts([...layout.items, candidate]).has(item.id)) {
            Object.assign(item, { x, y });
            break outer;
          }
        }
      }
    }
    edit([...layout.items, item]);
    setSelectedId(item.id);
    setMode("select");
    setMessage(`${furnitureName} added.`);
  }

  function chooseLayout(id) {
    const next = plan.layouts.find((entry) => entry.id === id);
    setDraft(null);
    setSelectedId(next.items[0]?.id ?? null);
    dispatch({ type: "switch", id });
  }

  function save(event) {
    event.preventDefault();
    const label = name.trim();
    if (!label) {
      inputRef.current.setCustomValidity("Enter a layout name.");
      inputRef.current.reportValidity();
      return;
    }
    dispatch({ type: "save", layout: { id: crypto.randomUUID(), name: label, items: layout.items } });
    saveDialog.current.close();
    setMessage(`${label} saved as a new layout.`);
  }

  function keyboard(event) {
    if (event.target.closest("input, textarea, select, dialog, [contenteditable]") || draft) return;
    const key = event.key.toLowerCase();
    if ((event.ctrlKey || event.metaKey) && (key === "z" || key === "y")) {
      event.preventDefault();
      dispatch({ type: key === "y" || event.shiftKey ? "redo" : "undo" });
    } else if (selected && event.target.closest(".plan-svg")) {
      if (steps[event.key]) {
        event.preventDefault();
        const [dx, dy] = steps[event.key];
        update(selected, { x: selected.x + dx, y: selected.y + dy });
      } else if (key === "r") {
        event.preventDefault();
        rotate();
      } else if (key === "delete") {
        event.preventDefault();
        remove();
      }
    }
  }

  return <div className="app" onKeyDown={keyboard}>
    <header className="topbar">
      <a className="brand" href="./" aria-label="RoomSketch home"><span><Icon name="plan" size={23} /></span>RoomSketch</a>
      <div className="layout-field">
        <Icon name="layers" size={17} />
        <select aria-label="Current layout" value={layout.id} onChange={(event) => chooseLayout(event.target.value)}>
          {plan.layouts.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
        </select>
      </div>
      <div className="history-tools">
        <IconButton icon="undo" label="Undo" disabled={!history?.past.length || !!draft} onClick={() => dispatch({ type: "undo" })} />
        <IconButton icon="redo" label="Redo" disabled={!history?.future.length || !!draft} onClick={() => dispatch({ type: "redo" })} />
        <button className="primary" disabled={!!draft} onClick={() => { setName(""); saveDialog.current.showModal(); }}>
          <Icon name="save" size={17} /> <span>Save as layout</span>
        </button>
      </div>
    </header>

    <main className="workspace">
      <aside className="panel library" aria-labelledby="library-title">
        <div className="panel-heading"><h1 id="library-title">Furniture</h1><p>Drag onto the plan or click to add.</p></div>
        <div className="furniture-list">
          {Object.entries(FURNITURE).map(([type, definition]) => <button key={type} className="furniture-card"
            aria-label={`Add ${definition.name.toLowerCase()}`} draggable
            onDragStart={(event) => {
              event.dataTransfer.setData("application/x-roomsketch", type);
              event.dataTransfer.effectAllowed = "copy";
            }}
            onClick={() => add(type)}>
            <span className={`furniture-thumb ${type}`}><FurnitureIcon type={type} /></span>
            <span className="furniture-label"><strong>{definition.name}</strong><small>{definition.width} × {definition.height} cm</small></span>
            <Icon name="plus" size={15} />
          </button>)}
        </div>
        <div className="room-info">
          <h2>Room</h2>
          <dl><div><dt>Width</dt><dd>5.40 m</dd></div><div><dt>Depth</dt><dd>4.20 m</dd></div><div><dt>Total area</dt><dd>{areaText(roomArea)} m²</dd></div></dl>
        </div>
      </aside>

      <Canvas items={items} selected={selected?.id} problems={problems} gaps={gaps} readings={readings}
        view={view} setView={setView} mode={mode} setMode={setMode} onSelect={setSelectedId} setDraft={setDraft}
        onMove={(item, x, y) => update(item, { x, y })} onAdd={add} />

      <aside className="panel inspector" aria-labelledby="inspector-title">
        <div className="panel-heading"><h2 id="inspector-title">Selection</h2></div>
        {selected ? <>
          <div className="selected-item">
            <span className={`furniture-thumb ${selected.type}`}><FurnitureIcon type={selected.type} /></span>
            <div><h3>{FURNITURE[selected.type].name}</h3>
              <p>{footprint(selected).width} × {footprint(selected).height} cm</p></div>
          </div>
          <dl className="selection-fields">
            <div><dt>X</dt><dd>{Math.round(selected.x)} cm</dd></div>
            <div><dt>Y</dt><dd>{Math.round(selected.y)} cm</dd></div>
            <div><dt>Rotation</dt><dd>{selected.rotation}°</dd></div>
          </dl>
          <div className="selection-actions">
            <button type="button" className="outline-button" disabled={!!draft} onClick={rotate}><Icon name="rotate" size={17} /> Rotate 90°</button>
            <IconButton icon="trash" label="Remove selected furniture" disabled={!!draft} onClick={remove} />
          </div>
        </> : <p className="no-selection">Select a piece of furniture to view its dimensions and rotation.</p>}
        <div className="clearance">
          <div className="clearance-heading"><h2>Clearance</h2>
            <button className="icon-button" aria-label="Show clearance measurements" title="Show clearance measurements" aria-pressed={readings} onClick={() => setReadings(!readings)}><Icon name="ruler" /></button>
          </div>
          {gaps ? <dl className="gaps">
            {directions.map(([key, title]) => <div key={key}><dt>{title}</dt><dd>{Math.round(gaps[key].distance)} cm</dd></div>)}
          </dl> : <p className="muted">{issue ? "Move the item clear of the wall or furniture to measure gaps." : "Select an item to see its gaps to walls and furniture."}</p>}
          <div className="area-readout"><span>Free floor area</span><strong>{areaText(area)} <small>m²</small></strong>
            <meter min={0} max={roomArea} value={area} aria-label="Free floor area in square meters" />
          </div>
        </div>
        <div className={`status ${problems.size ? "warning" : ""}`} role="status">
          <Icon name={problems.size ? "alert" : "check"} size={16} />
          {issue || (problems.size ? `${problems.size} items need repositioning` : "No collisions")}
        </div>
      </aside>
    </main>
    <footer className="bottom"><span>{layout.items.length} {layout.items.length === 1 ? "item" : "items"} · {plan.layouts.length} layouts</span><span>{stored ? "Saved on this device" : "Browser storage unavailable"}</span></footer>
    <div className="sr-only" role="status">{message}</div>
    <dialog ref={saveDialog} aria-labelledby="save-title">
      <form onSubmit={save}>
        <h2 id="save-title">Save as a new layout</h2>
        <label htmlFor="layout-name">Layout name</label>
        <input ref={inputRef} id="layout-name" autoFocus maxLength={45} value={name}
          onChange={(event) => { event.target.setCustomValidity(""); setName(event.target.value); }} required />
        <div><button type="button" className="outline-button" onClick={() => saveDialog.current.close()}>Cancel</button>
          <button type="submit" className="primary">Save layout</button></div>
      </form>
    </dialog>
  </div>;
}

export default App;
