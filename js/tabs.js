// タブ表示。<div class="tabs"> の中の [role=tab] ボタンと [role=tabpanel] を切り替える。
// JS が動かないときは全部のパネルがそのまま縦に並ぶ。
(function () {
  document.querySelectorAll('.tabs').forEach(function (box) {
    var tabs = Array.prototype.slice.call(box.querySelectorAll('[role=tab]'));
    var panels = tabs.map(function (t) { return document.getElementById(t.getAttribute('aria-controls')); });
    box.classList.add('js-tabs');

    function show(i, focus) {
      tabs.forEach(function (t, j) {
        var on = i === j;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        panels[j].hidden = !on;
      });
      if (focus) tabs[i].focus();
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var n = tabs.length, k = null;
        if (e.key === 'ArrowRight') k = (i + 1) % n;
        if (e.key === 'ArrowLeft') k = (i - 1 + n) % n;
        if (e.key === 'Home') k = 0;
        if (e.key === 'End') k = n - 1;
        if (k !== null) { e.preventDefault(); show(k, true); }
      });
    });

    show(0);
  });
})();
