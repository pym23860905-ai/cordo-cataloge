/* CORDO 웹 카탈로그 2번안 — 진행 바 · 맨 위로 이동 */
(function () {
  'use strict';

  var bar = document.getElementById('progressBar');
  var toTop = document.getElementById('toTop');
  var sheet = document.getElementById('sheet');
  var ticking = false;

  function maxScroll() {
    var doc = document.documentElement;
    return Math.max(0, (doc.scrollHeight || document.body.scrollHeight) - window.innerHeight);
  }

  function update() {
    ticking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var max = maxScroll();
    var ratio = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;

    if (bar) {
      // 폭 변경 대신 GPU 합성(scaleX)으로 그려 흔들림 없음
      bar.style.transform = 'scaleX(' + ratio.toFixed(5) + ')';
    }
    if (toTop) {
      // 첫 화면을 지나면 ↑ 버튼 표시
      if (y > window.innerHeight * 0.7) {
        toTop.classList.add('is-visible');
      } else {
        toTop.classList.remove('is-visible');
      }
    }
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  window.addEventListener('load', update);

  if (toTop) {
    toTop.addEventListener('click', function () {
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    });
  }

  if (sheet) {
    // 이미지는 전부 순서대로 그대로 — 추가 조작 없음 (lazy 로딩은 브라우저 기본 동작에 맡김)
  }

  update();
})();
