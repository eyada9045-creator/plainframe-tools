/* Convert tool. JPG, PNG and WebP in any direction, one file or a batch.
   The output is produced by the browser's canvas encoder. */
(function () {
  'use strict';

  var root = document.querySelector('[data-tool="convert"]');
  if (!root || !window.PF) { return; }

  var t = PF.texts();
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

  function formatLabel(type) {
    return { 'image/jpeg': 'JPG', 'image/png': 'PNG', 'image/webp': 'WebP' }[type] || type;
  }

  function updateQuality() {
    qualityOut.textContent = qualityInput.value + '%';
    var lossy = formatSelect.value !== 'image/png';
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
      var check = PF.validate(file);
      if (!check.ok) {
        problems.push(file.name + ' — ' + check.message);
        return;
      }
      queue.push({ file: file, type: check.type });
    });
    updateSelection();
    resetResults();
    if (problems.length) {
      PF.showStatus(errorEl, problems.slice(0, 3).join(' '), 'error');
    } else if (queue.length) {
      PF.showStatus(errorEl, '', '');
      PF.showStatus(statusEl, queue.length + (PF.isArabic() ? ' ملفًا جاهزًا' : (queue.length === 1 ? ' file ready' : ' files ready')), '');
    }
  }

  function convertOne(item) {
    var target = formatSelect.value;
    return PF.loadImage(item.file).then(function (image) {
      if (image.width > PF.MAX_SIDE || image.height > PF.MAX_SIDE) {
        image.release();
        throw new Error(t.huge);
      }
      var canvas = PF.drawImage(image.source, image.width, image.height,
        target === 'image/jpeg' ? '#ffffff' : null);
      image.release();
      var quality = target === 'image/png' ? undefined : Math.min(1, Math.max(0.05, Number(qualityInput.value) / 100));
      return PF.toBlob(canvas, target, quality).then(function (blob) {
        return { blob: blob, type: target };
      });
    });
  }

  function addRow(file, sourceType, result) {
    var row = document.createElement('li');
    row.className = 'file-row';

    var main = document.createElement('div');
    main.className = 'file-main';

    var thumb = document.createElement('img');
    thumb.className = 'thumb';
    thumb.alt = '';
    thumb.src = URL.createObjectURL(result.blob);

    var text = document.createElement('div');
    text.style.minWidth = '0';

    var name = document.createElement('p');
    name.className = 'file-name';
    name.textContent = PF.outputName(file.name, result.type, '-converted');

    var facts = document.createElement('p');
    facts.className = 'file-facts';
    facts.textContent = formatLabel(sourceType) + ' → ' + formatLabel(result.type) + ' · ' +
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
    link.textContent = PF.isArabic() ? 'تنزيل' : 'Download';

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
          message = failures + (PF.isArabic() ? ' ملف تعذّرت معالجته.' : ' file(s) could not be processed.');
        }
        PF.showStatus(statusEl, message, failures ? 'error' : 'ok');
        return;
      }
      var item = items[index];
      progress.text(t.working + ' ' + (index + 1) + ' / ' + items.length);
      PF.nextFrame().then(function () {
        return convertOne(item);
      }).then(function (result) {
        addRow(item.file, item.type, result);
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
