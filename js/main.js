// 語言切換：記住選擇，也可以用網址加 ?lang=en 直接打開英文版
const root = document.documentElement;
const langButtons = document.querySelectorAll('[data-set-lang]');

function setLang(lang, remember) {
  root.dataset.lang = lang;
  root.lang = lang === 'en' ? 'en' : 'zh-Hant-TW';
  langButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.setLang === lang)));
  if (remember) { try { localStorage.setItem('lang', lang); } catch (e) {} }
}

let saved = null;
try { saved = localStorage.getItem('lang'); } catch (e) {}
const wanted = new URLSearchParams(location.search).get('lang') || saved;
if (wanted === 'en' || wanted === 'zh') setLang(wanted, false);
langButtons.forEach(b => b.addEventListener('click', () => setLang(b.dataset.setLang, true)));

// 手機選單
const menuButton = document.querySelector('.menu-button');
const nav = document.getElementById('nav');
function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menuButton.setAttribute('aria-expanded', String(open));
}
menuButton.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
nav.addEventListener('click', e => { if (e.target.closest('a')) toggleMenu(false); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && nav.classList.contains('open')) { toggleMenu(false); menuButton.focus(); }
});

// 選單標出現在看到哪一區
const navLinks = [...nav.querySelectorAll('a')];
const sections = navLinks.map(a => document.querySelector(a.getAttribute('href')));
let navWaiting = false;
function markNav() {
  navWaiting = false;
  let now = -1;
  sections.forEach((s, i) => { if (s.getBoundingClientRect().top < innerHeight * .4) now = i; });
  // 捲到最底時一定是最後一區
  if (scrollY > 0 && innerHeight + scrollY >= root.scrollHeight - 2) now = sections.length - 1;
  navLinks.forEach((a, i) => i === now ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
}
const queueNav = () => { if (!navWaiting) { navWaiting = true; requestAnimationFrame(markNav); } };
addEventListener('scroll', queueNav, { passive: true });
addEventListener('resize', queueNav);
markNav();

// 經歷旁邊的山徑：量出每一項的位置，畫一條彎彎的路把點連起來，往下捲時走過的部分會變色
function drawTrail(items) {
  const list = items[0].parentElement;
  const make = (tag, attrs, parent) => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    return parent.appendChild(el);
  };
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('class', 'trail-path');
  svg.setAttribute('aria-hidden', 'true');
  const walkedArea = make('rect', { x: 0, y: 0, width: 200, height: 0 }, make('clipPath', { id: 'walked' }, svg));
  const ahead = make('path', { class: 'path-ahead' }, svg);
  const walked = make('path', { class: 'path-walked', 'clip-path': 'url(#walked)' }, svg);
  const flag = make('path', { class: 'path-flag' }, svg);
  const dots = items.map(() => make('circle', { class: 'path-dot' }, svg));
  list.prepend(svg);
  list.classList.add('has-path');

  let ys = [];
  const draw = () => {
    const box = list.getBoundingClientRect();
    const width = parseFloat(getComputedStyle(list).paddingLeft);
    const wide = width > 48;
    const r = wide ? 9 : 6;
    const left = r + 3, right = width * (wide ? .62 : .58);
    ys = items.map(li => {
      const when = li.querySelector('.when').getBoundingClientRect();
      return when.top + when.height / 2 - box.top;
    });
    // 兩個點距離遠時中間多轉幾個彎，像山路一樣
    let side = 1, d = '', x = right, y = ys[0];
    dots[0].setAttribute('cx', x);
    ys.forEach((to, i) => {
      if (!i) { d = `M${x} ${y}`; return; }
      const bends = Math.max(1, Math.round((to - y) / (wide ? 230 : 150)));
      const step = (to - y) / bends;
      for (let n = 0; n < bends; n++) {
        side = -side;
        const nx = side > 0 ? right : left;
        d += `C${x} ${y + step / 2} ${nx} ${y + step / 2} ${nx} ${y + step}`;
        x = nx; y += step;
      }
      dots[i].setAttribute('cx', x);
    });
    dots.forEach((dot, i) => { dot.setAttribute('cy', ys[i]); dot.setAttribute('r', r); });
    ahead.setAttribute('d', d);
    walked.setAttribute('d', d);
    // 最上面是現在走到的地方，插一支旗子
    const k = wide ? 1 : .7;
    flag.setAttribute('d', `M${right} ${ys[0] - r}v${-28 * k}l${18 * k} ${7 * k}l${-18 * k} ${7 * k}`);
  };
  draw();
  return {
    draw,
    mark: i => dots.forEach((dot, n) => dot.classList.toggle('here', n === i)),
    walk: (line, i) => {
      const y = Math.max(ys[i], Math.min(ys[ys.length - 1], line - list.getBoundingClientRect().top));
      walkedArea.setAttribute('height', y);
      dots.forEach((dot, n) => dot.classList.toggle('passed', ys[n] <= y + 1));
    }
  };
}

// 經歷照片：電腦版把照片集中到左邊，看到或滑鼠移到哪一項，就換成那一項的照片
const panel = document.querySelector('.photo-panel');
const steps = [...document.querySelectorAll('.trail li')].filter(li => li.querySelector('.step-photo'));
if (panel && steps.length) {
  const copies = steps.map(li => panel.appendChild(li.querySelector('.step-photo').cloneNode(true)));
  const trail = drawTrail(steps);
  const show = i => {
    trail.mark(i);
    copies.forEach((c, n) => c.classList.toggle('on', n === i));
    steps.forEach((li, n) => li.classList.toggle('current', n === i));
  };
  show(0);
  document.querySelector('.experience').classList.add('has-panel');
  // 平常看畫面中間是哪一項；快到底時照片會跟著捲走，所以判斷位置慢慢往下移，提早換照片
  let current = 0, waiting = false;
  const update = () => {
    waiting = false;
    const vh = innerHeight;
    const left = steps[0].parentElement.getBoundingClientRect().bottom - vh;
    // 剛開始時判斷位置放高一點，第一項的照片完整露出來後才換下一項
    const passed = 88 - steps[0].parentElement.getBoundingClientRect().top;
    const start = .2 + .25 * Math.min(1, Math.max(0, passed / (vh * .3)));
    const line = vh * (start + .5 * Math.min(1, Math.max(0, 1.1 - left / vh)));
    let i = steps.findIndex(li => li.getBoundingClientRect().bottom > line);
    if (i < 0) i = steps.length - 1;
    if (i !== current) show(current = i);
    trail.walk(line, current);
  };
  const queue = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  // 切換語言或字型載入後高度會變，路要重畫
  new ResizeObserver(() => { trail.draw(); queue(); }).observe(steps[0].parentElement);
  steps.forEach((li, i) => li.addEventListener('mouseenter', () => show(current = i)));
}

// 多張照片：一次只看一張，加上左右箭頭和圓點，也可以直接用手指或觸控板左右滑
document.querySelectorAll('.slides').forEach(slides => {
  const count = slides.children.length;
  const nav = document.createElement('div');
  nav.className = 'slide-nav';
  const button = (cls, label, html = '') => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('aria-label', label);
    b.innerHTML = html;
    return nav.appendChild(b);
  };
  let now = 0;
  const go = i => slides.scrollTo({
    left: Math.max(0, Math.min(count - 1, i)) * slides.clientWidth,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
  });
  const prev = button('turn', '上一張 Previous photo', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>');
  const dots = [...slides.children].map((_, i) => button('dot', `第 ${i + 1} 張，共 ${count} 張 Photo ${i + 1} of ${count}`));
  const next = button('turn', '下一張 Next photo', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
  const mark = () => {
    now = Math.round(slides.scrollLeft / (slides.clientWidth || 1));
    dots.forEach((d, i) => i === now ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current'));
    prev.disabled = now === 0;
    next.disabled = now === count - 1;
  };
  prev.addEventListener('click', () => go(now - 1));
  next.addEventListener('click', () => go(now + 1));
  dots.forEach((d, i) => d.addEventListener('click', () => go(i)));
  slides.addEventListener('scroll', mark, { passive: true });
  slides.after(nav);
  mark();
});
