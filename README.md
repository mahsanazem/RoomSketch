# RoomSketch

A React and SVG room planner for a 5.40 × 4.20 m room. Drag a sofa, table, or bed onto the plan, or click a furniture card to add it. Furniture snaps to a 10 cm grid when released.

Select an item to rotate it in 90° steps. Collisions and wall crossings turn the affected items red. The inspector shows the net free floor area and the nearest gap in each direction for the selected item. Gaps describe local clearance, while free floor area includes disconnected spaces.

Scroll over the plan to zoom, or use the zoom buttons. Select the hand tool to pan. With a piece focused on the canvas, use the arrow keys to move it, **R** to rotate, or **Delete** to remove it. Undo and redo are available per layout during the session.

Two sample layouts are included. Edits save locally in your browser. Use **Save as layout** to keep a separate copy.

[Live demo](https://mahsanazem.github.io/RoomSketch/)

## Run locally

```sh
npm install
npm run dev
```

`npm run build` creates the static production build in `dist`. The GitHub Actions workflow deploys that directory to GitHub Pages.
