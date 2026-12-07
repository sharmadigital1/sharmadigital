(function () {
  "use strict";

  /* ---------- helpers ---------- */
  function $(id) { return document.getElementById(id); }
  function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function baseName(n) { return n.replace(/\.[^.]+$/, ""); }

  function addResult(list, name, blob, original) {
    var url = URL.createObjectURL(blob);
    var li = document.createElement("li");
    var span = document.createElement("span");
    span.textContent = name + "  (" + fmtSize(original) + " \u2192 " + fmtSize(blob.size) + ")";
    var a = document.createElement("a");
    a.href = url; a.download = name; a.className = "btn btn-primary"; a.textContent = "Download";
    li.appendChild(span); li.appendChild(a);
    list.appendChild(li);
  }
  function addError(list, msg) {
    var li = document.createElement("li");
    li.className = "tool-err"; li.textContent = msg;
    list.appendChild(li);
  }

  function segment(el) {
    var val = el.querySelector("[aria-pressed=true]").getAttribute("data-v");
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      val = b.getAttribute("data-v");
    });
    return function () { return val; };
  }

  function wireDrop(box, input) {
    ["dragenter", "dragover"].forEach(function (ev) {
      box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.add("drag"); });
    });
    ["dragleave", "drop"].forEach(function (ev) {
      box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.remove("drag"); });
    });
    box.addEventListener("drop", function (e) {
      if (e.dataTransfer && e.dataTransfer.files.length) {
        input.files = e.dataTransfer.files;
        input.dispatchEvent(new Event("change"));
      }
    });
  }

  /* ---------- tabs ---------- */
  var tabs = { image: [$("tab-image"), $("panel-image")], audio: [$("tab-audio"), $("panel-audio")] };
  Object.keys(tabs).forEach(function (k) {
    tabs[k][0].addEventListener("click", function () {
      Object.keys(tabs).forEach(function (j) {
        tabs[j][0].setAttribute("aria-selected", j === k ? "true" : "false");
        tabs[j][1].hidden = j !== k;
      });
    });
  });

  /* ---------- IMAGE ---------- */
  var imgIn = $("img-file"), imgGo = $("img-go"), imgList = $("img-results");
  var imgFmt = segment($("img-format"));
  $("img-q").addEventListener("input", function () { $("img-q-out").textContent = this.value + "%"; });
  wireDrop($("panel-image"), imgIn);
  imgIn.addEventListener("change", function () {
    var n = imgIn.files.length;
    $("img-hint").textContent = n ? n + " file" + (n > 1 ? "s" : "") + " selected" : "or drop files here";
    imgGo.disabled = !n;
  });

  function loadImage(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("unsupported")); };
      im.src = u;
    });
  }
  function toBlob(canvas, type, q) {
    return new Promise(function (res) { canvas.toBlob(res, type, q); });
  }

  imgGo.addEventListener("click", async function () {
    imgList.innerHTML = ""; imgGo.disabled = true;
    var type = imgFmt(), q = $("img-q").value / 100, maxW = parseInt($("img-w").value, 10);
    var ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type];
    for (var i = 0; i < imgIn.files.length; i++) {
      var f = imgIn.files[i];
      try {
        var im = await loadImage(f);
        var w = im.naturalWidth, h = im.naturalHeight;
        if (maxW && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
        var c = document.createElement("canvas"); c.width = w; c.height = h;
        var ctx = c.getContext("2d");
        if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
        ctx.drawImage(im, 0, 0, w, h);
        var blob = await toBlob(c, type, q);
        if (!blob || blob.type !== type) throw new Error("format");
        addResult(imgList, baseName(f.name) + "." + ext, blob, f.size);
      } catch (e) {
        addError(imgList, f.name + ": could not convert this file in your browser.");
      }
    }
    imgGo.disabled = false;
  });

  /* ---------- AUDIO ---------- */
  var audIn = $("aud-file"), audGo = $("aud-go"), audList = $("aud-results");
  var audFmt = segment($("aud-format"));
  wireDrop($("panel-audio"), audIn);
  audIn.addEventListener("change", function () {
    var n = audIn.files.length;
    $("aud-hint").textContent = n ? n + " file" + (n > 1 ? "s" : "") + " selected" : "or drop files here";
    audGo.disabled = !n;
  });

  function floatTo16(f) {
    var o = new Int16Array(f.length);
    for (var i = 0; i < f.length; i++) { var s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; }
    return o;
  }
  function encodeWav(buf) {
    var ch = Math.min(buf.numberOfChannels, 2), len = buf.length, rate = buf.sampleRate;
    var data = new Int16Array(len * ch), chans = [];
    for (var c = 0; c < ch; c++) chans.push(floatTo16(buf.getChannelData(c)));
    for (var i = 0; i < len; i++) for (c = 0; c < ch; c++) data[i * ch + c] = chans[c][i];
    var out = new DataView(new ArrayBuffer(44 + data.length * 2));
    function s(o, t) { for (var i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); }
    s(0, "RIFF"); out.setUint32(4, 36 + data.length * 2, true); s(8, "WAVE"); s(12, "fmt ");
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true);
    out.setUint16(34, 16, true); s(36, "data"); out.setUint32(40, data.length * 2, true);
    for (i = 0; i < data.length; i++) out.setInt16(44 + i * 2, data[i], true);
    return new Blob([out], { type: "audio/wav" });
  }
  async function encodeMp3(buf, kbps) {
    if (!window.lamejs) throw new Error("mp3 encoder not loaded");
    var ch = Math.min(buf.numberOfChannels, 2);
    var enc = new lamejs.Mp3Encoder(ch, buf.sampleRate, kbps);
    var l = floatTo16(buf.getChannelData(0)), r = ch > 1 ? floatTo16(buf.getChannelData(1)) : null;
    var parts = [], step = 1152 * 20;
    for (var i = 0; i < l.length; i += step) {
      var chunk = ch > 1 ? enc.encodeBuffer(l.subarray(i, i + step), r.subarray(i, i + step)) : enc.encodeBuffer(l.subarray(i, i + step));
      if (chunk.length) parts.push(chunk);
      if ((i / step) % 10 === 0) await new Promise(function (ok) { setTimeout(ok, 0); });
    }
    var end = enc.flush(); if (end.length) parts.push(end);
    return new Blob(parts, { type: "audio/mpeg" });
  }

  audGo.addEventListener("click", async function () {
    audList.innerHTML = ""; audGo.disabled = true;
    var fmt = audFmt(), kbps = parseInt($("aud-q").value, 10);
    var AC = window.AudioContext || window.webkitAudioContext;
    for (var i = 0; i < audIn.files.length; i++) {
      var f = audIn.files[i];
      var st = document.createElement("li"); st.textContent = "Converting " + f.name + "\u2026"; audList.appendChild(st);
      try {
        var ctx = new AC();
        var buf = await ctx.decodeAudioData(await f.arrayBuffer());
        ctx.close();
        var blob = fmt === "mp3" ? await encodeMp3(buf, kbps) : encodeWav(buf);
        audList.removeChild(st);
        addResult(audList, baseName(f.name) + "." + fmt, blob, f.size);
      } catch (e) {
        audList.removeChild(st);
        addError(audList, f.name + ": this file type can't be read by your browser.");
      }
    }
    audGo.disabled = false;
  });
})();
