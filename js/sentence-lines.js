/* Edward's Docket copy rule (Dec 3, the same as the app's): a sentence never
   ends on a line it shares with the next one. A block of two or more
   sentences that fits on one line is left alone. Once it wraps, each
   sentence starts its own line, with its last two words kept together so
   none ends on one word. Checked again when the width changes, since a
   block that fits on a laptop can wrap on a phone.

   Applies to the reading text of the Docket page: its body copy, notes and
   test evidence. A sentence ends at ".", "!" or "?" (with any closing quote)
   followed by a space and the next sentence. */
(function () {
  var SEL = '.cap-body, .proto-note, .dk-results__proof, .finding__cap, .rs-head';
  var END = /([.!?][\u201D"\u2019]?)\s+(?=[A-Z\u201C"$0-9])/g;
  var NBSP = '\u00A0';
  var els = [].slice.call(document.querySelectorAll(SEL));
  var original = new Map();

  // Join the last two words of a sentence's text with a no-break space.
  function joinLast(html) {
    return html.replace(/ (\S+)\s*$/, NBSP + '$1');
  }

  function lineCount(el) {
    var cs = getComputedStyle(el);
    var lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.5;
    return Math.round(el.getBoundingClientRect().height / lh);
  }

  function apply(el) {
    var html = original.get(el);
    el.innerHTML = html;
    // Only plain sentences: skip blocks with child elements that a split
    // could break apart (links, buttons, figures).
    if (el.querySelector('a, button, figure, img, br')) return;
    var parts = html.split(END);
    // split() returns [text, end, text, end, text...]
    if (parts.length < 3) return;
    if (lineCount(el) < 2) return;
    var out = [];
    for (var i = 0; i < parts.length; i += 2) {
      var s = parts[i] + (parts[i + 1] || '');
      out.push('<span class="sentence-line">' + joinLast(s.trim()) + '</span>');
    }
    el.innerHTML = out.join(' ');
  }

  function run() {
    els.forEach(apply);
  }

  els.forEach(function (el) { original.set(el, el.innerHTML); });
  run();
  var w = window.innerWidth, t = null;
  window.addEventListener('resize', function () {
    if (window.innerWidth === w) return;
    w = window.innerWidth;
    clearTimeout(t);
    t = setTimeout(run, 120);
  });
})();
