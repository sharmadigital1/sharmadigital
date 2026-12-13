(function () {
  "use strict";
  function $(id) { return document.getElementById(id); }
  function load(file, done) {
    var u = URL.createObjectURL(file), im = new Image();
    im.onload = function () {
      var k = Math.min(1, 2000 / Math.max(im.width, im.height)), c = document.createElement("canvas");
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
      c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); done(c);
    };
    im.onerror = function () { alert("This image can't be opened."); };
    im.src = u;
  }
  function show(view, src, color) {
    view.width = src.width; view.height = src.height; view.hidden = false;
    var x = view.getContext("2d");
    if (color) { x.fillStyle = color; x.fillRect(0, 0, view.width, view.height); }
    x.drawImage(src, 0, 0);
  }
  function link(a, canvas, name) {
    canvas.toBlob(function (b) {
      if (a.href) URL.revokeObjectURL(a.href);
      a.href = URL.createObjectURL(b); a.download = name; a.hidden = false;
    }, "image/png");
  }

  /* Background remover */
  var src, cut, model;
  function paintBg() { show($("bg-view"), cut, $("bg-color").value); link($("bg-dl"), $("bg-view"), "no-background.png"); }
  $("bg-file").onchange = function () {
    if (this.files[0]) load(this.files[0], function (c) {
      src = c; cut = null; show($("bg-view"), c); $("bg-go").disabled = false; $("bg-dl").hidden = true; $("bg-msg").textContent = "";
    });
  };
  $("bg-color").onchange = function () { if (cut) paintBg(); };

  /* Flood fill from the edges, removing pixels close to the corner colour */
  function plain(c, tol) {
    var o = document.createElement("canvas"), w = o.width = c.width, h = o.height = c.height;
    var x = o.getContext("2d"); x.drawImage(c, 0, 0);
    var img = x.getImageData(0, 0, w, h), d = img.data, ref = [d[0], d[1], d[2]];
    var seen = new Uint8Array(w * h), stack = [];
    function push(p) { if (!seen[p]) { seen[p] = 1; stack.push(p); } }
    for (var i = 0; i < w; i++) { push(i); push((h - 1) * w + i); }
    for (var j = 0; j < h; j++) { push(j * w); push(j * w + w - 1); }
    while (stack.length) {
      var p = stack.pop(), q = p * 4;
      if (Math.hypot(d[q] - ref[0], d[q + 1] - ref[1], d[q + 2] - ref[2]) > tol) continue;
      d[q + 3] = 0;
      if (p % w) push(p - 1);
      if (p % w < w - 1) push(p + 1);
      if (p >= w) push(p - w);
      if (p < w * (h - 1)) push(p + w);
    }
    x.putImageData(img, 0, 0); return o;
  }
  $("bg-go").onclick = async function () {
    var btn = this, msg = $("bg-msg"), input = src;
    btn.disabled = true; msg.textContent = "Working…";
    try {
      var out;
      if ($("bg-mode").value === "plain") out = plain(input, +$("bg-tol").value);
      else {
        if (!model) {
          msg.textContent = "Loading the AI model (first time only, needs internet)…";
          var t = await import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.5");
          model = await t.pipeline("background-removal", "Xenova/modnet", { dtype: "fp32" });
        }
        msg.textContent = "Removing background…";
        var r = await model(input.toDataURL("image/png"));
        out = (Array.isArray(r) ? r[0] : r).toCanvas();
      }
      if (input === src) { cut = out; paintBg(); msg.textContent = "Done."; }
    } catch (e) {
      console.error(e); msg.textContent = "Could not remove the background. Check your internet and try again.";
    }
    btn.disabled = false;
  };

  /* Text remover */
  var view = $("txt-view"), base, mask, history = [], drawing = false, last;
  function redraw() {
    show(view, base);
    var x = view.getContext("2d"); x.globalAlpha = 0.5; x.drawImage(mask, 0, 0); x.globalAlpha = 1;
  }
  function clearMask() { mask = document.createElement("canvas"); mask.width = base.width; mask.height = base.height; $("txt-go").disabled = true; }
  $("txt-file").onchange = function () {
    if (this.files[0]) load(this.files[0], function (c) {
      base = c; history = []; clearMask(); redraw(); $("txt-undo").disabled = true; $("txt-dl").hidden = true;
    });
  };
  function paint(e) {
    var r = view.getBoundingClientRect(), k = view.width / r.width;
    var p = [(e.clientX - r.left) * k, (e.clientY - r.top) * k], a = last || p;
    var x = mask.getContext("2d");
    x.strokeStyle = "#f00"; x.lineCap = "round"; x.lineWidth = $("txt-brush").value * k;
    x.beginPath(); x.moveTo(a[0], a[1]); x.lineTo(p[0], p[1] + 0.01); x.stroke();
    last = p; $("txt-go").disabled = false; redraw();
  }
  view.onpointerdown = function (e) { drawing = true; last = null; view.setPointerCapture(e.pointerId); paint(e); };
  view.onpointermove = function (e) { if (drawing) paint(e); };
  view.onpointerup = view.onpointercancel = function () { drawing = false; };

  /* Fill the painted area inwards from its border using nearby pixels */
  function inpaint() {
    var w = base.width, h = base.height, x = base.getContext("2d");
    var img = x.getImageData(0, 0, w, h), d = img.data, m = mask.getContext("2d").getImageData(0, 0, w, h).data;
    var unknown = new Uint8Array(w * h), todo = [];
    for (var p = 0; p < w * h; p++) if (m[p * 4 + 3] > 20) { unknown[p] = 1; todo.push(p); }
    var all = todo.slice(), R = 4;
    while (todo.length) {
      var ring = [], rest = [];
      todo.forEach(function (p) {
        var px = p % w, py = (p - px) / w, s = [0, 0, 0], n = 0;
        for (var dy = -R; dy <= R; dy++) for (var dx = -R; dx <= R; dx++) {
          var X = px + dx, Y = py + dy, q = Y * w + X;
          if (X < 0 || Y < 0 || X >= w || Y >= h || unknown[q]) continue;
          var k = 1 / Math.pow(dx * dx + dy * dy, 2);
          for (var c = 0; c < 3; c++) s[c] += d[q * 4 + c] * k;
          n += k;
        }
        if (n) { for (var c = 0; c < 3; c++) d[p * 4 + c] = s[c] / n; ring.push(p); } else rest.push(p);
      });
      if (!ring.length) break;
      ring.forEach(function (p) { unknown[p] = 0; });
      todo = rest;
    }
    for (var pass = 0; pass < 12; pass++) all.forEach(function (p) {
      if (p % w === 0 || p % w === w - 1 || p < w || p >= w * (h - 1)) return;
      for (var c = 0; c < 3; c++) { var i = p * 4 + c; d[i] = (d[i - 4] + d[i + 4] + d[i - w * 4] + d[i + w * 4]) / 4; }
    });
    x.putImageData(img, 0, 0);
  }
  $("txt-go").onclick = function () {
    history.push(base.getContext("2d").getImageData(0, 0, base.width, base.height));
    if (history.length > 5) history.shift();
    inpaint(); clearMask(); redraw(); link($("txt-dl"), base, "text-removed.png"); $("txt-undo").disabled = false;
  };
  $("txt-undo").onclick = function () {
    base.getContext("2d").putImageData(history.pop(), 0, 0); clearMask(); redraw(); link($("txt-dl"), base, "text-removed.png");
    this.disabled = !history.length;
  };
})();
