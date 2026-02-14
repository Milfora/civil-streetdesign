const viewport = document.getElementById('viewport');
const polylineBtn = document.getElementById('polylineBtn');
const resetBtn = document.getElementById('resetBtn');
const commandHint = document.getElementById('commandHint');
const templateList = document.getElementById('templateList');
const propertiesPanel = document.getElementById('propertiesPanel');
const propName = document.getElementById('propName');
const propWidth = document.getElementById('propWidth');
const propColor = document.getElementById('propColor');
const librarySelect = document.getElementById('librarySelect');
const insertModeBtn = document.getElementById('insertModeBtn');
const insertHint = document.getElementById('insertHint');

const library = [
  { name: 'Bus Lane', width: 3.5, color: '#3b82f6' },
  { name: 'Parking Bay', width: 2.4, color: '#64748b' },
  { name: 'Median', width: 1.8, color: '#854d0e' },
  { name: 'Cycle Track', width: 2.0, color: '#16a34a' },
  { name: 'Footpath', width: 2.2, color: '#a3a3a3' }
];

const state = {
  command: 'idle',
  insertionMode: false,
  polyline: [],
  selectedComponentId: null,
  hoverComponentId: null,
  hoverEdge: null,
  template: [
    { id: crypto.randomUUID(), name: 'Lane 1', width: 3.5, color: '#334155' },
    { id: crypto.randomUUID(), name: 'Lane 2', width: 3.5, color: '#1e293b' },
    { id: crypto.randomUUID(), name: 'Shoulder', width: 1.5, color: '#475569' },
    { id: crypto.randomUUID(), name: 'Kerb', width: 0.4, color: '#78716c' },
    { id: crypto.randomUUID(), name: 'Footpath', width: 2.0, color: '#a3a3a3' }
  ],
  geometry: []
};

function toSvgPoint(evt) {
  const rect = viewport.getBoundingClientRect();
  return { x: evt.clientX - rect.left, y: evt.clientY - rect.top };
}

function normalize(vx, vy) {
  const len = Math.hypot(vx, vy) || 1;
  return { x: vx / len, y: vy / len };
}

function makeStripPolygon(p1, p2, startOffset, endOffset) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const n = normalize(-dy, dx);

  const a = { x: p1.x + n.x * startOffset, y: p1.y + n.y * startOffset };
  const b = { x: p2.x + n.x * startOffset, y: p2.y + n.y * startOffset };
  const c = { x: p2.x + n.x * endOffset, y: p2.y + n.y * endOffset };
  const d = { x: p1.x + n.x * endOffset, y: p1.y + n.y * endOffset };

  return { points: [a, b, c, d], leftEdge: [a, b], rightEdge: [d, c] };
}

function render() {
  viewport.innerHTML = '';
  drawBaseline();
  drawTemporaryPointMarkers();

  if (state.polyline.length < 2) {
    state.geometry = [];
    renderTemplateList();
    renderProperties();
    return;
  }

  const geometry = [];
  for (let seg = 0; seg < state.polyline.length - 1; seg++) {
    const p1 = state.polyline[seg];
    const p2 = state.polyline[seg + 1];
    let offset = 0;
    for (const component of state.template) {
      const start = offset;
      const end = offset + component.width * 14;
      const strip = makeStripPolygon(p1, p2, start, end);
      geometry.push({ componentId: component.id, segmentIndex: seg, ...strip });
      offset = end;
    }
  }
  state.geometry = geometry;

  for (const polygon of geometry) {
    const comp = state.template.find((c) => c.id === polygon.componentId);
    const shape = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    shape.setAttribute('points', polygon.points.map((p) => `${p.x},${p.y}`).join(' '));
    shape.setAttribute('fill', comp.color);
    shape.setAttribute('fill-opacity', '0.85');
    shape.setAttribute('stroke', '#0f172a');
    shape.setAttribute('stroke-width', '1');
    shape.dataset.componentId = comp.id;
    shape.classList.add('transition');

    if (state.selectedComponentId === comp.id) shape.classList.add('component-selected');
    if (state.hoverComponentId === comp.id) shape.classList.add('component-hover');

    shape.addEventListener('mouseenter', () => {
      state.hoverComponentId = comp.id;
      render();
    });
    shape.addEventListener('mouseleave', () => {
      state.hoverComponentId = null;
      if (!state.insertionMode) state.hoverEdge = null;
      render();
    });

    viewport.appendChild(shape);
  }

  if (state.insertionMode) {
    drawInsertionEdgeHighlight();
  }

  renderTemplateList();
  renderProperties();
}

function drawBaseline() {
  if (!state.polyline.length) return;
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  path.setAttribute('points', state.polyline.map((p) => `${p.x},${p.y}`).join(' '));
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', '#22d3ee');
  path.setAttribute('stroke-width', '2');
  path.setAttribute('stroke-dasharray', '6 4');
  viewport.appendChild(path);
}

function drawTemporaryPointMarkers() {
  for (const p of state.polyline) {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('cx', p.x);
    circle.setAttribute('cy', p.y);
    circle.setAttribute('r', '4');
    circle.setAttribute('fill', '#67e8f9');
    viewport.appendChild(circle);
  }
}

function drawInsertionEdgeHighlight() {
  if (!state.hoverEdge) return;
  const edge = document.createElementNS('http://www.w3.org/2000/svg', 'line');
  edge.setAttribute('x1', state.hoverEdge[0].x);
  edge.setAttribute('y1', state.hoverEdge[0].y);
  edge.setAttribute('x2', state.hoverEdge[1].x);
  edge.setAttribute('y2', state.hoverEdge[1].y);
  edge.setAttribute('stroke', '#facc15');
  edge.setAttribute('stroke-width', '4');
  edge.setAttribute('stroke-linecap', 'round');
  viewport.appendChild(edge);
}

function renderTemplateList() {
  templateList.innerHTML = '';
  state.template.forEach((comp) => {
    const item = document.createElement('li');
    const selected = state.selectedComponentId === comp.id;
    item.className = `rounded border px-2 py-2 ${selected ? 'border-cyan-400 bg-slate-700' : 'border-slate-700 bg-slate-800'}`;
    item.innerHTML = `
      <div class="flex items-center justify-between">
        <span>${comp.name}</span>
        <span class="text-xs text-slate-400">${comp.width.toFixed(1)} m</span>
      </div>
    `;
    item.addEventListener('click', () => {
      state.selectedComponentId = comp.id;
      render();
    });
    templateList.appendChild(item);
  });
}

function renderProperties() {
  const comp = state.template.find((c) => c.id === state.selectedComponentId);
  if (!comp) {
    propertiesPanel.classList.add('hidden');
    return;
  }
  propertiesPanel.classList.remove('hidden');
  propName.value = comp.name;
  propWidth.value = comp.width;
  propColor.value = comp.color;
}

function setCommand(cmd) {
  state.command = cmd;
  if (cmd === 'polyline') {
    commandHint.innerHTML = 'Polyline active: left click to add points. Press <strong>Enter</strong>, <strong>Esc</strong>, or <strong>Right click</strong> to finish.';
  } else {
    commandHint.textContent = 'Ready. Click Start Polyline to begin.';
  }
}

function finishPolyline() {
  if (state.polyline.length < 2) {
    commandHint.textContent = 'Polyline canceled: at least 2 points are required.';
    state.polyline = [];
  } else {
    commandHint.textContent = `Polyline complete with ${state.polyline.length} points.`;
  }
  setCommand('idle');
  render();
}

function getClosestEdge(point) {
  let minDist = Infinity;
  let best = null;

  for (const piece of state.geometry) {
    const compIndex = state.template.findIndex((c) => c.id === piece.componentId);
    ['leftEdge', 'rightEdge'].forEach((edgeKey) => {
      const edge = piece[edgeKey];
      const dist = distancePointToSegment(point, edge[0], edge[1]);
      if (dist < minDist) {
        minDist = dist;
        best = { edge, componentIndex: compIndex, side: edgeKey === 'leftEdge' ? 'left' : 'right' };
      }
    });
  }

  if (minDist > 16) return null;
  return best;
}

function distancePointToSegment(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / (abx * abx + aby * aby || 1);
  const clamped = Math.max(0, Math.min(1, t));
  const cx = a.x + clamped * abx;
  const cy = a.y + clamped * aby;
  return Math.hypot(p.x - cx, p.y - cy);
}

function insertComponentAtEdge(edgeInfo) {
  const libComp = library.find((l) => l.name === librarySelect.value);
  if (!libComp) return;

  const inserted = { ...libComp, id: crypto.randomUUID() };
  const idx = edgeInfo.componentIndex;

  if (edgeInfo.side === 'left') {
    state.template.splice(idx, 0, inserted);
  } else {
    state.template.splice(idx + 1, 0, inserted);
  }

  insertHint.textContent = `Inserted ${inserted.name}. Select another edge to continue, or toggle insertion mode off.`;
}

polylineBtn.addEventListener('click', () => {
  state.polyline = [];
  setCommand('polyline');
  render();
});

resetBtn.addEventListener('click', () => {
  state.polyline = [];
  state.selectedComponentId = null;
  setCommand('idle');
  commandHint.textContent = 'Model reset.';
  render();
});

insertModeBtn.addEventListener('click', () => {
  state.insertionMode = !state.insertionMode;
  state.hoverEdge = null;
  insertModeBtn.textContent = state.insertionMode ? 'Exit Insert Mode' : 'Insert Along Edge';
  insertModeBtn.className = `mt-3 w-full rounded px-3 py-2 text-sm font-medium ${state.insertionMode ? 'bg-amber-600 hover:bg-amber-500' : 'bg-emerald-600 hover:bg-emerald-500'}`;
  insertHint.textContent = state.insertionMode
    ? 'Insertion mode active: hover an edge to preview, left click edge to insert.'
    : 'Select a library component and activate insertion mode.';
  render();
});

propName.addEventListener('input', (e) => {
  const comp = state.template.find((c) => c.id === state.selectedComponentId);
  if (!comp) return;
  comp.name = e.target.value || 'Unnamed Component';
  render();
});

propWidth.addEventListener('input', (e) => {
  const comp = state.template.find((c) => c.id === state.selectedComponentId);
  if (!comp) return;
  comp.width = Math.max(0.5, Number(e.target.value) || 0.5);
  render();
});

propColor.addEventListener('input', (e) => {
  const comp = state.template.find((c) => c.id === state.selectedComponentId);
  if (!comp) return;
  comp.color = e.target.value;
  render();
});

viewport.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.command === 'polyline') finishPolyline();
});

viewport.addEventListener('mousemove', (e) => {
  if (!state.insertionMode || state.geometry.length === 0) return;
  const point = toSvgPoint(e);
  const edgeInfo = getClosestEdge(point);
  state.hoverEdge = edgeInfo ? edgeInfo.edge : null;
  render();
});

viewport.addEventListener('click', (e) => {
  const point = toSvgPoint(e);

  if (state.command === 'polyline') {
    state.polyline.push(point);
    render();
    return;
  }

  if (state.insertionMode) {
    const edgeInfo = getClosestEdge(point);
    if (edgeInfo) {
      insertComponentAtEdge(edgeInfo);
      render();
    }
    return;
  }

  const target = e.target;
  const compId = target.dataset.componentId;
  if (compId) {
    state.selectedComponentId = compId;
    render();
  }
});

document.addEventListener('keydown', (e) => {
  if (state.command !== 'polyline') return;
  if (e.key === 'Escape' || e.key === 'Enter') {
    finishPolyline();
  }
});

function initLibrary() {
  library.forEach((item) => {
    const option = document.createElement('option');
    option.value = item.name;
    option.textContent = `${item.name} (${item.width.toFixed(1)} m)`;
    librarySelect.appendChild(option);
  });
}

initLibrary();
render();
