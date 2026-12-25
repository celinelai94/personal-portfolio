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

// 經歷照片：電腦版把照片集中到左邊，看到或滑鼠移到哪一項，就換成那一項的照片
const panel = document.querySelector('.photo-panel');
const steps = [...document.querySelectorAll('.trail li')].filter(li => li.querySelector('.step-photo'));
if (panel && steps.length) {
  const copies = steps.map(li => panel.appendChild(li.querySelector('.step-photo').cloneNode(true)));
  const show = i => {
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
  };
  const queue = () => { if (!waiting) { waiting = true; requestAnimationFrame(update); } };
  addEventListener('scroll', queue, { passive: true });
  addEventListener('resize', queue);
  steps.forEach((li, i) => li.addEventListener('mouseenter', () => show(current = i)));
}
