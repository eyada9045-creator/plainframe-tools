/* Plainframe — shared helpers for the in-browser image tools.
   Nothing here sends data anywhere: files are read with FileReader-free APIs
   (File -> ImageBitmap) and written back with canvas.toBlob. */
(function () {
  'use strict';

  var MAX_BYTES = 25 * 1024 * 1024;
  var MAX_FILES = 20;
  var MAX_SIDE = 12000;
  var TYPES = ['image/jpeg', 'image/png', 'image/webp'];
  var EXT_TYPE = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
  var EXT_NAME = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

  var COPY = {
    en: {
      badType: 'That file type is not supported. Choose a JPG, PNG or WebP image.',
      tooBig: 'That file is larger than 25 MB. Try a smaller copy.',
      empty: 'That file is empty.',
      tooMany: 'You can add up to 20 files at a time. The extra files were skipped.',
      oneOnly: 'This tool works on one image at a time, so the first file was used.',
      readFail: 'This file could not be read. It may be damaged, or use an encoding the browser does not support.',
      decodeFail: 'The browser could not open this image.',
      huge: 'This image is larger than 12000 pixels on one side, which this browser cannot process.',
      encodeFail: 'The browser could not create the output file.',
      working: 'Working',
      done: 'Done.',
      noFiles: 'Add an image first.',
      skipped: 'Could not process this file.'
    },
    ar: {
      badType: 'نوع هذا الملف غير مدعوم. اختر صورة بصيغة JPG أو PNG أو WebP.',
      tooBig: 'حجم هذا الملف أكبر من 25 ميغابايت. جرّب نسخة أصغر.',
      empty: 'هذا الملف فارغ.',
      tooMany: 'يمكن إضافة 20 ملفًا في المرة الواحدة. تم تجاهل الملفات الزائدة.',
      oneOnly: 'هذه الأداة تعمل على صورة واحدة في المرة، لذلك تم استخدام الملف الأول.',
      readFail: 'تعذّرت قراءة هذا الملف. قد يكون تالفًا أو بترميز لا يدعمه المتصفح.',
      decodeFail: 'لم يتمكن المتصفح من فتح هذه الصورة.',
      huge: 'أبعاد هذه الصورة تتجاوز 12000 بكسل في أحد الجانبين، وهذا ما لا يستطيع المتصفح معالجته.',
      encodeFail: 'لم يتمكن المتصفح من إنشاء الملف الناتج.',
      working: 'جارٍ العمل',
      done: 'تم.',
      noFiles: 'أضف صورة أولًا.',
      skipped: 'تعذّرت معالجة هذا الملف.'
    }
  };

  function isArabic() {
    return document.documentElement.lang === 'ar';
  }

  function texts() {
    return COPY[isArabic() ? 'ar' : 'en'];
  }

  function formatBytes(bytes) {
    if (typeof bytes !== 'number' || isNaN(bytes)) {
      return '—';
    }
    if (bytes < 1024) {
      return bytes + ' B';
    }
    if (bytes < 1024 * 1024) {
      var kb = bytes / 1024;
      return (kb < 10 ? kb.toFixed(1) : Math.round(kb)) + ' KB';
    }
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function extensionOf(name) {
    var parts = String(name || '').split('.');
    return parts.length > 1 ? parts.pop().toLowerCase() : '';
  }

  function baseName(name) {
    return String(name || 'image').replace(/\.[^.]+$/, '');
  }

  function mimeOf(file) {
    var type = (file.type || '').toLowerCase();
    if (TYPES.indexOf(type) !== -1) {
      return type;
    }
    return EXT_TYPE[extensionOf(file.name)] || '';
  }

  function validate(file) {
    var t = texts();
    if (!file || file.size === 0) {
      return { ok: false, message: t.empty };
    }
    if (file.size > MAX_BYTES) {
      return { ok: false, message: t.tooBig };
    }
    var type = mimeOf(file);
    if (TYPES.indexOf(type) === -1) {
      return { ok: false, message: t.badType };
    }
    return { ok: true, type: type };
  }

  function fromElement(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        resolve({
          source: img,
          width: img.naturalWidth,
          height: img.naturalHeight,
          release: function () { URL.revokeObjectURL(url); }
        });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error(texts().decodeFail));
      };
      img.src = url;
    });
  }

  /* Decodes a file and applies the EXIF orientation, so a phone photo that was
     shot sideways comes out the right way up. createImageBitmap with
     imageOrientation: 'from-image' does that in one step; the <img> fallback
     also honours orientation in current browsers. */
  function loadImage(file) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file, { imageOrientation: 'from-image' })
        .then(function (bitmap) {
          return {
            source: bitmap,
            width: bitmap.width,
            height: bitmap.height,
            release: function () { if (bitmap.close) { bitmap.close(); } }
          };
        })
        .catch(function () { return fromElement(file); });
    }
    return fromElement(file);
  }

  function makeCanvas(width, height) {
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width));
    canvas.height = Math.max(1, Math.round(height));
    return canvas;
  }

  function toBlob(canvas, type, quality) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(texts().encodeFail));
        }
      }, type, typeof quality === 'number' ? quality : undefined);
    });
  }

  function drawImage(source, width, height) {
    var canvas = makeCanvas(width, height);
    var ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (arguments.length > 3 && arguments[3]) {
      ctx.fillStyle = arguments[3];
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    return canvas;
  }

  function save(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  function outputName(name, type, suffix) {
    return baseName(name) + (suffix || '') + '.' + (EXT_NAME[type] || 'img');
  }

  function nextFrame() {
    return new Promise(function (resolve) {
      window.setTimeout(resolve, 16);
    });
  }

  function makeProgress(root) {
    var track = root.querySelector('[data-progress]');
    var fill = root.querySelector('[data-progress-fill]');
    var label = root.querySelector('[data-progress-text]');
    return {
      show: function (on) {
        if (track) { track.hidden = !on; }
        if (label) { label.hidden = !on; }
      },
      set: function (done, total) {
        var pct = total ? Math.round((done / total) * 100) : 0;
        if (track) {
          track.setAttribute('aria-valuenow', String(pct));
          track.setAttribute('aria-valuetext', pct + '%');
        }
        if (fill) { fill.style.width = pct + '%'; }
        return pct;
      },
      text: function (value) {
        if (label) { label.textContent = value; }
      }
    };
  }

  function showStatus(el, message, kind) {
    if (!el) { return; }
    el.textContent = message || '';
    el.className = 'status' + (kind ? ' status-' + kind : '');
    el.hidden = !message;
  }

  function setupDropzone(zone, input, onFiles) {
    var pick = zone.querySelector('[data-pick]');
    var dragDepth = 0;

    function handle(list) {
      var files = Array.prototype.slice.call(list || []);
      if (files.length) {
        onFiles(files);
      }
    }

    if (pick) {
      pick.addEventListener('click', function () {
        input.click();
      });
    }

    input.addEventListener('change', function () {
      handle(input.files);
      input.value = '';
    });

    ['dragenter', 'dragover'].forEach(function (name) {
      zone.addEventListener(name, function (event) {
        event.preventDefault();
        event.stopPropagation();
        if (name === 'dragenter') { dragDepth += 1; }
        zone.classList.add('is-dragover');
        if (event.dataTransfer) { event.dataTransfer.dropEffect = 'copy'; }
      });
    });

    ['dragleave', 'dragend'].forEach(function (name) {
      zone.addEventListener(name, function (event) {
        event.preventDefault();
        dragDepth -= 1;
        if (dragDepth <= 0) {
          dragDepth = 0;
          zone.classList.remove('is-dragover');
        }
      });
    });

    zone.addEventListener('drop', function (event) {
      event.preventDefault();
      event.stopPropagation();
      dragDepth = 0;
      zone.classList.remove('is-dragover');
      if (event.dataTransfer && event.dataTransfer.files) {
        handle(event.dataTransfer.files);
      }
    });

    window.addEventListener('dragover', function (event) { event.preventDefault(); });
    window.addEventListener('drop', function (event) {
      if (!zone.contains(event.target)) { event.preventDefault(); }
    });
  }

  function createIcon(name) {
    var paths = {
      check: '<path d="M4.5 12.5l4.5 4.5L19.5 6.5"/>',
      alert: '<path d="M12 4.2L20.5 19.5H3.5L12 4.2Z"/><path d="M12 10v4"/><path d="M12 16.8v.2"/>',
      download: '<path d="M12 3.5v11"/><path d="M7.5 10.5L12 15l4.5-4.5"/><path d="M4.5 19.5h15"/>'
    };
    return '<svg class="icon icon-sm" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + (paths[name] || '') + '</svg>';
  }

  window.PF = {
    MAX_BYTES: MAX_BYTES,
    MAX_FILES: MAX_FILES,
    MAX_SIDE: MAX_SIDE,
    types: TYPES.slice(),
    texts: texts,
    isArabic: isArabic,
    formatBytes: formatBytes,
    validate: validate,
    loadImage: loadImage,
    makeCanvas: makeCanvas,
    toBlob: toBlob,
    drawImage: drawImage,
    save: save,
    outputName: outputName,
    baseName: baseName,
    extensionOf: extensionOf,
    mimeOf: mimeOf,
    nextFrame: nextFrame,
    makeProgress: makeProgress,
    showStatus: showStatus,
    setupDropzone: setupDropzone,
    icon: createIcon
  };
}());
