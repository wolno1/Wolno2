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

  function paint(canvas, pixels) {
    // Keep the original aspect ratio of submissions made before the wide canvas.
    canvas.width = pixels.length === 19200 ? 160 : 192;
    canvas.height = pixels.length / canvas.width;
    const context = canvas.getContext('2d');
    const colors = palette.map(hex => [
      parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5), 16), 255
    ]);
    const image = context.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < pixels.length; i++) {
      image.data.set(colors[pixels[i]] || colors[0], i * 4);
    }
    context.putImageData(image, 0, 0);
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
  const context = canvas.getContext('2d');
  const outline = editor.querySelector('.brush-outline');
  const preview = outline.getContext('2d');
  const pixels = new Uint8Array(canvas.width * canvas.height);
  const undo = [];
  const redo = [];
  let beforeStroke;
  const swatches = editor.querySelector('.drawing-palette');
  const moreColors = editor.querySelector('[data-more-colors]');
  const size = editor.querySelector('input[type="range"]');
  const shape = editor.querySelector('select');
  const tools = editor.querySelectorAll('[data-tool]');
  const status = editor.querySelector('[role="status"]');
  const expand = editor.querySelector('[data-expand]');
  const dialog = document.querySelector('.drawing-dialog');
  const parent = editor.parentElement;
  const send = editor.querySelector('[data-send]');
  let color = 1;
  let tool = 'brush';
  let previous;
  let pointer;
  paint(canvas, pixels);

  function finishStroke() {
    previous = undefined;
    pointer = undefined;
    if (beforeStroke?.some((pixel, index) => pixel !== pixels[index])) {
      undo.push(beforeStroke);
      if (undo.length > 100) undo.shift();
      redo.length = 0;
    }
    beforeStroke = undefined;
  }

  editor.addEventListener('keydown', event => {
    if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    finishStroke();
    const source = key === 'z' ? undo : redo;
    const destination = key === 'z' ? redo : undo;
    if (!source.length) return;
    destination.push(pixels.slice());
    pixels.set(source.pop());
    paint(canvas, pixels);
    status.textContent = '';
  });

  function selectTool(name) {
    tool = name;
    outline.hidden = true;
    for (const button of tools) button.setAttribute('aria-pressed', String(button.dataset.tool === name));
  }

  function selectColor(index) {
    color = index;
    for (const swatch of swatches.querySelectorAll('button')) {
      swatch.setAttribute('aria-pressed', String(Number(swatch.dataset.color) === color));
    }
    if (tool !== 'fill') selectTool('brush');
  }

  function addGroup(indices) {
    const group = document.createElement('div');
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
    swatches.append(group);
  }

  addGroup([1, palette.length - 1]);
  // The third ramp ends with a duplicate black in the Aseprite file.
  for (let start = 2; start < palette.length - 1;) {
    const count = start === 12 ? 4 : 5;
    addGroup(Array.from({ length: count }, (_, offset) => start + offset));
    start += count;
  }
  selectColor(color);
  moreColors.onclick = () => {
    const expanded = moreColors.getAttribute('aria-expanded') === 'false';
    moreColors.setAttribute('aria-expanded', String(expanded));
    moreColors.textContent = expanded ? 'Fewer colors' : 'More colors';
  };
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
    context.fillStyle = palette[index];
    for (const row of brushRows(x, y)) {
      const start = row.y * canvas.width;
      pixels.fill(index, start + row.left, start + row.right);
      context.fillRect(row.left, row.y, row.right - row.left, 1);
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
    const path = new Path2D();
    path.moveTo(rows[0].left, rows[0].y);
    for (const row of rows) {
      path.lineTo(row.right, row.y);
      path.lineTo(row.right, row.y + 1);
    }
    for (let i = rows.length - 1; i >= 0; i--) {
      const row = rows[i];
      path.lineTo(row.left, row.y + 1);
      path.lineTo(row.left, row.y);
    }
    path.closePath();
    const pixel = canvas.width / bounds.width;
    preview.lineWidth = 3 * pixel;
    preview.strokeStyle = 'white';
    preview.stroke(path);
    preview.lineWidth = pixel;
    preview.strokeStyle = 'black';
    preview.stroke(path);
    outline.hidden = false;
  }

  function fill(start) {
    const original = pixels[start];
    if (original === color) return;
    const pending = [];
    function visit(index) {
      if (pixels[index] !== original) return;
      pixels[index] = color;
      pending.push(index);
    }
    visit(start);
    context.fillStyle = palette[color];
    while (pending.length) {
      const index = pending.pop();
      const x = index % canvas.width;
      context.fillRect(x, Math.floor(index / canvas.width), 1, 1);
      if (x > 0) visit(index - 1);
      if (x < canvas.width - 1) visit(index + 1);
      if (index >= canvas.width) visit(index - canvas.width);
      if (index < pixels.length - canvas.width) visit(index + canvas.width);
    }
    status.textContent = '';
  }

  function draw(event, hoverOnly = false) {
    const bounds = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(canvas.width - 1, Math.floor((event.clientX - bounds.left) * canvas.width / bounds.width)));
    const y = Math.max(0, Math.min(canvas.height - 1, Math.floor((event.clientY - bounds.top) * canvas.height / bounds.height)));
    const inside = event.clientX >= bounds.left && event.clientX < bounds.right
      && event.clientY >= bounds.top && event.clientY < bounds.bottom;
    if (inside && event.pointerType !== 'touch' && (tool === 'brush' || tool === 'eraser')) {
      showOutline(x, y, bounds);
    } else {
      outline.hidden = true;
    }
    if (hoverOnly) return;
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
    status.textContent = '';
  }

  canvas.onpointerdown = event => {
    if (pointer !== undefined || event.button !== 0) return;
    canvas.focus({ preventScroll: true });
    if (tool !== 'picker') beforeStroke = pixels.slice();
    if (tool === 'brush' || tool === 'eraser') {
      pointer = event.pointerId;
      canvas.setPointerCapture(pointer);
    }
    draw(event);
    if (tool === 'fill') finishStroke();
  };
  canvas.onpointerenter = event => draw(event, true);
  canvas.onpointermove = event => draw(event, event.pointerId !== pointer);
  canvas.onpointerleave = () => { outline.hidden = true; };
  canvas.onpointercancel = canvas.onpointerleave;
  canvas.onlostpointercapture = finishStroke;

  expand.onclick = () => {
    if (dialog.open) {
      dialog.close();
      return;
    }
    dialog.append(editor);
    expand.textContent = 'Shrink';
    dialog.showModal();
  };
  dialog.querySelector('.drawing-close').onclick = () => dialog.close();
  dialog.onclose = () => {
    parent.append(editor);
    expand.textContent = 'Enlarge';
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
