/* Header behaviour.

   Two jobs. The bar itself is transparent, and each pill stays invisible until
   there is something behind it to frost. And Work/Play share one pill with a
   thumb that slides between them.

   "Something behind it" means either the page has been scrolled at all, which
   puts body copy under the bar, or a picture actually overlaps the bar, which
   is how the Play page behaves: that page never scrolls and instead turns
   artwork up through the top of the frame. */
(function () {
  var nav = document.querySelector('.nav');
  if (!nav) return;

  // The thread (js/intro.js, js/hero-ink.js): the logo, clicked on any page
  // but the home page, leaves a note of where it was clicked, as a share of
  // the window, for the home page's ink to start its line from. A keyboard
  // has no pointer, so it starts from the middle of the logo. The link then
  // goes home as it always has.
  var logo = nav.querySelector('.nav-logo');
  var home = /\/(index\.html)?$/.test(location.pathname);
  // On the home page itself the logo glides back to the top instead of
  // loading the page again, so the ink carries on rather than starting over.
  // The address drops any #work the Work link left, as the link's own
  // address (index.html) has none. A new tab or window still opens normally.
  if (logo && home) {
    logo.addEventListener('click', function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      // 'instant', not 'auto': auto takes the page's smooth scrolling
      window.scrollTo({ top: 0, behavior: still ? 'instant' : 'smooth' });
      if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    });
  }
  if (logo && !home) {
    logo.addEventListener('click', function (e) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;  // a new tab or window: no line
      var x = e.clientX, y = e.clientY;
      if (!e.detail) { var r = logo.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
      try { sessionStorage.setItem('inkThread', JSON.stringify({ x: x / innerWidth, y: y / innerHeight, at: Date.now() })); } catch (err) {}
    });
  }

  // The header's words drawn white in difference, as the cursor's "View" is,
  // so they come out black over light and white over dark by themselves.
  // Difference only reaches what shares a layer with the words, and the
  // header is a fixed layer of its own, so blended in place they would only
  // ever see the header and turn white on the white page. Instead each word
  // is copied into a layer on the page itself, set exactly over the real
  // one, and the real words are made transparent. The links stay where they
  // are for clicking, keyboards and screen readers; the copies are hidden
  // from them. To go back, set this to false; the look lives under
  // .nav-blend and .nav-ghost in the stylesheet.
  var LABEL_BLEND = true;
  var blendCheck = null;
  if (LABEL_BLEND) {
    document.documentElement.classList.add('nav-blend');
    var ghost = document.createElement('div');
    ghost.className = 'nav-ghost';
    ghost.setAttribute('aria-hidden', 'true');
    var words = [].slice.call(nav.querySelectorAll('.nav-logo, .nav-right, .nav-center a'));
    var copies = words.map(function (w) {
      var s = document.createElement('span');
      s.className = 'nav-ghost__word';
      s.textContent = w.textContent.trim();
      ghost.appendChild(s);
      return s;
    });
    document.body.appendChild(ghost);

    // The copy takes the word's own type and sits on the box the text itself
    // draws in, so the two line up to the pixel.
    var placeWords = function () {
      words.forEach(function (w, i) {
        var range = document.createRange();
        range.selectNodeContents(w);
        var r = range.getBoundingClientRect();
        var cs = getComputedStyle(w), c = copies[i];
        c.style.font = cs.font;
        c.style.letterSpacing = cs.letterSpacing;
        c.style.transform = 'translate(' + r.left.toFixed(2) + 'px,' + r.top.toFixed(2) + 'px)';
        // A block's text starts a little inside its box; measure that and
        // take it off, so the copy's letters land on the real ones.
        var cr = document.createRange();
        cr.selectNodeContents(c);
        var b = cr.getBoundingClientRect();
        var x = 2 * r.left - b.left, y = 2 * r.top - b.top;
        c.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
      });
    };
    placeWords();
    window.addEventListener('resize', placeWords);

    // The copies are only drawn where the pill's backdrop can't be read
    // (somethingUnder). Elsewhere black or white words do the same job, and on Windows
    // a white word inverted onto white renders far darker than the same word
    // in black: measured in Edward's Chrome (Dec 17), "Edward Chen Work Play
    // About" at 300 carried 363 units of ink in black and 563 inverted, and
    // still 452 inverted at weight 190. blendCheck runs with the header's
    // other checks.
    var pillOf = function (w) { return w.closest('.nav-logo, .nav-center, .nav-right'); };
    blendCheck = function () {
      var seen = [];
      words.forEach(function (w) {
        var pill = pillOf(w);
        if (seen.indexOf(pill) < 0) {
          seen.push(pill);
          var on = somethingUnder(pill);
          if (pill.classList.contains('is-blend') !== on) pill.classList.toggle('is-blend', on);
        }
      });
      words.forEach(function (w, i) {
        var on = pillOf(w).classList.contains('is-blend');
        copies[i].style.visibility = on ? 'visible' : 'hidden';
      });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeWords);
  }

  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- frosted pills ---------- */

  var ART = 'img, .project-card, .case-hero-image, .about-image, .panel';
  // The home page's rain also counts as something behind the bar, so the pills
  // frost over it.
  // It is the rain layer itself that counts, so while it is hidden the hero is
  // plain white again and the pills stay clear over it.
  var BEHIND = ART + ', .rain-hero__sky';
  var lit = null;
  var onRain = null;

  function overlapsBar(height, selector) {
    var art = document.querySelectorAll(selector || BEHIND);
    for (var i = 0; i < art.length; i++) {
      var el = art[i];
      if (nav.contains(el)) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.bottom <= 0 || r.top >= height) continue;
      if (r.right <= 0 || r.left >= window.innerWidth) continue;
      if (getComputedStyle(el).visibility === 'hidden') continue;
      return true;
    }
    return false;
  }

  // Whether a pill needs the inverted copies: only when something behind it
  // can't be read for light or dark. Pictures and videos are read from their
  // pixels (darkBehind, below), and the pill's words turn white over dark ones
  // and stay black over light ones, glass or not, so they keep the plain
  // words' weight. The copies are left for what one colour can't handle: a
  // backdrop that is part light and part dark under the words (darkBehind
  // marks it), a picture from another site, or a work in the Play room (its
  // facets, hit-tested).
  function somethingUnder(pill) {
    if (pill.__mixed) return true;
    var p = pill.getBoundingClientRect();
    var els = document.querySelectorAll('img, video');
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (nav.contains(el)) continue;
      var r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.right <= p.left || r.left >= p.right || r.bottom <= p.top || r.top >= p.bottom) continue;
      if (!shown(el)) continue;
      if (thumb(el) === false) return true;
    }
    return room ? workUnder(pill) : false;
  }

  function check() {
    var height = nav.getBoundingClientRect().height;
    var next = window.scrollY > 4 || overlapsBar(height);
    if (next !== lit) {
      lit = next;
      nav.classList.toggle('nav-lit', next);
    }
    // White glass on a white page cannot be seen, so over the rain the pills
    // take the rim the CSS gives them under nav-rain.
    var rain = overlapsBar(height, '.rain-hero__sky') && !overlapsBar(height, ART);
    if (rain !== onRain) {
      onRain = rain;
      nav.classList.toggle('nav-rain', rain);
    }
    if (blendCheck) blendCheck();
    slow();
  }

  // The two checks that read pixels or hit-test the Play room are the costly
  // ones, so they run at most every 100ms while things move, and once more
  // when they stop, so the header always ends on the right state.
  var slowAt = 0, slowLater = null;
  function slow() {
    var now = Date.now();
    window.clearTimeout(slowLater);
    if (now - slowAt >= 100) {
      slowAt = now;
      if (room) playOver();
      tone();
    }
    slowLater = window.setTimeout(function () {
      slowAt = Date.now();
      if (room) playOver();
      tone();
    }, 120);
  }

  // Scroll events can arrive several times a frame; the header is checked
  // once per frame.
  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(function () { queued = false; check(); });
  }

  /* ---------- Play: a work under the wordmark or About ---------- */

  // The Play room draws its works as facets, which the checks above do not
  // count, and the header there stays clear until a work actually passes
  // under the words of the wordmark or About. The test is points across the
  // text itself, the pill less its padding, asked of the browser's own hit
  // testing: a poster on a side wall is a slanted shape, and its bounding box
  // would light the pill while only empty floor was under the words.
  var room = document.getElementById('room');
  var playPills = room ? [].slice.call(nav.querySelectorAll('.nav-logo, .nav-right')) : [];

  function workUnder(el) {
    var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    var left = r.left + (parseFloat(cs.paddingLeft) || 0), right = r.right - (parseFloat(cs.paddingRight) || 0);
    var top = r.top + (parseFloat(cs.paddingTop) || 0), bottom = r.bottom - (parseFloat(cs.paddingBottom) || 0);
    // Eight points, four across the middle and four across the foot of the
    // words, where a poster rising from below arrives first.
    for (var gy = 1; gy < 3; gy++) {
      for (var gx = 0; gx < 4; gx++) {
        var x = left + (right - left) * gx / 3, y = top + (bottom - top) * gy / 2;
        var hits = document.elementsFromPoint(x, y);
        for (var i = 0; i < hits.length; i++) {
          if (hits[i].classList && hits[i].classList.contains('facet')) return true;
        }
      }
    }
    return false;
  }

  function playOver() {
    for (var k = 0; k < playPills.length; k++) {
      var hit = workUnder(playPills[k]);
      if (playPills[k].classList.contains('is-over') !== hit) playPills[k].classList.toggle('is-over', hit);
    }
  }

  /* ---------- the sliding marker ---------- */

  // The pill is handed over to one element that can travel between the links,
  // because a class moving from one link to the other can only jump. The
  // marker animates to the clicked link first and the page follows once it has
  // arrived, so the movement is seen rather than cut off by the navigation.
  var centre  = nav.querySelector('.nav-center');
  var current = centre ? centre.querySelector('a.is-current') : null;
  var marker  = null;

  function place(link, animate) {
    if (!marker || !link) return;
    var box = centre.getBoundingClientRect();
    var r = link.getBoundingClientRect();
    var inset = parseFloat(getComputedStyle(centre).borderLeftWidth) || 0;
    if (!animate) marker.classList.add('no-anim');
    marker.style.width = r.width.toFixed(2) + 'px';
    marker.style.transform = 'translateX(' + (r.left - box.left - inset).toFixed(2) + 'px)';
    marker.classList.add('is-set');
    if (!animate) {
      void marker.offsetWidth;            // flush, so the next move does animate
      marker.classList.remove('no-anim');
    }
  }

  if (centre && current) {
    marker = document.createElement('span');
    marker.className = 'nav-marker';
    centre.insertBefore(marker, centre.firstChild);
    nav.classList.add('nav-js');
    place(current, false);

    centre.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a') : null;
      if (!a || !centre.contains(a) || a === current) return;
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var href = a.getAttribute('href') || '';
      if (!href || href.charAt(0) === '#') return;

      e.preventDefault();
      if (still) { window.location.href = href; return; }

      place(a, true);

      var gone = false;
      function follow() {
        if (gone) return;
        gone = true;
        window.location.href = href;
      }
      // Leave once the marker has arrived, with a timer in reserve in case the
      // transition never reports finishing.
      marker.addEventListener('transitionend', function (ev) {
        if (ev.propertyName === 'transform') follow();
      }, { once: true });
      window.setTimeout(follow, 460);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { place(current, false); });
    }
  }

  /* ---------- is it dark behind a pill? ---------- */

  // The glass is clear enough to take its shade from what is behind it, so
  // over a black picture it is dark, and black labels on it would vanish.
  // Each pill turns its labels white over dark, judged on its own: the
  // wordmark can sit over a black screenshot while About is still over the
  // white page beside it. The glass itself never changes.
  //
  // A pill is dark when most of a grid of points across it lands on something
  // dark: the part of a picture actually under it, read from a small copy of
  // the image, or a black panel. Reading the image itself, rather than tagging
  // pictures by hand, keeps it right as screenshots are added or swapped.
  var pills = [].slice.call(document.querySelectorAll('.nav-logo, .nav-center, .nav-right, .lg-glass'));
  var PANELS = '.widget-demo';
  var thumbs = {};  // src -> { w, h, data } at no more than 96px wide, or false

  // A playing video is never read. Drawing one of its frames to a canvas and
  // getting the pixels back stops the page until the whole frame has come off
  // the graphics card: 54ms each time over the Docket film, up to 238, which
  // halved the frame rate under the cursor (Edward, 23 Dec: "really laggy").
  // Each hero film has a strip beside it instead, hero-tone.webp: four tiny
  // frames a second, one under the other, read once and looked up by the
  // film's own clock. Any other video goes by its poster. (Remake the strip
  // when a film changes: ffmpeg fps=4, scaled 48 wide, or 28 if upright.)
  var pictures = {};
  function pictureOf(url) {
    if (!pictures[url]) { pictures[url] = new Image(); pictures[url].src = url; }
    return pictures[url];
  }
  function stripOf(v) {
    var m = v.classList.contains('hero-film') && (v.currentSrc || v.src).match(/^(.*\/)hero(-grey|-white)?\.(webm|mp4)$/);
    return m ? m[1] + 'hero-tone.webp' : null;
  }
  window.addEventListener('load', function () {
    [].forEach.call(document.querySelectorAll('video.hero-film'), function (v) { var s = stripOf(v); if (s) pictureOf(s); });
  });

  function thumb(img) {
    if (img.tagName === 'VIDEO') {
      var strip = stripOf(img), s = strip && (img.played.length || !img.poster) && img.videoWidth && img.duration ? thumb(pictureOf(strip)) : null;
      if (!s) return img.poster ? thumb(pictureOf(img.poster)) : null;
      var fh = Math.max(1, Math.round(s.w * img.videoHeight / img.videoWidth)), n = Math.max(1, Math.round(s.h / fh));
      var at = Math.min(n - 1, Math.floor(img.currentTime / img.duration * n)) * fh * s.w * 4;
      return { w: s.w, h: fh, data: s.data.subarray(at, at + fh * s.w * 4) };
    }
    var src = img.currentSrc || img.src;
    if (!src || !img.complete || !img.naturalWidth) return null;
    if (src in thumbs) return thumbs[src];
    try {
      var w = Math.min(96, img.naturalWidth);
      var h = Math.max(1, Math.round(w * img.naturalHeight / img.naturalWidth));
      var c = document.createElement('canvas');
      c.width = w; c.height = h;
      var ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      thumbs[src] = { w: w, h: h, data: ctx.getImageData(0, 0, w, h).data };
    } catch (e) {
      thumbs[src] = false;  // a page opened from disk cannot read its pixels
    }
    return thumbs[src];
  }

  function shown(el) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var cs = getComputedStyle(n);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) < 0.5) return false;
    }
    return true;
  }

  // Luminance 0-255 of the picture at a point on screen, or null where the
  // picture leaves that point uncovered (outside a contained image, or a
  // transparent pixel), so whatever is beneath it decides instead.
  function pixel(img, r, x, y) {
    var t = thumb(img);
    if (!t) return null;
    var fit = getComputedStyle(img).objectFit;
    var bx = r.left, by = r.top, bw = r.width, bh = r.height;
    if (fit === 'contain' || fit === 'cover') {
      var s = (fit === 'contain' ? Math.min : Math.max)(r.width / t.w, r.height / t.h);
      bw = t.w * s; bh = t.h * s;
      bx = r.left + (r.width - bw) / 2;
      by = r.top + (r.height - bh) / 2;
    }
    var u = Math.floor((x - bx) / bw * t.w), v = Math.floor((y - by) / bh * t.h);
    if (u < 0 || v < 0 || u >= t.w || v >= t.h) return null;
    var i = (v * t.w + u) * 4, d = t.data;
    if (d[i + 3] < 128) return null;
    return 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
  }

  // The box the words themselves draw in, so a picture's edge under the
  // pill's padding doesn't count: the union of its text's own boxes.
  function wordsBox(pill) {
    var w = document.createTreeWalker(pill, NodeFilter.SHOW_TEXT), n, box = null;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim()) continue;
      var rg = document.createRange();
      rg.selectNodeContents(n);
      var r = rg.getBoundingClientRect();
      if (!r.width) continue;
      box = box ? { left: Math.min(box.left, r.left), top: Math.min(box.top, r.top), right: Math.max(box.right, r.right), bottom: Math.max(box.bottom, r.bottom) } : { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }
    if (!box) return pill.getBoundingClientRect();
    box.width = box.right - box.left;
    box.height = box.bottom - box.top;
    return box;
  }

  function darkBehind(pill) {
    var p = wordsBox(pill);
    var under = [];
    var els = document.querySelectorAll('img, video, ' + PANELS);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (nav.contains(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.right <= p.left || r.left >= p.right || r.bottom <= p.top || r.top >= p.bottom) continue;
      if (!shown(el)) continue;
      under.push({ el: el, r: r, img: el.tagName === 'IMG' || el.tagName === 'VIDEO' });
    }
    if (!under.length) { pill.__mixed = false; return false; }
    // Pictures sit on top of panels, and a later picture on top of an earlier one.
    under.sort(function (a, b) { return (b.img - a.img) || (a.el.compareDocumentPosition(b.el) & 4 ? 1 : -1); });

    var dark = 0, light = 0, total = 0;
    for (var gy = 0; gy < 3; gy++) {
      for (var gx = 0; gx < 6; gx++) {
        var x = p.left + p.width * (gx + 0.5) / 6, y = p.top + p.height * (gy + 0.5) / 3;
        var lum = 255;  // the page itself is white
        for (var k = 0; k < under.length; k++) {
          var u = under[k], r = u.r;
          if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
          var l = u.img ? pixel(u.el, r, x, y) : 0;
          if (l !== null) { lum = l; break; }
        }
        total++;
        if (lum < 110) dark++;
        if (lum >= 170) light++;
      }
    }
    // Mixed: neither clearly dark nor clearly light under the words, so
    // neither black nor white words read across all of it.
    pill.__mixed = dark / total >= 0.2 && light / total >= 0.2;
    return dark / total > 0.5;
  }

  // For the cursor's word (js/cursor.js): the mean luminance, 0-255, of what
  // is under a w by h box centred on a point of the screen, pictures and
  // videos included, within root if one is given. The page counts as white.
  window.lumUnder = function (cx, cy, w, h, root) {
    var l = cx - w / 2, t = cy - h / 2, under = [], sum = 0;
    [].forEach.call((root || document).querySelectorAll('img, video'), function (el) {
      var r = el.getBoundingClientRect();
      if (r.right <= l || r.left >= l + w || r.bottom <= t || r.top >= t + h || !shown(el)) return;
      under.unshift({ el: el, r: r });   // later in the page is drawn on top
    });
    for (var i = 0; i < 10; i++) {
      var x = l + w * ((i % 5) + 0.5) / 5, y = t + h * (i < 5 ? 0.25 : 0.75), lum = 255;
      for (var k = 0; k < under.length; k++) {
        var r = under[k].r;
        if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) continue;
        var v = pixel(under[k].el, r, x, y);
        if (v !== null) { lum = v; break; }
      }
      sum += lum;
    }
    return sum / 10;
  };

  function tone() {
    for (var i = 0; i < pills.length; i++) {
      var d = darkBehind(pills[i]);
      if (pills[i].classList.contains('is-dark') !== d) pills[i].classList.toggle('is-dark', d);
    }
    if (blendCheck) blendCheck();
  }

  /* ---------- wiring ---------- */

  // Pictures that finish loading under the bar change what is behind it.
  [].forEach.call(document.images, function (img) {
    if (!img.complete) img.addEventListener('load', function () { check(); }, { once: true });
  });

  function onResize() {
    check();
    place(current, false);
  }

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', onResize);

  // The Play page turns its artwork under a bar that never moves, so it is
  // checked on a timer, but only while the room is turning: for a second and
  // a half after each wheel, swipe or arrow key, which outlasts the room's
  // easing. Left running, the timer cost half a processor core doing nothing.
  if (room) {
    var pollUntil = 0, poll = null;
    var wake = function () {
      pollUntil = Date.now() + 1500;
      if (poll) return;
      poll = window.setInterval(function () {
        check();
        if (Date.now() > pollUntil) { window.clearInterval(poll); poll = null; }
      }, 100);
    };
    ['wheel', 'touchmove', 'keydown'].forEach(function (type) {
      window.addEventListener(type, wake, { passive: true });
    });
  }

  check();
})();
