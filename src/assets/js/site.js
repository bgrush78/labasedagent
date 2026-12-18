(function () {
  var menu = document.querySelector('.menu'), nav = document.getElementById('nav');
  menu.addEventListener('click', function () {
    var open = menu.getAttribute('aria-expanded') !== 'true';
    menu.setAttribute('aria-expanded', open); nav.classList.toggle('open', open); menu.textContent = open ? 'Close' : 'Menu';
  });

  // Home page photo wheel: turns by itself, holds while someone is pointing at it, swipes on phones
  var wheel = document.querySelector('.wheel'), frames = wheel ? [].slice.call(wheel.querySelectorAll('.frame')) : [];
  if (frames.length > 1) {
    var at = 0, busy = false, timer, held = false, x0 = 0, swiped = false;
    var box = wheel.querySelector('.frames'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var go = function (dir) {
      if (busy) return;
      var from = frames[at], to = frames[(at + dir + frames.length) % frames.length];
      frames.forEach(function (f) { f.querySelector('img').loading = 'eager'; });
      at = frames.indexOf(to); busy = true; to.classList.add('on');
      var done = function () {
        from.classList.remove('on'); from.tabIndex = -1; from.setAttribute('aria-hidden', 'true');
        to.removeAttribute('tabindex'); to.removeAttribute('aria-hidden'); busy = false;
      };
      if (calm || !to.animate) { done(); return; }
      var o = { duration: 2200, easing: 'cubic-bezier(.45,0,.2,1)' };
      from.animate([{ transform: 'none' }, { transform: 'translateX(' + -100 * dir + '%)' }], o);
      to.animate([{ transform: 'translateX(' + 100 * dir + '%)' }, { transform: 'none' }], o).onfinish = done;
    };
    var run = function () { clearInterval(timer); if (!calm) timer = setInterval(function () { if (!held && !document.hidden) go(1); }, Math.max(4, +wheel.dataset.seconds || 9) * 1000); };
    wheel.addEventListener('mouseenter', function () { held = true; });
    wheel.addEventListener('mouseleave', function () { held = false; });
    wheel.addEventListener('focusin', function (e) { if (e.target.matches(':focus-visible')) held = true; });
    wheel.addEventListener('focusout', function () { held = false; });
    wheel.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d && !busy) { e.preventDefault(); go(d); frames[at].focus(); }
    });
    box.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; swiped = false; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      var d = e.changedTouches[0].clientX - x0; if (Math.abs(d) > 40) { swiped = true; go(d < 0 ? 1 : -1); run(); }
    }, { passive: true });
    box.addEventListener('click', function (e) { if (swiped) { e.preventDefault(); swiped = false; } });
    run();
  }

  var filter = document.querySelector('.filter');
  if (filter) filter.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var f = b.dataset.f, n = 0;
    filter.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-pressed', x === b); });
    document.querySelectorAll('[data-status],[data-cat]').forEach(function (li) {
      var v = li.dataset.status || li.dataset.cat;
      var show = f === 'all' || v === f || (f === 'active' && v === 'coming-soon');
      li.hidden = !show; if (show) n++;
    });
    var none = document.querySelector('.none'); if (none) none.hidden = n > 0;
  });

  // Sends a search straight to the team's live listings for that place.
  document.querySelectorAll('.find').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var base = form.dataset.base.replace(/\/$/, ''), q = form.where.value.trim(), url = base + '/';
      var zip = q.match(/^(\d{5})(-\d{4})?$/);
      if (zip) {
        url = base + '/search?s[locations][0][postalCode]=' + zip[1] + '&s[locations][0][state]=CA';
      } else if (q && !/^\d+$/.test(q)) {
        q = q.replace(/,?\s*(ca|california)\.?$/i, '');
        var o = [].find.call(form.querySelectorAll('option'), function (x) { return x.value.toLowerCase() === q.toLowerCase(); });
        var name = o ? o.value : q.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
        var k = 's[locations][0]', c = encodeURIComponent;
        url = base + '/search?' + (o && o.dataset.kind === 'neighborhood'
          ? k + '[neighborhood]=' + c(name) + '&' + k + '[city]=Los%20Angeles&' : k + '[city]=' + c(name) + '&') + k + '[state]=CA';
      }
      location.href = url;
    });
  });

  var write = document.querySelector('.write');
  if (write) {
    var about = new URLSearchParams(location.search).get('about');
    if (about) write.message.value = "I'd like to know more about " + about + '.';
    write.addEventListener('submit', function (e) {
      e.preventDefault();
      var said = write.querySelector('.said'), btn = write.querySelector('button');
      btn.disabled = true; said.textContent = 'Sending…';
      fetch(write.action, { method: 'POST', body: new FormData(write), headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw 0; write.reset(); said.textContent = "Got it. I'll be in touch soon."; })
        .catch(function () { said.textContent = "That didn't send. Call or text " + write.dataset.phone + " and you'll reach me directly."; })
        .then(function () { btn.disabled = false; });
    });
  }
  if (innerWidth < 1000) { var d = document.querySelector('.toc details'); if (d) d.open = false; }
})();
