(function () {
  "use strict";

  var y = document.getElementById("year");
  if (y) y.textContent = new Date().getFullYear();

  /* mobile navigation toggle */
  var tg = document.querySelector(".nav-toggle");
  var nv = document.getElementById("site-nav");
  if (tg && nv) {
    tg.addEventListener("click", function () {
      var open = nv.classList.toggle("open");
      tg.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nv.addEventListener("click", function (e) {
      if (e.target.closest("a")) { nv.classList.remove("open"); tg.setAttribute("aria-expanded", "false"); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nv.classList.contains("open")) { nv.classList.remove("open"); tg.setAttribute("aria-expanded", "false"); tg.focus(); }
    });
  }

  var ALLOW = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";

  function play(frame, src, title) {
    var f = document.createElement("iframe");
    f.src = src;
    f.title = title || "YouTube video player";
    f.allow = ALLOW;
    f.allowFullscreen = true;
    f.referrerPolicy = "strict-origin-when-cross-origin";
    frame.replaceChildren(f);
  }

  function parseId(v) {
    if (!v) return "";
    var m = String(v).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([A-Za-z0-9_-]{11})/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{11}$/.test(v) ? v : "";
  }

  /* click-to-play (nothing from YouTube loads until the visitor presses play) */
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".yt-facade");
    if (!b) return;
    var frame = b.closest(".yt-frame");
    var vid = b.getAttribute("data-yt-video");
    var list = b.getAttribute("data-yt-playlist");
    if (vid) {
      play(frame, "https://www.youtube-nocookie.com/embed/" + vid + "?autoplay=1&rel=0", b.getAttribute("aria-label"));
    } else if (list) {
      play(frame, "https://www.youtube-nocookie.com/embed/videoseries?list=" + list + "&autoplay=1&rel=0", "Sharma Digital latest videos");
    }
  });

  /* build the topic video grids on videos.html from videos.js */
  var cfg = window.SD_VIDEOS;
  if (!cfg) return;
  document.querySelectorAll(".video-grid[data-topic]").forEach(function (grid) {
    var items = (cfg.topics && cfg.topics[grid.getAttribute("data-topic")]) || [];
    var any = false;
    items.forEach(function (it) {
      var id = parseId(it.url || it.id);
      if (!id) return;
      any = true;
      var title = it.title || "Sharma Digital video";
      var card = document.createElement("article");
      card.className = "video-card";
      card.innerHTML =
        '<div class="yt-frame"><button type="button" class="yt-facade" data-yt-video="' + id + '" aria-label="Play: ' + title.replace(/"/g, "&quot;") + '">' +
        '<img src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg" alt="" loading="lazy">' +
        '<span class="yt-play" aria-hidden="true"></span></button></div>';
      var h = document.createElement("h3");
      h.textContent = title;
      card.appendChild(h);
      grid.appendChild(card);
    });
    if (!any) {
      var q = encodeURIComponent(grid.getAttribute("data-query") || "");
      var empty = document.createElement("div");
      empty.className = "video-empty";
      empty.innerHTML = "Videos on this topic are on our YouTube channel.<br>" +
        '<a href="https://www.youtube.com/@' + cfg.channelHandle + "/search?query=" + q + '" target="_blank" rel="noopener">Find videos on YouTube</a>';
      grid.appendChild(empty);
    }
  });
})();
