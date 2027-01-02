'use strict';

window.wolnoDrawing = (() => {
  // Saved drawings use these indices. Keep the blank canvas at zero and append new colors.
  const palette = [
    '#FFFFFF', '#000000',
    '#29283E', '#3E3546', '#5E6075', '#966C6C', '#AB947A',
    '#694F62', '#7F708A', '#9BABB2', '#F0D7B0', '#FFF2E0',
    '#203C58', '#6E2727', '#B33831', '#EA4F36',
    '#AE2334', '#E83B3B', '#FB6B1D', '#F79617', '#F9C22B',
    '#7A3045', '#9E4539', '#CD683D', '#E6904E', '#FFD18A',
    '#4C3E24', '#676633', '#A2A947', '#B7CD74', '#FBFF86',
    '#165A4C', '#239063', '#1EBC73', '#91DB69', '#CDDF6C',
    '#313638', '#374E4A', '#547E64', '#92A984', '#B2BA90',
    '#0B5E65', '#0B8A8F', '#0EAF9B', '#55C8AE', '#8FF8E2',
    '#323353', '#484A77', '#4D65B4', '#4D9BE6', '#9BC9E2',
    '#45293F', '#6B3E75', '#905EA9', '#A884F3', '#D7B4D8',
    '#753C54', '#A24B6F', '#CF657F', '#ED8099', '#FCA790',
    '#831C5D', '#C32454', '#F04F78', '#F68181', '#FDCBB0',
    '#FFFFFF',
  ];

  const colors = palette.map(hex => [
    parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5), 16), 255
  ]);

  function renderPixels(context, image, pixels) {
    for (let i = 0; i < pixels.length; i++) {
      image.data.set(colors[pixels[i]] || colors[0], i * 4);
    }
    context.putImageData(image, 0, 0);
  }

  function paint(canvas, pixels) {
    // Keep the original aspect ratio of submissions made before the wide canvas.
    canvas.width = pixels.length === 19200 ? 160 : 192;
    canvas.height = pixels.length / canvas.width;
    const context = canvas.getContext('2d');
    renderPixels(context, context.createImageData(canvas.width, canvas.height), pixels);
  }

  function savePNG(canvas, filename = 'wolno-art.png') {
    const output = document.createElement('canvas');
    const scale = 4;
    const header = 40;
    const border = 4;
    output.width = canvas.width * scale + border * 2;
    output.height = canvas.height * scale + header + border;
    const image = output.getContext('2d');
    const silver = image.createLinearGradient(0, 0, 0, header);
    silver.addColorStop(0, '#ffffff');
    silver.addColorStop(0.48, '#818192');
    silver.addColorStop(0.51, '#e1e1ee');
    silver.addColorStop(1, '#bbbaca');
    image.fillStyle = '#bbbaca';
    image.fillRect(0, 0, output.width, output.height);
    image.fillStyle = silver;
    image.fillRect(0, 0, output.width, header);
    image.fillStyle = '#1b1020';
    image.font = 'italic bold 24px Arial, sans-serif';
    image.textAlign = 'center';
    image.textBaseline = 'middle';
    image.fillText('wolno.art', output.width / 2, header / 2);
    image.imageSmoothingEnabled = false;
    image.drawImage(canvas, border, header, canvas.width * scale, canvas.height * scale);
    const link = document.createElement('a');
    link.download = filename;
    link.href = output.toDataURL('image/png');
    link.click();
  }

  const editor = document.querySelector('.drawing-editor');
  if (!editor) return { paint, savePNG };
  const canvas = editor.querySelector('canvas');
  const surface = canvas.parentElement;
  const frame = surface.parentElement;
  const resetZoom = editor.querySelector('[data-reset-zoom]');
  const touches = new Map();
  let pinch;
  let zoom = 1;
  let panX = 0;
  let panY = 0;
  const context = canvas.getContext('2d');
  const outline = editor.querySelector('.brush-outline');
  const preview = outline.getContext('2d');
  const selectionOutline = editor.querySelector('.selection-outline');
  const boundary = selectionOutline.getContext('2d');
  const lassoCanvas = document.createElement('canvas');
  lassoCanvas.width = canvas.width;
  lassoCanvas.height = canvas.height;
  const lasso = lassoCanvas.getContext('2d', { willReadFrequently: true });
  const deselect = editor.querySelector('[data-deselect]');
  const pixels = new Uint8Array(canvas.width * canvas.height);
  const footprint = new Uint8Array(pixels.length);
  const image = context.createImageData(canvas.width, canvas.height);
  const layerList = editor.querySelector('.layer-list');
  const layerPanel = editor.querySelector('.layer-panel');
  const layersToggle = editor.querySelector('[data-layers]');
  const multi = editor.querySelector('[data-multi]');
  const undoButton = editor.querySelector('[data-undo]');
  const redoButton = editor.querySelector('[data-redo]');
  const addLayer = editor.querySelector('[data-add-layer]');
  const clearLayer = editor.querySelector('[data-clear-layer]');
  const deleteLayer = editor.querySelector('[data-delete-layer]');
  const maxLayers = 8;
  let nextId = 1;
  let layers = [newLayer()];
  let active = 0;
  let selectedLayers = new Set([active]);
  let selection = null;
  let drag;
  const undo = [];
  const redo = [];
  let beforeStroke;
  const swatches = editor.querySelector('.drawing-palette');
  const quickColors = editor.querySelector('.drawing-quick-colors');
  const size = editor.querySelector('input[type="range"]');
  const shape = editor.querySelector('select');
  const tools = editor.querySelectorAll('[data-tool]');
  const status = editor.querySelector('[role="status"]');
  const expand = editor.querySelector('[data-expand]');
  const dialog = document.querySelector('.drawing-dialog');
  const flip = editor.querySelector('[data-flip]');
  const help = dialog.querySelector('.drawing-help');
  const shortcuts = document.querySelector('.shortcut-dialog');
  const parent = editor.parentElement;
  const send = editor.querySelector('[data-send]');
  let color = 1;
  let tool = 'brush';
  let previous;
  let pointer;
  function updateHistoryButtons() {
    undoButton.disabled = !undo.length;
    redoButton.disabled = !redo.length;
  }

  function newLayer() {
    return { id: nextId++, visible: true, pixels: new Uint8Array(pixels.length) };
  }

  function composite() {
    pixels.fill(0);
    for (const layer of layers) {
      if (!layer.visible) continue;
      for (let i = 0; i < pixels.length; i++) {
        if (layer.pixels[i]) pixels[i] = layer.pixels[i];
      }
    }
    renderPixels(context, image, pixels);
  }

  // Each stroke replaces its layer buffer, so history can share unchanged layers.
  function snapshot() {
    return { layers: layers.map(layer => ({ ...layer })), active, selectedLayers, selection };
  }

  function remember(state) {
    undo.push(state);
    if (undo.length > 100) undo.shift();
    redo.length = 0;
    updateHistoryButtons();
  }

  function renderLayers() {
    const focused = document.activeElement;
    const focusIndex = focused?.dataset.layer ?? focused?.dataset.visibility;
    const focusType = focused?.hasAttribute('data-visibility') ? 'visibility' : 'layer';
    const scroll = layerList.scrollTop;
    layerList.replaceChildren();
    addLayer.disabled = layers.length >= maxLayers;
    deleteLayer.disabled = layers.length === 1;
    clearLayer.disabled = !layers[active].pixels.some(Boolean);
    for (let index = layers.length - 1; index >= 0; index--) {
      const layer = layers[index];
      const row = document.createElement('div');
      row.className = 'layer-row';
      row.classList.toggle('is-hidden', !layer.visible);
      const select = document.createElement('button');
      select.type = 'button';
      select.className = 'aero-button';
      select.dataset.layer = index;
      const label = document.createElement('span');
      label.textContent = 'Layer ';
      select.append(label, String(layer.id));
      select.setAttribute('aria-label', 'Layer ' + layer.id);
      select.title = 'Ctrl + click to select multiple layers';
      select.setAttribute('aria-pressed', String(selectedLayers.has(index)));
      select.setAttribute('aria-current', String(active === index));
      select.onclick = event => {
        finishStroke();
        selectedLayers = event.ctrlKey || multi.getAttribute('aria-pressed') === 'true'
          ? new Set(selectedLayers) : new Set();
        if (selectedLayers.has(index) && selectedLayers.size > 1) {
          selectedLayers.delete(index);
          if (index === active) active = [...selectedLayers].pop();
        } else {
          selectedLayers.add(index);
          active = index;
        }
        status.textContent = '';
        renderLayers();
      };
      const eye = document.createElement('button');
      eye.type = 'button';
      eye.className = 'aero-button';
      eye.dataset.visibility = index;
      eye.title = (layer.visible ? 'Hide' : 'Show') + ' layer ' + layer.id;
      eye.setAttribute('aria-label', eye.title);
      const icon = document.createElement('img');
      icon.src = 'assets/images/site/icons/' + (layer.visible ? 'openeye' : 'closedeye') + '.png';
      icon.width = icon.height = 22;
      icon.alt = '';
      eye.append(icon);
      eye.onclick = () => {
        finishStroke();
        remember(snapshot());
        layer.visible = !layer.visible;
        refreshLayers();
      };
      row.append(eye, select);
      layerList.append(row);
    }
    layerList.scrollTop = scroll;
    if (focusIndex !== undefined) {
      layerList.querySelector('[data-' + focusType + '="' + focusIndex + '"]')?.focus({ preventScroll: true });
    }
    if (focusType === 'visibility') return;
    const selected = layerList.querySelector('[aria-current="true"]');
    if (selected.offsetTop < layerList.scrollTop) layerList.scrollTop = selected.offsetTop;
    if (selected.offsetTop + selected.offsetHeight > layerList.scrollTop + layerList.clientHeight) {
      layerList.scrollTop = selected.offsetTop + selected.offsetHeight - layerList.clientHeight;
    }
  }

  function refreshLayers() {
    composite();
    renderLayers();
    renderSelection();
    status.textContent = '';
  }

  layersToggle.onclick = () => {
    const open = layerPanel.classList.toggle('is-open');
    layersToggle.setAttribute('aria-expanded', String(open));
    if (open) renderLayers();
  };
  multi.onclick = () => {
    const enabled = multi.getAttribute('aria-pressed') === 'false';
    multi.setAttribute('aria-pressed', String(enabled));
    if (!enabled) {
      selectedLayers = new Set([active]);
      renderLayers();
    }
  };
  addLayer.onclick = () => {
    finishStroke();
    remember(snapshot());
    layers.push(newLayer());
    active = layers.length - 1;
    selectedLayers = new Set([active]);
    refreshLayers();
  };
  clearLayer.onclick = () => {
    finishStroke();
    remember(snapshot());
    layers[active].pixels = new Uint8Array(pixels.length);
    refreshLayers();
  };
  deleteLayer.onclick = () => {
    finishStroke();
    remember(snapshot());
    layers.splice(active, 1);
    active = Math.min(active, layers.length - 1);
    selectedLayers = new Set([active]);
    refreshLayers();
  };
  function finishStroke() {
    previous = undefined;
    pointer = undefined;
    canvas.parentElement.classList.remove('is-moving');
    if (beforeStroke) {
      const changed = drag ? drag.changed : beforeStroke.layers[active].pixels.some(
        (pixel, index) => pixel !== layers[active].pixels[index]
      );
      if (changed) {
        remember(beforeStroke);
        clearLayer.disabled = !layers[active].pixels.some(Boolean);
      }
    }
    drag = undefined;
    beforeStroke = undefined;
  }

  function clearSelection() {
    finishStroke();
    if (!selection) return;
    remember(snapshot());
    selection = null;
    renderSelection();
    status.textContent = '';
  }
  deselect.onclick = clearSelection;

  function restore(source, destination) {
    finishStroke();
    if (!source.length) return;
    destination.push(snapshot());
    ({ layers, active, selectedLayers, selection } = source.pop());
    updateHistoryButtons();
    refreshLayers();
  }
  undoButton.onclick = () => restore(undo, redo);
  redoButton.onclick = () => restore(redo, undo);

  const toolKeys = { b: 'brush', g: 'fill', i: 'picker', e: 'eraser', w: 'wand', m: 'rectangle', l: 'lasso' };
  const bindings = new Map();
  function shortcut(keys, label, action) {
    const row = document.createElement('div');
    const name = document.createElement('dt');
    const value = document.createElement('dd');
    const key = document.createElement('kbd');
    name.textContent = label;
    key.textContent = keys;
    value.append(key);
    row.append(name, value);
    shortcuts.querySelector('.shortcut-list').append(row);
    if (action) {
      for (const alias of keys.split(' / ')) bindings.set(alias.toLowerCase(), action);
    }
  }

  for (const [key, name] of Object.entries(toolKeys)) {
    const button = editor.querySelector('[data-tool="' + name + '"]');
    const label = button.getAttribute('aria-label');
    button.title = label + ' (' + key.toUpperCase() + ')';
    button.setAttribute('aria-keyshortcuts', key);
    shortcut(key.toUpperCase(), label, () => button.click());
  }
  function resizeBrush(step) {
    size.value = Number(size.value) + step;
    size.oninput();
  }
  shortcut('[ / -', 'Smaller brush', () => resizeBrush(-1));
  shortcut('] / +', 'Larger brush', () => resizeBrush(1));
  editor.querySelector('[data-smaller]').onclick = () => resizeBrush(-1);
  editor.querySelector('[data-larger]').onclick = () => resizeBrush(1);
  shortcut('R', 'Round / square brush', () => { shape.value = shape.value === 'circle' ? 'square' : 'circle'; });
  shortcut('F', 'Flip canvas view', () => flip.click());
  shortcut('N', 'New layer', () => addLayer.click());
  shortcut('H', 'Hide / show active layer', () => layerList.querySelector('[data-visibility="' + active + '"]').click());
  shortcut('Ctrl + click', 'Select multiple layers');
  shortcut('Ctrl + drag', 'Move selection or layers');
  shortcut('Ctrl+D', 'Deselect', clearSelection);
  shortcut('Esc', 'Deselect or close editor');
  shortcut('Ctrl+Z', 'Undo', () => undoButton.click());
  shortcut('Ctrl+Y / Ctrl+Shift+Z', 'Redo', () => redoButton.click());
  shortcut('Ctrl+S', 'Save PNG', () => savePNG(canvas));
  shortcut('?', 'Keyboard shortcuts', () => help.click());

  function handleKey(event) {
    if (event.altKey || event.metaKey || event.isComposing || event.defaultPrevented) return;
    if (event.key === 'Escape' && selection) {
      event.preventDefault();
      clearSelection();
      return;
    }
    if (event.target.matches('textarea, input:not([type="range"], [type="checkbox"]), [contenteditable]')) return;
    const key = (event.ctrlKey ? 'ctrl+' : '') + (event.ctrlKey && event.shiftKey ? 'shift+' : '') + event.key.toLowerCase();
    if (!dialog.open && !event.ctrlKey && !['b', 'g', 'i', 'e'].includes(key)) return;
    const action = bindings.get(key);
    if (!action) return;
    event.preventDefault();
    if (event.repeat && !['[', ']', '-', '+', 'ctrl+z', 'ctrl+y', 'ctrl+shift+z'].includes(key)) return;
    action();
  }
  editor.addEventListener('keydown', handleKey);
  dialog.querySelector('.window-head').addEventListener('keydown', handleKey);
  help.onclick = () => shortcuts.showModal();
  shortcuts.querySelector('button').onclick = () => shortcuts.close();
  shortcuts.addEventListener('keydown', event => {
    if (event.key === '?') shortcuts.close();
  });

  flip.title = 'Flip canvas horizontally (F)';
  flip.setAttribute('aria-keyshortcuts', 'F');
  flip.onclick = () => {
    finishStroke();
    outline.hidden = true;
    const flipped = canvas.parentElement.classList.toggle('is-flipped');
    flip.setAttribute('aria-pressed', String(flipped));
  };

  function selectTool(name) {
    finishStroke();
    tool = name;
    outline.hidden = true;
    for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.tool === name));
  }

  function selectColor(index) {
    color = index;
    quickColors.style.setProperty('--active-color', palette[index]);
    for (const swatch of editor.querySelectorAll('[data-color]')) {
      swatch.setAttribute('aria-pressed', String(Number(swatch.dataset.color) === color));
    }
    revealColor();
    if (tool !== 'fill') selectTool('brush');
  }

  function revealColor() {
    if (!dialog.open || swatches.scrollWidth <= swatches.clientWidth) return;
    const selected = swatches.querySelector('[aria-pressed="true"]');
    if (!selected) return;
    const strip = swatches.getBoundingClientRect();
    const button = selected.getBoundingClientRect();
    if (button.left < strip.left + 4 || button.right > strip.right - 4) {
      swatches.scrollLeft += (button.left + button.right - strip.left - strip.right) / 2;
    }
  }

  function addGroup(indices, group = document.createElement('div')) {
    for (const index of indices) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.color = index;
      button.style.backgroundColor = palette[index];
      button.title = palette[index];
      button.setAttribute('aria-label', palette[index]);
      button.onclick = () => selectColor(index);
      group.append(button);
    }
    if (group !== quickColors) swatches.append(group);
  }

  addGroup([1, palette.length - 1], quickColors);
  // The third ramp ends with a duplicate black in the Aseprite file.
  for (let start = 2; start < palette.length - 1;) {
    const count = start === 12 ? 4 : 5;
    addGroup(Array.from({ length: count }, (_, offset) => start + offset));
    start += count;
  }
  selectColor(color);
  for (const button of tools) button.onclick = () => selectTool(button.dataset.tool);
  size.oninput = () => { editor.querySelector('output').value = size.value; };

  // The outline and the stroke share the same clipped pixel spans.
  function brushRows(x, y) {
    const diameter = Number(size.value);
    const offset = Math.floor(diameter / 2);
    const radius = diameter / 2;
    const rows = [];
    for (let row = 0; row < diameter; row++) {
      const py = y + row - offset;
      if (py < 0 || py >= canvas.height) continue;
      let inset = 0;
      if (shape.value === 'circle') {
        while (Math.hypot(inset + 0.5 - radius, row + 0.5 - radius) > radius) inset++;
      }
      const left = Math.max(0, x - offset + inset);
      const right = Math.min(canvas.width, x - offset + diameter - inset);
      rows.push({ left, right, y: py });
    }
    return rows;
  }

  function stamp(x, y) {
    const index = tool === 'eraser' ? 0 : color;
    const target = layers[active].pixels;
    for (const row of brushRows(x, y)) {
      const start = row.y * canvas.width;
      if (!selection) {
        target.fill(index, start + row.left, start + row.right);
        continue;
      }
      for (let i = start + row.left; i < start + row.right; i++) {
        if (selection[i]) target[i] = index;
      }
    }
  }

  function showOutline(x, y, bounds) {
    const width = Math.round(bounds.width * devicePixelRatio);
    const height = Math.round(bounds.height * devicePixelRatio);
    if (outline.width !== width) outline.width = width;
    if (outline.height !== height) outline.height = height;
    preview.resetTransform();
    preview.clearRect(0, 0, width, height);
    preview.scale(width / canvas.width, height / canvas.height);
    const rows = brushRows(x, y);
    footprint.fill(0);
    let hasPixels = false;
    for (const row of rows) {
      const offset = row.y * canvas.width;
      for (let i = offset + row.left; i < offset + row.right; i++) {
        if (selection && !selection[i]) continue;
        footprint[i] = 1;
        hasPixels = true;
      }
    }
    if (!hasPixels) {
      outline.hidden = true;
      return;
    }
    const path = perimeter(footprint, rows[0].y * canvas.width, (rows.at(-1).y + 1) * canvas.width);
    const pixel = canvas.width / bounds.width;
    preview.lineWidth = 3 * pixel;
    preview.strokeStyle = 'white';
    preview.stroke(path);
    preview.lineWidth = pixel;
    preview.strokeStyle = 'black';
    preview.stroke(path);
    outline.hidden = false;
  }

  function perimeter(mask, start = 0, end = mask.length) {
    const path = new Path2D();
    for (let i = start; i < end; i++) {
      if (!mask[i]) continue;
      const x = i % canvas.width;
      const y = Math.floor(i / canvas.width);
      if (!mask[i - canvas.width]) {
        path.moveTo(x, y);
        path.lineTo(x + 1, y);
      }
      if (!mask[i + canvas.width]) {
        path.moveTo(x, y + 1);
        path.lineTo(x + 1, y + 1);
      }
      if (!x || !mask[i - 1]) {
        path.moveTo(x, y);
        path.lineTo(x, y + 1);
      }
      if (x === canvas.width - 1 || !mask[i + 1]) {
        path.moveTo(x + 1, y);
        path.lineTo(x + 1, y + 1);
      }
    }
    return path;
  }

  function renderSelection() {
    deselect.hidden = selectionOutline.hidden = !selection;
    if (!selection) return;
    const scale = 4;
    selectionOutline.width = canvas.width * scale;
    selectionOutline.height = canvas.height * scale;
    boundary.scale(scale, scale);
    const path = perimeter(selection);
    boundary.lineWidth = 0.75;
    boundary.strokeStyle = 'white';
    boundary.stroke(path);
    boundary.lineWidth = 0.4;
    boundary.strokeStyle = '#14101b';
    boundary.stroke(path);
  }

  function region(source, start, limit) {
    const mask = new Uint8Array(pixels.length);
    const original = source[start];
    const pending = [];
    function visit(index) {
      if (mask[index] || source[index] !== original || (limit && !limit[index])) return;
      mask[index] = 1;
      pending.push(index);
    }
    visit(start);
    while (pending.length) {
      const index = pending.pop();
      const x = index % canvas.width;
      if (x > 0) visit(index - 1);
      if (x < canvas.width - 1) visit(index + 1);
      if (index >= canvas.width) visit(index - canvas.width);
      if (index < pixels.length - canvas.width) visit(index + canvas.width);
    }
    return mask;
  }

  function fill(start) {
    const target = layers[active].pixels;
    if (target[start] === color || (selection && !selection[start])) return;
    const mask = region(target, start, selection);
    for (let i = 0; i < mask.length; i++) {
      if (mask[i]) target[i] = color;
    }
    composite();
    status.textContent = '';
  }

  function selectArea(x, y) {
    const mask = new Uint8Array(pixels.length);
    const start = drag.start;
    if (tool === 'rectangle') {
      const left = Math.min(start.x, x);
      const right = Math.max(start.x, x);
      for (let row = Math.min(start.y, y); row <= Math.max(start.y, y); row++) {
        mask.fill(1, row * canvas.width + left, row * canvas.width + right + 1);
      }
    } else {
      lasso.clearRect(0, 0, canvas.width, canvas.height);
      lasso.lineTo(x + 0.5, y + 0.5);
      lasso.fill('evenodd');
      lasso.stroke();
      const rgba = lasso.getImageData(0, 0, canvas.width, canvas.height).data;
      for (let i = 0; i < mask.length; i++) {
        if (rgba[i * 4 + 3] >= 128) mask[i] = 1;
      }
      mask[y * canvas.width + x] = 1;
    }
    selection = mask;
    drag.changed = true;
    renderSelection();
  }

  function moveArea(x, y) {
    const dx = x - drag.start.x;
    const dy = y - drag.start.y;
    const mask = beforeStroke.selection;
    const moved = mask && new Uint8Array(mask.length);
    const targets = [];
    for (const index of selectedLayers) {
      const source = beforeStroke.layers[index];
      if (!source.visible) continue;
      const target = source.pixels.slice();
      layers[index].pixels = target;
      targets.push({ source: source.pixels, target });
      if (!mask) target.fill(0);
      else {
        for (let i = 0; i < mask.length; i++) {
          if (mask[i]) target[i] = 0;
        }
      }
    }
    for (let i = 0; i < pixels.length; i++) {
      if (mask && !mask[i]) continue;
      const px = i % canvas.width + dx;
      const py = Math.floor(i / canvas.width) + dy;
      if (px < 0 || py < 0 || px >= canvas.width || py >= canvas.height) continue;
      const dest = py * canvas.width + px;
      if (moved) moved[dest] = 1;
      for (const { source, target } of targets) {
        if (source[i]) target[dest] = source[i];
      }
    }
    selection = moved?.some(Boolean) ? moved : null;
    drag.changed = dx !== 0 || dy !== 0;
    composite();
    renderSelection();
  }

  function pixelAt(event, bounds) {
    const column = Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width);
    const x = canvas.parentElement.classList.contains('is-flipped') ? canvas.width - 1 - column : column;
    const y = Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height);
    return {
      x: Math.max(0, Math.min(canvas.width - 1, x)),
      y: Math.max(0, Math.min(canvas.height - 1, y))
    };
  }

  function draw(event, hoverOnly = false) {
    const bounds = canvas.getBoundingClientRect();
    const { x, y } = pixelAt(event, bounds);
    const inside = event.clientX >= bounds.left && event.clientX < bounds.right
      && event.clientY >= bounds.top && event.clientY < bounds.bottom;
    const moving = drag?.moving || (hoverOnly && (event.ctrlKey || tool === 'move'));
    canvas.parentElement.classList.toggle('is-moving', !!moving);
    if (!moving && inside && layers[active].visible && event.pointerType !== 'touch' && (tool === 'brush' || tool === 'eraser')) {
      showOutline(x, y, bounds);
    } else {
      outline.hidden = true;
    }
    if (hoverOnly) return;
    if (drag) {
      if (drag.moving) moveArea(x, y);
      else selectArea(x, y);
      return;
    }
    if (tool === 'wand') {
      remember(snapshot());
      selection = region(pixels, y * canvas.width + x);
      renderSelection();
      return;
    }
    if (tool === 'fill') {
      fill(y * canvas.width + x);
      return;
    }
    if (tool === 'picker') {
      const picked = pixels[y * canvas.width + x];
      if (picked) selectColor(picked);
      else selectTool('eraser');
      return;
    }
    const start = previous || { x, y };
    const steps = Math.max(1, Math.abs(x - start.x), Math.abs(y - start.y));
    for (let i = 1; i <= steps; i++) {
      stamp(Math.round(start.x + (x - start.x) * i / steps), Math.round(start.y + (y - start.y) * i / steps));
    }
    previous = { x, y };
    composite();
    status.textContent = '';
  }

  function setZoom(scale, x, y) {
    zoom = Math.max(1, Math.min(6, scale));
    panX = Math.max(frame.clientWidth * (1 - zoom), Math.min(0, x));
    panY = Math.max(frame.clientHeight * (1 - zoom), Math.min(0, y));
    surface.style.transform = zoom === 1 ? '' : `translate(${panX}px, ${panY}px) scale(${zoom})`;
    resetZoom.hidden = zoom === 1;
    resetZoom.textContent = Math.round(zoom * 100) + '%';
    resetZoom.setAttribute('aria-label', 'Reset zoom from ' + resetZoom.textContent);
  }
  resetZoom.onclick = () => setZoom(1, 0, 0);
  window.addEventListener('resize', () => {
    if (dialog.open && zoom > 1) setZoom(zoom, panX, panY);
  });

  function touchGeometry() {
    const [a, b] = touches.values();
    const rect = frame.getBoundingClientRect();
    return {
      x: (a.clientX + b.clientX) / 2 - rect.left - frame.clientLeft,
      y: (a.clientY + b.clientY) / 2 - rect.top - frame.clientTop,
      distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    };
  }

  function cancelGesture() {
    if (beforeStroke) {
      ({ layers, active, selectedLayers, selection } = beforeStroke);
      beforeStroke = drag = undefined;
      refreshLayers();
    }
    finishStroke();
  }

  function beginPaint() {
    if (!layers[active].visible) {
      status.textContent = 'Show the selected layer before drawing.';
      return false;
    }
    beforeStroke = snapshot();
    layers[active].pixels = layers[active].pixels.slice();
    return true;
  }

  canvas.onpointerdown = event => {
    if (event.button !== 0) return;
    if (event.pointerType === 'touch' && dialog.open) {
      if (pointer !== undefined && !touches.size) return;
      touches.set(event.pointerId, event);
      canvas.setPointerCapture(event.pointerId);
      if (touches.size === 2) {
        cancelGesture();
        pinch = { ...touchGeometry(), zoom, panX, panY };
      }
      if (touches.size > 1) return;
      // A second finger can turn a tap into a pinch before applying a one-tap tool.
      if (['fill', 'wand', 'picker'].includes(tool)) return;
    }
    if (pointer !== undefined) return;
    canvas.focus({ preventScroll: true });
    const moving = event.ctrlKey || tool === 'move';
    if (moving || tool === 'rectangle' || tool === 'lasso') {
      const { x, y } = pixelAt(event, canvas.getBoundingClientRect());
      if (moving && selection && !selection[y * canvas.width + x]) return;
      if (moving && ![...selectedLayers].some(index => layers[index].visible)) {
        status.textContent = 'Show a selected layer before moving it.';
        return;
      }
      beforeStroke = snapshot();
      drag = { start: { x, y }, moving, changed: false };
      if (!drag.moving && tool === 'lasso') {
        lasso.beginPath();
        lasso.moveTo(x + 0.5, y + 0.5);
      }
      status.textContent = '';
    } else if (tool !== 'picker' && tool !== 'wand') {
      if (!beginPaint()) return;
    }
    if (drag || tool === 'brush' || tool === 'eraser') {
      pointer = event.pointerId;
      if (!touches.has(pointer)) canvas.setPointerCapture(pointer);
    }
    if (!drag?.moving) draw(event);
    if (!drag && tool === 'fill') finishStroke();
  };
  canvas.onpointerenter = event => draw(event, true);
  canvas.onpointermove = event => {
    if (touches.has(event.pointerId)) {
      touches.set(event.pointerId, event);
      if (pinch) {
        if (touches.size === 2) {
          const current = touchGeometry();
          const next = Math.max(1, Math.min(6, pinch.zoom * current.distance / pinch.distance));
          const ratio = next / pinch.zoom;
          setZoom(next, current.x - (pinch.x - pinch.panX) * ratio, current.y - (pinch.y - pinch.panY) * ratio);
        }
        return;
      }
    }
    draw(event, event.pointerId !== pointer);
  };
  canvas.onpointerup = event => {
    if (touches.delete(event.pointerId)) {
      if (pinch) {
        if (!touches.size) pinch = undefined;
        return;
      }
      if (pointer === undefined && ['fill', 'wand', 'picker'].includes(tool)) {
        if (tool === 'fill' && !beginPaint()) return;
        draw(event);
        finishStroke();
        return;
      }
    }
    if (event.pointerId !== pointer) return;
    if (drag) draw(event);
    finishStroke();
  };
  canvas.onpointerleave = () => {
    outline.hidden = true;
    canvas.parentElement.classList.remove('is-moving');
  };
  canvas.onpointercancel = event => {
    canvas.onpointerleave();
    touches.delete(event.pointerId);
    if (!touches.size) pinch = undefined;
    if (event.pointerId === pointer) cancelGesture();
  };
  canvas.onlostpointercapture = event => {
    if (!event || event.pointerId === pointer) finishStroke();
  };
  refreshLayers();

  expand.onclick = () => {
    dialog.append(editor);
    dialog.showModal();
    revealColor();
  };
  dialog.querySelector('.drawing-close').onclick = () => dialog.close();
  dialog.onclose = () => {
    finishStroke();
    touches.clear();
    pinch = undefined;
    setZoom(1, 0, 0);
    if (flip.getAttribute('aria-pressed') === 'true') flip.click();
    parent.append(editor);
    if (['rectangle', 'lasso', 'wand', 'move'].includes(tool)) selectTool('brush');
    if (!layers[active].visible) {
      const visible = layers.map(layer => layer.visible).lastIndexOf(true);
      if (visible >= 0) {
        active = visible;
        selectedLayers = new Set([active]);
        renderLayers();
      }
    }
    expand.focus();
  };
  editor.querySelector('[data-save]').onclick = () => savePNG(canvas);
  send.onclick = async () => {
    if (!pixels.some(value => value)) {
      status.textContent = 'Draw something first!';
      return;
    }
    send.disabled = true;
    status.textContent = 'Sending…';
    const waiting = setTimeout(() => {
      status.textContent = 'Still waiting for Firestore. Keep this page open and check your connection.';
    }, 8000);
    try {
      await window.wolnoVisitors.sendDrawing(pixels.slice());
      status.textContent = 'Drawing sent! Thanks!';
    } catch (error) {
      if (error.code === 'permission-denied') {
        status.textContent = 'Firestore rejected this drawing. Check your account or try again later.';
      } else if (error.message === 'profile-unavailable') {
        status.textContent = 'Your profile is unavailable. Try again or send anonymously.';
      } else {
        status.textContent = 'Could not send your drawing. Check your connection and try again.';
      }
    } finally {
      clearTimeout(waiting);
      send.disabled = false;
    }
  };
  return { paint, savePNG };
})();
