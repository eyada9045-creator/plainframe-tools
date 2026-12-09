/* Resize tool. One image, pixels or percent, aspect ratio locked by default.
   Preview and output size are produced in the browser; nothing is uploaded. */
(function () {
  'use strict';

  var root = document.querySelector('[data-tool="resize"]');
  if (!root || !window.PF) { return; }

  var t = PF.texts();
  var input = root.querySelector('[data-files]');
  var drop = root.querySelector('[data-drop]');
  var widthInput = root.querySelector('[data-width]');
  var heightInput = root.querySelector('[data-height]');
  var percentInput = root.querySelector('[data-percent]');
  var percentField = root.querySelector('[data-percent-field]');
  var pixelFields = root.querySelector('[data-pixel-fields]');
  var lockInput = root.querySelector('[data-lock]');
  var presetSelect = root.querySelector('[data-preset]');
  var unitInputs = root.querySelectorAll('input[name="resize-unit"]');
  var downloadBtn = root.querySelector('[data-download]');
  var resetBtn = root.querySelector('[data-reset]');
  var stage = root.querySelector('[data-preview]');
  var emptyEl = root.querySelector('[data-empty]');
  var caption = root.querySelector('[data-caption]');
  var statusEl = root.querySelector('[data-status]');
  var errorEl = root.querySelector('[data-error]');
  var metaEl = root.querySelector('[data-file-meta]');

  var state = {
    image: null,
    file: null,
    type: '',
    aspect: 1,
    blob: null,
    blobKey: '',
    encoding: false,
    pending: false
  };
  var stageCtx = stage.getContext('2d');

  function unit() {
    return root.querySelector('input[name="resize-unit"]:checked').value;
  }

  function targetSize() {
    if (!state.image) { return { width: 1, height: 1 }; }
    if (unit() === 'percent') {
      var pct = Math.min(400, Math.max(1, Number(percentInput.value) || 100));
      return {
        width: Math.max(1, Math.round(state.image.width * pct / 100)),
        height: Math.max(1, Math.round(state.image.height * pct / 100))
      };
    }
    return {
      width: Math.min(PF.MAX_SIDE, Math.max(1, Math.round(Number(widthInput.value) || state.image.width))),
      height: Math.min(PF.MAX_SIDE, Math.max(1, Math.round(Number(heightInput.value) || state.image.height)))
    };
  }

  function setSize(width, height) {
    widthInput.value = Math.max(1, Math.round(width));
    heightInput.value = Math.max(1, Math.round(height));
  }

  function applyWidth(value) {
    if (!state.image) { return; }
    var width = Math.max(1, Math.round(Number(value) || 1));
    if (lockInput.checked) {
      setSize(width, width / state.aspect);
    } else {
      setSize(width, Number(heightInput.value) || state.image.height);
    }
  }

  function applyHeight(value) {
    if (!state.image) { return; }
    var height = Math.max(1, Math.round(Number(value) || 1));
    if (lockInput.checked) {
      setSize(height * state.aspect, height);
    } else {
      setSize(Number(widthInput.value) || state.image.width, height);
    }
  }

  function updateUnit() {
    var isPercent = unit() === 'percent';
    percentField.hidden = !isPercent;
    pixelFields.hidden = isPercent;
    if (isPercent && state.image) {
      percentInput.value = Math.round((Number(widthInput.value) / state.image.width) * 100) || 100;
    }
    syncPreset();
    render();
  }

  function syncPreset() {
    if (!state.image) { return; }
    var size = targetSize();
    var match = presetSelect.value !== 'original' && presetSelect.value === size.width + 'x' + size.height;
    if (!match) { presetSelect.value = 'original'; }
  }

  function drawPreview() {
    if (!state.image) { return; }
    var size = targetSize();
    stage.width = size.width;
    stage.height = size.height;
    stageCtx.clearRect(0, 0, stage.width, stage.height);
    if (state.type === 'image/jpeg') {
      stageCtx.fillStyle = '#ffffff';
      stageCtx.fillRect(0, 0, stage.width, stage.height);
    }
    stageCtx.imageSmoothingEnabled = true;
    stageCtx.imageSmoothingQuality = 'high';
    stageCtx.drawImage(state.image.source, 0, 0, stage.width, stage.height);
  }

  function render() {
    if (!state.image) {
      emptyEl.hidden = false;
      stage.hidden = true;
      caption.textContent = '';
      downloadBtn.disabled = true;
      return;
    }
    emptyEl.hidden = true;
    stage.hidden = false;
    drawPreview();
    var size = targetSize();
    caption.textContent = size.width + ' × ' + size.height + ' px';
    downloadBtn.disabled = false;
    scheduleEncode();
  }

  function scheduleEncode() {
    if (!state.image) { return; }
    state.pending = true;
    window.clearTimeout(scheduleEncode.timer);
    scheduleEncode.timer = window.setTimeout(encode, 260);
  }

  function encode() {
    if (!state.image || state.encoding) { return Promise.resolve(state.blob); }
    var size = targetSize();
    var key = size.width + 'x' + size.height + ':' + state.type;
    if (key === state.blobKey && state.blob) { return Promise.resolve(state.blob); }

    state.encoding = true;
    state.pending = false;
    caption.textContent = size.width + ' × ' + size.height + ' px · ' + (PF.isArabic() ? 'جارٍ الحساب…' : 'measuring…');
    var canvas = PF.drawImage(state.image.source, size.width, size.height,
      state.type === 'image/jpeg' ? '#ffffff' : null);
    var quality = state.type === 'image/png' ? undefined : 0.92;
    return PF.toBlob(canvas, state.type, quality).then(function (blob) {
      state.blob = blob;
      state.blobKey = key;
      state.encoding = false;
      caption.textContent = size.width + ' × ' + size.height + ' px · ' + PF.formatBytes(blob.size);
      if (state.pending) { scheduleEncode(); }
      return blob;
    }).catch(function (error) {
      state.encoding = false;
      PF.showStatus(errorEl, error.message, 'error');
      return null;
    });
  }

  function loadFile(files) {
    if (!files.length) { return; }
    var problems = [];
    var file = null;
    files.forEach(function (candidate) {
      if (file) { return; }
      var check = PF.validate(candidate);
      if (check.ok) {
        file = { file: candidate, type: check.type };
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
    if (!file) { return; }

    PF.showStatus(statusEl, '', '');
    downloadBtn.disabled = true;
    PF.loadImage(file.file).then(function (image) {
      if (state.image) { state.image.release(); }
      if (image.width > PF.MAX_SIDE || image.height > PF.MAX_SIDE) {
        image.release();
        PF.showStatus(errorEl, t.huge, 'error');
        return;
      }
      state.image = image;
      state.file = file.file;
      state.type = file.type;
      state.aspect = image.width / image.height;
      state.blob = null;
      state.blobKey = '';
      setSize(image.width, image.height);
      percentInput.value = 100;
      presetSelect.value = 'original';
      lockInput.checked = true;
      metaEl.textContent = file.file.name + ' · ' + image.width + ' × ' + image.height + ' px · ' +
        PF.formatBytes(file.file.size);
      render();
    }).catch(function (error) {
      PF.showStatus(errorEl, error.message, 'error');
    });
  }

  function download() {
    if (!state.image) { return; }
    downloadBtn.disabled = true;
    PF.showStatus(statusEl, t.working + '…', '');
    encode().then(function (blob) {
      downloadBtn.disabled = false;
      if (!blob) {
        PF.showStatus(statusEl, '', '');
        return;
      }
      var size = targetSize();
      PF.save(blob, PF.outputName(state.file.name, state.type, '-' + size.width + 'x' + size.height));
      PF.showStatus(statusEl, (PF.isArabic() ? 'تم حفظ الملف: ' : 'Saved ') + PF.formatBytes(blob.size), 'ok');
    });
  }

  widthInput.addEventListener('input', function () {
    if (!state.image) { return; }
    applyWidth(widthInput.value);
    render();
  });

  heightInput.addEventListener('input', function () {
    if (!state.image) { return; }
    applyHeight(heightInput.value);
    render();
  });

  percentInput.addEventListener('input', render);

  lockInput.addEventListener('change', function () {
    if (state.image) { state.aspect = state.image.width / state.image.height; }
    render();
  });

  Array.prototype.forEach.call(unitInputs, function (radio) {
    radio.addEventListener('change', updateUnit);
  });

  presetSelect.addEventListener('change', function () {
    if (!state.image || presetSelect.value === 'original') { return; }
    var parts = presetSelect.value.split('x');
    var width = Number(parts[0]);
    var height = Number(parts[1]);
    var isPercent = unit() === 'percent';
    if (isPercent) {
      percentInput.value = Math.round((width / state.image.width) * 100);
    } else {
      lockInput.checked = false;
      setSize(width, height);
      state.aspect = width / height;
    }
    render();
  });

  resetBtn.addEventListener('click', function () {
    if (!state.image) { return; }
    if (root.querySelector('input[name="resize-unit"]:checked').value !== 'px') {
      root.querySelector('input[name="resize-unit"][value="px"]').checked = true;
      updateUnit();
    }
    lockInput.checked = true;
    setSize(state.image.width, state.image.height);
    percentInput.value = 100;
    presetSelect.value = 'original';
    render();
  });

  downloadBtn.addEventListener('click', download);
  PF.setupDropzone(drop, input, loadFile);

  render();
}());
