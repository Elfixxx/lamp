// LAMP : navigation par #, interrupteur jour/nuit, panier (localStorage), finder animé façon Vitra.
import { LAMPS } from './data.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const bySlug = Object.fromEntries(LAMPS.map((l) => [l.slug, l]));
const eur = (n) => n.toLocaleString('fr-FR') + ' €';
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const main = $('#main');

const COLORS = {
  'Ambre': '#c98a3a', 'Bleu': '#3d6fb6', 'Blanc': '#ecebe6', 'Noir': '#1a1a1a', 'Olive': '#6f7236',
  'Bleu ciel': '#9cc2e6', 'Sauge': '#9aa88a', 'Fumé': '#5a5550', 'Vert': '#4c8a4f', 'Bleu roi': '#2747a8',
  "Vert d'eau": '#a9d3c0', 'Orange': '#e5561f',
};
const PLACE = { 'Lampe de bureau': 'meuble', 'Lampe de chevet': 'meuble', 'Lampadaire': 'sol', 'Suspension': 'plafond', 'Applique': 'mur' };

// Photo jour/nuit superposées. kind : '' (studio), '1' ou '2' (mises en scène).
function ph(slug, kind = '', { hover = false, eager = false, alt = '' } = {}) {
  const l = bySlug[slug];
  const a = alt || `${l.name}, ${l.cat.toLowerCase()}`;
  const lz = eager ? '' : ' loading="lazy"';
  return `<div class="ph${hover ? ' hover-on' : ''}"><img src="img/${slug}-jour${kind}.webp" alt="${esc(a)}"${lz}><img class="ph-on" src="img/${slug}-nuit${kind}.webp" alt="" aria-hidden="true"${lz}></div>`;
}

/* ---------- Interrupteur ---------- */
const sw = $('[data-switch]');
function setLight(on) {
  document.body.classList.toggle('is-on', on);
  document.body.classList.toggle('is-off', !on);
  sw.setAttribute('aria-pressed', on);
  $('.switch-label', sw).textContent = on ? 'Lumière on' : 'Lumière off';
  try { localStorage.setItem('lamp-light', on ? '1' : '0'); } catch {}
}
sw.addEventListener('click', () => setLight(!document.body.classList.contains('is-on')));
document.addEventListener('keydown', (e) => {
  if (e.key.toLowerCase() === 'l' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !e.metaKey && !e.ctrlKey) {
    setLight(!document.body.classList.contains('is-on'));
  }
  if (e.key === 'Escape') closeMenu();
});
try { setLight(localStorage.getItem('lamp-light') === '1'); } catch { setLight(false); }

/* ---------- Menu ---------- */
const menu = $('#menu'), menuBtn = $('[data-menu-open]');
function openMenu() { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('open')); menuBtn.setAttribute('aria-expanded', 'true'); $('a', menu).focus(); }
function closeMenu() { if (menu.hidden) return; menu.classList.remove('open'); menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); }
menuBtn.addEventListener('click', openMenu);
$('[data-menu-close]').addEventListener('click', closeMenu);
menu.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });

/* ---------- Panier ---------- */
const cart = {
  items: (() => { try { return JSON.parse(localStorage.getItem('lamp-cart')) || []; } catch { return []; } })(),
  save() { try { localStorage.setItem('lamp-cart', JSON.stringify(this.items)); } catch {} this.badge(); },
  badge() { $('[data-cart-count]').textContent = this.items.reduce((n, i) => n + i.qty, 0); },
  add(slug, color, qty) {
    const f = this.items.find((i) => i.slug === slug && i.color === color);
    if (f) f.qty = Math.min(9, f.qty + qty); else this.items.push({ slug, color, qty });
    this.save();
  },
  total() { return this.items.reduce((n, i) => n + bySlug[i.slug].price * i.qty, 0); },
};
cart.badge();

let toastT;
function toast(msg) {
  const t = $('[data-toast]'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2600);
}

/* ---------- Apparitions au défilement ---------- */
let io;
function reveal() {
  io?.disconnect();
  io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.reveal', main).forEach((el) => io.observe(el));
  // filet de sécurité : onglet en arrière-plan
  setTimeout(() => $$('.reveal', main).forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) el.classList.add('in'); }), 120);
}

/* ---------- Aperçu qui suit la souris sur les listes ---------- */
let peek;
function bindPeek(root) {
  if (matchMedia('(hover: none)').matches) return;
  peek ??= Object.assign(document.body.appendChild(document.createElement('div')), { className: 'peek' });
  $$('[data-peek]', root).forEach((a) => {
    a.addEventListener('mouseenter', () => { peek.innerHTML = ph(a.dataset.peek, '', { eager: true }); peek.classList.add('show'); });
    a.addEventListener('mouseleave', () => peek.classList.remove('show'));
    a.addEventListener('mousemove', (e) => { peek.style.left = e.clientX + 150 + 'px'; peek.style.top = e.clientY + 'px'; });
  });
}

const rowsHTML = (list) => `<ol class="rows">${list.map((l) => `
  <li><a class="row" href="#/lampe/${l.slug}" data-peek="${l.slug}">
    <span class="mono muted">${l.ref}</span>
    <span class="mono ${l.isNew ? 'tag-new' : 'muted'}">${l.isNew ? 'Nouveau' : esc(l.cat)}</span>
    <span class="row-name">${esc(l.name)}<span class="row-desc">${esc(l.desc.split('.')[0])}.</span></span>
    <span class="row-price">${eur(l.price)}</span>
  </a></li>`).join('')}</ol>`;

/* ================= Vues ================= */

function viewHome() {
  const feat = LAMPS.filter((l) => l.isNew);
  main.innerHTML = `
  <div class="page wrap">
    <section class="hero">
      <div class="hero-coord mono muted reveal"><span>(00) Index</span><span>Collection hiver 2026</span></div>
      <div class="reveal">
        <h1>Douze lampes choisies une par une, pour la <span class="glow-word">lumière</span> qu'elles donnent.</h1>
        <div class="facts mono muted">
          <div><span>Collection</span><span>12 lampes, 5 familles</span></div>
          <div><span>Fabrication</span><span>2 ateliers, petites séries</span></div>
          <div><span>Livraison</span><span>Offerte dès 100 €</span></div>
        </div>
      </div>
      <a class="hero-ph reveal" href="#/lampe/lampe-bulle" aria-label="Voir la lampe Bulle">${ph('lampe-bulle', '', { hover: true, eager: true })}</a>
    </section>
  </div>

  <section class="stage reveal" aria-label="Trois lampes en situation">
    <div class="stage-row">
      ${['lampe-bulle', 'suspension-dune', 'suspension-echo'].map((sl, i) => `<a class="stage-cell" href="#/lampe/${sl}">${ph(sl, '1', { alt: `${bySlug[sl].name} en situation` })}<span class="stage-cap mono"><span>(0${i + 1}) ${esc(bySlug[sl].name)}</span><span>${eur(bySlug[sl].price)}</span></span></a>`).join('')}
    </div>
    <button class="stage-hint mono" type="button" data-toggle-light>Appuyez sur L — ou ici — pour allumer</button>
  </section>

  <div class="wrap">
    <section class="sec reveal">
      <div class="sec-label mono"><b>(02)</b> Trouver</div>
      <div class="finder-teaser">
        <div class="mini-grid" data-mini>${LAMPS.map((l) => ph(l.slug, '', { alt: l.name })).join('')}</div>
        <div class="teaser-text">
          <h2 class="h-l">Cinq questions.<br>Les lampes qui vous vont viennent au centre.</h2>
          <p class="lead">La pièce, l'usage, l'endroit où la poser, la lumière voulue et le budget. À chaque réponse, <em>la sélection se resserre sous vos yeux.</em></p>
          <a class="btn btn--glow" href="#/trouver">Lancer le finder →</a>
        </div>
      </div>
    </section>

    <section class="sec reveal">
      <div class="sec-label mono"><b>(03)</b> Nouveautés</div>
      <div class="feat">${feat.map((l) => `
        <a href="#/lampe/${l.slug}">
          ${ph(l.slug, '1', { hover: true })}
          <div class="feat-meta mono"><span class="tag-new">Nouveau</span><span>—</span><span>${esc(l.cat)}</span><span>—</span><span>${eur(l.price)}</span></div>
          <h3 class="h-m">${esc(l.name)}</h3>
          <p>${esc(l.desc)}</p>
        </a>`).join('')}
      </div>
    </section>

    <section class="sec reveal">
      <div class="sec-label mono"><b>(04)</b> Catalogue<br><span class="muted">12 références</span></div>
      <div>${rowsHTML(LAMPS)}<p style="margin-top:22px"><a class="link-arrow" href="#/catalogue">Tout le catalogue en images →</a></p></div>
    </section>

    <section class="sec reveal">
      <div class="sec-label mono"><b>(05)</b> Ateliers</div>
      <div class="ateliers">${ATELIERS.map((a) => `
        <div class="atelier">
          <h3 class="h-m">${a.name}</h3>
          <p>${a.short}</p>
          <div class="kv mono muted"><div><span>Lieu</span><span>${a.place}</span></div><div><span>Depuis</span><span>${a.since}</span></div><div><span>Lampes</span><span>${LAMPS.filter((l) => l.seller === a.name).length}</span></div></div>
        </div>`).join('')}
      </div>
    </section>

    <section class="sec reveal">
      <div class="sec-label mono"><b>(06)</b> Lettres</div>
      <div class="letter">
        <p class="lead">Une courte lettre quand une lampe arrive ou repart. <em>Pas de promo, pas de suivi.</em></p>
        <form data-letter novalidate>
          <label class="mono" for="mail">Adresse e-mail</label>
          <input id="mail" type="email" placeholder="vous@exemple.fr" autocomplete="email" required>
          <button type="submit">S'inscrire →</button>
        </form>
      </div>
    </section>
  </div>`;
  $('[data-toggle-light]').addEventListener('click', () => setLight(!document.body.classList.contains('is-on')));
  $('[data-letter]').addEventListener('submit', (e) => {
    e.preventDefault();
    const i = $('#mail');
    if (!i.checkValidity()) { toast('Adresse e-mail incomplète'); i.focus(); return; }
    i.value = ''; toast('Merci — démo : rien n’est envoyé');
  });
  // grille miniature : une sélection qui change toute seule
  const minis = $$('[data-mini] .ph');
  const tick = () => { const keep = new Set([...Array(3)].map(() => Math.floor(Math.random() * minis.length))); minis.forEach((m, i) => m.classList.toggle('fade', !keep.has(i))); };
  clearInterval(viewHome.t); viewHome.t = setInterval(() => document.contains(minis[0]) ? tick() : clearInterval(viewHome.t), 2200);
  bindPeek(main); reveal();
}

const ATELIERS = [
  { name: 'Atelier Lumen', place: 'Lyon', since: '2014',
    short: 'Verre, métal et céramique travaillés à la main par une équipe de six. Des formes simples, une lumière douce, des pièces numérotées.',
    long: ['Atelier Lumen dessine et fabrique ses lampes dans un ancien garage de la Croix-Rousse. Le verre est soufflé chez un voisin, le métal plié et laqué sur place, la céramique émaillée par petites fournées.', 'Leurs pièces cherchent une lumière qui n’éblouit pas : diffuseurs opalins, dômes, globes. Chaque lampe part avec son numéro de série et peut être réparée à vie.'] },
  { name: 'Maison Halo', place: 'Marseille', since: '2019',
    short: 'Des lampes pop, colorées et un peu sculpturales, pensées comme des objets avant d’être des luminaires.',
    long: ['Maison Halo est née de deux designers qui trouvaient les luminaires trop sages. Leurs lampes empruntent aux années 70 : chapeaux laqués, chrome, verres teintés, personnages en céramique.', 'Tout est assemblé à Marseille, en séries de cinquante. Les couleurs changent d’une saison à l’autre : quand une teinte est épuisée, elle ne revient pas.'] },
];

function viewCatalogue(q) {
  const cats = ['Tout', ...new Set(LAMPS.map((l) => l.cat))];
  const state = { cat: q.get('cat') || 'Tout', sort: 'ref' };
  main.innerHTML = `
  <div class="page wrap">
    <div class="cat-head reveal">
      <div><span class="mono muted">(03) Catalogue</span><h1 class="h-xl" style="margin-top:12px">Toute la collection</h1></div>
      <div style="display:grid;gap:10px;justify-items:end">
        <div class="chips" role="group" aria-label="Filtrer par famille">${cats.map((c) => `<button class="chip" type="button" data-cat="${esc(c)}" aria-pressed="${c === state.cat}">${esc(c)}</button>`).join('')}</div>
        <select class="sort" aria-label="Trier" data-sort><option value="ref">Ordre du catalogue</option><option value="asc">Prix croissant</option><option value="desc">Prix décroissant</option><option value="new">Nouveautés d’abord</option></select>
      </div>
    </div>
    <p class="mono muted" style="margin:0 0 18px">Survolez une lampe pour l’allumer — ou passez tout le site en mode nuit avec l’interrupteur.</p>
    <div class="grid" data-grid></div>
  </div>`;
  const draw = () => {
    let list = LAMPS.filter((l) => state.cat === 'Tout' || l.cat === state.cat);
    if (state.sort === 'asc') list = [...list].sort((a, b) => a.price - b.price);
    if (state.sort === 'desc') list = [...list].sort((a, b) => b.price - a.price);
    if (state.sort === 'new') list = [...list].sort((a, b) => b.isNew - a.isNew);
    $('[data-grid]').innerHTML = list.map((l, i) => `
      <a class="card" href="#/lampe/${l.slug}" style="animation-delay:${i * 40}ms">
        ${ph(l.slug, '', { hover: true })}
        <div class="card-top"><span class="card-name">${esc(l.name)}</span><span class="mono">${eur(l.price)}</span></div>
        <div class="mono muted">${l.isNew ? '<span class="tag-new">Nouveau</span> — ' : ''}${esc(l.cat)} — ${esc(l.seller)}</div>
      </a>`).join('') || '<p class="empty">Aucune lampe dans cette famille.</p>';
  };
  $$('[data-cat]').forEach((b) => b.addEventListener('click', () => {
    state.cat = b.dataset.cat; $$('[data-cat]').forEach((x) => x.setAttribute('aria-pressed', x === b)); draw();
  }));
  $('[data-sort]').addEventListener('change', (e) => { state.sort = e.target.value; draw(); });
  draw(); reveal();
}

function viewProduct(slug) {
  const l = bySlug[slug];
  if (!l) return viewNotFound();
  const st = { color: l.colors[0], qty: 1 };
  const similar = LAMPS.filter((x) => x.slug !== slug && (x.cat === l.cat || x.uses.some((u) => l.uses.includes(u)))).slice(0, 3);
  main.innerHTML = `
  <div class="page wrap">
    <nav class="crumbs mono" aria-label="Fil d’Ariane"><a href="#/catalogue">Catalogue</a><span>/</span><a href="#/catalogue?cat=${encodeURIComponent(l.cat)}">${esc(l.cat)}</a><span>/</span><span>${esc(l.name)}</span></nav>
    <div class="pdp">
      <div class="gallery reveal">
        ${ph(slug, '1', { eager: true, alt: `${l.name} en situation` })}
        ${ph(slug, '', { alt: `${l.name}, photo studio` })}
        ${ph(slug, '2', { alt: `${l.name}, autre vue` })}
      </div>
      <div class="buy reveal">
        <div class="buy-meta mono"><span>${l.ref}</span><span>—</span><span>${esc(l.cat)}</span>${l.isNew ? '<span>—</span><span class="tag-new">Nouveau</span>' : ''}</div>
        <h1 class="h-xl">${esc(l.name)}</h1>
        <div class="buy-price">${eur(l.price)}</div>
        <p class="buy-desc">${esc(l.desc)}</p>
        <div style="display:grid;gap:10px">
          <span class="mono muted">Couleur — <span data-color-name>${esc(st.color)}</span></span>
          <div class="swatches" role="group" aria-label="Couleur">${l.colors.map((c, i) => `<button type="button" class="sw" data-color="${esc(c)}" aria-pressed="${i === 0}"><i style="background:${COLORS[c] || '#888'}"></i>${esc(c)}</button>`).join('')}</div>
        </div>
        <div class="buy-row">
          <div class="qty" aria-label="Quantité"><button type="button" data-q="-1" aria-label="Moins">−</button><span data-qty aria-live="polite">1</span><button type="button" data-q="1" aria-label="Plus">+</button></div>
          <button class="btn btn--glow btn--block" type="button" data-add>Ajouter au panier — <span data-line>${eur(l.price)}</span></button>
        </div>
        <div class="reassure mono"><span>● ${esc(l.stock)}</span><span>Retours 30 jours</span><span>Vendu par ${esc(l.seller)}</span></div>
        <ul class="specs">${l.specs.map(([k, v]) => `<li><span>${k}</span><span>${esc(v)}</span></li>`).join('')}</ul>
        <button class="link-arrow" type="button" data-toggle-light style="justify-self:start">Voir la lampe allumée / éteinte (L)</button>
      </div>
    </div>
    <section class="sec reveal" style="margin-top:72px">
      <div class="sec-label mono"><b>(—)</b> Dans le même esprit</div>
      <div class="grid">${similar.map((x) => `
        <a class="card" href="#/lampe/${x.slug}">${ph(x.slug, '', { hover: true })}
          <div class="card-top"><span class="card-name">${esc(x.name)}</span><span class="mono">${eur(x.price)}</span></div>
          <div class="mono muted">${esc(x.cat)}</div></a>`).join('')}</div>
    </section>
  </div>`;
  const upd = () => { $('[data-qty]').textContent = st.qty; $('[data-line]').textContent = eur(l.price * st.qty); };
  $$('[data-q]').forEach((b) => b.addEventListener('click', () => { st.qty = Math.max(1, Math.min(9, st.qty + +b.dataset.q)); upd(); }));
  $$('[data-color]').forEach((b) => b.addEventListener('click', () => {
    st.color = b.dataset.color; $$('[data-color]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('[data-color-name]').textContent = st.color;
  }));
  $('[data-add]').addEventListener('click', () => { cart.add(slug, st.color, st.qty); toast(`${l.name} (${st.color}) ajoutée au panier`); });
  $('[data-toggle-light]').addEventListener('click', () => setLight(!document.body.classList.contains('is-on')));
  reveal();
}

function viewCart() {
  const FREE = 100, SHIP = 9;
  const draw = () => {
    const sub = cart.total(), ship = sub >= FREE || !sub ? 0 : SHIP;
    main.innerHTML = `
    <div class="page wrap">
      <span class="mono muted">(—) Panier</span>
      <h1 class="h-xl" style="margin:12px 0 36px">Votre panier</h1>
      ${cart.items.length ? `
      <div class="cart">
        <ul class="cart-list">${cart.items.map((it, i) => { const l = bySlug[it.slug]; return `
          <li class="cart-item">
            <a href="#/lampe/${l.slug}">${ph(l.slug, '', { alt: l.name })}</a>
            <div>
              <h3><a href="#/lampe/${l.slug}">${esc(l.name)}</a></h3>
              <div class="mono muted">${esc(l.cat)} — ${esc(it.color)}</div>
              <div class="qty" aria-label="Quantité"><button type="button" data-i="${i}" data-d="-1" aria-label="Moins">−</button><span>${it.qty}</span><button type="button" data-i="${i}" data-d="1" aria-label="Plus">+</button></div>
            </div>
            <div class="cart-right"><span class="mono">${eur(l.price * it.qty)}</span><button class="rm" type="button" data-rm="${i}">Retirer</button></div>
          </li>`; }).join('')}
        </ul>
        <aside class="summary">
          <span class="mono muted">Récapitulatif</span>
          <div class="sum-row"><span>Sous-total</span><span>${eur(sub)}</span></div>
          <div class="sum-row"><span>Livraison</span><span>${ship ? eur(ship) : 'Offerte'}</span></div>
          <div class="ship-bar" aria-hidden="true"><i style="width:${Math.min(100, (sub / FREE) * 100)}%"></i></div>
          <span class="mono muted">${sub >= FREE ? 'Livraison offerte débloquée' : `Encore ${eur(FREE - sub)} pour la livraison offerte`}</span>
          <div class="sum-row sum-total"><span>Total</span><span>${eur(sub + ship)}</span></div>
          <button class="btn btn--glow btn--block" type="button" data-checkout>Passer commande</button>
          <span class="mono muted">Paiement sécurisé — retours sous 30 jours</span>
        </aside>
      </div>` : `
      <div class="sec" style="border:0;padding-top:0">
        <div class="sec-label mono">Vide</div>
        <div style="display:grid;gap:22px;justify-items:start">
          <p class="lead">Votre panier est vide. <em>Pas sûr de ce qu’il vous faut ?</em> Le finder vous propose les lampes qui collent à votre pièce.</p>
          <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn btn--glow" href="#/trouver">Lancer le finder →</a><a class="btn" href="#/catalogue">Voir le catalogue</a></div>
        </div>
      </div>`}
    </div>`;
    $$('[data-d]').forEach((b) => b.addEventListener('click', () => { const it = cart.items[b.dataset.i]; it.qty = Math.max(1, Math.min(9, it.qty + +b.dataset.d)); cart.save(); draw(); }));
    $$('[data-rm]').forEach((b) => b.addEventListener('click', () => { cart.items.splice(b.dataset.rm, 1); cart.save(); draw(); }));
    $('[data-checkout]')?.addEventListener('click', () => toast('Démo : le paiement n’est pas encore branché'));
  };
  draw();
}

function viewAteliers() {
  main.innerHTML = `
  <div class="page wrap">
    <section class="hero" style="grid-template-columns:220px 1fr">
      <div class="hero-coord mono muted reveal"><span>(04) Ateliers</span><span>Deux maisons</span></div>
      <div class="reveal"><h1>Nous ne fabriquons rien. Nous choisissons, et nous connaissons ceux qui fabriquent.</h1></div>
    </section>
    ${ATELIERS.map((a, i) => { const ls = LAMPS.filter((l) => l.seller === a.name); return `
    <section class="sec reveal">
      <div class="sec-label mono"><b>(0${i + 1})</b> ${a.name}<br><span class="muted">${a.place} — depuis ${a.since}</span></div>
      <div style="display:grid;gap:28px">
        <div class="feat" style="align-items:start">
          <div style="display:grid;gap:14px">${a.long.map((p) => `<p class="lead">${p}</p>`).join('')}</div>
          ${ph(ls[0].slug, '2', { hover: true })}
        </div>
        ${rowsHTML(ls)}
      </div>
    </section>`; }).join('')}
    <section class="sec reveal">
      <div class="sec-label mono"><b>(03)</b> Comment on choisit</div>
      <ol class="rows">${[
        ['La lumière d’abord', 'On allume chaque lampe chez nous, le soir, avant de la prendre. Si elle éblouit, elle ne rentre pas.'],
        ['Réparable', 'Douilles standard, câbles remplaçables, pièces détachées disponibles pendant dix ans.'],
        ['Petites séries', 'Pas plus de cinquante exemplaires par couleur. Quand c’est fini, c’est fini.'],
      ].map(([t, d], i) => `<li><div class="row" style="grid-template-columns:110px 1fr"><span class="mono muted">0${i + 1}</span><span class="row-name">${t}<span class="row-desc">${d}</span></span></div></li>`).join('')}</ol>
    </section>
  </div>`;
  bindPeek(main); reveal();
}

function viewNotFound() {
  main.innerHTML = `<div class="page wrap"><section class="hero" style="grid-template-columns:220px 1fr"><div class="mono muted">(404)</div><div style="display:grid;gap:22px;justify-items:start"><h1>Cette page est restée dans le noir.</h1><a class="btn" href="#/">Retour à l’accueil</a></div></section></div>`;
}

/* ================= Finder (réf. Vitra) ================= */
const QUESTIONS = [
  { id: 'room', q: 'Quelle pièce ?', tip: 'Là où la lampe va vivre. On garde celles qui y sont à l’aise.', type: 'opts',
    opts: [['salon', 'Salon'], ['chambre', 'Chambre'], ['bureau', 'Bureau'], ['cuisine', 'Cuisine, repas'], ['entree', 'Entrée, couloir']],
    test: (l, v) => l.rooms.includes(v) },
  { id: 'use', q: 'Pour quoi faire ?', tip: 'Lire et travailler demandent une lumière dirigée ; l’ambiance, une lumière diffuse.', type: 'opts',
    opts: [['lire', 'Lire'], ['travailler', 'Travailler'], ['ambiance', 'Ambiance'], ['table', 'Éclairer une table']],
    test: (l, v) => l.uses.includes(v) },
  { id: 'place', q: 'Où la poser ?', tip: 'Sur un meuble, au sol, au plafond ou au mur.', type: 'opts',
    opts: [['meuble', 'Sur un meuble'], ['sol', 'Au sol'], ['plafond', 'Au plafond'], ['mur', 'Au mur']],
    test: (l, v) => PLACE[l.cat] === v },
  { id: 'light', q: 'Quelle lumière ?', tip: 'Douce : tamisée, pour le soir. Franche : nette, pour voir ce qu’on fait.', type: 'range',
    min: 0, max: 100, step: 5, def: 50, ends: ['Douce', 'Franche'],
    label: (v) => v < 34 ? 'Douce, tamisée' : v < 67 ? 'Entre les deux' : 'Franche, nette',
    test: (l, v) => Math.abs(l.light * 100 - v) <= 30 },
  { id: 'budget', q: 'Quel budget ?', tip: 'Prix maximum, livraison offerte dès 100 €.', type: 'range',
    min: 80, max: 400, step: 10, def: 400, ends: ['80 €', '400 €'],
    label: (v) => v >= 400 ? 'Sans limite' : 'Jusqu’à ' + v + ' €',
    test: (l, v) => l.price <= v },
];

function viewFinder() {
  document.body.classList.add('finder-mode');
  main.innerHTML = `
  <section class="finder" aria-label="Trouver sa lampe">
    <div class="f-field" data-field>
      ${LAMPS.map((l) => `<a class="f-item" href="#/lampe/${l.slug}" data-slug="${l.slug}" aria-label="${esc(l.name)}, ${eur(l.price)}">${ph(l.slug, '', { eager: true, alt: l.name })}<span class="f-name mono"><span>${esc(l.name)}</span><span class="muted">${eur(l.price)}</span></span></a>`).join('')}
      <div class="f-welcome" data-welcome><div>
        <span class="mono muted">(02) Lamp Finder</span>
        <h1>Trouvez la lampe<br>qui vous va.</h1>
        <p class="lead" style="max-width:36ch">Cinq questions. Les lampes qui collent viennent au centre, les autres s’effacent.</p>
        <button class="btn btn--glow" type="button" data-start>Commencer</button>
      </div></div>
    </div>
    <div class="f-result mono" data-result aria-live="polite"></div>
    <button class="f-reset mono link-arrow" type="button" data-reset hidden>Recommencer</button>
    <div class="f-card" data-card role="region" aria-label="Question">
      <div class="f-card-head"><button type="button" data-prev aria-label="Question précédente">‹</button><span class="f-q"><span data-q></span><span class="f-info" data-tip tabindex="0" aria-label="">i</span></span><button type="button" data-next aria-label="Question suivante">›</button></div>
      <div class="f-body" data-body></div>
      <div class="f-foot"><div class="f-dots" data-dots>${QUESTIONS.map(() => '<i></i>').join('')}</div><span class="f-count mono" data-count></span></div>
    </div>
  </section>`;

  const field = $('[data-field]'), items = $$('.f-item', field);
  const ans = {};
  let step = -1; // -1 = accueil
  let cardOpen = false;

  // Score : une lampe "colle" si elle passe toutes les réponses données. Sinon on garde les plus proches.
  function matches() {
    const answered = QUESTIONS.filter((q) => ans[q.id] != null);
    if (!answered.length) return { set: null, exact: true };
    const sc = LAMPS.map((l) => answered.filter((q) => q.test(l, ans[q.id])).length);
    const best = Math.max(...sc);
    return { set: new Set(LAMPS.filter((_, i) => sc[i] === best).map((l) => l.slug)), exact: best === answered.length };
  }

  // Graine fixe pour l'accueil : positions dispersées hors du centre.
  const rnd = (i, k) => { const x = Math.sin(i * 99.13 + k * 7.7) * 43758.5453; return x - Math.floor(x); };

  function layout() {
    const W = field.clientWidth, H = field.clientHeight;
    const mob = W < 720, cardH = cardOpen ? (mob ? 250 : 210) : 0, Hs = H - cardH;
    const pos = {};
    if (step < 0) {
      // accueil : anneau dispersé
      LAMPS.forEach((l, i) => {
        const a = (i / LAMPS.length) * Math.PI * 2 + rnd(i, 1) * .4;
        const w = (mob ? 54 : 78) + rnd(i, 2) * (mob ? 26 : 46);
        const rx = W / 2 - w / 2 - 20, ry = H / 2 - w * .66 - 20;
        const k = .82 + rnd(i, 3) * .18;
        pos[l.slug] = { x: W / 2 + Math.cos(a) * rx * k - w / 2, y: H / 2 + Math.sin(a) * ry * k - w * .66, w, cls: '' };
      });
    } else {
      const { set } = matches();
      if (!set || set.size === LAMPS.length) {
        // grille complète
        const cols = W > 1000 ? 6 : W > 560 ? 4 : 3, rows = Math.ceil(LAMPS.length / cols), gap = mob ? 10 : 18, name = 22;
        const w = Math.min((W - 2 * 24 - gap * (cols - 1)) / cols, ((Hs - 40 - (gap + name) * rows) / rows) * .75, 200);
        const h = w / .75, tw = cols * w + (cols - 1) * gap, th = rows * (h + name) + (rows - 1) * gap;
        LAMPS.forEach((l, i) => { const c = i % cols, r = Math.floor(i / cols); pos[l.slug] = { x: (W - tw) / 2 + c * (w + gap), y: Math.max(16, (Hs - th) / 2) + r * (h + name + gap), w, cls: 'match' }; });
      } else {
        const ins = LAMPS.filter((l) => set.has(l.slug)), outs = LAMPS.filter((l) => !set.has(l.slug));
        const n = ins.length, gap = mob ? 10 : 28, name = 26;
        // les autres : colonnes à gauche et à droite (bureau) ou bande en haut (mobile)
        const ring = mob ? 34 : 58, rh = ring / .75;
        let top = 18, side = 0;
        if (mob) {
          const per = Math.floor((W - 24) / (ring + 6));
          outs.forEach((l, i) => { const c = i % per, r = Math.floor(i / per), tw = Math.min(per, outs.length) * (ring + 6) - 6; pos[l.slug] = { x: (W - tw) / 2 + c * (ring + 6), y: 10 + r * (rh + 6), w: ring, cls: 'out' }; });
          top = 10 + Math.ceil(outs.length / per) * (rh + 6) + 14;
        } else {
          side = ring + 70;
          const L = outs.filter((_, i) => i % 2 === 0), R = outs.filter((_, i) => i % 2 === 1);
          [[L, 28], [R, W - 28 - ring]].forEach(([col, x]) => {
            const sp = (Hs - 40) / Math.max(1, col.length);
            col.forEach((l, i) => { pos[l.slug] = { x, y: 20 + sp * i + (sp - rh) / 2 + (x > W / 2 ? sp * .25 : 0) * (i % 2 ? -1 : 1), w: ring, cls: 'out' }; });
          });
        }
        const availW = W - 2 * side - 2 * 16, availH = Hs - top - 24;
        let best = { w: 0 };
        for (let rowsN = 1; rowsN <= Math.min(n, 4); rowsN++) {
          const perRow = Math.ceil(n / rowsN);
          const w = Math.min(mob ? 170 : 300, (availW - gap * (perRow - 1)) / perRow, ((availH - (name + gap) * rowsN) / rowsN) * .75);
          if (w > best.w) best = { w, perRow, rowsN };
        }
        const { w, perRow, rowsN } = best, h = w / .75, th = rowsN * (h + name) + (rowsN - 1) * gap;
        ins.forEach((l, i) => {
          const r = Math.floor(i / perRow), inRow = Math.min(perRow, n - r * perRow), c = i % perRow;
          const tw = inRow * w + (inRow - 1) * gap;
          pos[l.slug] = { x: (W - tw) / 2 + c * (w + gap), y: top + Math.max(0, (availH - th) / 2) + r * (h + name + gap), w, cls: 'match' };
        });
      }
    }
    items.forEach((el) => {
      const p = pos[el.dataset.slug];
      el.style.transform = `translate(${p.x}px, ${p.y}px)`;
      el.style.width = p.w + 'px';
      el.classList.toggle('match', p.cls === 'match');
      el.classList.toggle('out', p.cls === 'out');
      el.tabIndex = p.cls === 'out' ? -1 : 0;
    });
  }

  function renderCard() {
    const q = QUESTIONS[step], v = ans[q.id];
    $('[data-q]').textContent = q.q;
    const tip = $('[data-tip]'); tip.dataset.tip = q.tip; tip.setAttribute('aria-label', q.tip);
    $('[data-prev]').disabled = step === 0;
    $('[data-next]').setAttribute('aria-label', step === QUESTIONS.length - 1 ? 'Voir le résultat' : 'Question suivante');
    $$('[data-dots] i').forEach((d, i) => d.classList.toggle('on', i <= step));
    const body = $('[data-body]');
    if (q.type === 'opts') {
      body.innerHTML = `<div class="f-opts" role="group" aria-label="${esc(q.q)}">${q.opts.map(([k, t]) => `<button type="button" class="f-opt" data-v="${k}" aria-pressed="${v === k}">${t}</button>`).join('')}</div>`;
      $$('[data-v]', body).forEach((b) => b.addEventListener('click', () => {
        ans[q.id] = ans[q.id] === b.dataset.v ? null : b.dataset.v;
        $$('[data-v]', body).forEach((x) => x.setAttribute('aria-pressed', ans[q.id] === x.dataset.v));
        update();
        if (ans[q.id] != null) { clearTimeout(renderCard.t); renderCard.t = setTimeout(() => go(1), 650); }
      }));
    } else {
      const cur = v ?? q.def;
      body.innerHTML = `<div class="f-val mono">${q.label(cur)}</div><div class="f-range mono muted"><span>${q.ends[0]}</span><input type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${cur}" aria-label="${esc(q.q)}"><span>${q.ends[1]}</span></div>`;
      const inp = $('input', body);
      inp.addEventListener('input', () => { ans[q.id] = +inp.value; $('.f-val', body).textContent = q.label(+inp.value); update(); });
    }
  }

  function update() {
    const { set, exact } = matches();
    const n = set ? set.size : LAMPS.length;
    $('[data-count]').innerHTML = `<b>${n}</b> lampe${n > 1 ? 's' : ''}`;
    const res = $('[data-result]');
    if (set && set.size < LAMPS.length) {
      res.textContent = exact ? `${n} lampe${n > 1 ? 's' : ''} pour vous — cliquez pour voir la fiche` : `Aucune ne coche tout — voici les ${n} plus proches`;
      res.classList.add('show');
    } else res.classList.remove('show');
    $('[data-reset]').hidden = !Object.values(ans).some((x) => x != null);
    layout();
  }

  function go(d) {
    const next = step + d;
    if (next < 0) return;
    if (next >= QUESTIONS.length) { $('[data-card]').classList.remove('show'); layoutEnd(); return; }
    step = next; cardOpen = true; $('[data-card]').classList.add('show'); renderCard(); update();
  }
  // Fin : la carte se range, la sélection prend toute la hauteur.
  function layoutEnd() { cardOpen = false; layout(); $('[data-result]').classList.add('show'); $('[data-reset]').hidden = false; }

  $('[data-start]').addEventListener('click', () => { $('[data-welcome]').classList.add('gone'); go(1); });
  $('[data-prev]').addEventListener('click', () => go(-1));
  $('[data-next]').addEventListener('click', () => go(1));
  $('[data-reset]').addEventListener('click', () => { QUESTIONS.forEach((q) => delete ans[q.id]); step = -1; go(1); $('[data-reset]').hidden = true; });
  const onR = () => { if (document.contains(field)) layout(); else removeEventListener('resize', onR); };
  addEventListener('resize', onR);
  // entrée : les lampes partent du centre puis s'écartent
  items.forEach((el) => { el.style.transform = `translate(${field.clientWidth / 2 - 20}px, ${field.clientHeight / 2 - 26}px)`; el.style.width = '40px'; el.style.opacity = '0'; });
  void field.offsetWidth;
  setTimeout(() => { items.forEach((el, i) => { el.style.opacity = ''; el.style.transitionDelay = i * 25 + 'ms'; }); layout(); setTimeout(() => items.forEach((el) => (el.style.transitionDelay = '')), 1400); }, 60);
}

/* ================= Routeur ================= */
function route() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  document.body.classList.remove('finder-mode');
  peek?.classList.remove('show');
  closeMenu();
  if (!parts.length) viewHome();
  else if (parts[0] === 'trouver') viewFinder();
  else if (parts[0] === 'catalogue') viewCatalogue(q);
  else if (parts[0] === 'lampe') viewProduct(parts[1]);
  else if (parts[0] === 'panier') viewCart();
  else if (parts[0] === 'ateliers') viewAteliers();
  else viewNotFound();
  const titles = { trouver: 'Trouver', catalogue: 'Catalogue', panier: 'Panier', ateliers: 'Ateliers' };
  document.title = parts[0] === 'lampe' && bySlug[parts[1]] ? `${bySlug[parts[1]].name} — LAMP` : titles[parts[0]] ? `${titles[parts[0]]} — LAMP` : 'LAMP — Lampes d’auteur';
  scrollTo({ top: 0, behavior: 'instant' });
  main.focus({ preventScroll: true });
}
addEventListener('hashchange', route);
route();
