/* Crop tool. A canvas with a draggable selection, fixed ratios and a live
   preview of the exact crop. The image never leaves the page. */
(function () {
  'use strict';

  var root = document.querySelector('[data-tool="crop"]');
  if (!root || !window.PF) { return; }

  var t = PF.texts();
  var stage = root.querySelector('[data-stage]');
  var ctx = stage.getContext('2d');
  var input = root.querySelector('[data-files]');
  var drop = root.querySelector('[data-drop]');
  var preview = root.querySelector('[data-preview]');
  var pctx = preview.getContext('2d');
  var previewEmpty = root.querySelector('[data-preview-empty]');
  var ratioButtons = root.querySelectorAll('[data-ratio]');
  var readout = root.querySelector('[data-readout]');
  var downloadBtn = root.querySelector('[data-download]');
  var resetBtn = root.querySelector('[data-reset]');
  var statusEl = root.querySelector('[data-status]');
  var errorEl = root.querySelector('[data-error]');
  var metaEl = root.querySelector('[data-file-meta]');
  var stageEmpty = root.querySelector('[data-stage-empty]');

  var state = {
    image: null,
    file: null,
    type: '',
    ratio: 0,
    sel: null,
    drag: null,
    dispW: 0,
    dispH: 0,
    dpr: Math.min(2, window.devicePixelRatio || 1),
    blob: null
  };

  function imageScale() {
    return state.image.width / state.dispW;
  }

  function clampSelection(rect) {
    var w = Math.min(rect.w, state.dispW);
    var h = Math.min(rect.h, state.dispH);
    var x = Math.min(Math.max(0, rect.x), state.dispW - w);
    var y = Math.min(Math.max(0, rect.y), state.dispH - h);
    return { x: x, y: y, w: w, h: h };
  }

  function fitRatio(boxWidth, boxHeight) {
    if (!state.ratio) {
      return { x: 0, y: 0, w: boxWidth, h: boxHeight };
    }
    var w = boxWidth;
    var h = w / state.ratio;
    if (h > boxHeight) {
      h = boxHeight;
      w = h * state.ratio;
    }
    return { x: (state.dispW - w) / 2, y: (state.dispH - h) / 2, w: w, h: h };
  }

  function defaultSelection() {
    var insetX = state.dispW * 0.08;
    var insetY = state.dispH * 0.08;
    var box = fitRatio(state.dispW - insetX * 2, state.dispH - insetY * 2);
    return clampSelection(box);
  }

  function draw() {
    if (!state.image) { return; }
    var dpr = state.dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, state.dispW, state.dispH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(state.image.source, 0, 0, state.dispW, state.dispH);

    var sel = state.sel;
    if (!sel || sel.w < 2 || sel.h < 2) { return; }

    ctx.fillStyle = 'rgba(10, 12, 10, 0.55)';
    ctx.fillRect(0, 0, state.dispW, sel.y);
    ctx.fillRect(0, sel.y + sel.h, state.dispW, state.dispH - sel.y - sel.h);
    ctx.fillRect(0, sel.y, sel.x, sel.h);
    ctx.fillRect(sel.x + sel.w, sel.y, state.dispW - sel.x - sel.w, sel.h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    for (var i = 1; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(sel.x + (sel.w / 3) * i, sel.y);
      ctx.lineTo(sel.x + (sel.w / 3) * i, sel.y + sel.h);
      ctx.moveTo(sel.x, sel.y + (sel.h / 3) * i);
      ctx.lineTo(sel.x + sel.w, sel.y + (sel.h / 3) * i);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(sel.x + 1, sel.y + 1, sel.w - 2, sel.h - 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(sel.x + 0.5, sel.y + 0.5, sel.w - 1, sel.h - 1);

    var corners = [
      [sel.x, sel.y],
      [sel.x + sel.w, sel.y],
      [sel.x, sel.y + sel.h],
      [sel.x + sel.w, sel.y + sel.h]
    ];
    var size = 10;
    corners.forEach(function (corner) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(corner[0] - size / 2, corner[1] - size / 2, size, size);
      ctx.strokeStyle = 'rgba(15, 17, 13, 0.85)';
      ctx.lineWidth = 1;
      ctx.strokeRect(corner[0] - size / 2 + 0.5, corner[1] - size / 2 + 0.5, size - 1, size - 1);
    });
  }

  function updatePreview() {
    if (!state.image || !state.sel) { return; }
    var sel = state.sel;
    var k = imageScale();
    var sx = Math.max(0, Math.round(sel.x * k));
    var sy = Math.max(0, Math.round(sel.y * k));
    var sw = Math.max(1, Math.min(state.image.width - sx, Math.round(sel.w * k)));
    var sh = Math.max(1, Math.min(state.image.height - sy, Math.round(sel.h * k)));

    var scale = Math.min(1, 340 / sw);
    preview.width = Math.max(1, Math.round(sw * scale));
    preview.height = Math.max(1, Math.round(sh * scale));
    pctx.clearRect(0, 0, preview.width, preview.height);
    if (state.type === 'image/jpeg') {
      pctx.fillStyle = '#ffffff';
      pctx.fillRect(0, 0, preview.width, preview.height);
    }
    pctx.imageSmoothingEnabled = true;
    pctx.imageSmoothingQuality = 'high';
    pctx.drawImage(state.image.source, sx, sy, sw, sh, 0, 0, preview.width, preview.height);

    previewEmpty.hidden = true;
    preview.hidden = false;
    readout.textContent = sw + ' × ' + sh + ' px';
    state.blob = null;
  }

  function refresh() {
    draw();
    updatePreview();
  }

  function fitStage(keepSelection) {
    if (!state.image) { return; }
    var wrap = stage.parentElement.clientWidth - 26;
    var maxHeight = 540;
    var scale = Math.min(wrap / state.image.width, maxHeight / state.image.height, 1);
    var nextW = Math.max(60, Math.round(state.image.width * scale));
    var nextH = Math.max(45, Math.round(state.image.height * scale));
    var prevW = state.dispW || nextW;
    var prevH = state.dispH || nextH;

    state.dpr = Math.min(2, window.devicePixelRatio || 1);
    state.dispW = nextW;
    state.dispH = nextH;
    stage.width = Math.round(nextW * state.dpr);
    stage.height = Math.round(nextH * state.dpr);
    stage.style.width = nextW + 'px';
    stage.style.height = nextH + 'px';

    if (keepSelection && state.sel) {
      var fx = nextW / prevW;
      var fy = nextH / prevH;
      state.sel = clampSelection({
        x: state.sel.x * fx,
        y: state.sel.y * fy,
        w: state.sel.w * fx,
        h: state.sel.h * fy
      });
    } else {
      state.sel = defaultSelection();
    }
    refresh();
  }

  function pointFromEvent(event) {
    var rect = stage.getBoundingClientRect();
    var scale = state.dispW / rect.width;
    return {
      x: (event.clientX - rect.left) * scale,
      y: (event.clientY - rect.top) * scale
    };
  }

  function near(point, x, y, radius) {
    return Math.abs(point.x - x) <= radius && Math.abs(point.y - y) <= radius;
  }

  function handleAt(point) {
    var sel = state.sel;
    if (!sel) { return ''; }
    var radius = 14;
    var right = sel.x + sel.w;
    var bottom = sel.y + sel.h;
    if (near(point, sel.x, sel.y, radius)) { return 'nw'; }
    if (near(point, right, sel.y, radius)) { return 'ne'; }
    if (near(point, sel.x, bottom, radius)) { return 'sw'; }
    if (near(point, right, bottom, radius)) { return 'se'; }
    return '';
  }

  function insideSelection(point) {
    var sel = state.sel;
    return !!sel && point.x > sel.x && point.x < sel.x + sel.w &&
      point.y > sel.y && point.y < sel.y + sel.h;
  }

  function onPointerDown(event) {
    if (!state.image) { return; }
    var point = pointFromEvent(event);
    var handle = handleAt(point);
    event.preventDefault();
    stage.focus({ preventScroll: true });

    if (handle) {
      state.drag = { mode: 'resize', handle: handle, start: point, orig: Object.assign({}, state.sel) };
    } else if (insideSelection(point)) {
      state.drag = { mode: 'move', start: point, orig: Object.assign({}, state.sel) };
    } else {
      state.drag = { mode: 'new', start: point };
      state.sel = clampSelection({ x: point.x, y: point.y, w: 1, h: 1 });
    }
    if (stage.setPointerCapture) {
      try { stage.setPointerCapture(event.pointerId); } catch (error) { /* not fatal */ }
    }
    refresh();
  }

  function onPointerMove(event) {
    if (!state.image) { return; }
    var point = pointFromEvent(event);

    if (!state.drag) {
      var hover = handleAt(point);
      stage.style.cursor = hover ? (hover === 'nw' || hover === 'se' ? 'nwse-resize' : 'nesw-resize')
        : (insideSelection(point) ? 'move' : 'crosshair');
      return;
    }

    event.preventDefault();
    var drag = state.drag;

    if (drag.mode === 'move') {
      var dx = point.x - drag.start.x;
      var dy = point.y - drag.start.y;
      state.sel = clampSelection({
        x: drag.orig.x + dx,
        y: drag.orig.y + dy,
        w: drag.orig.w,
        h: drag.orig.h
      });
    } else if (drag.mode === 'new') {
      state.sel = rectFrom(drag.start, point);
    } else {
      state.sel = rectFromResize(drag, point);
    }
    refresh();
  }

  function rectFrom(start, point) {
    var dx = point.x - start.x;
    var dy = point.y - start.y;
    var w = Math.abs(dx);
    var h = Math.abs(dy);
    var min = 24;

    if (state.ratio) {
      if (w / Math.max(h, 0.001) > state.ratio) {
        h = w / state.ratio;
      } else {
        w = h * state.ratio;
      }
      if (w < min) { w = min; h = w / state.ratio; }
      if (h < min) { h = min; w = h * state.ratio; }
    } else {
      w = Math.max(w, min);
      h = Math.max(h, min);
    }

    var dirX = dx < 0 ? -1 : 1;
    var dirY = dy < 0 ? -1 : 1;
    var maxW = dirX > 0 ? state.dispW - start.x : start.x;
    var maxH = dirY > 0 ? state.dispH - start.y : start.y;
    var factor = Math.min(1, maxW / w, maxH / h);
    w *= factor;
    h *= factor;

    return clampSelection({
      x: dirX > 0 ? start.x : start.x - w,
      y: dirY > 0 ? start.y : start.y - h,
      w: w,
      h: h
    });
  }

  function rectFromResize(drag, point) {
    var orig = drag.orig;
    var handle = drag.handle;
    var anchorX = handle.indexOf('w') !== -1 ? orig.x + orig.w : orig.x;
    var anchorY = handle.indexOf('n') !== -1 ? orig.y + orig.h : orig.y;
    var dirX = point.x >= anchorX ? 1 : -1;
    var dirY = point.y >= anchorY ? 1 : -1;
    var w = Math.abs(point.x - anchorX);
    var h = Math.abs(point.y - anchorY);
    var min = 24;

    if (state.ratio) {
      if (w / Math.max(h, 0.001) > state.ratio) {
        h = w / state.ratio;
      } else {
        w = h * state.ratio;
      }
      if (w < min) { w = min; h = w / state.ratio; }
      if (h < min) { h = min; w = h * state.ratio; }
    } else {
      w = Math.max(w, min);
      h = Math.max(h, min);
    }

    var maxW = dirX > 0 ? state.dispW - anchorX : anchorX;
    var maxH = dirY > 0 ? state.dispH - anchorY : anchorY;
    var factor = Math.min(1, maxW / w, maxH / h);
    w *= factor;
    h *= factor;

    return clampSelection({
      x: dirX > 0 ? anchorX : anchorX - w,
      y: dirY > 0 ? anchorY : anchorY - h,
      w: w,
      h: h
    });
  }

  function onPointerUp() {
    state.drag = null;
  }

  function onKeyDown(event) {
    if (!state.image || !state.sel) { return; }
    var step = event.shiftKey ? 10 : 1;
    var dx = 0;
    var dy = 0;
    if (event.key === 'ArrowLeft') { dx = -step; }
    else if (event.key === 'ArrowRight') { dx = step; }
    else if (event.key === 'ArrowUp') { dy = -step; }
    else if (event.key === 'ArrowDown') { dy = step; }
    else { return; }
    event.preventDefault();
    state.sel = clampSelection({
      x: state.sel.x + dx,
      y: state.sel.y + dy,
      w: state.sel.w,
      h: state.sel.h
    });
    refresh();
  }

  function setRatio(ratio, pressedButton) {
    state.ratio = ratio;
    Array.prototype.forEach.call(ratioButtons, function (button) {
      button.setAttribute('aria-pressed', button === pressedButton ? 'true' : 'false');
    });
    if (state.image) {
      state.sel = defaultSelection();
      refresh();
    }
  }

  function loadFile(files) {
    if (!files.length) { return; }
    var problems = [];
    var chosen = null;
    files.forEach(function (candidate) {
      if (chosen) { return; }
      var check = PF.validate(candidate);
      if (check.ok) {
        chosen = { file: candidate, type: check.type };
      } else {
        problems.push(candidate.name + ' — ' + check.message);
      }
    });
    if (files.length > 1) { problems.push(t.oneOnly); }
    if (problems.length) {
      PF.showStatus(errorEl, problems.slice(0, 2).join(' '), 'error');
    } else {
      PF.showStatus(errorEl, '', '');
    }
    if (!chosen) { return; }

    PF.showStatus(statusEl, '', '');
    PF.loadImage(chosen.file).then(function (image) {
      if (state.image) { state.image.release(); }
      if (image.width > PF.MAX_SIDE || image.height > PF.MAX_SIDE) {
        image.release();
        PF.showStatus(errorEl, t.huge, 'error');
        return;
      }
      state.image = image;
      state.file = chosen.file;
      state.type = chosen.type;
      state.blob = null;
      stageEmpty.hidden = true;
      stage.hidden = false;
      downloadBtn.disabled = false;
      resetBtn.disabled = false;
      metaEl.textContent = chosen.file.name + ' · ' + image.width + ' × ' + image.height + ' px · ' +
        PF.formatBytes(chosen.file.size);
      fitStage(false);
    }).catch(function (error) {
      PF.showStatus(errorEl, error.message, 'error');
    });
  }

  function download() {
    if (!state.image || !state.sel) { return; }
    var k = imageScale();
    var sx = Math.max(0, Math.round(state.sel.x * k));
    var sy = Math.max(0, Math.round(state.sel.y * k));
    var sw = Math.max(1, Math.min(state.image.width - sx, Math.round(state.sel.w * k)));
    var sh = Math.max(1, Math.min(state.image.height - sy, Math.round(state.sel.h * k)));

    downloadBtn.disabled = true;
    PF.showStatus(statusEl, t.working + '…', '');

    var canvas = PF.drawImage(state.image.source, state.image.width, state.image.height,
      state.type === 'image/jpeg' ? '#ffffff' : null);
    var out = PF.makeCanvas(sw, sh);
    var octx = out.getContext('2d');
    if (state.type === 'image/jpeg') {
      octx.fillStyle = '#ffffff';
      octx.fillRect(0, 0, sw, sh);
    }
    octx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    var quality = state.type === 'image/png' ? undefined : 0.92;
    PF.toBlob(out, state.type, quality).then(function (blob) {
      downloadBtn.disabled = false;
      state.blob = blob;
      PF.save(blob, PF.outputName(state.file.name, state.type, '-crop-' + sw + 'x' + sh));
      PF.showStatus(statusEl, (PF.isArabic() ? 'تم حفظ الملف: ' : 'Saved ') +
        sw + ' × ' + sh + ' px · ' + PF.formatBytes(blob.size), 'ok');
    }).catch(function (error) {
      downloadBtn.disabled = false;
      PF.showStatus(errorEl, error.message, 'error');
      PF.showStatus(statusEl, '', '');
    });
  }

  Array.prototype.forEach.call(ratioButtons, function (button) {
    button.addEventListener('click', function () {
      var ratio = Number(button.getAttribute('data-ratio')) || 0;
      setRatio(ratio, button);
    });
  });

  stage.addEventListener('pointerdown', onPointerDown);
  stage.addEventListener('pointermove', onPointerMove);
  stage.addEventListener('pointerup', onPointerUp);
  stage.addEventListener('pointercancel', onPointerUp);
  stage.addEventListener('keydown', onKeyDown);
  downloadBtn.addEventListener('click', download);
  resetBtn.addEventListener('click', function () {
    if (!state.image) { return; }
    state.sel = defaultSelection();
    refresh();
  });

  window.addEventListener('resize', function () {
    window.clearTimeout(fitStage.timer);
    fitStage.timer = window.setTimeout(function () { fitStage(true); }, 160);
  });

  PF.setupDropzone(drop, input, loadFile);

  stage.hidden = true;
  preview.hidden = true;
  downloadBtn.disabled = true;
}());
