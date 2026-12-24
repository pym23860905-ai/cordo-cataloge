/* ══════════════════════════════════════════════════════════════
   CORDO 웹 카탈로그 — 37컷 전체 슬라이드형 컨트롤러
   · 한 화면에 한 컷: 짧은 컷은 통째로(contain), 세로로 긴 컷은 슬라이드 뷰포트 안에서 세로 스크롤
   · ← / → 버튼 · 키보드 · 스와이프 · 37컷 레일 · 목차(썸네일 격자) 드로어 · 크게 보기(라이트박스)
   ══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var total = slides.length;
  if (!total) return;

  var stage = document.getElementById('stage');
  var curNo = document.getElementById('curNo');
  var totNo = document.getElementById('totNo');
  var pageNo = document.getElementById('pageNo');
  var progressBar = document.getElementById('progressBar');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var sidePrev = document.getElementById('sidePrev');
  var sideNext = document.getElementById('sideNext');
  var rail = document.getElementById('rail');

  var toc = document.getElementById('toc');
  var tocBtn = document.getElementById('tocBtn');
  var tocClose = document.getElementById('tocClose');
  var tocBody = document.getElementById('tocBody');

  var zoomBtn = document.getElementById('zoomBtn');
  var lightbox = document.getElementById('lightbox');
  var zoomClose = document.getElementById('zoomClose');
  var zoomPrev = document.getElementById('zoomPrev');
  var zoomNext = document.getElementById('zoomNext');
  var zoomImg = document.getElementById('zoomImg');
  var zoomNo = document.getElementById('zoomNo');
  var zoomScroll = document.getElementById('zoomScroll');

  var PAGE_MAX = 1000;      /* 데스크톱 컷 최대 표시 폭 (원본 1000px 그대로) */
  var TALL_MIN = 1800;      /* 원본 높이 1,800px 이상 = 세로로 긴 컷 → 스크롤 */
  var MOBILE_BP = 720;      /* 이하 폭은 모바일: 컷을 화면 폭 가득 */
  var READ_MIN = 400;       /* 데스크톱: 이보다 작게 줄여야 하면 스크롤로 전환 */

  var cur = 0;
  var tocOpen = false;
  var zoomOpen = false;
  var ticks = [];
  var tocItems = [];
  var swipeGuard = 0;

  function pad(n) { return String(n).padStart(2, '0'); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

  /* ─────────── 37컷 레일(점) ─────────── */
  slides.forEach(function (s, i) {
    var t = document.createElement('button');
    t.type = 'button';
    t.className = 'tick';
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-label', pad(i + 1) + '번 컷 ' + (s.dataset.title || ''));
    t.setAttribute('aria-selected', 'false');
    t.addEventListener('click', function () { go(i); });
    rail.appendChild(t);
    ticks.push(t);
  });

  /* ─────────── 목차 드로어 (PART 별 썸네일 격자) ─────────── */
  var PART_LABEL = { '1': ['상세페이지 1', '01–25'], '2': ['상세페이지 2', '26–37'] };
  (function buildToc() {
    var lastPart = null, grid = null;
    slides.forEach(function (s, i) {
      var part = s.dataset.part || '1';
      if (part !== lastPart) {
        lastPart = part;
        var meta = PART_LABEL[part] || ['상세페이지', ''];
        var g = document.createElement('div');
        g.className = 'toc__group';
        g.innerHTML = '<b>PART ' + esc(part) + '</b> ' + esc(meta[0]) + ' · CUT ' + esc(meta[1]);
        tocBody.appendChild(g);
        grid = document.createElement('div');
        grid.className = 'toc__grid';
        tocBody.appendChild(grid);
      }
      var img = s.querySelector('img.cut');
      var r = (parseFloat(img.getAttribute('height')) || 1000) / (parseFloat(img.getAttribute('width')) || 1000);
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'toc-item' + (r < 1.25 ? ' is-wide' : '');
      b.setAttribute('aria-label', pad(i + 1) + '번 컷 ' + (s.dataset.title || '') + '으로 이동');
      b.innerHTML =
        '<span class="toc-item__thumb">' +
          '<img src="' + esc(img.getAttribute('src')) + '" alt="" loading="lazy" decoding="async" draggable="false">' +
          '<span class="toc-item__n">' + pad(i + 1) + '</span>' +
          (s.dataset.gif === '1' ? '<span class="toc-item__gif">GIF</span>' : '') +
        '</span>' +
        '<span class="toc-item__body"><span class="toc-item__t">' + esc(s.dataset.title || '') + '</span></span>';
      b.addEventListener('click', function () { closeToc(); go(i); });
      grid.appendChild(b);
      tocItems.push(b);
    });
  })();

  /* ─────────── 컷 한 장의 표시 폭·모드 계산 ─────────── */
  function layoutSlide(s) {
    var scroller = s.querySelector('.slide__scroll');
    var img = s.querySelector('img.cut');
    if (!scroller || !img) return;
    var cs = getComputedStyle(scroller);
    var Wi = scroller.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    var Hi = scroller.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
    if (Wi <= 0 || Hi <= 0) return;

    var nw = parseFloat(img.getAttribute('width')) || 1000;
    var nh = parseFloat(img.getAttribute('height')) || 1000;
    var r = nh / nw;
    var mobile = window.innerWidth <= MOBILE_BP;
    var w, mode;

    if (mobile) {
      /* 모바일: 화면 폭 가득. 세로가 조금 넘칠 때(6% 이내)는 살짝 줄여 한 화면에 담는다 */
      var full = Math.min(Wi, PAGE_MAX);
      if (full * r <= Hi * 1.06) { w = Math.min(full, Math.floor(Hi / r)); mode = 'contain'; }
      else { w = full; mode = 'scroll'; }
    } else if (nh >= TALL_MIN) {
      /* 세로로 긴 컷(높이 1,800px 이상): 원본 1000px 폭 그대로, 슬라이드 안에서 세로 스크롤 */
      w = Math.min(Wi, PAGE_MAX);
      mode = 'scroll';
    } else {
      /* 그 외: 슬라이드 한 화면 안에 통째로 (contain) */
      w = Math.min(Wi, PAGE_MAX, Hi / r);
      mode = 'contain';
      if (w < READ_MIN) { w = Math.min(Wi, PAGE_MAX); mode = 'scroll'; }
    }

    w = Math.max(60, Math.floor(w));
    if (w * r > Hi + 1) mode = 'scroll';

    s.dataset.mode = mode;
    s.dataset.fitw = String(w);
    s.style.setProperty('--sheet-w', w + 'px');
  }

  function layoutAll() { slides.forEach(layoutSlide); }

  /* ─────────── 화면 그리기 ─────────── */
  function render(resetAllScroll) {
    slides.forEach(function (s, i) {
      var on = i === cur;
      s.classList.toggle('active', on);
      s.classList.toggle('is-prev', i < cur);
      if (on) {
        s.removeAttribute('inert');
        s.removeAttribute('aria-hidden');
      } else {
        s.setAttribute('inert', '');
        s.setAttribute('aria-hidden', 'true');
      }
      if (resetAllScroll || on) {
        var sc = s.querySelector('.slide__scroll');
        if (sc) sc.scrollTop = 0;
        s.classList.remove('is-scrolled');
      }
    });

    ticks.forEach(function (t, i) {
      t.classList.toggle('on', i === cur);
      t.setAttribute('aria-selected', i === cur ? 'true' : 'false');
    });
    tocItems.forEach(function (t, i) {
      t.classList.toggle('on', i === cur);
      if (i === cur) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current');
    });

    if (curNo) curNo.textContent = pad(cur + 1);
    if (pageNo) pageNo.textContent = pad(cur + 1);
    if (progressBar) progressBar.style.transform = 'scaleX(' + ((cur + 1) / total) + ')';
    if (prevBtn) prevBtn.disabled = cur === 0;
    if (nextBtn) nextBtn.disabled = cur === total - 1;
    if (sidePrev) sidePrev.disabled = cur === 0;
    if (sideNext) sideNext.disabled = cur === total - 1;

    if (history.replaceState) history.replaceState(null, '', '#c' + pad(cur + 1));
  }

  function go(n) {
    n = Math.max(0, Math.min(total - 1, n));
    if (n === cur) return;
    cur = n;
    render(false);
  }
  function next() { go(cur + 1); }
  function prev() { go(cur - 1); }

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);
  sidePrev.addEventListener('click', prev);
  sideNext.addEventListener('click', next);

  /* ─────────── 세로 스크롤 힌트 ─────────── */
  slides.forEach(function (s) {
    var sc = s.querySelector('.slide__scroll');
    if (!sc) return;
    sc.addEventListener('scroll', function () {
      s.classList.toggle('is-scrolled', sc.scrollTop > 16);
    }, { passive: true });
    /* 컷 이미지를 누르면 크게 보기 */
    sc.addEventListener('click', function (e) {
      var img = e.target.closest ? e.target.closest('img.cut') : null;
      if (!img) return;
      if (Date.now() < swipeGuard) return;
      if (s.classList.contains('active')) openZoom();
    });
  });

  /* ─────────── 키보드 ─────────── */
  document.addEventListener('keydown', function (e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var k = e.key;

    if (zoomOpen) {
      if (k === 'Escape') { e.preventDefault(); closeZoom(); }
      else if (k === 'ArrowRight') { e.preventDefault(); zoomStep(1); }
      else if (k === 'ArrowLeft') { e.preventDefault(); zoomStep(-1); }
      return;
    }
    if (tocOpen) {
      if (k === 'Escape') { e.preventDefault(); closeToc(); }
      return;
    }

    if (k === 'ArrowRight') { e.preventDefault(); next(); }
    else if (k === 'ArrowLeft') { e.preventDefault(); prev(); }
    else if (k === 'Home') { e.preventDefault(); go(0); }
    else if (k === 'End') { e.preventDefault(); go(total - 1); }
    else if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'ArrowUp' || k === 'PageUp') {
      e.preventDefault();
      var s = slides[cur];
      var sc = s.querySelector('.slide__scroll');
      var scrollable = s.dataset.mode === 'scroll' && sc && sc.scrollHeight > sc.clientHeight + 2;
      var up = (k === 'ArrowUp' || k === 'PageUp');
      if (scrollable) {
        if (up) {
          if (sc.scrollTop > 2) { sc.scrollBy({ top: -Math.round(sc.clientHeight * 0.82), behavior: 'smooth' }); return; }
          prev();
        } else {
          if (sc.scrollTop + sc.clientHeight < sc.scrollHeight - 2) { sc.scrollBy({ top: Math.round(sc.clientHeight * 0.82), behavior: 'smooth' }); return; }
          next();
        }
      } else {
        if (up) prev(); else next();
      }
    }
  });

  /* ─────────── 터치 스와이프 (가로 = 컷 넘기기, 세로 = 컷 스크롤) ─────────── */
  var tx = 0, ty = 0, tt = 0, tracking = false;
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { tracking = false; return; }
    tracking = true;
    tx = e.touches[0].clientX; ty = e.touches[0].clientY; tt = Date.now();
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (!tracking) return;
    tracking = false;
    var t = e.changedTouches[0];
    var dx = t.clientX - tx, dy = t.clientY - ty, dt = Date.now() - tt;
    if (dt > 900) return;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.2) return;
    swipeGuard = Date.now() + 400;
    if (dx < 0) next(); else prev();
  }, { passive: true });
  stage.addEventListener('touchcancel', function () { tracking = false; }, { passive: true });

  /* ─────────── 목차 드로어 ─────────── */
  function openToc() {
    if (zoomOpen) return;
    tocOpen = true;
    toc.classList.add('open');
    toc.setAttribute('aria-hidden', 'false');
    tocBtn.setAttribute('aria-expanded', 'true');
    var on = tocItems[cur];
    if (on) {
      window.setTimeout(function () {
        try { on.focus({ preventScroll: true }); } catch (err) { on.focus(); }
        if (on.scrollIntoView) on.scrollIntoView({ block: 'center' });
      }, 60);
    }
  }
  function closeToc() {
    if (!tocOpen) return;
    tocOpen = false;
    toc.classList.remove('open');
    toc.setAttribute('aria-hidden', 'true');
    tocBtn.setAttribute('aria-expanded', 'false');
    try { tocBtn.focus({ preventScroll: true }); } catch (err) {}
  }
  tocBtn.addEventListener('click', openToc);
  tocClose.addEventListener('click', closeToc);
  toc.addEventListener('click', function (e) { if (e.target === toc) closeToc(); });

  /* ─────────── 크게 보기 (라이트박스) ─────────── */
  function openZoom() {
    var img = slides[cur].querySelector('img.cut');
    if (!img) return;
    if (tocOpen) closeToc();
    zoomImg.src = img.getAttribute('src');
    zoomImg.alt = img.getAttribute('alt') || '';
    zoomNo.textContent = pad(cur + 1);
    zoomPrev.disabled = cur === 0;
    zoomNext.disabled = cur === total - 1;
    zoomScroll.scrollTop = 0;
    zoomOpen = true;
    lightbox.classList.add('open');
    lightbox.setAttribute('aria-hidden', 'false');
    try { zoomClose.focus({ preventScroll: true }); } catch (err) { zoomClose.focus(); }
  }
  function closeZoom() {
    if (!zoomOpen) return;
    zoomOpen = false;
    lightbox.classList.remove('open');
    lightbox.setAttribute('aria-hidden', 'true');
  }
  function zoomStep(d) {
    var n = cur + d;
    if (n < 0 || n >= total) return;
    go(n);
    openZoom();
  }
  zoomBtn.addEventListener('click', openZoom);
  zoomClose.addEventListener('click', closeZoom);
  zoomPrev.addEventListener('click', function () { zoomStep(-1); });
  zoomNext.addEventListener('click', function () { zoomStep(1); });
  zoomScroll.addEventListener('click', function (e) {
    if (e.target === zoomScroll || e.target === lightbox) closeZoom();
  });

  /* ─────────── 주소 해시 (#c16) ─────────── */
  function fromHash() {
    var m = /^#(?:c)?(\d+)$/.exec(location.hash || '');
    if (!m) return 0;
    var n = parseInt(m[1], 10) - 1;
    return (n >= 0 && n < total) ? n : 0;
  }
  window.addEventListener('hashchange', function () {
    var n = fromHash();
    if (n !== cur) { cur = n; render(false); }
  });

  /* ─────────── 크기 변경 ─────────── */
  var rz = 0;
  window.addEventListener('resize', function () {
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(function () { layoutAll(); });
  });
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(function () { layoutAll(); });
  }
  window.addEventListener('load', function () { layoutAll(); });

  /* ─────────── 시작 ─────────── */
  if (totNo) totNo.textContent = pad(total);
  cur = fromHash();
  layoutAll();
  render(true);
})();
