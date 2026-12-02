// The Poppy grid tile (source: marketing/portfolio/_photo-brands/poppy/build/tile.js; page.py copies it to site-v6/work/poppy/).
// A display on a sandstone block among California poppies (a studio still life), with the Poppy product page live in its screen.
// With a mouse: hover the tile and the page scrolls from top to bottom so its motion plays; leave and it returns to the top.
// On a touch screen there is no hover, so the page scrolls while the tile is mostly in view.
// The live page is only loaded once it is needed and is let go when the tile leaves the screen; reduced motion keeps the still.
const V = '20261202n', PAGE_W = 1440, PAGE_H = 820;       // the page is laid out at this size, then scaled to fit the screen
export const html = `<img class="tl-bg" src="@R@assets/img/work/poppy/tile-bg-1000.webp?v=${V}" srcset="@R@assets/img/work/poppy/tile-bg-1000.webp?v=${V} 1000w, @R@assets/img/work/poppy/tile-bg.webp?v=${V} 1463w" sizes="(min-width: 1000px) 33vw, (min-width: 560px) 50vw, 100vw" alt=""><div class="tl-fg pp-screen" style="left:21.668%;top:19.336%;width:56.664%;height:46.094%"><img class="pp-poster" src="@R@assets/img/work/poppy/tile-screen-720.webp?v=${V}" srcset="@R@assets/img/work/poppy/tile-screen-720.webp?v=${V} 720w, @R@assets/img/work/poppy/tile-screen-1440.webp?v=${V} 1440w" sizes="(min-width: 1000px) 20vw, (min-width: 560px) 30vw, 60vw" alt=""><iframe class="pp-live" data-src="@R@work/poppy/site/?v=${V}" title="" tabindex="-1" aria-hidden="true" scrolling="no"></iframe></div>`;
export const css = `
[data-tile] .tl .pp-screen { overflow: hidden; background: #FBF5EB; }
[data-tile] .tl .pp-screen .pp-poster { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
[data-tile] .tl .pp-live { position: absolute; left: 0; top: 0; width: ${PAGE_W}px; height: ${PAGE_H}px; border: 0; transform-origin: 0 0; opacity: 0; transition: opacity .5s ease; pointer-events: none; }
[data-tile] .tl .pp-live.on { opacity: 1; }`;

const still = matchMedia('(prefers-reduced-motion: reduce)').matches, noHover = matchMedia('(hover: none)').matches;
const TRAVEL = 30000, HOLD = 1600;                         // a full pass down the page, and the pause at each end
const ease = (x) => x * x * (3 - 2 * x);

function setup(card) {
  const scr = card.querySelector('.pp-screen'), fr = scr && scr.querySelector('.pp-live');
  if (!fr || fr.dataset.ready) return; fr.dataset.ready = '1';
  const fit = () => { fr.style.transform = `scale(${scr.clientWidth / PAGE_W})`; };
  new ResizeObserver(fit).observe(scr); fit();
  let loaded = false, run = false, y = 0, t0 = 0, raf = 0;
  const load = () => { if (loaded) return; loaded = true; fr.addEventListener('load', () => { if (loaded) fr.classList.add('on'); }, { once: true }); fr.src = fr.dataset.src; };
  const unload = () => { if (!loaded) return; loaded = false; run = false; y = 0; fr.classList.remove('on'); fr.src = 'about:blank'; };
  const tick = (now) => {
    raf = 0;
    let win, doc; try { win = fr.contentWindow; doc = win.document.documentElement; } catch (e) { return; }
    if (!loaded || !doc || !fr.classList.contains('on')) { if (run) raf = requestAnimationFrame(tick); return; }
    const max = Math.max(doc.scrollHeight - PAGE_H, 0);
    if (run) {
      const ph = (now - t0) % (TRAVEL + HOLD * 2);
      y = ph < HOLD ? 0 : ph < HOLD + TRAVEL ? max * (.12 * ease((ph - HOLD) / TRAVEL) + .88 * (ph - HOLD) / TRAVEL) : max;   // steady, soft at both ends
    } else { y += (0 - y) * .14; if (y < 1) y = 0; }
    win.scrollTo({ top: y, behavior: 'instant' });
    if (run || y > 0) raf = requestAnimationFrame(tick);
  };
  const start = () => { if (still) return; load(); if (!run) { run = true; t0 = performance.now(); } if (!raf) raf = requestAnimationFrame(tick); };
  const stop = () => { run = false; if (!raf && loaded) raf = requestAnimationFrame(tick); };
  if (noHover) new IntersectionObserver((es) => (es[0].intersectionRatio > .6 ? start() : stop()), { threshold: [0, .6, 1] }).observe(card);
  else { card.addEventListener('pointerenter', start); card.addEventListener('pointerleave', stop); }
  new IntersectionObserver((es) => { if (!es[0].isIntersecting) unload(); }, { rootMargin: '300px' }).observe(card);
  card.__poppy = { start, stop, state: () => ({ loaded, run, y: Math.round(y) }) };            // for checking
}
// tiles.js adds the layers just after this module loads; look for them for a few seconds
let tries = 0;
(function boot() { document.querySelectorAll('[data-tile="poppy"]').forEach(setup); if (++tries < 120) requestAnimationFrame(boot); })();
