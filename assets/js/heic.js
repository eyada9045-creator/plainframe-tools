/* HEIC to JPG. Decodes iPhone HEIC/HEIF photos with a libheif WebAssembly
   build stored on this site (assets/vendor/libheif.js), then writes JPG or PNG
   with the canvas encoder. The decoder loads on this page only. */
(function () {
  'use strict';

  var root = document.querySelector('[data-tool="heic"]');
  if (!root || !window.PF) { return; }

  var t = PF.texts();
  var ar = PF.isArabic();
  var input = root.querySelector('[data-files]');
  var drop = root.querySelector('[data-drop]');
  var formatSelect = root.querySelector('[data-format]');
  var qualityInput = root.querySelector('[data-quality]');
  var qualityOut = root.querySelector('[data-quality-output]');
  var qualityField = root.querySelector('[data-quality-field]');
  var runBtn = root.querySelector('[data-run]');
  var clearBtn = root.querySelector('[data-clear]');
  var list = root.querySelector('[data-list]');
  var results = root.querySelector('[data-results]');
  var summary = root.querySelector('[data-summary]');
  var allBtn = root.querySelector('[data-download-all]');
  var selectionEl = root.querySelector('[data-selection]');
  var statusEl = root.querySelector('[data-status]');
  var errorEl = root.querySelector('[data-error]');
  var progress = PF.makeProgress(root);

  var queue = [];
  var outputs = [];
  var busy = false;
  var decoder = null;

  var MSG = ar ? {
    badType: 'نوع هذا الملف غير مدعوم. اختر صورة HEIC أو HEIF.',
    ready: 'ملف جاهز',
    readyPlural: 'ملفًا جاهزًا',
    noDecoder: 'لم يُحمَّل فك ترميز HEIC. تأكد من اتصال الصفحة بالملف assets/vendor/libheif.js ثم أعد تحميل الصفحة.',
    decode: 'لم يتمكن فك الترميز من فتح هذه الصورة. قد تكون تالفة أو محفوظة بطريقة غير مدعومة.',
    convertTo: 'تحويل',
    failed: 'ملف تعذّرت معالجته.',
    done: 'تم.'
  } : {
    badType: 'That file type is not supported. Choose a HEIC or HEIF photo.',
    ready: 'file ready',
    readyPlural: 'files ready',
    noDecoder: 'The HEIC decoder did not load. Check that assets/vendor/libheif.js is reachable, then reload the page.',
    decode: 'The decoder could not open this photo. It may be damaged or saved in a way the decoder does not support.',
    convertTo: 'convert',
    failed: 'file(s) could not be processed.',
    done: 'Done.'
  };

  function isHeic(file) {
    var name = String(file.name || '').toLowerCase();
    var type = String(file.type || '').toLowerCase();
    return /\.(heic|heif)$/.test(name) || type === 'image/heic' || type === 'image/heif' ||
      type === 'image/heic-sequence' || type === 'image/heif-sequence';
  }

  function formatLabel(type) {
    return { 'image/jpeg': 'JPG', 'image/png': 'PNG' }[type] || type;
  }

  function updateQuality() {
    qualityOut.textContent = qualityInput.value + '%';
    var lossy = formatSelect.value === 'image/jpeg';
    qualityInput.disabled = !lossy;
    qualityInput.setAttribute('aria-disabled', lossy ? 'false' : 'true');
    qualityField.classList.toggle('is-disabled', !lossy);
  }

  function updateSelection() {
    if (!queue.length) {
      selectionEl.textContent = '';
      runBtn.disabled = true;
      clearBtn.disabled = true;
      return;
    }
    var total = queue.reduce(function (sum, item) { return sum + item.file.size; }, 0);
    selectionEl.textContent = queue.length + ' × ' + PF.formatBytes(total);
    runBtn.disabled = busy;
    clearBtn.disabled = busy;
  }

  function resetResults() {
    list.textContent = '';
    results.hidden = true;
    summary.textContent = '';
    outputs.length = 0;
  }

  function addFiles(files) {
    if (busy) { return; }
    var problems = [];
    files.forEach(function (file) {
      if (queue.length >= PF.MAX_FILES) {
        if (problems.indexOf(t.tooMany) === -1) { problems.push(t.tooMany); }
        return;
      }
      if (!file || file.size === 0) {
        problems.push(file.name + ' — ' + t.empty);
        return;
      }
      if (file.size > PF.MAX_BYTES) {
        problems.push(file.name + ' — ' + t.tooBig);
        return;
      }
      if (!isHeic(file)) {
        problems.push(file.name + ' — ' + MSG.badType);
        return;
      }
      queue.push({ file: file });
    });
    updateSelection();
    resetResults();
    if (problems.length) {
      PF.showStatus(errorEl, problems.slice(0, 3).join(' '), 'error');
    } else if (queue.length) {
      PF.showStatus(errorEl, '', '');
      PF.showStatus(statusEl, queue.length + ' ' + (queue.length === 1 ? MSG.ready : MSG.readyPlural), '');
    }
  }

  /* The bundle on this site exports an Emscripten factory. Call it once, keep
     the resolved module, and build one decoder for the whole page. */
  function getDecoder() {
    if (decoder) { return Promise.resolve(decoder); }
    var raw = window.libheif;
    if (!raw) {
      return Promise.reject(new Error(MSG.noDecoder));
    }
    var started;
    try {
      started = (typeof raw === 'function' && !raw.HeifDecoder) ? raw() : raw;
    } catch (error) {
      return Promise.reject(new Error(MSG.noDecoder));
    }
    return Promise.resolve(started).then(function (lib) {
      var api = (lib && lib.HeifDecoder) ? lib : (lib && lib.default);
      if (!api || !api.HeifDecoder) {
        throw new Error(MSG.noDecoder);
      }
      decoder = new api.HeifDecoder();
      return decoder;
    }).catch(function () {
      throw new Error(MSG.noDecoder);
    });
  }

  /* Decodes the main image of a HEIC file to a canvas. libheif applies the
     rotation and mirror saved in the container, so phone photos stay upright. */
  function decode(file) {
    return file.arrayBuffer().then(function (buffer) {
      return getDecoder().then(function (heif) {
        var images = heif.decode(new Uint8Array(buffer));
        if (!images || !images.length) {
          throw new Error(MSG.decode);
        }
        var image = images[0];
        var width = image.get_width();
        var height = image.get_height();
        if (!width || !height) {
          throw new Error(MSG.decode);
        }
        if (width > PF.MAX_SIDE || height > PF.MAX_SIDE) {
          throw new Error(t.huge);
        }
        var canvas = PF.makeCanvas(width, height);
        var ctx = canvas.getContext('2d');
        var data = ctx.createImageData(width, height);
        return new Promise(function (resolve, reject) {
          image.display(data, function (result) {
            if (!result) {
              reject(new Error(MSG.decode));
              return;
            }
            ctx.putImageData(result, 0, 0);
            resolve(canvas);
          });
        });
      });
    }).catch(function (error) {
      /* Safari can open HEIC itself; use that when the decoder is unavailable
         or fails on a file it does not know. */
      return PF.loadImage(file).then(function (image) {
        if (image.width > PF.MAX_SIDE || image.height > PF.MAX_SIDE) {
          image.release();
          throw new Error(t.huge);
        }
        var canvas = PF.drawImage(image.source, image.width, image.height);
        image.release();
        return canvas;
      }).catch(function () {
        throw error instanceof Error ? error : new Error(MSG.decode);
      });
    });
  }

  function convertOne(item) {
    var target = formatSelect.value;
    return decode(item.file).then(function (canvas) {
      if (target === 'image/jpeg') {
        var flat = PF.makeCanvas(canvas.width, canvas.height);
        var ctx = flat.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, flat.width, flat.height);
        ctx.drawImage(canvas, 0, 0);
        canvas = flat;
      }
      var quality = target === 'image/png' ? undefined
        : Math.min(1, Math.max(0.05, Number(qualityInput.value) / 100));
      return PF.toBlob(canvas, target, quality).then(function (blob) {
        return { blob: blob, type: target, width: canvas.width, height: canvas.height };
      });
    });
  }

  function addRow(file, result) {
    var row = document.createElement('li');
    row.className = 'file-row';

    var main = document.createElement('div');
    main.className = 'file-main';

    var thumb = document.createElement('img');
    thumb.className = 'thumb';
    thumb.alt = '';
    thumb.src = URL.createObjectURL(result.blob);
    thumb.setAttribute('loading', 'lazy');

    var text = document.createElement('div');
    text.style.minWidth = '0';

    var name = document.createElement('p');
    name.className = 'file-name';
    name.textContent = PF.outputName(file.name, result.type, '');

    var facts = document.createElement('p');
    facts.className = 'file-facts';
    facts.textContent = 'HEIC → ' + formatLabel(result.type) + ' · ' +
      result.width + ' × ' + result.height + ' · ' +
      PF.formatBytes(file.size) + ' → ' + PF.formatBytes(result.blob.size);

    text.appendChild(name);
    text.appendChild(facts);
    main.appendChild(thumb);
    main.appendChild(text);

    var actions = document.createElement('div');
    actions.className = 'file-actions';

    var link = document.createElement('a');
    link.className = 'btn btn-secondary';
    link.href = thumb.src;
    link.download = name.textContent;
    link.textContent = ar ? 'تنزيل' : 'Download';

    actions.appendChild(link);
    row.appendChild(main);
    row.appendChild(actions);
    list.appendChild(row);

    outputs.push({ blob: result.blob, name: name.textContent });
  }

  function addFailure(file, error) {
    var row = document.createElement('li');
    row.className = 'file-row';
    var main = document.createElement('div');
    main.className = 'file-main';
    var text = document.createElement('div');
    var name = document.createElement('p');
    name.className = 'file-name';
    name.textContent = file.name;
    var facts = document.createElement('p');
    facts.className = 'file-facts';
    facts.textContent = error && error.message ? error.message : t.skipped;
    text.appendChild(name);
    text.appendChild(facts);
    main.appendChild(text);
    row.appendChild(main);
    list.appendChild(row);
  }

  function updateSummary() {
    if (!outputs.length) {
      summary.textContent = '';
      allBtn.hidden = true;
      return;
    }
    var before = 0;
    var after = 0;
    queue.forEach(function (item) { before += item.file.size; });
    outputs.forEach(function (out) { after += out.blob.size; });
    summary.textContent = outputs.length + ' × ' + PF.formatBytes(before) + ' → ' + PF.formatBytes(after);
    allBtn.hidden = outputs.length < 2;
  }

  function run() {
    if (busy || !queue.length) { return; }
    busy = true;
    runBtn.disabled = true;
    clearBtn.disabled = true;
    runBtn.setAttribute('aria-busy', 'true');
    PF.showStatus(errorEl, '', '');
    PF.showStatus(statusEl, '', '');
    resetResults();
    results.hidden = false;
    progress.show(true);
    progress.set(0, queue.length);
    progress.text(t.working + ' 0 / ' + queue.length);

    var items = queue.slice();
    var index = 0;
    var failures = 0;

    function next() {
      if (index >= items.length) {
        progress.text('');
        progress.show(false);
        busy = false;
        runBtn.removeAttribute('aria-busy');
        updateSelection();
        updateSummary();
        var message = t.done;
        if (failures) {
          message = failures + ' ' + MSG.failed;
        }
        PF.showStatus(statusEl, message, failures ? 'error' : 'ok');
        return;
      }
      var item = items[index];
      progress.text(t.working + ' ' + (index + 1) + ' / ' + items.length);
      PF.nextFrame().then(function () {
        return convertOne(item);
      }).then(function (result) {
        addRow(item.file, result);
        updateSummary();
      }).catch(function (error) {
        failures += 1;
        addFailure(item.file, error);
      }).then(function () {
        index += 1;
        progress.set(index, items.length);
        next();
      });
    }

    next();
  }

  function clearAll() {
    if (busy) { return; }
    Array.prototype.forEach.call(list.querySelectorAll('img'), function (img) {
      URL.revokeObjectURL(img.src);
    });
    queue.length = 0;
    outputs.length = 0;
    resetResults();
    updateSelection();
    PF.showStatus(statusEl, '', '');
    PF.showStatus(errorEl, '', '');
    progress.show(false);
    input.value = '';
  }

  formatSelect.addEventListener('change', updateQuality);
  qualityInput.addEventListener('input', updateQuality);
  runBtn.addEventListener('click', run);
  clearBtn.addEventListener('click', clearAll);
  allBtn.addEventListener('click', function () {
    outputs.forEach(function (out, index) {
      window.setTimeout(function () { PF.save(out.blob, out.name); }, index * 320);
    });
  });
  PF.setupDropzone(drop, input, addFiles);

  updateQuality();
  updateSelection();
}());
