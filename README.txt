FUTURE PULSE MAP MAKER

To open: unzip, then double-click index.html. It runs in your browser with no internet or install.

Making a map
  - Click or drag on the map to paint. Right-click erases.
  - "Whole state" (or Shift+click) paints a whole state at once.
  - "Lasso" paints everything inside a loop you draw.
  - "+ New nation" adds a country. Type its name in the list; the name on the map updates.
  - Names are curved across the map: each bends along the middle of the nation, short names
    spread their letters across wide land, and each name stays inside its borders, scaling with the map.
  - Scroll or pinch to zoom. Hold Space (or use "Move") to drag the map.
  - "Europe example" loads a sample map. It replaces what is on the map (Undo brings it back).

Saving
  - Download PNG: choose the area (current view, your nations, or whole world) and width.
  - Save project / Load project: keeps your nations so you can carry on later.
    The page also autosaves in the browser.

Going back: Ctrl+Z undoes (300 steps), Ctrl+Y or Ctrl+Shift+Z redoes. The ↺ button beside a nation
turns all of its land back into unclaimed land (the nation stays; Ctrl+Z brings the land back).

Keys: B paint, E erase, L lasso, I pick, H move, Ctrl+Z undo, Ctrl+Y redo.

Files (keep the folders together)
  index.html               page layout
  css/style.css            colours and layout
  js/geometry.js           province shapes and clicking
  js/labels.js             nations and curved names
  js/render.js             how the map and legend are drawn
  js/editor.js             tools, zoom, undo, buttons
  js/files.js              save, load, PNG download
  data/victoria3-map.json  Victoria 3 provinces and states (the map as JSON)
  data/map-data.js         the same map, loaded by index.html
  data/europe-example.js   the sample map
  fonts/                   map lettering
