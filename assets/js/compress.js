/* Compress tool. Reads files locally, re-encodes them with canvas.toBlob and
   offers the smaller result as a new download. The original file is untouched. */
(function () {
  'use strict';

  var root = document.querySelector('[data-tool="compress"]');
  if (!root || !window.PF) { return; }

  var t = PF.texts();
  var input = root.querySelector('[data-files]');
  var drop = root.querySelector('[data-drop]');
  var runBtn = root.querySelector('[data-run]');
  var clearBtn = root.querySelector('[data-clear]');
  var qualityInput = root.querySelector('[data-quality]');
  var qualityOut = root.querySelector('[data-quality-output]');
  var modeInputs = root.querySelectorAll('input[name="compress-mode"]');
  var qualityField = root.querySelector('[data-quality-field]');
  var targetField = root.querySelector('[data-target-field]');
  var targetInput = root.querySelector('[data-target]');
  var formatSelect = root.querySelector('[data-format]');
  var selectionEl = root.querySelector('[data-selection]');
  var results = root.querySelector('[data-results]');
  var list = root.querySelector('[data-list]');
  var summary = root.querySelector('[data-summary]');
  var allBtn = root.querySelector('[data-download-all]');
  var statusEl = root.querySelector('[data-status]');
  var errorEl = root.querySelector('[data-error]');
  var progress = PF.makeProgress(root);

  var queue = [];
  var outputs = [];
  var busy = false;

  function mode() {
    return root.querySelector('input[name="compress-mode"]:checked').value;
  }

  function updateQualityLabel() {
    qualityOut.textContent = qualityInput.value + '%';
  }

  function updateMode() {
    var target = mode() === 'target';
    qualityField.hidden = target;
    targetField.hidden = !target;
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

  function encodeToTarget(canvas, type, targetBytes) {
    var low = 0.05;
    var high = 1;
    var best = null;
    var steps = 8;
    function step(index) {
      if (index >= steps) {
        if (best) { return Promise.resolve(best); }
        return PF.toBlob(canvas, type, 0.05).then(function (blob) {
          return { blob: blob, quality: 0.05, missed: true };
        });
      }
      var quality = (low + high) / 2;
      return PF.toBlob(canvas, type, quality).then(function (blob) {
        if (blob.size <= targetBytes) {
          best = { blob: blob, quality: quality };
          low = quality;
        } else {
          high = quality;
        }
        return step(index + 1);
      });
    }
    return step(0);
  }

  function compressOne(item) {
    return PF.loadImage(item.file).then(function (image) {
      if (image.width > PF.MAX_SIDE || image.height > PF.MAX_SIDE) {
        image.release();
        throw new Error(t.huge);
      }
      var chosen = formatSelect.value === 'auto' ? item.type : formatSelect.value;
      var lossy = chosen === 'image/jpeg' || chosen === 'image/webp';
      var canvas = PF.drawImage(image.source, image.width, image.height,
        chosen === 'image/jpeg' ? '#ffffff' : null);
      image.release();

      var quality = Math.min(1, Math.max(0.05, Number(qualityInput.value) / 100));
      if (mode() === 'target' && lossy) {
        var bytes = Math.max(1, Number(targetInput.value)) * 1024;
        return encodeToTarget(canvas, chosen, bytes).then(function (found) {
          return { blob: found.blob, type: chosen, quality: found.quality, missed: found.missed };
        });
      }
      if (lossy) {
        return PF.toBlob(canvas, chosen, quality).then(function (blob) {
          return { blob: blob, type: chosen, quality: quality };
        });
      }
      return PF.toBlob(canvas, chosen).then(function (blob) {
        return { blob: blob, type: chosen, quality: null };
      });
    });
  }

  function addRow(file, result) {
    var saved = result.blob.size <= file.size
      ? Math.round((1 - result.blob.size / file.size) * 100)
      : -Math.round((result.blob.size / file.size - 1) * 100);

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
    name.textContent = PF.outputName(file.name, result.type, '-compressed');

    var fats = saved > 0
      ? ' · ' + saved + '% ' + (PF.isArabic() ? 'أقل' : 'smaller')
      : (saved === 0
        ? ' · ' + (PF.isArabic() ? 'من دون تغيير في الحجم' : 'no change in size')
        : ' · ' + Math.abs(saved) + '% ' + (PF.isArabic() ? 'أكبر' : 'larger'));

    var facts = document.createElement('p');
    facts.className = 'file-facts';
    facts.textContent = PF.formatBytes(file.size) + ' → ' + PF.formatBytes(result.blob.size) + fats;

    text.appendChild(name);
    text.appendChild(facts);
    main.appendChild(thumb);
    main.appendChild(text);

    var actions = document.createElement('div');
    actions.className = 'file-actions';

    var tag = document.createElement('span');
    tag.className = 'delta' + (saved < 0 ? ' is-worse' : (saved === 0 ? ' is-same' : ''));
    tag.textContent = saved === 0 ? '0%' : (saved > 0 ? '−' : '+') + Math.abs(saved) + '%';

    var link = document.createElement('a');
    link.className = 'btn btn-secondary';
    link.href = thumb.src;
    link.download = name.textContent;
    link.textContent = PF.isArabic() ? 'تنزيل' : 'Download';

    actions.appendChild(tag);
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
    var pct = before ? Math.round((1 - after / before) * 100) : 0;
    var change = pct > 0
      ? pct + '% ' + (PF.isArabic() ? 'أقل' : 'smaller')
      : (pct === 0
        ? (PF.isArabic() ? 'من دون تغيير' : 'no change')
        : Math.abs(pct) + '% ' + (PF.isArabic() ? 'أكبر' : 'larger'));
    summary.textContent = outputs.length + ' × ' + PF.formatBytes(before) + ' → ' +
      PF.formatBytes(after) + ' · ' + change;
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
    var targetMode = mode() === 'target';
    var lossy = formatSelect.value !== 'image/png';
    var notices = [];

    function next() {
      if (index >= items.length) {
        progress.text('');
        progress.show(false);
        busy = false;
        runBtn.removeAttribute('aria-busy');
        updateSelection();
        updateSummary();
        var message = t.done;
        if (failures) { message = failures + (PF.isArabic() ? ' ملف تعذّرت معالجته.' : ' file(s) could not be processed.'); }
        PF.showStatus(statusEl, message, failures ? 'error' : 'ok');
        if (notices.length) { PF.showStatus(errorEl, notices[0], 'error'); }
        return;
      }
      var item = items[index];
      progress.text(t.working + ' ' + (index + 1) + ' / ' + items.length);
      PF.nextFrame().then(function () {
        return compressOne(item);
      }).then(function (result) {
        if (targetMode && result.missed && notices.length === 0) {
          notices.push(PF.isArabic()
            ? 'تعذّر الوصول إلى الحجم المستهدف لكلمة «' + item.file.name + '» عند أدنى جودة. الملف الناتج هو أصغر ما أنتجه المتصفح.'
            : '“' + item.file.name + '” could not reach the target size even at the lowest quality. The result is the smallest the browser produced.');
        }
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

    if (targetMode && !lossy) {
      PF.showStatus(errorEl, PF.isArabic()
        ? 'صيغة PNG بلا فقدان، لذلك لا ينطبق الحجم المستهدف. اختر WebP أو JPG من صيغة الإخراج.'
        : 'PNG is lossless, so a target size cannot be met. Choose WebP or JPG as the output format.', 'error');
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

  qualityInput.addEventListener('input', updateQualityLabel);
  Array.prototype.forEach.call(modeInputs, function (radio) {
    radio.addEventListener('change', updateMode);
  });
  runBtn.addEventListener('click', run);
  clearBtn.addEventListener('click', clearAll);
  allBtn.addEventListener('click', function () {
    outputs.forEach(function (out, index) {
      window.setTimeout(function () { PF.save(out.blob, out.name); }, index * 320);
    });
  });
  PF.setupDropzone(drop, input, addFiles);

  updateQualityLabel();
  updateMode();
  updateSelection();
}());
