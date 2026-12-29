/* =====================================================================
   Jedidiah Foundation: site behaviour
    1. Smart image loader        7. Hero: word-rise headline, rotating words, 3D tilt
    2. Header, progress bar      8. Timeline that draws itself
    3. Mobile menu + menu spy    9. Scroll reveal, tilt cards, magnetic buttons
    4. Slideshows (hero, mini)  10. Pop-out photo viewer (lightbox)
    5. "How we work" tabs       11. Contact shortcuts + form
    6. Ticker
   ===================================================================== */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const HOVER = matchMedia('(hover: hover)').matches;

  /* ---------- 1. Smart image loader ----------
     <img data-img="images/hero-1"> (no extension) tries .jpg .jpeg .png .webp and
     upper-case versions. Once found, the photo's real size is stored on its box
     (data-w / data-h) so boxes and sliders can take the photo's own shape. */
  const EXTS = ['jpg', 'jpeg', 'png', 'webp', 'JPG', 'JPEG', 'PNG', 'WEBP'];
  $$('img[data-img]').forEach(img => {
    const base = img.dataset.img, box = img.closest('.ph');
    const list = /\.\w{3,4}$/.test(base) ? [''] : EXTS;   // a full file name skips guessing
    if (!box.dataset.file) box.dataset.file = base;       // label shown until the photo loads
    let k = 0;
    const next = () => {
      if (k >= list.length) return console.warn('[images] not found:', base, '(check name, folder, extension)');
      const url = list[k] ? `${base}.${list[k]}` : base;
      k++;
      const probe = new Image();
      probe.onload = () => {
        img.src = url;
        box.dataset.w = probe.naturalWidth; box.dataset.h = probe.naturalHeight;
        box.style.setProperty('--bg', `url("${url}")`);
        box.classList.add('loaded');
        box.dispatchEvent(new CustomEvent('imgloaded', { bubbles: true }));
      };
      probe.onerror = next;
      probe.src = url;
    };
    next();
  });

  /* ---------- 2. Header style + scroll progress bar ---------- */
  const header = $('#header');
  const bar = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'progress' }));
  const onScroll = () => {
    header.classList.toggle('scrolled', scrollY > 40);
    bar.style.scale = `${clamp(scrollY / (document.documentElement.scrollHeight - innerHeight))} 1`;
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 3. Mobile menu + highlight current section ---------- */
  const burger = $('#burger'), menu = $('#menu');
  const setMenu = open => {
    menu.classList.toggle('open', open);
    burger.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', open);
  };
  burger.addEventListener('click', () => setMenu(!menu.classList.contains('open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => e.key === 'Escape' && setMenu(false));

  const links = $$('.menu a[href^="#"]:not(.btn)');
  const spy = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) links.forEach(l => l.classList.toggle('active', l.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(l => { const s = $(l.getAttribute('href')); if (s) spy.observe(s); });

  /* ---------- 4. Slideshows ----------
     Any [data-slider="ms"] holding .slide items + .dots, .prev, .next (+ optional
     .cap). The .mini variant resizes its box to each photo's shape. */
  const slider = root => {
    const slides = $$('.slide', root), dots = $('.dots', root), cap = $('.cap', root);
    const ms = +root.dataset.slider || 6000;
    let i = 0, timer, x0 = null;
    root.style.setProperty('--t', ms + 'ms');
    slides.forEach((_, n) => {
      const b = document.createElement('button');
      b.setAttribute('aria-label', 'Go to slide ' + (n + 1));
      b.addEventListener('click', () => { go(n); play(); });
      dots.append(b);
    });
    const fit = () => {                                    // mini: morph box to the photo's shape
      const s = slides[i];
      if (root.classList.contains('mini') && s.dataset.w) root.style.aspectRatio = `${s.dataset.w} / ${s.dataset.h}`;
    };
    const go = n => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => s.classList.toggle('on', k === i));
      [...dots.children].forEach((d, k) => d.classList.toggle('on', k === i));
      if (cap) cap.textContent = slides[i].dataset.cap || '';
      fit();
    };
    const play = () => {
      clearInterval(timer);
      const d = dots.children[i];                          // restart the dot's progress fill
      if (d) { d.classList.remove('on'); void d.offsetWidth; d.classList.add('on'); }
      if (!RM) timer = setInterval(() => go(i + 1), ms);
    };
    root.addEventListener('imgloaded', fit);
    $('.next', root).addEventListener('click', () => { go(i + 1); play(); });
    $('.prev', root).addEventListener('click', () => { go(i - 1); play(); });
    root.addEventListener('mouseenter', () => clearInterval(timer));   // pause on hover
    root.addEventListener('mouseleave', play);
    root.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
    root.addEventListener('touchend', e => {                           // swipe
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0;
      if (Math.abs(dx) > 50) { go(i + (dx < 0 ? 1 : -1)); play(); }
      x0 = null;
    });
    go(0); play();
  };
  $$('[data-slider]').forEach(slider);

  /* ---------- 5. "How we work" tabs (arrow keys work too) ---------- */
  const tabs = $$('.tablist [role=tab]');
  const pick = t => {
    tabs.forEach(b => { const on = b === t; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    $$('.panel').forEach(p => p.classList.toggle('on', p.id === t.getAttribute('aria-controls')));
  };
  tabs.forEach((t, n) => {
    t.addEventListener('click', () => pick(t));
    t.addEventListener('keydown', e => {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) { e.preventDefault(); const nt = tabs[(n + d + tabs.length) % tabs.length]; pick(nt); nt.focus(); }
    });
  });

  /* ---------- 6. Ticker: duplicate the items so the loop never shows a gap ---------- */
  const track = $('.ticker div');
  if (track) track.append(...[...track.children].map(n => n.cloneNode(true)));

  /* ---------- 7. Hero: headline words rise in, rotating words, 3D tilt ---------- */
  const hero = $('#home'), h1 = $('h1', hero);
  if (!RM) {
    h1.innerHTML = h1.textContent.split(' ').map((w, n) => `<span class="w" style="animation-delay:${0.15 + n * 0.14}s">${w}</span>`).join(' ');
    const rot = $('.rot'), words = rot.dataset.words.split(','); let r = 0;
    setInterval(() => {
      rot.classList.add('out');
      setTimeout(() => { rot.textContent = words[r = (r + 1) % words.length]; rot.classList.remove('out'); }, 350);
    }, 2600);
    if (HOVER) hero.addEventListener('pointermove', e => {
      hero.style.setProperty('--ry', ((e.clientX / innerWidth - .5) * 9).toFixed(2) + 'deg');
      hero.style.setProperty('--rx', ((.5 - e.clientY / innerHeight) * 6).toFixed(2) + 'deg');
    });
  }

  /* ---------- 8. Timeline draws its line and lights each dot as you scroll ---------- */
  const tl = $('.timeline'), tlItems = $$('li', tl);
  const drawTimeline = () => {
    const r = tl.getBoundingClientRect(), line = innerHeight * .6;
    tl.style.setProperty('--fill', clamp((line - r.top) / r.height) * 100 + '%');
    tlItems.forEach(li => li.classList.toggle('seen', li.getBoundingClientRect().top < line));
  };
  addEventListener('scroll', drawTimeline, { passive: true });
  drawTimeline();

  /* ---------- 9. Scroll reveal (staggered), tilt cards, magnetic buttons ---------- */
  if (!RM) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }), { threshold: .12 });
    $$('.head,.story-intro,.timeline li,.founder-card,.member,.tablist,.panels,.pitem,.values article,.involve article,.gallery .ph,#contact .two>:not(.success-popup)').forEach(el => {
      el.classList.add('rv');
      el.style.setProperty('--d', ([...el.parentNode.children].indexOf(el) % 4) * 90 + 'ms');
      io.observe(el);
    });
  }
  if (HOVER && !RM) {
    $$('.member,.involve article').forEach(el => {
      el.addEventListener('pointermove', e => {
        const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(800px) rotateY(${x * 8}deg) rotateX(${-y * 8}deg) translateY(-4px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
    $$('.btn').forEach(b => {
      b.addEventListener('pointermove', e => {
        const r = b.getBoundingClientRect();
        b.style.translate = `${(e.clientX - r.left - r.width / 2) * .18}px ${(e.clientY - r.top - r.height / 2) * .3}px`;
      });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
  }

  /* ---------- 10. Pop-out photo viewer ----------
     Click any loaded photo (outside the hero): it flies from its spot to the centre.
     Arrows / swipe / ← → keys browse every photo on the page, click the photo to
     zoom (move the mouse to pan), Esc or click outside to close. */
  const lb = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'lb', role: 'dialog' }));
  lb.innerHTML = '<div class="lb-bg"></div><img alt=""><p class="lb-cap"></p><span class="lb-count"></span>' +
    '<button class="lb-x" aria-label="Close">&#10005;</button><button class="lb-nav lb-prev" aria-label="Previous photo">&#10094;</button><button class="lb-nav lb-next" aria-label="Next photo">&#10095;</button>';
  const big = $('img', lb), lcap = $('.lb-cap', lb), lcount = $('.lb-count', lb);
  let items = [], cur = 0, from = null;
  const paint = () => {
    const im = items[cur];
    big.src = im.currentSrc || im.src; big.alt = im.alt;
    lcap.textContent = im.alt; lcount.textContent = `${cur + 1} / ${items.length}`;
    lb.classList.remove('zoomed');
  };
  const flip = (r, reverse) => {                           // fly between the thumbnail and the centre
    const t = big.getBoundingClientRect();
    const f = { transform: `translate(${r.left - t.left}px,${r.top - t.top}px) scale(${r.width / t.width},${r.height / t.height})`, opacity: .6 };
    return big.animate(reverse ? [{ transform: 'none', opacity: 1 }, f] : [f, { transform: 'none', opacity: 1 }],
      { duration: 480, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' });
  };
  const open = im => {
    items = $$('.ph.loaded img').filter(x => !x.closest('.hero'));
    cur = items.indexOf(im); from = im;
    paint(); lb.classList.add('on'); document.body.style.overflow = 'hidden';
    big.decode().catch(() => {}).then(() => flip(im.getBoundingClientRect()));
  };
  const close = () => {
    if (!lb.classList.contains('on')) return;
    lb.classList.remove('zoomed');
    const done = () => { lb.classList.remove('on'); document.body.style.overflow = ''; big.getAnimations().forEach(a => a.cancel()); };
    const target = items[cur];
    if (target && target.isConnected && !RM) flip(target.getBoundingClientRect(), true).onfinish = done; else done();
  };
  const step = d => {
    cur = (cur + d + items.length) % items.length; paint();
    big.getAnimations().forEach(a => a.cancel());
    big.animate([{ opacity: 0, transform: `translateX(${d * 60}px)` }, { opacity: 1, transform: 'none' }], { duration: 350, easing: 'ease-out' });
  };
  document.addEventListener('click', e => {
    const im = e.target.closest('.ph.loaded img');
    if (im && !im.closest('.hero') && !lb.classList.contains('on')) open(im);
  });
  $('.lb-x', lb).onclick = close;
  $('.lb-bg', lb).onclick = close;
  $('.lb-prev', lb).onclick = () => step(-1);
  $('.lb-next', lb).onclick = () => step(1);
  const origin = e => { const r = big.getBoundingClientRect(); big.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`; };
  big.onclick = e => { origin(e); lb.classList.toggle('zoomed'); };
  big.onpointermove = e => lb.classList.contains('zoomed') && origin(e);
  addEventListener('keydown', e => {
    if (!lb.classList.contains('on')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });
  let lx = null;
  lb.addEventListener('touchstart', e => { lx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (lx === null) return;
    const dx = e.changedTouches[0].clientX - lx;
    if (Math.abs(dx) > 60) step(dx < 0 ? 1 : -1);
    lx = null;
  });

    const topic = $('#topic');
  $$('[data-subject]').forEach(el => el.addEventListener('click', () => {
    const opt = [...topic.options].find(o => o.text === el.dataset.subject);
    if (opt) topic.value = opt.value;
  }));
  

 
 
  /* ---------- 11. Contact: preselect topic + send by email ----------
     Buttons with data-subject="..." fill the "I would like to" menu, then the
     link scrolls to #contact. The form opens the visitor's email app (swap in
     Formspree/EmailJS later to send without it). */
  const ACCESS_KEY = 'aeaa6b67-d50f-4750-94a3-a2ca9b959a81';
  const form = $('#form'), note = $('#note'), sendBtn = $('button[type=submit]', form);
  const successPopup = $('#successPopup');
  const closePopup = $('#closePopup');
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const data = new FormData(form);
    data.set('access_key', ACCESS_KEY);
    data.set('subject', `${data.get('topic')} - ${data.get('name')}`);
    data.set('from_name', 'Jedidiah Foundation website');
    sendBtn.disabled = true; sendBtn.textContent = 'Sending…'; note.textContent = '';
    try {
      const res = await fetch('https://api.web3forms.com/submit', { method: 'POST', body: data, headers: { Accept: 'application/json' } });
      if (!(await res.json()).success) throw new Error('failed');
      form.reset();
      note.textContent = '';
      successPopup.classList.add('active');
    } catch {
      note.textContent = 'Sorry, something went wrong. Please email jedidiahfoundation.ug@gmail.com or call us.';
    } finally {
      sendBtn.disabled = false; sendBtn.textContent = 'Send message';
    }
  });
    // Close popup when Close button is clicked
  closePopup.addEventListener('click', () => {
      successPopup.classList.remove('active');
  });

  // Close popup when clicking outside the message box
  successPopup.addEventListener('click', e => {
      if (e.target === successPopup) {
          successPopup.classList.remove('active');
      }
  });

  // Close popup using Escape key
  document.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
          successPopup.classList.remove('active');
      }
  });
  $('#year').textContent = new Date().getFullYear();
})();