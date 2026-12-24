/* Liquid glass for the nav pills.

   The CSS gives every browser the rim light and thickness. What it cannot do
   is the lens: the page behind bending as it passes under the rim, with a
   faint colour fringe where it bends hardest. That takes an SVG filter run as
   the pill's backdrop-filter, which only Chromium draws, so this runs only
   there. Safari and Firefox keep the CSS glass rather than lose the blur to a
   filter they would ignore.

   Each pill gets a displacement map drawn to its own size and corner radius.
   Within BAND px of the edge, every pixel is told to sample from further in,
   most strongly at the rim, which is what makes the backdrop look magnified
   and curved there. The three colour channels are displaced by slightly
   different amounts, which is the fringe. */
(function () {
  var pills = [].slice.call(document.querySelectorAll('.nav-logo, .nav-center, .nav-right, .lg-glass'));

  // The header pills in the cursor's lens (data-lg="lens" below) and its
  // white rim (.lg-lens-header in the stylesheet) rather than the pane look.
  // To go back, set this to false. It is set before the browser checks so the
  // rim applies everywhere, even where the bend cannot be drawn.
  var HEADER_LENS = true;
  if (HEADER_LENS) {
    document.documentElement.classList.add('lg-lens-header');
    [].forEach.call(document.querySelectorAll('.nav .nav-logo, .nav .nav-center, .nav .nav-right'), function (p) {
      p.setAttribute('data-lg', 'lens');
    });
  }

  // Every glass on the site in Aave's glass, ported line for line from the
  // code behind aave.com/design/building-glass-for-the-web, with the defaults
  // of that article's Glass Playground. To go back to the site's own glass,
  // set this to false; the look lives under .lg-aave in the stylesheet and in
  // the AAVE section below, and nothing else changes.
  var AAVE = true;
  if (AAVE) document.documentElement.classList.add('lg-aave');

  var brands = navigator.userAgentData && navigator.userAgentData.brands;
  var chromium = !!(brands && brands.some(function (b) { return /Chromium/.test(b.brand); }));
  var reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
  // Safari, so every browser on an iPhone, ignores an SVG filter given as a
  // backdrop-filter (WebKit bug 245510), so it cannot bend what is behind
  // the glass. It does run the same filter on an element's own content, so
  // there the glass is drawn over a live copy of the page behind it (MIRROR,
  // below), which the filter bends exactly as Chromium bends the backdrop.
  // ?glass=frost on any page's address shows the plain frost instead.
  var webkit = !chromium && /AppleWebKit/.test(navigator.userAgent);
  // ?glass=mirror forces it in any browser, for checking it against Chromium's own bend.
  // Off by default while it is reworked (Edward found it poor on his iPhone,
  // Dec 19); ?glass=mirror on a page's address turns it on for testing.
  // The choice is kept for the visit, so links to other pages keep it.
  var askMirror = false;
  try {
    if (/[?&]glass=mirror(&|$)/.test(location.search)) sessionStorage.setItem('lg-glass', 'mirror');
    if (/[?&]glass=frost(&|$)/.test(location.search)) sessionStorage.removeItem('lg-glass');
    askMirror = sessionStorage.getItem('lg-glass') === 'mirror';
  } catch (e) { askMirror = /[?&]glass=mirror(&|$)/.test(location.search); }
  var MIRROR = askMirror && !reducedTransparency && !/[?&]glass=frost(&|$)/.test(location.search) &&
    'attachShadow' in Element.prototype && 'adoptedStyleSheets' in Document.prototype &&
    window.CSS && CSS.supports('clip-path', 'path("M0 0H1V1Z")');
  // Without the bend, Aave's 0.5px frost leaves page text running straight
  // through the header's words, so those browsers get a real frost on the
  // header instead (.lg-frost in the stylesheet).
  if (!chromium && !MIRROR) { document.documentElement.classList.add('lg-frost'); return; }
  if (reducedTransparency) return;

  var NS = 'http://www.w3.org/2000/svg';

  // Two looks. 'clear' is the one the site had; 'lensed' bends the backdrop
  // further in from the rim and harder, splits its colours more at the edge,
  // and frosts it less, so more of what is behind shows through bent. To go
  // back, set LOOK to LOOKS.clear. Nothing else changes between them.
  var LOOKS = {
    clear:  { band: 14, scale: 22, fringe: 0.04, blur: 8 },
    lensed: { band: 20, scale: 40, fringe: 0.15, blur: 6 }   // was band 18, scale 34, fringe 0.12, blur 5
  };
  var LOOK = LOOKS.lensed;

  var BAND = LOOK.band;     // px from the rim that bends
  var SCALE = LOOK.scale;   // strongest pull, in px, at the very edge
  var FRINGE = LOOK.fringe; // how much further green and blue are pulled than red
  var BLUR = LOOK.blur;     // frost on the backdrop before it is bent

  var defs = document.createElementNS(NS, 'svg');
  defs.setAttribute('width', '0');
  defs.setAttribute('height', '0');
  defs.setAttribute('aria-hidden', 'true');
  defs.style.position = 'absolute';
  document.body.appendChild(defs);

  /* ---------- AAVE ----------
     Their Glass Playground's defaults, as set in its source and measured on
     the live page. Its lens is 159px across (the source's 80 is a
     half-width), so the sizes are kept as shares of the glass's shorter
     side: on 159px they come back to the Playground's own 40px fade, a dome
     as deep as the lens allows, 53.5px of pull (0.07 of its 764px box) and
     0.5px of blur. */
  var AV = {
    depth: 40 / 159,    // the soft step that brings the bend in from the rim
    curvature: 1,       // dome depth = curvature x the shorter side
    scale: 0.07 / 0.208,// pull, as a share of the shorter side
    chroma: 1.2,        // red pulled 1 + 0.2c, violet 1, the spectrum between (was 0.4, three copies)
    // Frost on the page before it is bent. On the header's small pills the
    // bend magnifies the page two to three times, and Chrome samples it from
    // the nearest pixel at 1x, so a sharp page came out in blocks and dashed
    // lines. Bending a softened copy turns those blocks into a smooth smear.
    // Only the bent rim uses it; the flat middle shows the sharp page (see
    // the filter below). Was 0.5 across the whole glass.
    blur: 1.1,          // px
    // A light frost over the flat middle too, after iOS 27, where Apple
    // tuned Liquid Glass to diffuse busy content behind it more, for
    // readability, while keeping it glass (Edward, 23 Dec: "just a little
    // bit"). Was 0: the middle showed the page sharp, so the header's labels
    // sat straight on whatever detail was behind them.
    frost: 3,           // px
    rotation: 45,       // the angle the rim catches the light at
    glow: 0.1, glowSpread: 1, glowExponent: 0.5,
    edge: 0.25, edgeWidth: 3, edgeExponent: 1.5,
    specular: 1
  };

  // Their erf, dome and slope, unchanged.
  function avErf(x) { return Math.tanh(1.7724538509 * x); }
  function avMeanSlope(R, h) {
    var sum = 0;
    for (var n = 0; n <= 200; n++) {
      var a = n / 200 * h, s = a / Math.sqrt(R * R - a * a);
      sum += (n === 0 || n === 200) ? 0.5 * s : s;
    }
    return sum / 200;
  }
  function avDome(depth, hw, hh) {
    var a = Math.max(0.01, Math.min(depth, Math.min(hw, hh) - 1));
    var Rx = (hw * hw + a * a) / (2 * a), Ry = (hh * hh + a * a) / (2 * a);
    var l = avMeanSlope(Rx, hw), i = avMeanSlope(Ry, hh);
    return { Rx: Rx, Ry: Ry, scaleX: l > 0 ? 0.5 / l : 1, scaleY: i > 0 ? 0.5 / i : 1 };
  }
  function avDomeGradient(d, R, scale) {
    var n = Math.min(d, 0.999 * R);
    return n / Math.sqrt(R * R - n * n) * scale;
  }

  // Their displacement map: red and green the push, blue the rim's light,
  // neutral grey outside the shape.
  function avMap(w, h, radius) { return avMapCanvas(w, h, radius).toDataURL(); }
  function avMapCanvas(w, h, radius) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var img = c.getContext('2d').createImageData(w, h), D = img.data;
    var hw = w / 2, hh = h / 2, short = Math.min(w, h);
    var depth = AV.depth * short;
    var S = Math.min(radius, Math.min(hw, hh));
    var iw = Math.max(0, hw - depth), ih = Math.max(0, hh - depth);
    var v = Math.max(0, Math.min(radius, Math.min(iw, ih)));
    var E = depth > 0 ? 1 / (depth * Math.SQRT2) : 1e6;
    var rot = AV.rotation * Math.PI / 180, k = Math.cos(rot), j = Math.sin(rot);
    var I = (1 - AV.glowSpread) * Math.SQRT2, T = AV.glowSpread * Math.SQRT2;
    var F = AV.curvature > 0 ? avDome(AV.curvature * short, hw, hh) : null;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var p = (y * w + x) * 4;
        var o = x + 0.5 - hw, f = y + 0.5 - hh, g = Math.abs(o), q = Math.abs(f);
        var M = g - hw + S, C = q - hh + S, L = Math.max(M, 0), H = Math.max(C, 0);
        var sd = Math.sqrt(L * L + H * H) + Math.min(Math.max(M, C), 0) - S;
        if (sd < 0) {
          var u = F ? Math.sign(o) * avDomeGradient(g, F.Rx, F.scaleX) : Math.max(-1, Math.min(1, o / hw));
          var m = F ? Math.sign(f) * avDomeGradient(q, F.Ry, F.scaleY) : Math.max(-1, Math.min(1, f / hh));
          var e1 = g - iw + v, t1 = q - ih + v;
          var rin = Math.sqrt(Math.pow(Math.max(e1, 0), 2) + Math.pow(Math.max(t1, 0), 2)) + Math.min(Math.max(e1, t1), 0) - v;
          var fall = 0.5 * (1 + avErf(rin * E));
          D[p] = Math.round((0.5 - 0.5 * u * fall) * 255);
          D[p + 1] = Math.round((0.5 - 0.5 * m * fall) * 255);
          var e2 = Math.abs(Math.max(-1, Math.min(1, o / hw)) * k + Math.max(-1, Math.min(1, f / hh)) * j), r = 0;
          if (AV.glow > 0) r += AV.glow * Math.pow(T > 0.001 ? Math.min(1, Math.max(0, e2 - I) / T) : 0, AV.glowExponent) * fall;
          if (AV.edge > 0) r += AV.edge * Math.max(0, 1 + sd / AV.edgeWidth) * Math.pow(e2, AV.edgeExponent);
          D[p + 2] = Math.round(127 * Math.min(1, r) + 128);
        } else {
          D[p] = 128; D[p + 1] = 128; D[p + 2] = 128;
        }
        D[p + 3] = 255;
      }
    }
    c.getContext('2d').putImageData(img, 0, 0);
    return c;
  }

  // Drawing a map, pixel by pixel, then encoding it as an image, is the costly
  // part: about 150ms for the header's pills, on every page, and it landed in
  // the first frames of each page transition, which then stuttered. The
  // pills are the same sizes on every page, so each map is kept for the rest
  // of the visit and the next page reuses it. The key carries every setting
  // the map depends on, so changing the glass draws fresh ones.
  var MAPS = 'lg-map:' + JSON.stringify([AV, LOOK]) + ':';
  function kept(kind, args, draw) {
    var key = MAPS + kind + ':' + args.join('x'), url = null;
    try { url = sessionStorage.getItem(key); } catch (e) {}
    if (url) return url;
    url = draw.apply(null, args);
    // the cursor's lens passes through many sizes as it grows, so only the
    // first 80 are kept, which covers every pill several times over
    try { if (sessionStorage.length < 80) sessionStorage.setItem(key, url); } catch (e) {}  // storage full or off: just not kept
    return url;
  }

  // Their filter: blur, three displacements a channel each, added back
  // together, then the rim's light added on top.
  // The mirror (below) passes a map of its own, drawn for a whole strip of
  // glass, and the shorter side of the glass in it. On an element's own
  // content WebKit places a filter's user space wrongly, so there the region
  // is the element's own box and the map fills it (the WebKit-safe form,
  // checked against Chromium in both engines).
  function avFilter(id, w, h, radius, mirrorMap, mirrorShort) {
    var short = mirrorMap ? mirrorShort : Math.min(w, h), s = AV.scale * short, c = AV.chroma;
    var f = el('filter', mirrorMap ? {
      id: id, x: '0', y: '0', width: '1', height: '1',
      primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB'
    } : {
      id: id, x: '0', y: '0', width: w, height: h,
      filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });
    var url = mirrorMap || kept('av', [w, h, radius], avMap);
    var map = el('feImage', mirrorMap ? { preserveAspectRatio: 'none', result: 'map' } :
      { x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'map' });
    map.setAttribute('href', url);
    map.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
    f.appendChild(map);
    f.appendChild(el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: String(AV.blur), result: 'blurred' }));
    // Dispersion as a spectrum rather than three copies. Their filter bent
    // red, green and blue once each, which on a sharp page reads as an RGB
    // split: a red outline and a blue one. Real glass spreads the colours
    // continuously, so the page is bent SPECTRUM times, from red (pulled
    // furthest) to violet (least), and each sample keeps a share of red,
    // green and blue by where it sits in the spectrum. The shares of each
    // channel add up to 1, so the colours sum back to the page wherever
    // nothing is bent.
    var SPECTRUM = 7, SPREAD = 0.28;
    var ts = [], shares = [[], [], []];
    for (var n = 0; n < SPECTRUM; n++) ts.push(1 - n / (SPECTRUM - 1));
    [1, 0.5, 0].forEach(function (centre, ch) {
      var w = ts.map(function (t) { return Math.exp(-(t - centre) * (t - centre) / (2 * SPREAD * SPREAD)); });
      var sum = w.reduce(function (a, b) { return a + b; }, 0);
      shares[ch] = w.map(function (x) { return x / sum; });
    });
    ts.forEach(function (t, n) {
      f.appendChild(el('feDisplacementMap', { in: 'blurred', in2: 'map', scale: (s * (1 + 0.2 * c * t)).toFixed(3), xChannelSelector: 'R', yChannelSelector: 'G' }));
      f.appendChild(el('feColorMatrix', { type: 'matrix', result: 'sp' + n, values:
        shares[0][n].toFixed(4) + ' 0 0 0 0  0 ' + shares[1][n].toFixed(4) + ' 0 0 0  0 0 ' + shares[2][n].toFixed(4) + ' 0 0  0 0 0 1 0' }));
      if (n) f.appendChild(el('feComposite', { in: n === 1 ? 'sp0' : 'acc' + (n - 1), in2: 'sp' + n, operator: 'arithmetic', k1: '0', k2: '1', k3: '1', k4: '0',
        result: n === SPECTRUM - 1 ? 'lensRaw' : 'acc' + n }));
    });
    // Chrome's displacement takes the nearest pixel with no smoothing, so
    // where the lens stretches the page each pixel becomes a block, and the
    // colour split, rounded to whole pixels, leaves single red, green and
    // blue dots instead of a fringe. On a 2x screen these are small enough to
    // pass; on a 1x screen they show. A smoothing pass of 0.8 device pixels
    // blends them into the smooth result they stand for (Chrome skips one
    // under about 0.6), little enough that the page behind still reads
    // through. Their filter has no such pass; it is the one addition.
    // A light pass over the bent result too, and both only where the page is
    // actually bent: the flat middle is the sharp page itself.
    var smooth = 0.9 / Math.min(2, window.devicePixelRatio || 1);
    f.appendChild(el('feGaussianBlur', { in: 'lensRaw', stdDeviation: smooth.toFixed(2), result: 'lensSoft' }));
    // Where the bend is: how far red and green sit from neutral grey, either
    // way, feathered by a pixel so the sharp middle and the bent rim meet softly.
    [['6 0 0 0 -3', 'bendRp'], ['-6 0 0 0 3', 'bendRn'], ['0 6 0 0 -3', 'bendGp'], ['0 -6 0 0 3', 'bendGn']].forEach(function (m) {
      f.appendChild(el('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ' + m[0], result: m[1] }));
    });
    f.appendChild(el('feComposite', { in: 'bendRp', in2: 'bendRn', operator: 'arithmetic', k2: '1', k3: '1', result: 'bendR' }));
    f.appendChild(el('feComposite', { in: 'bendGp', in2: 'bendGn', operator: 'arithmetic', k2: '1', k3: '1', result: 'bendG' }));
    f.appendChild(el('feComposite', { in: 'bendR', in2: 'bendG', operator: 'arithmetic', k2: '1', k3: '1', result: 'bendHard' }));
    f.appendChild(el('feGaussianBlur', { in: 'bendHard', stdDeviation: '1', result: 'bend' }));
    f.appendChild(el('feComposite', { in: 'lensSoft', in2: 'bend', operator: 'in', result: 'bendSoft' }));
    f.appendChild(el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: String(AV.frost), edgeMode: 'duplicate', result: 'frosted' }));
    f.appendChild(el('feComposite', { in: 'bendSoft', in2: 'frosted', operator: 'over', result: 'lensResult' }));
    f.appendChild(el('feColorMatrix', { in: 'map', type: 'matrix', values: '0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 1 0 ' + (-128 / 255), result: 'specMask' }));
    f.appendChild(el('feComposite', { in: 'specMask', in2: 'lensResult', operator: 'arithmetic', k1: '0', k2: String(AV.specular), k3: '1', k4: '0' }));
    return f;
  }

  // Signed distance to a rounded rectangle centred on the origin.
  function sdf(x, y, hw, hh, r) {
    var qx = Math.abs(x) - hw + r, qy = Math.abs(y) - hh + r;
    var ox = Math.max(qx, 0), oy = Math.max(qy, 0);
    return Math.sqrt(ox * ox + oy * oy) + Math.min(Math.max(qx, qy), 0) - r;
  }

  function drawMap(w, h, r, band) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(w, h), d = img.data;
    var hw = w / 2, hh = h / 2;
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var px = x + 0.5 - hw, py = y + 0.5 - hh;
        var s = sdf(px, py, hw, hh, r);
        var dx = 0, dy = 0;
        if (s > -band) {
          // Outward normal from the distance field's slope.
          var nx = sdf(px + 1, py, hw, hh, r) - sdf(px - 1, py, hw, hh, r);
          var ny = sdf(px, py + 1, hw, hh, r) - sdf(px, py - 1, hw, hh, r);
          var len = Math.sqrt(nx * nx + ny * ny) || 1;
          var m = 1 + Math.max(s, -band) / band;   // 0 at the band's inner edge, 1 at the rim
          m = m * m;
          // Pull inward: sample from further inside the pill.
          dx = -nx / len * m;
          dy = -ny / len * m;
        }
        var i = (y * w + x) * 4;
        d[i] = 128 + dx * 127;
        d[i + 1] = 128 + dy * 127;
        d[i + 2] = 128;
        d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function el(name, attrs) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  // One channel of the displaced backdrop, the other two zeroed.
  function channel(filter, scale, keep, result) {
    filter.appendChild(el('feDisplacementMap', {
      in: 'soft', in2: 'map', scale: scale.toFixed(1),
      xChannelSelector: 'R', yChannelSelector: 'G', result: result + '-d'
    }));
    var rows = ['0 0 0 0 0', '0 0 0 0 0', '0 0 0 0 0'];
    rows[keep] = ['1 0 0 0 0', '0 1 0 0 0', '0 0 1 0 0'][keep];
    filter.appendChild(el('feColorMatrix', {
      in: result + '-d', type: 'matrix', values: rows.join(' ') + ' 0 0 0 1 0', result: result
    }));
  }

  function build(pill, i) {
    var r = pill.getBoundingClientRect();
    var w = Math.round(r.width), h = Math.round(r.height);
    if (!w || !h) return;
    var key = w + 'x' + h;
    if (pill._lgKey === key) return;
    pill._lgKey = key;

    // Aave's glass for every element, a filter per size, built once.
    if (AAVE) {
      var aid = 'lg-aave-' + key;
      if (!document.getElementById(aid)) defs.appendChild(avFilter(aid, w, h, Math.min(w / 2, h / 2)));
      pill.style.setProperty('--lg-backdrop', 'url(#' + aid + ')');
      return;
    }

    // The cursor's lens changes size every frame as it grows and shrinks, and
    // drawing a map is the costly part, so a lens is built once per size and
    // kept; passing through the same sizes again reuses it.
    var lens = pill.getAttribute('data-lg') === 'lens';
    var id = lens ? 'lg-lens-' + key : 'lg-' + i;
    if (lens && document.getElementById(id)) {
      pill.style.setProperty('--lg-backdrop', 'url(#' + id + ')');
      return;
    }
    var old = document.getElementById(id);
    if (old) old.remove();

    var radius = Math.min(h / 2, w / 2);
    // Something smaller than the header pills, such as the cursor at rest,
    // would be pulled from beyond its own edge at full strength, so the pull
    // is held to its size there. The pills themselves are untouched.
    var scale = radius < 16 ? radius * 1.2 : SCALE;
    var band = BAND, fringe = FRINGE, blur = BLUR, sat = '1.5', warm = false;
    // data-lg="lens" is a round magnifier rather than a pane, measured off the
    // two lenses Edward chose by tracing the shapes behind them: a light
    // frost, which they do not have but Edward asked for; the middle of the
    // disc shows the page where it really is, out to about 74 per cent of
    // the radius; in the outer band the page is pulled
    // in from the middle, by 0.5 of the radius at the rim (a step past the references, by Edward's call); a copper fringe
    // about 5 per cent of the radius wide; colours left as they are.
    if (lens) {
      band = 0.26 * radius;   // was 0.22
      scale = 1.0 * radius;   // was 0.8; the map holds half its range, so this pulls 0.5 of the radius
      fringe = 0.05;          // was 0.03
      blur = 2;               // was 1.2; a light frost, by Edward's call
      sat = '1';
      warm = true;            // red pulled furthest, so the fringe on the rim side is copper, as in the references
    }
    var f = el('filter', {
      id: id, x: '0', y: '0', width: w, height: h,
      filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse',
      'color-interpolation-filters': 'sRGB'
    });
    var map = el('feImage', { x: '0', y: '0', width: w, height: h, preserveAspectRatio: 'none', result: 'map' });
    var url = kept('map', [w, h, radius, band], drawMap);
    map.setAttribute('href', url);
    map.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
    f.appendChild(map);
    f.appendChild(el('feGaussianBlur', { in: 'SourceGraphic', stdDeviation: String(blur), result: 'soft' }));
    channel(f, scale * (1 + (warm ? 2 : 0) * fringe), 0, 'r');
    channel(f, scale * (1 + fringe), 1, 'g');
    channel(f, scale * (1 + (warm ? 0 : 2) * fringe), 2, 'b');
    f.appendChild(el('feBlend', { in: 'r', in2: 'g', mode: 'screen', result: 'rg' }));
    f.appendChild(el('feBlend', { in: 'rg', in2: 'b', mode: 'screen', result: 'rgb' }));
    f.appendChild(el('feColorMatrix', { in: 'rgb', type: 'saturate', values: sat }));
    defs.appendChild(f);

    pill.style.setProperty('--lg-backdrop', 'url(#' + id + ')');
  }

  /* ---------- MIRROR (Safari, so every browser on an iPhone) ----------
     WebKit will not run an SVG filter on what is behind an element, only on
     the element's own content (bug 245510). So under each strip of glass a
     layer holds a live copy of the page, laid exactly over the real one and
     moved with the scroll, and the same Aave filter Chromium runs on the
     backdrop runs on that layer. Clipped to the glass's own shapes, it is the
     same bend, colour split, rim light and sharp middle as on desktop Chrome.

     The copy lives in a shadow root, so no script on the page ever finds it,
     and carries the page's stylesheets, with html and body standing in as
     two classes. It is kept current: attribute, text and child changes are
     copied as they happen, scrolled panels keep their scroll, CSS and script
     animations are put on the same clock as the real ones, pictures that
     load late are loaded in the copy too, each playing video and drawn
     canvas is painted into the copy every frame while it is under the glass,
     and the prototypes in iframes are copied from their own documents. The
     scroll is followed by a scroll-driven animation, so the copy moves in
     the same frame as the page (Safari 26+); older Safari follows the scroll
     event. If the phone cannot keep it smooth while scrolling, the glass
     falls back to the frost by itself. */
  function mirror() {
    var root = document.documentElement;
    root.classList.add('lg-mirror');
    var started = false;
    function go() { if (!started) { started = true; startMirror(); } }
    // After every other script has set the page up, so nothing they build at
    // the start is missed and none of them can find the copy.
    document.addEventListener('DOMContentLoaded', go);
    window.addEventListener('load', go);
    if (document.readyState === 'complete') go();
  }

  var SDA = !!(window.CSS && CSS.supports('animation-timeline', 'scroll()'));
  var URL_RX = /url\(\s*(['"]?)([^'")]+)\1\s*\)/g;
  var SEL_RX = /(^|[\s>+~,(])(html|body|:root)(?=$|[\s.#:\[>+~,)])/g;

  function rewriteSelector(sel) {
    return sel.replace(SEL_RX, function (m, pre, t) { return pre + (t === 'body' ? '.lg-m-body' : '.lg-m-html'); });
  }
  function absolutize(text, base) {
    return text.replace(URL_RX, function (m, q, u) {
      if (/^(data:|#|blob:)/.test(u)) return m;
      try { return 'url("' + new URL(u, base).href + '")'; } catch (e) { return m; }
    });
  }
  // A document's stylesheets as one sheet for a shadow root: html, :root and
  // body become .lg-m-html and .lg-m-body, links are made absolute, and for a
  // prototype in an iframe its viewport units are measured on the iframe.
  // Its @font-face rules are collected for the page, since a shadow root
  // does not load fonts.
  function sheetText(doc, frameUnits, fonts) {
    var out = [];
    function walk(rules, base) {
      var acc = [];
      for (var i = 0; i < rules.length; i++) {
        var r = rules[i], t;
        if (r.type === 3) { // @import
          try { if (r.styleSheet) acc.push(walk(r.styleSheet.cssRules, r.styleSheet.href || base)); } catch (e) {}
          continue;
        }
        if (r.type === 5) { fonts.push(absolutize(r.cssText, base)); continue; } // @font-face
        if (r.type === 1) {
          var css = r.cssText, sel = r.selectorText;
          t = css.indexOf(sel) === 0 ? rewriteSelector(sel) + css.slice(sel.length)
                                     : rewriteSelector(sel) + '{' + r.style.cssText + '}';
        } else if (r.cssRules && r.type !== 7) {
          t = r.cssText.slice(0, r.cssText.indexOf('{')) + '{' + walk(r.cssRules, base) + '}';
        } else {
          t = r.cssText;
        }
        acc.push(absolutize(t, base));
      }
      return acc.join('\n');
    }
    for (var i = 0; i < doc.styleSheets.length; i++) {
      var sh = doc.styleSheets[i], rules;
      if (sh.disabled || (sh.ownerNode && sh.ownerNode.closest && sh.ownerNode.closest('.lg-mirror-layer'))) continue;
      try { rules = sh.cssRules; } catch (e) { continue; } // another site's sheet
      var t = walk(rules, sh.href || doc.baseURI);
      var media = sh.media && sh.media.mediaText;
      out.push(media && media !== 'all' ? '@media ' + media + '{' + t + '}' : t);
    }
    var text = out.join('\n');
    if (frameUnits) {
      text = text.replace(/(-?\d*\.?\d+)(d|s|l)?v(w|h|min|max)\b/g, function (m, n, k, u) {
        return 'calc(' + n + ' * var(--lg-v' + u + '))';
      });
    }
    return text;
  }

  var fontStyle = null, fontsSeen = {};
  function addFonts(list) {
    var fresh = list.filter(function (f) { if (fontsSeen[f]) return false; fontsSeen[f] = 1; return true; });
    if (!fresh.length) return;
    if (!fontStyle) {
      fontStyle = document.createElement('style');
      fontStyle.className = 'lg-mirror-fonts';
      document.head.appendChild(fontStyle);
    }
    fontStyle.textContent += fresh.join('\n');
  }

  // The layout of a video, given to the canvas that stands in for it, since
  // rules written for video no longer reach it.
  var MEDIA_PROPS = ['display', 'position', 'top', 'right', 'bottom', 'left', 'width', 'height',
    'min-width', 'min-height', 'max-width', 'max-height', 'margin-top', 'margin-right', 'margin-bottom',
    'margin-left', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'box-sizing',
    'border-top-left-radius', 'border-top-right-radius', 'border-bottom-left-radius',
    'border-bottom-right-radius', 'border-top', 'border-right', 'border-bottom', 'border-left',
    'object-fit', 'object-position', 'transform', 'transform-origin', 'opacity', 'z-index',
    'visibility', 'vertical-align', 'background-color', 'filter', 'clip-path', 'aspect-ratio',
    'grid-area', 'align-self', 'justify-self', 'flex', 'order', 'mix-blend-mode', 'overflow'];
  function styleLike(orig, c) {
    var cs = getComputedStyle(orig), parts = [];
    MEDIA_PROPS.forEach(function (p) { parts.push(p + ':' + cs.getPropertyValue(p)); });
    c.setAttribute('style', parts.join(';'));
  }

  function DocMirror(doc, host, opts) {
    var self = this;
    this.doc = doc; this.opts = opts || {};
    this.map = new Map(); this.back = new WeakMap();
    this.media = []; this.frames = []; this.scrolled = [];
    var fonts = [];
    var sheet = new CSSStyleSheet(), text = sheetText(doc, this.opts.frame, fonts) +
      '\n:host{display:block;contain:layout paint}' +
      '\n.lg-m-hide,.lg-m-hide *{visibility:hidden!important}';
    try { sheet.replaceSync(text); } catch (e) { this.sheetErr = e.message; }
    this.sheetRules = sheet.cssRules.length;
    this.sheetChars = text.length;
    addFonts(fonts);
    var sr = host.shadowRoot || host.attachShadow({ mode: 'open' });
    sr.adoptedStyleSheets = [sheet];
    var h = document.createElement('div'), b = document.createElement('div');
    this.html = h; this.body = b;
    this.copyRoot(doc.documentElement, h, 'lg-m-html');
    this.copyRoot(doc.body, b, 'lg-m-body');
    h.appendChild(b);
    while (sr.firstChild) sr.removeChild(sr.firstChild);
    sr.appendChild(h);
    for (var n = doc.body.firstChild; n; n = n.nextSibling) { var c = this.clone(n); if (c) b.appendChild(c); }
    this.restoreScroll();
    this.mo = new MutationObserver(function (list) { self.apply(list); });
    this.mo.observe(doc.documentElement, { subtree: true, attributes: true, childList: true, characterData: true });
  }

  DocMirror.prototype.copyRoot = function (orig, c, cls) {
    for (var i = c.attributes.length - 1; i >= 0; i--) c.removeAttribute(c.attributes[i].name);
    for (var j = 0; j < orig.attributes.length; j++) {
      var a = orig.attributes[j];
      if (a.name === 'id') continue;
      c.setAttribute(a.name, a.value);
    }
    c.classList.add(cls);
    if (this.opts.frame && cls === 'lg-m-html') {
      var w = this.opts.frame.clientWidth / 100, hh = this.opts.frame.clientHeight / 100;
      c.style.setProperty('--lg-vw', w + 'px');
      c.style.setProperty('--lg-vh', hh + 'px');
      c.style.setProperty('--lg-vmin', Math.min(w, hh) + 'px');
      c.style.setProperty('--lg-vmax', Math.max(w, hh) + 'px');
    }
  };

  DocMirror.prototype.skip = function (n) {
    var o = this.opts;
    if (o.skip && o.skip(n)) return true;
    // Anything fixed to the screen is not behind the glass in the page, and
    // inside the copy it would be fixed to the copy instead.
    return !o.frame && getComputedStyle(n).position === 'fixed';
  };

  DocMirror.prototype.clone = function (n) {
    var c;
    if (n.nodeType === 3) { c = document.createTextNode(n.data); this.map.set(n, c); return c; }
    if (n.nodeType !== 1) return null;
    var tag = n.localName;
    if (tag === 'script' || tag === 'noscript' || tag === 'template' || tag === 'style' || tag === 'link' || tag === 'meta') return null;
    if (tag === 'source' && n.parentNode && n.parentNode.localName === 'picture') return null;
    if (this.skip(n)) return null;
    if (tag === 'video' || tag === 'canvas') {
      // Safari will not run an SVG filter over a live video or a canvas
      // (Aave's write-up), so in the copy they only keep their place; the
      // glass over them is drawn with WebGL instead (GL, below).
      c = document.createElement('div');
      c.className = n.className;
      styleLike(n, c);
      c.style.visibility = 'hidden';
      this.media.push({ o: n, c: c, video: tag === 'video' });
    } else if (tag === 'iframe') {
      c = document.createElement('div');
      c.className = n.className;
      styleLike(n, c);
      c.style.overflow = 'hidden';
      var rec = { o: n, c: c, m: null, doc: null, near: false };
      this.frames.push(rec);
      var self = this;
      // Copied once it is near the glass (paint, below), and again whenever
      // it loads a new document while near.
      n.addEventListener('load', function () { if (rec.near && rec.c.isConnected) self.attachFrame(rec); });
    } else {
      c = n.cloneNode(false);
      // The glass itself is not behind the glass: it keeps its place in the
      // copy's layout but is not drawn.
      if (this.opts.hide && this.opts.hide(n)) c.classList.add('lg-m-hide');
      if (tag === 'img') this.img(n, c);
      for (var k = n.firstChild; k; k = k.nextSibling) { var cc = this.clone(k); if (cc) c.appendChild(cc); }
    }
    if (n.scrollLeft || n.scrollTop) this.scrolled.push(n);
    this.map.set(n, c); this.back.set(c, n);
    return c;
  };

  // A picture loads in the copy once it has loaded on the page, so the copy
  // never asks for anything the page has not.
  DocMirror.prototype.img = function (n, c) {
    c.removeAttribute('loading');
    if (n.currentSrc) { c.removeAttribute('srcset'); c.removeAttribute('sizes'); c.src = n.currentSrc; }
    if (!n.complete) {
      n.addEventListener('load', function () {
        if (n.currentSrc) { c.removeAttribute('srcset'); c.removeAttribute('sizes'); c.src = n.currentSrc; }
      }, { once: true });
    }
  };

  DocMirror.prototype.attachFrame = function (rec) {
    var d = null;
    try { d = rec.o.contentDocument; } catch (e) {}
    if (!d || !d.body || d === rec.doc || (rec.o.contentWindow && rec.o.contentWindow.location.href === 'about:blank')) return;
    if (rec.off) { try { rec.off(); } catch (e) {} rec.off = null; }
    if (rec.m) rec.m.stop();
    rec.doc = d;
    var inner = document.createElement('div');
    inner.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;overflow:hidden;contain:strict';
    while (rec.c.firstChild) rec.c.removeChild(rec.c.firstChild);
    rec.c.appendChild(inner);
    // The document's background fills the whole iframe, as the root's
    // background does (taken from body when html has none).
    var fw = rec.o.contentWindow, hcs = fw.getComputedStyle(d.documentElement), bcs = fw.getComputedStyle(d.body);
    var clear = function (cs) { return cs.backgroundImage === 'none' && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor); };
    var bg = !clear(hcs) ? hcs : (!clear(bcs) ? bcs : null);
    if (bg) { inner.style.backgroundColor = bg.backgroundColor; inner.style.backgroundImage = bg.backgroundImage; }
    rec.m = new DocMirror(d, inner, { frame: rec.o });
    rec.m.parent = this;
    this.touch();
    var self = this;
    var win = rec.o.contentWindow, follow = function () {
      if (rec.m) rec.m.html.style.transform = 'translate(' + (-win.scrollX) + 'px,' + (-win.scrollY) + 'px)';
    };
    // The copy's own scrolled panels, tracked like the page's.
    var panels = function (e) { if (rec.m) self.scrollOf(rec.m, e.target); };
    win.addEventListener('scroll', follow, { passive: true });
    d.addEventListener('scroll', panels, { capture: true, passive: true });
    rec.off = function () {
      win.removeEventListener('scroll', follow, { passive: true });
      d.removeEventListener('scroll', panels, { capture: true, passive: true });
    };
    follow();
  };

  DocMirror.prototype.detachFrame = function (rec) {
    if (rec.off) { try { rec.off(); } catch (e) {} rec.off = null; }
    if (rec.m) rec.m.stop();
    rec.m = null; rec.doc = null;
    while (rec.c.firstChild) rec.c.removeChild(rec.c.firstChild);
  };

  DocMirror.prototype.scrollOf = function (m, t) {
    var c = m.map.get(t);
    if (c && c.nodeType === 1) { c.scrollLeft = t.scrollLeft; c.scrollTop = t.scrollTop; }
  };

  DocMirror.prototype.restoreScroll = function () {
    var self = this;
    this.scrolled.forEach(function (n) { self.scrollOf(self, n); });
    this.scrolled = [];
  };

  DocMirror.prototype.touch = function () {
    for (var m = this; m; m = m.parent) m.changed = true;
  };

  DocMirror.prototype.apply = function (list) {
    var rebuild = new Set(), relevant = false, self0 = this;
    // Nodes the copy leaves out (the glass's own layers, the header, the
    // fonts' style) coming and going change nothing in it.
    var counts = function (nodes, removed) {
      for (var j = 0; j < nodes.length; j++) {
        var n = nodes[j];
        if (removed ? self0.map.has(n) : !(n.nodeType === 1 && (self0.skip(n) || /^(script|style|link|meta)$/.test(n.localName)))) return true;
      }
      return false;
    };
    for (var i = 0; i < list.length; i++) {
      var r = list[i], t = r.target;
      if (r.type === 'childList') {
        if ((t === this.doc.body || this.map.has(t)) && (counts(r.addedNodes, false) || counts(r.removedNodes, true))) { rebuild.add(t); relevant = true; }
        continue;
      }
      if (r.type === 'characterData') { var tc = this.map.get(t); if (tc) { tc.data = t.data; relevant = true; } continue; }
      // attributes
      if (t === this.doc.documentElement) { this.copyRoot(t, this.html, 'lg-m-html'); relevant = true; continue; }
      if (t === this.doc.body) { this.copyRoot(t, this.body, 'lg-m-body'); relevant = true; continue; }
      var c = this.map.get(t);
      if (!c) continue;
      relevant = true;
      var tag = t.localName, name = r.attributeName;
      if (tag === 'video' || tag === 'iframe' || tag === 'canvas') {
        if (name === 'class' || name === 'style' || name === 'hidden' || name === 'width' || name === 'height') {
          c.className = t.className; styleLike(t, c);
          if (tag === 'iframe') c.style.overflow = 'hidden'; else c.style.visibility = 'hidden';
          relevant = true;
        }
        continue;
      }
      var v = t.getAttribute(name);
      if (tag === 'img' && (name === 'src' || name === 'srcset' || name === 'sizes' || name === 'loading')) { this.img(t, c); continue; }
      if (v === null) c.removeAttribute(name); else c.setAttribute(name, v);
      if (name === 'class' && this.opts.hide && this.opts.hide(t)) c.classList.add('lg-m-hide');
    }
    var self = this;
    rebuild.forEach(function (t) {
      var c = t === self.doc.body ? self.body : self.map.get(t);
      if (!c || t === self.doc.documentElement || t.localName === 'iframe' || t.localName === 'video') return;
      while (c.firstChild) c.removeChild(c.firstChild);
      for (var k = t.firstChild; k; k = k.nextSibling) { var cc = self.clone(k); if (cc) c.appendChild(cc); }
    });
    if (rebuild.size) {
      this.media = this.media.filter(function (m) { return m.c.isConnected; });
      this.frames = this.frames.filter(function (f) { return f.c.isConnected; });
      this.restoreScroll();
    }
    if (relevant) { this.touch(); dirtyAnims = true; }
  };

  DocMirror.prototype.stop = function () {
    this.mo.disconnect();
    var self = this;
    this.frames.forEach(function (f) { f.near = false; self.detachFrame(f); });
  };

  // Paint each video and canvas under the glass into its stand-in.
  // Where a picture's own pixels land inside its box, after object-fit and
  // object-position, in CSS px.
  function contentBox(rw, rh, iw, ih, cs) {
    var fit = cs.objectFit, s;
    if (fit === 'fill' || !iw || !ih) return { x: 0, y: 0, w: rw, h: rh };
    if (fit === 'cover') s = Math.max(rw / iw, rh / ih);
    else if (fit === 'none') s = 1;
    else if (fit === 'scale-down') s = Math.min(1, rw / iw, rh / ih);
    else s = Math.min(rw / iw, rh / ih);
    var w = iw * s, h = ih * s, p = (cs.objectPosition || '50% 50%').split(' ');
    var at = function (v, free) { return /%$/.test(v) ? free * parseFloat(v) / 100 : (parseFloat(v) || 0); };
    return { x: at(p[0] || '50%', rw - w), y: at(p[1] || '50%', rh - h), w: w, h: h };
  }

  DocMirror.prototype.paint = function (box) {
    for (var j = 0; j < this.frames.length; j++) {
      var f = this.frames[j], fr = f.o.getBoundingClientRect();
      // A prototype is copied only while it is within a screen of the glass,
      // so a page of them holds one or two copies at a time, not all.
      if (box) {
        var far = fr.bottom < box.top - window.innerHeight || fr.top > box.bottom + window.innerHeight;
        f.near = !far;
        if (far && f.m) this.detachFrame(f);
        else if (!far && !f.m) this.attachFrame(f);
      }
      if (!f.m) continue;
      if (box && (fr.right < box.left || fr.left > box.right || fr.bottom < box.top || fr.top > box.bottom)) continue;
      // The glass in the iframe's own coordinates (it may be drawn scaled).
      var sc = fr.width / (f.o.clientWidth || fr.width) || 1;
      f.m.paint(box ? {
        left: (box.left - fr.left) / sc, top: (box.top - fr.top) / sc,
        right: (box.right - fr.left) / sc, bottom: (box.bottom - fr.top) / sc
      } : null);
    }
  };

  // CSS animations and transitions in the copy start when the copy is made,
  // so they are set to the real ones' time; script animations (Element.animate)
  // are recreated on the copy at the same time.
  var dirtyAnims = true;
  function syncAnims(mirrors) {
    if (!document.getAnimations) return;
    var all = document.getAnimations(), byTarget = new Map();
    all.forEach(function (a) {
      var t = a.effect && a.effect.target;
      if (!t) return;
      var key = t, pseudo = a.effect.pseudoElement || '';
      if (!byTarget.has(key)) byTarget.set(key, []);
      byTarget.get(key).push({ a: a, pseudo: pseudo });
    });
    function frameMirrors(m, out) { out.push(m); m.frames.forEach(function (f) { if (f.m) frameMirrors(f.m, out); }); return out; }
    var ms = [];
    mirrors.forEach(function (m) { frameMirrors(m, ms); });
    ms.forEach(function (m) {
      var docAnims = m.doc === document ? null : (m.doc.getAnimations ? m.doc.getAnimations() : []);
      if (docAnims) docAnims.forEach(function (a) {
        var t = a.effect && a.effect.target; if (!t) return;
        if (!byTarget.has(t)) byTarget.set(t, []);
        byTarget.get(t).push({ a: a, pseudo: a.effect.pseudoElement || '' });
      });
      byTarget.forEach(function (list, t) {
        var c = m.map.get(t);
        if (!c || c.nodeType !== 1) return;
        var mine = c.getAnimations({ subtree: true }).filter(function (b) { return b.effect && b.effect.target === c; })
          .map(function (b) { return { a: b, pseudo: b.effect.pseudoElement || '' }; });
        list.forEach(function (o) {
          var a = o.a, name = a.animationName || a.transitionProperty || null, match = null;
          for (var i = 0; i < mine.length; i++) {
            var b = mine[i].a;
            if (mine[i].pseudo !== o.pseudo) continue;
            if (name ? (b.animationName || b.transitionProperty) === name : b.__lgFrom === a) { match = b; break; }
          }
          if (!match && !name && a.effect.getKeyframes) {
            try {
              match = c.animate(a.effect.getKeyframes(), a.effect.getTiming());
              match.__lgFrom = a;
            } catch (e) { return; }
          }
          if (!match) return;
          try {
            if (a.playbackRate !== match.playbackRate) match.playbackRate = a.playbackRate;
            if (a.currentTime !== null && (match.currentTime === null || Math.abs(match.currentTime - a.currentTime) > 16)) match.currentTime = a.currentTime;
            if (a.playState === 'paused' && match.playState !== 'paused') match.pause();
            if (a.playState === 'running' && match.playState === 'paused') match.play();
          } catch (e) {}
        });
      });
    });
  }

  /* ---------- GL: the glass over videos and canvases ----------
     The same bend, drawn by the GPU from the playing video (or the canvas)
     and the same map, into a canvas laid exactly over the layer and clipped
     to the same pills. Where the bend reaches past the picture, nothing is
     drawn, and the copy under it shows, as Chrome would show the page. */
  var GL_DEBUG = /[?&]debug(&|=|$)/.test(location.search);
  var GL_VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var GL_FS = [
    'precision highp float;',
    'uniform sampler2D uMap,uTex;uniform vec2 uBox,uSize;uniform float uDpr,uScale;uniform vec4 uEl,uContent;',
    'void main(){',
    ' vec2 local=vec2(gl_FragCoord.x,uSize.y*uDpr-gl_FragCoord.y)/uDpr;',
    ' vec4 m=texture2D(uMap,local/uSize);',
    ' vec2 q=uBox+local+uScale*(m.rg-0.5);',
    ' if(q.x<uEl.x||q.y<uEl.y||q.x>uEl.x+uEl.z||q.y>uEl.y+uEl.w)discard;',
    ' vec2 uv=(q-uContent.xy)/uContent.zw;',
    ' if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)discard;',
    ' gl_FragColor=texture2D(uTex,uv);',
    '}'].join('\n');

  function GLGlass(layer) {
    var c = this.canvas = document.createElement('canvas');
    c.className = 'lg-mirror-layer lg-mirror-gl';
    c.setAttribute('aria-hidden', 'true');
    c.style.zIndex = layer.el.style.zIndex;
    document.body.appendChild(c);
    var gl = this.gl = c.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false });
    if (!gl) { this.dead = true; return; }
    function sh(type, src) { var x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; }
    var pr = this.prog = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, GL_VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GL_FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { this.dead = true; return; }
    gl.useProgram(pr);
    var b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    var self = this;
    ['uMap', 'uTex', 'uBox', 'uSize', 'uDpr', 'uScale', 'uEl', 'uContent'].forEach(function (n) { self.u[n] = gl.getUniformLocation(pr, n); });
    function tex() {
      var t = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return t;
    }
    this.mapTex = tex(); this.mediaTex = tex();
    gl.uniform1i(this.u.uMap, 0); gl.uniform1i(this.u.uTex, 1);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.blank = true;
  }

  GLGlass.prototype.setMap = function (mapCanvas, scale, clip) {
    if (this.dead) return;
    var gl = this.gl;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.mapTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mapCanvas);
    this.scale = scale;
    this.canvas.style.clipPath = this.canvas.style.webkitClipPath = clip;
  };

  // Draw the glass for the videos and canvases under it (list), or clear it.
  GLGlass.prototype.draw = function (box, list, fixed, on) {
    if (this.dead) return;
    var c = this.canvas, gl = this.gl;
    c.classList.toggle('is-on', on && list.length > 0);
    if (!on || !list.length) {
      if (!this.blank) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); this.blank = true; }
      return;
    }
    var W = box.right - box.left, H = box.bottom - box.top, dpr = Math.min(3, window.devicePixelRatio || 1);
    var bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    var sx = fixed ? 0 : window.scrollX, sy = fixed ? 0 : window.scrollY;
    c.style.position = fixed ? 'fixed' : 'absolute';
    c.style.left = (box.left + sx) + 'px'; c.style.top = (box.top + sy) + 'px';
    c.style.width = W + 'px'; c.style.height = H + 'px';
    gl.viewport(0, 0, bw, bh);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(this.u.uBox, box.left, box.top);
    gl.uniform2f(this.u.uSize, W, H);
    gl.uniform1f(this.u.uDpr, bw / W);
    gl.uniform1f(this.u.uScale, this.scale);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.mediaTex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    for (var i = 0; i < list.length; i++) {
      var o = list[i].o, r = list[i].r, iw, ih;
      if (list[i].video) { iw = o.videoWidth; ih = o.videoHeight; } else { iw = o.width; ih = o.height; }
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, o); } catch (e) { continue; }
      var cb = contentBox(r.width, r.height, iw, ih, getComputedStyle(o));
      gl.uniform4f(this.u.uEl, r.left, r.top, r.width, r.height);
      gl.uniform4f(this.u.uContent, r.left + cb.x, r.top + cb.y, cb.w, cb.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    this.blank = false;
    if (GL_DEBUG) {
      var px = new Uint8Array(4);
      gl.readPixels(Math.floor(bw / 2), Math.floor(bh / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      this.center = [].slice.call(px).join(',');
      this.err = gl.getError();
    }
  };

  // One layer for a set of glass that shares a place on screen: the header's
  // pills, or the Pause motion button.
  function Layer(members, z) {
    this.members = members;
    var l = this.el = document.createElement('div');
    l.className = 'lg-mirror-layer';
    l.setAttribute('aria-hidden', 'true');
    l.inert = true;
    l.style.zIndex = z;
    this.bounce = document.createElement('div');
    this.bounce.className = 'lg-mirror-bounce';
    this.page = document.createElement('div');
    this.page.className = 'lg-mirror-page';
    // The copy is clipped to the glass's box inside the filtered layer, so
    // the filter's source is only that box: Safari drops or breaks a filter
    // whose source graphic is large (noted by Aave and Outpace Studios).
    this.clip = document.createElement('div');
    this.clip.className = 'lg-mirror-clip';
    this.bounce.appendChild(this.page);
    this.clip.appendChild(this.bounce);
    l.appendChild(this.clip);
    document.body.appendChild(l);
    this.key = '';
    this.gen = 0;
    this.on = false;
    this.box = null;
    this.dm = null;
  }

  var MAPS_MEM = {};
  function pillMap(w, h, r) {
    var k = w + 'x' + h + 'x' + r;
    return MAPS_MEM[k] || (MAPS_MEM[k] = avMapCanvas(w, h, r));
  }

  function isGlass(p) {
    var cs = getComputedStyle(p);
    return cs.getPropertyValue('--lg-is-glass').trim() === '1' && cs.display !== 'none' && cs.visibility !== 'hidden';
  }

  // Glass fixed to the screen (the header) gets a layer fixed to the screen
  // that follows the scroll; glass in the page's flow (the Pause motion
  // button on a phone) gets a layer in the page that scrolls with it.
  function onScreen(p) {
    for (var n = p; n && n.nodeType === 1; n = n.parentElement) {
      if (getComputedStyle(n).position === 'fixed') return true;
    }
    return false;
  }

  function radiusOf(p, w, h) {
    var r = parseFloat(getComputedStyle(p).borderTopLeftRadius) || 0;
    return Math.min(r, w / 2, h / 2);
  }

  function rrect(x, y, w, h, r) {
    return 'M' + (x + r) + ' ' + y + 'H' + (x + w - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w) + ' ' + (y + r) +
      'V' + (y + h - r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + w - r) + ' ' + (y + h) +
      'H' + (x + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + x + ' ' + (y + h - r) +
      'V' + (y + r) + 'A' + r + ' ' + r + ' 0 0 1 ' + (x + r) + ' ' + y + 'Z';
  }

  // One pass, as Outpace Studios run it in Safari, where SVG filters are
  // drawn in software every frame the page moves: the bend and the rim
  // light. Chrome's spectrum of seven bends (the colour fringe) is more than
  // a phone's frame allows in software, so Safari bends once, at the
  // spectrum's middle strength. The middle of the glass is untouched by the
  // bend (the map is neutral there), so it stays sharp as in Chrome.
  function mirrorFilter(url, short) {
    var f = el('filter', { x: '0', y: '0', width: '1', height: '1',
      primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' });
    var map = el('feImage', { preserveAspectRatio: 'none', result: 'map' });
    map.setAttribute('href', url);
    map.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', url);
    f.appendChild(map);
    f.appendChild(el('feDisplacementMap', { in: 'SourceGraphic', in2: 'map',
      scale: (AV.scale * short * (1 + 0.1 * AV.chroma)).toFixed(3),
      xChannelSelector: 'R', yChannelSelector: 'G' }));
    return f;
  }

  // The rim light does not depend on what is behind the glass, so instead
  // of being added in the filter every frame it is drawn once, from the
  // same map's blue channel, as a picture on the pill itself.
  var SPEC_MEM = {};
  function specUrl(w, h, r, done) {
    var k = w + 'x' + h + 'x' + r;
    if (SPEC_MEM[k]) return done(SPEC_MEM[k]);
    var m = pillMap(w, h, r), c = document.createElement('canvas');
    c.width = w; c.height = h;
    var src = m.getContext('2d').getImageData(0, 0, w, h).data, ctx = c.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
    for (var i = 0; i < src.length; i += 4) {
      d[i] = d[i + 1] = d[i + 2] = 255;
      // Chrome's filter adds the map's blue minus one half (0 to 0.5) as white.
      d[i + 3] = Math.max(0, Math.min(255, Math.round((src[i + 2] - 128) * AV.specular)));
    }
    ctx.putImageData(img, 0, 0);
    c.toBlob(function (b) { if (b) done(SPEC_MEM[k] = URL.createObjectURL(b)); });
  }

  // Safari keeps a filter's output by its id and shows it again however the
  // content under it changes, so every new frame of the glass (the page
  // scrolled, a video moved on, the copy changed) is drawn through a fresh
  // id, and the old one is removed.
  Layer.prototype.refresh = function () {
    if (!this.template) return;
    var id = 'lg-mirror-' + (++filterSeq), f = this.template.cloneNode(true);
    f.id = id;
    defs.appendChild(f);
    this.el.style.filter = this.el.style.webkitFilter = 'url(#' + id + ')';
    var old = this.filterId && document.getElementById(this.filterId);
    if (old) old.remove();
    this.filterId = id;
  };

  // The copy is placed from window.scrollY itself, the same scroll the
  // filter is drawn at, so it lines up however far Safari's toolbar has
  // shrunk the page and through the bounce at either end. (A scroll-driven
  // animation needed the page's scroll range, which on an iPhone changes
  // with the toolbar and left the copy off by the difference.)
  Layer.prototype.follow = function () {
    if (!this.box) return;
    var y = this.fixed ? window.scrollY : 0;
    var t = 'translate3d(' + (-this.box.left) + 'px,' + (-(this.box.top + y)) + 'px,0)';
    if (t !== this.lastT) { this.page.style.transform = t; this.lastT = t; }
  };

  var filterSeq = 0;
  Layer.prototype.layout = function (max) {
    var glass = this.members.filter(isGlass);
    var l = this.el;
    if (!glass.length) {
      if (this.on) { this.on = false; l.classList.remove('is-on'); }
      return;
    }
    var fixed = onScreen(glass[0]);
    var sx = fixed ? 0 : window.scrollX, sy = fixed ? 0 : window.scrollY;
    var rects = glass.map(function (p) {
      var r = p.getBoundingClientRect();
      return { left: r.left + sx, top: r.top + sy, right: r.right + sx, bottom: r.bottom + sy, width: r.width, height: r.height };
    });
    this.fixed = fixed;
    this.rects = rects;
    l.style.position = fixed ? 'fixed' : 'absolute';
    var L = Infinity, T = Infinity, R = -Infinity, B = -Infinity;
    rects.forEach(function (r) { L = Math.min(L, r.left); T = Math.min(T, r.top); R = Math.max(R, r.right); B = Math.max(B, r.bottom); });
    L = Math.floor(L) - 1; T = Math.floor(T) - 1; R = Math.ceil(R) + 1; B = Math.ceil(B) + 1;
    var W = R - L, H = B - T;
    this.box = { left: L, top: T, right: R, bottom: B };
    var parts = [], key = [L, T, W, H].join(',');
    var pieces = rects.map(function (r, i) {
      var x = Math.round(r.left) - L, y = Math.round(r.top) - T, w = Math.round(r.width), h = Math.round(r.height);
      var rad = radiusOf(glass[i], w, h);
      parts.push(rrect(x, y, w, h, rad));
      key += '|' + [x, y, w, h, rad].join(',');
      return { x: x, y: y, w: w, h: h, r: rad };
    });
    l.style.left = L + 'px'; l.style.top = T + 'px';
    l.style.width = W + 'px'; l.style.height = H + 'px';
    var page = this.page;
    page.style.width = document.documentElement.clientWidth + 'px';
    page.style.setProperty('--lg-l', L);
    page.style.setProperty('--lg-t', T);
    page.style.setProperty('--lg-max', max);
    this.follow();
    if (key !== this.key) {
      this.key = key;
      // The pills' maps, laid into one map the size of the strip.
      var c = document.createElement('canvas');
      c.width = W; c.height = H;
      var ctx = c.getContext('2d');
      ctx.fillStyle = 'rgb(128,128,128)';
      ctx.fillRect(0, 0, W, H);
      var short = Infinity;
      pieces.forEach(function (p, i) {
        ctx.drawImage(pillMap(p.w, p.h, p.r), p.x, p.y);
        short = Math.min(short, p.w, p.h);
        var pill = glass[i];
        specUrl(p.w, p.h, p.r, function (u) { pill.style.setProperty('--lg-spec', 'url("' + u + '")'); });
      });
      // Safari will not load a data: URL in feImage, so the map goes in as
      // a blob: URL; the filter is set once it exists.
      var self = this, gen = ++this.gen;
      this.short = short;
      l.style.clipPath = 'path("' + parts.join('') + '")';
      l.style.webkitClipPath = l.style.clipPath;
      if (!this.gl) this.gl = new GLGlass(this);
      this.gl.setMap(c, AV.scale * short * (1 + 0.1 * AV.chroma), l.style.clipPath);
      c.toBlob(function (blob) {
        if (!blob || gen !== self.gen) return;
        if (self.mapUrl) URL.revokeObjectURL(self.mapUrl);
        self.mapUrl = URL.createObjectURL(blob);
        self.template = mirrorFilter(self.mapUrl, short);
        self.refresh();
        // Once more after the map has decoded, so the first draw never
        // happens without it.
        var probe = new Image();
        probe.onload = function () { requestAnimationFrame(function () { self.refresh(); }); };
        probe.src = self.mapUrl;
      });
    }
    if (!this.on) { this.on = true; l.classList.add('is-on'); }
  };

  function startMirror() {
    var skipNodes = [];
    var skip = function (n) {
      for (var i = 0; i < skipNodes.length; i++) if (skipNodes[i] === n) return true;
      return n.classList && (n.classList.contains('lg-mirror-layer') || n.classList.contains('lg-mirror-dbg') || n.classList.contains('nav-ghost') || n.classList.contains('nav'));
    };
    skipNodes.push(defs);
    var viewer = document.getElementById('viewer');
    if (viewer) skipNodes.push(viewer);

    var hide = function (n) { return n.classList && n.classList.contains('lg-glass'); };
    var layers = [];
    var navPills = [].slice.call(document.querySelectorAll('.nav .nav-logo, .nav .nav-center, .nav .nav-right'));
    if (navPills.length) layers.push(new Layer(navPills, 99));
    // The Pause motion button gets a copy only where it is fixed to the
    // screen (desktop Safari). On a phone it sits in the page, where a copy
    // of the whole page for one small button cost a visible stall each time
    // it was made (Edward's recording, Dec 19); there it keeps the pill's
    // tint and rim light without the bend.
    var motion = [].slice.call(document.querySelectorAll('.motion-toggle.lg-glass')).filter(onScreen);
    if (motion.length) layers.push(new Layer(motion, 89));
    // The header's copy is made now; glass in the page's flow gets its copy
    // when it comes near (see frame below).
    layers.forEach(function (ly) { ly.dm = ly.members.some(onScreen) ? new DocMirror(document, ly.page, { skip: skip, hide: hide }) : null; });
    function liveMirrors() { return layers.filter(function (ly) { return ly.dm; }).map(function (ly) { return ly.dm; }); }
    function clearShadow(host) { var sr = host.shadowRoot; if (sr) while (sr.firstChild) sr.removeChild(sr.firstChild); }
    var mirrors = liveMirrors();

    function maxScroll() {
      var se = document.scrollingElement || document.documentElement;
      return Math.max(0, se.scrollHeight - window.innerHeight);
    }
    var max = maxScroll();
    function layoutAll() {
      max = maxScroll();
      layers.forEach(function (ly) { ly.layout(max); });
    }
    var pending = false;
    function schedule() { if (!pending) { pending = true; requestAnimationFrame(function () { pending = false; layoutAll(); }); } }
    layoutAll();

    // The glass comes and goes with the header's state (scrolled, over the
    // rain, the current page), and moves with the window and the type.
    var watch = new MutationObserver(schedule);
    watch.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    var nav = document.querySelector('.nav');
    if (nav) watch.observe(nav, { attributes: true, subtree: true, attributeFilter: ['class', 'style'] });
    motion.forEach(function (m) { watch.observe(m, { attributes: true, attributeFilter: ['class', 'style', 'hidden'] }); });
    window.addEventListener('resize', schedule);
    if (window.visualViewport) visualViewport.addEventListener('resize', schedule);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(schedule);
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(schedule);
      ro.observe(document.body);
      navPills.concat(motion).forEach(function (p) { ro.observe(p); });
    }
    // The copy is laid out for one width; a new width is a new copy.
    var lastW = document.documentElement.clientWidth;
    window.addEventListener('resize', function () {
      var w = document.documentElement.clientWidth;
      if (w === lastW) return;
      lastW = w;
      layers.forEach(function (ly) { if (ly.dm) { ly.dm.stop(); ly.dm = new DocMirror(document, ly.page, { skip: skip, hide: hide }); } });
      mirrors = liveMirrors();
      dirtyAnims = true;
    });

    // Panels scrolled sideways, such as the comparison table on a phone.
    document.addEventListener('scroll', function (e) {
      var t = e.target;
      if (t === document || t === document.documentElement) return;
      mirrors.forEach(function (m) { m.scrollOf(m, t); });
    }, { capture: true, passive: true });

    window.addEventListener('scroll', function () { layers.forEach(function (ly) { ly.follow(); }); }, { passive: true });

    // Each frame: paint the moving pictures under the glass, keep animations
    // on the page's clock, and watch that scrolling stays smooth.
    var last = performance.now(), slow = [], since = performance.now(), animTick = 0, probe = 0, prevY = window.scrollY;
    var stats = { frames: 0, paint: 0, anims: 0, gl: 0, glDraws: 0, max: 0 }, geoTick = 0;
    // The pills can change size without any event this hears (a font
    // swapping in, the marker moving); check their boxes twice a second.
    function geometryMoved() {
      return layers.some(function (ly) {
        if (!ly.on || !ly.rects) return false;
        return ly.members.filter(isGlass).some(function (p, i) {
          var r = p.getBoundingClientRect(), o = ly.rects[i];
          if (!o) return true;
          var sy = ly.fixed ? 0 : window.scrollY;
          return Math.abs(r.left - o.left) > 0.5 || Math.abs(r.top + sy - o.top) > 0.5 || Math.abs(r.width - o.width) > 0.5 || Math.abs(r.height - o.height) > 0.5;
        });
      });
    }
    function frame(now) {
      var dt = now - last, t0 = performance.now(); last = now;
      stats.frames++;
      layers.forEach(function (ly) {
        if (!ly.on || !ly.box) { if (ly.gl) ly.gl.draw(null, [], ly.fixed, false); return; }
        var b = ly.box, x = ly.fixed ? 0 : window.scrollX, y = ly.fixed ? 0 : window.scrollY;
        var v = { left: b.left - x, top: b.top - y, right: b.right - x, bottom: b.bottom - y };
        // Glass in the page's flow keeps a copy only while it is within a
        // screen of being seen.
        if (!ly.fixed) {
          var near = v.bottom > -window.innerHeight && v.top < 2 * window.innerHeight;
          if (near && !ly.dm) { ly.dm = new DocMirror(document, ly.page, { skip: skip, hide: hide }); mirrors = liveMirrors(); dirtyAnims = true; }
          else if (!near && ly.dm) { ly.dm.stop(); ly.dm = null; clearShadow(ly.page); mirrors = liveMirrors(); }
        }
        if (!ly.dm || v.bottom < 0 || v.top > window.innerHeight) return;
        ly.follow();
        ly.dm.paint(v);
        if (ly.gl) {
          var under = [];
          ly.dm.media.forEach(function (m) {
            var o = m.o, r = o.getBoundingClientRect();
            if (r.right < v.left || r.left > v.right || r.bottom < v.top || r.top > v.bottom) return;
            if (m.video ? (o.readyState < 2 || !o.videoWidth) : (!o.width || !o.height)) return;
            if (getComputedStyle(o).visibility === 'hidden') return;
            under.push({ o: o, r: r, video: m.video });
          });
          // Only when the picture moved on or moved under the glass.
          var sig = under.map(function (u) {
            return (u.video ? u.o.currentTime : now) + ':' + Math.round(u.r.left * 4) + ',' + Math.round(u.r.top * 4) + ',' + Math.round(u.r.width) + ',' + Math.round(u.r.height);
          }).join('|') + '@' + v.left + ',' + v.top;
          if (sig !== ly.glSig || !under.length) {
            ly.glSig = sig;
            var g0 = performance.now();
            ly.gl.draw(v, under, ly.fixed, true);
            stats.gl += performance.now() - g0; stats.glDraws++;
            api.lastMedia = under;
          }
        }
        // A fresh frame of the glass whenever what is under it may have
        // changed: the page moved, a picture or the copy changed (and for a
        // moment after, while transitions run), or at least once a second.
        var y = window.scrollY;
        if (ly.dm.changed) { ly.dm.changed = false; ly.until = now + 800; }
        if (api.hold) return;  // for checking the copy against the page
        // At most 60 times a second, which a 120Hz iPhone would otherwise
        // double for a strip of glass.
        if (now - (ly.drawn || 0) < 15) return;
        if (y !== ly.lastY || now < (ly.until || 0) || now - (ly.drawn || 0) > 1000) {
          ly.lastY = y; ly.drawn = now;
          ly.refresh();
        }
      });
      if (now - geoTick > 500) { geoTick = now; if (geometryMoved()) layoutAll(); }
      var t1 = performance.now(); stats.paint += t1 - t0;
      // Animations are put back on the page's clock at most every half
      // second after a change, and every two seconds otherwise.
      if ((dirtyAnims && now - animTick > 500) || now - animTick > 2000) { dirtyAnims = false; animTick = now; syncAnims(mirrors); }
      var t2 = performance.now();
      stats.anims += t2 - t1;
      stats.max = Math.max(stats.max, t2 - t0);
      // A slow scroll only counts against the glass if it is the glass's
      // doing: the layers are hidden for a moment, and only if scrolling
      // then runs clearly faster does the page fall back to the frost.
      var sy = window.scrollY, moved = sy !== prevY;
      prevY = sy;
      if (moved && now - since > 3000 && (probe || layers.some(function (ly) { return ly.on; }))) {
        slow.push(dt);
        if (slow.length >= 40) {
          var med = slow.slice().sort(function (a, b) { return a - b; })[20];
          slow = [];
          if (!probe && med > 34) {
            probe = med;
            layers.forEach(function (ly) { ly.el.style.display = 'none'; });
          } else if (probe) {
            layers.forEach(function (ly) { ly.el.style.display = ''; });
            if (med < probe * 0.6) return fallback();
            probe = 0;
            since = now + 20000;  // judged fine; look again in a while
          }
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);

    function fallback() {
      layers.forEach(function (ly) { if (ly.dm) ly.dm.stop(); ly.el.remove(); if (ly.gl) ly.gl.canvas.remove(); });
      watch.disconnect();
      root.classList.remove('lg-mirror');
      root.classList.add('lg-frost');
    }
    var root = document.documentElement;
    var api = window.__lgMirror = { layers: layers, layout: layoutAll, stats: stats, hold: false };
    // ?debug on a page's address (with the mirror on): the glass's boxes
    // outlined and its numbers on screen, for checking it on a phone.
    if (/[?&]debug(&|=|$)/.test(location.search)) {
      var info = document.createElement('pre'), outl = [];
      info.className = 'lg-mirror-dbg';
      info.style.cssText = 'position:fixed;left:6px;bottom:90px;z-index:9999;margin:0;padding:6px 8px;font:11px/1.35 ui-monospace,monospace;background:rgba(0,0,0,.78);color:#0f0;border-radius:8px;pointer-events:none;white-space:pre';
      document.body.appendChild(info);
      var refreshes = 0, oldRefresh = Layer.prototype.refresh;
      Layer.prototype.refresh = function () { refreshes++; return oldRefresh.apply(this, arguments); };
      var lastF = stats.frames, lastT = performance.now(), lastR = 0, prev = { paint: 0, anims: 0, gl: 0, glDraws: 0 };
      setInterval(function () {
        var now = performance.now(), nf = Math.max(1, stats.frames - lastF), fps = (stats.frames - lastF) / (now - lastT) * 1000, rps = (refreshes - lastR) / (now - lastT) * 1000;
        var d = { paint: stats.paint - prev.paint, anims: stats.anims - prev.anims, gl: stats.gl - prev.gl, glDraws: stats.glDraws - prev.glDraws };
        prev = { paint: stats.paint, anims: stats.anims, gl: stats.gl, glDraws: stats.glDraws };
        lastF = stats.frames; lastT = now; lastR = refreshes;
        outl.forEach(function (o) { o.remove(); }); outl = [];
        var lines = ['v2  scrollY ' + window.scrollY.toFixed(1) + '  innerW ' + window.innerWidth + '  innerH ' + window.innerHeight + '  dpr ' + window.devicePixelRatio,
          'fps ' + fps.toFixed(0) + '  glass redraws/s ' + rps.toFixed(0) + '  gl draws/s ' + (d.glDraws / (now - lastT + 250) * 1000).toFixed(0),
          'js ms/frame: all ' + ((d.paint + d.anims) / nf).toFixed(2) + ' (gl ' + (d.gl / nf).toFixed(2) + ', anims ' + (d.anims / nf).toFixed(2) + ')  worst ' + stats.max.toFixed(1)];
        stats.max = 0;
        var L0 = layers[0];
        if (L0 && L0.dm) {
          lines.push('copy css rules ' + L0.dm.sheetRules + ' (' + L0.dm.sheetChars + ' chars)' + (L0.dm.sheetErr ? ' ERR ' + L0.dm.sheetErr : '') + '  media ' + L0.dm.media.length);
          // What is under the middle of the first glass pill: the page and the copy.
          var gp = L0.members.filter(isGlass)[0];
          if (gp) {
            var pr = gp.getBoundingClientRect(), cx = pr.left + pr.width / 2, cy = pr.top + pr.height / 2;
            var real = document.elementsFromPoint(cx, cy).filter(function (e) { return !e.closest('.nav, .nav-ghost, .lg-mirror-layer, .lg-mirror-dbg'); })[0];
            if (real) {
              var rc = L0.dm.map.get(real), rr = real.getBoundingClientRect(), rcs = getComputedStyle(real);
              lines.push('under: ' + real.localName + '.' + String(real.className).split(' ')[0] + ' top ' + rr.top.toFixed(1) + ' bg ' + rcs.backgroundColor);
              if (rc && rc.nodeType === 1) {
                var cr = rc.getBoundingClientRect(), ccs = getComputedStyle(rc);
                lines.push('copy : top ' + cr.top.toFixed(1) + ' bg ' + ccs.backgroundColor + ' disp ' + ccs.display + ' w ' + cr.width.toFixed(0) + '/' + rr.width.toFixed(0));
              } else lines.push('copy : (not in copy)');
            }
          }
          if (L0.gl) lines.push('gl ' + (L0.gl.dead ? 'DEAD' : 'ok') + ' on=' + L0.gl.canvas.classList.contains('is-on') + ' center ' + (L0.gl.center || '-') + ' err ' + (L0.gl.err || 0));
          (api.lastMedia || []).forEach(function (u) {
            var o = u.o;
            lines.push('  ' + o.localName + ' ' + (o.currentSrc || '').split('/').pop() + ' rs' + o.readyState + ' ' + (o.videoWidth || o.width) + 'x' + (o.videoHeight || o.height) + ' fit ' + getComputedStyle(o).objectFit);
          });
        }
        layers.forEach(function (ly, i) {
          lines.push('layer' + i + ' on=' + ly.on + ' fixed=' + ly.fixed + ' box=' + (ly.box ? [ly.box.left, ly.box.top, ly.box.right, ly.box.bottom].join(',') : '-') + ' copy=' + !!ly.dm);
          lines.push('  transform ' + (ly.page.style.transform || '-'));
          if (!ly.on) return;
          ly.members.filter(isGlass).forEach(function (p) {
            var r = p.getBoundingClientRect();
            lines.push('  pill ' + [r.left, r.top, r.width, r.height].map(function (n) { return n.toFixed(1); }).join(','));
            var o = document.createElement('div');
            o.className = 'lg-mirror-dbg';
            o.style.cssText = 'position:fixed;z-index:9998;pointer-events:none;border:1px solid #f0f;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px;box-sizing:border-box';
            document.body.appendChild(o); outl.push(o);
          });
          if (ly.box && ly.fixed) {
            var o2 = document.createElement('div');
            o2.className = 'lg-mirror-dbg';
            o2.style.cssText = 'position:fixed;z-index:9998;pointer-events:none;border:1px dashed #0f0;left:' + ly.box.left + 'px;top:' + ly.box.top + 'px;width:' + (ly.box.right - ly.box.left) + 'px;height:' + (ly.box.bottom - ly.box.top) + 'px;box-sizing:border-box';
            document.body.appendChild(o2); outl.push(o2);
          }
        });
        info.textContent = lines.join('\n');
      }, 250);
    }
  }

  function buildAll() { pills.forEach(build); }

  if (MIRROR) { window.liquidGlass = function () {}; mirror(); return; }

  buildAll();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(buildAll);
  if ('ResizeObserver' in window) {
    var ro = new ResizeObserver(buildAll);
    pills.forEach(function (p) { ro.observe(p); });
  } else {
    window.addEventListener('resize', buildAll);
  }

  // Glass made after this script has run, such as the cursor, which
  // js/cursor.js draws, asks for its own lens here and is kept up to date as
  // it changes size.
  window.liquidGlass = function (node) {
    if (pills.indexOf(node) >= 0) return;
    pills.push(node);
    build(node, pills.length - 1);
    if (ro) ro.observe(node);
    if (AAVE && node.getAttribute('data-lg') === 'lens') ready(20, 64);
  };

  // The cursor's lens passes through every size from its resting ring to its
  // full disc, and each size needs a filter of its own. Made as it grew, they
  // held up the very frames that show it growing, so they are made ahead, one
  // at a time, while the page has nothing else to do.
  function ready(from, to) {
    var idle = window.requestIdleCallback || function (fn) { return window.setTimeout(fn, 60); };
    (function next() {
      if (from > to) return;
      idle(function () {
        var id = 'lg-aave-' + from + 'x' + from;
        if (!document.getElementById(id)) defs.appendChild(avFilter(id, from, from, from / 2));
        from++;
        next();
      });
    })();
  }
})();
