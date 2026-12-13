(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function fmtSize(n) { return n > 1048576 ? (n / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB"; }
  function baseName(n) { return n.replace(/\.[^.]+$/, ""); }
  function tick() { return new Promise(function (ok) { setTimeout(ok, 0); }); }

  function pills(el) {
    var val = el.querySelector("[aria-pressed=true]").getAttribute("data-v");
    el.addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      el.querySelectorAll("button").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      val = b.getAttribute("data-v");
    });
    return function () { return val; };
  }

  /* One reusable tool controller for both converters */
  function makeTool(p, convertOne, isImage) {
    var input = $(p + "-file"), listEl = $(p + "-files"), go = $(p + "-go"), dl = $(p + "-dl"),
        clr = $(p + "-clear"), out = $(p + "-results"), bar = $(p + "-bar"), box = $("panel-" + (isImage ? "image" : "audio"));
    var files = [], links = [];

    function render() {
      listEl.innerHTML = "";
      files.forEach(function (f, i) {
        var li = document.createElement("li");
        var th;
        if (isImage) { th = document.createElement("img"); th.alt = ""; th.src = URL.createObjectURL(f); th.onload = function () { URL.revokeObjectURL(th.src); }; }
        else { th = document.createElement("span"); th.className = "thumb"; th.textContent = "🎵"; }
        var nm = document.createElement("span"); nm.className = "nm"; nm.textContent = f.name;
        var sz = document.createElement("span"); sz.className = "sz"; sz.textContent = fmtSize(f.size);
        var rm = document.createElement("button"); rm.type = "button"; rm.className = "rm"; rm.textContent = "\u00d7"; rm.setAttribute("aria-label", "Remove " + f.name);
        rm.onclick = function () { files.splice(i, 1); render(); };
        li.append(th, nm, sz, rm); listEl.appendChild(li);
      });
      go.disabled = !files.length; clr.disabled = !files.length && !links.length;
    }
    function add(list) { Array.prototype.forEach.call(list, function (f) { files.push(f); }); render(); }
    input.addEventListener("change", function () { add(input.files); input.value = ""; });
    ["dragenter", "dragover"].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.add("drag"); }); });
    ["dragleave", "drop"].forEach(function (ev) { box.addEventListener(ev, function (e) { e.preventDefault(); box.classList.remove("drag"); }); });
    box.addEventListener("drop", function (e) { if (e.dataTransfer && e.dataTransfer.files.length) add(e.dataTransfer.files); });

    function result(name, blob, orig) {
      var url = URL.createObjectURL(blob);
      var li = document.createElement("li");
      var s = document.createElement("span"); s.textContent = "\u2705 " + name + "  (" + fmtSize(orig) + " \u2192 " + fmtSize(blob.size) + ")";
      var a = document.createElement("a"); a.href = url; a.download = name; a.className = "btn"; a.textContent = "Download";
      li.append(s, a); out.appendChild(li); links.push(a);
    }
    function error(msg) { var li = document.createElement("li"); li.className = "tool-err"; li.textContent = msg; out.appendChild(li); }

    go.addEventListener("click", async function () {
      out.innerHTML = ""; links = []; dl.disabled = true; go.disabled = true;
      bar.style.display = "block"; var fill = bar.firstElementChild; fill.style.width = "4%";
      var total = files.length;
      for (var i = 0; i < total; i++) {
        try { var r = await convertOne(files[i]); result(r.name, r.blob, files[i].size); }
        catch (e) { error(files[i].name + ": this file can't be converted in your browser."); }
        fill.style.width = Math.round((i + 1) / total * 100) + "%";
        await tick();
      }
      setTimeout(function () { bar.style.display = "none"; }, 600);
      go.disabled = !files.length; dl.disabled = !links.length; clr.disabled = false;
    });
    dl.addEventListener("click", function () {
      links.forEach(function (a, i) { setTimeout(function () { a.click(); }, i * 400); });
    });
    clr.addEventListener("click", function () { files = []; links = []; out.innerHTML = ""; dl.disabled = true; render(); });
  }

  /* tabs */
  var tabs = { image: [$("tab-image"), $("panel-image")], audio: [$("tab-audio"), $("panel-audio")], bg: [$("tab-bg"), $("panel-bg")], txt: [$("tab-txt"), $("panel-txt")] };
  Object.keys(tabs).forEach(function (k) {
    tabs[k][0].addEventListener("click", function () {
      Object.keys(tabs).forEach(function (j) { tabs[j][0].setAttribute("aria-selected", j === k ? "true" : "false"); tabs[j][1].hidden = j !== k; });
    });
  });

  /* IMAGE */
  var iFmt = pills($("img-format")), iQ = pills($("img-quality")), iSize = pills($("img-size"));
  function loadImage(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { URL.revokeObjectURL(u); res(im); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("bad")); };
      im.src = u;
    });
  }
  makeTool("img", async function (f) {
    var type = iFmt(), q = parseFloat(iQ()), maxW = parseInt(iSize(), 10);
    var ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[type];
    var im = await loadImage(f), w = im.naturalWidth, h = im.naturalHeight;
    if (maxW && w > maxW) { h = Math.round(h * maxW / w); w = maxW; }
    var cw = parseInt($("img-w").value, 10), ch = parseInt($("img-h").value, 10);
    if (cw > 0 || ch > 0) {
      var nw = im.naturalWidth, nh = im.naturalHeight;
      w = cw > 0 ? cw : Math.max(1, Math.round(nw * ch / nh));
      h = ch > 0 ? ch : Math.max(1, Math.round(nh * cw / nw));
    }
    var c = document.createElement("canvas"); c.width = w; c.height = h;
    var ctx = c.getContext("2d");
    if (type === "image/jpeg") { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(im, 0, 0, w, h);
    var blob = await new Promise(function (ok) { c.toBlob(ok, type, q); });
    if (!blob || blob.type !== type) throw new Error("fmt");
    return { name: baseName(f.name) + "." + ext, blob: blob };
  }, true);

  /* AUDIO */
  var aFmt = pills($("aud-format")), aQ = pills($("aud-quality")), aCh = pills($("aud-ch"));
  function floatTo16(f) {
    var o = new Int16Array(f.length);
    for (var i = 0; i < f.length; i++) { var s = Math.max(-1, Math.min(1, f[i])); o[i] = s < 0 ? s * 0x8000 : s * 0x7FFF; }
    return o;
  }
  function channels(buf, want) {
    var n = Math.min(buf.numberOfChannels, want), arr = [];
    if (want === 1 && buf.numberOfChannels > 1) {
      var a = buf.getChannelData(0), b = buf.getChannelData(1), m = new Float32Array(a.length);
      for (var i = 0; i < a.length; i++) m[i] = (a[i] + b[i]) / 2;
      return [m];
    }
    for (var c = 0; c < n; c++) arr.push(buf.getChannelData(c));
    return arr;
  }
  function encodeWav(chs, rate) {
    var ch = chs.length, len = chs[0].length, pcm = chs.map(floatTo16);
    var dv = new DataView(new ArrayBuffer(44 + len * ch * 2));
    function s(o, t) { for (var i = 0; i < t.length; i++) dv.setUint8(o + i, t.charCodeAt(i)); }
    s(0, "RIFF"); dv.setUint32(4, 36 + len * ch * 2, true); s(8, "WAVE"); s(12, "fmt ");
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, ch, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * ch * 2, true); dv.setUint16(32, ch * 2, true);
    dv.setUint16(34, 16, true); s(36, "data"); dv.setUint32(40, len * ch * 2, true);
    var o = 44;
    for (var i = 0; i < len; i++) for (var c = 0; c < ch; c++) { dv.setInt16(o, pcm[c][i], true); o += 2; }
    return new Blob([dv], { type: "audio/wav" });
  }
  async function encodeMp3(chs, rate, kbps) {
    if (!window.lamejs) throw new Error("no encoder");
    var enc = new lamejs.Mp3Encoder(chs.length, rate, kbps);
    var l = floatTo16(chs[0]), r = chs.length > 1 ? floatTo16(chs[1]) : null, parts = [], step = 1152 * 20;
    for (var i = 0; i < l.length; i += step) {
      var d = r ? enc.encodeBuffer(l.subarray(i, i + step), r.subarray(i, i + step)) : enc.encodeBuffer(l.subarray(i, i + step));
      if (d.length) parts.push(d);
      if ((i / step) % 10 === 0) await tick();
    }
    var e = enc.flush(); if (e.length) parts.push(e);
    return new Blob(parts, { type: "audio/mpeg" });
  }
  makeTool("aud", async function (f) {
    var AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    var buf = await ctx.decodeAudioData(await f.arrayBuffer()); ctx.close();
    var fmt = aFmt(), chs = channels(buf, parseInt(aCh(), 10));
    var blob = fmt === "mp3" ? await encodeMp3(chs, buf.sampleRate, parseInt(aQ(), 10)) : encodeWav(chs, buf.sampleRate);
    return { name: baseName(f.name) + "." + fmt, blob: blob };
  }, false);
})();
