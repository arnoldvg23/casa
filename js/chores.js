import { normalize } from './products.js';
import { compressPhoto } from './gifts.js';
import { ICONS, escapeHtml } from './ui.js';

// Tasques de casa: cadascú apunta les que ha fet i suma punts segons l'esforç.
// Tothom veu les de tothom, però només qui ha apuntat una tasca la pot canviar
// o esborrar (ho controlen les regles de Firestore amb el camp uid).
export const CATALOG = [
  { name: 'Treure el rentaplats', emoji: '🍽️', points: 2, tags: 'buidar plats desar vaixella' },
  { name: 'Posar el rentaplats', emoji: '🍽️', points: 2, tags: 'carregar plats engegar' },
  // Aquesta es compta: cada paella o olla fregada és un punt.
  { name: 'Rentar paelles', emoji: '🥘', points: 1, perUnit: true, tags: 'paella olla olles cassola cassoles fregar plats a ma pica' },
  { name: 'Parar taula', emoji: '🍴', points: 1, tags: 'posar taula' },
  { name: 'Desparar taula', emoji: '🍴', points: 1, tags: 'recollir taula' },
  { name: 'Cuinar', emoji: '🍳', points: 5, tags: 'dinar sopar menjar fer el dinar fer el sopar' },
  { name: 'Netejar la cuina', emoji: '🧼', points: 5, tags: 'marbre taulell cuina' },
  { name: 'Netejar la vitro', emoji: '🔥', points: 2, tags: 'vitroceramica fogons placa' },
  { name: 'Netejar el forn', emoji: '🔥', points: 6, tags: 'forn microones' },
  { name: 'Netejar la nevera', emoji: '🧊', points: 5, tags: 'frigorific nevera' },
  { name: 'Treure les escombraries', emoji: '🗑️', points: 1, tags: 'brossa fems basura' },
  { name: 'Baixar el reciclatge', emoji: '♻️', points: 2, tags: 'vidre paper envasos cartro' },
  { name: 'Fer la compra', emoji: '🛒', points: 4, tags: 'super supermercat comprar' },
  { name: 'Desar la compra', emoji: '🛍️', points: 1, tags: 'guardar compra' },
  { name: 'Posar una rentadora', emoji: '🧺', points: 2, tags: 'rentadora roba bruta' },
  { name: 'Estendre la roba', emoji: '👕', points: 3, tags: 'estendre rentadora roba' },
  { name: 'Recollir la roba estesa', emoji: '👕', points: 2, tags: 'despenjar roba' },
  { name: 'Posar la secadora', emoji: '🌀', points: 2, tags: 'assecadora roba' },
  { name: 'Plegar la roba', emoji: '👚', points: 3, tags: 'doblegar roba' },
  { name: 'Desar la roba', emoji: '🗄️', points: 2, tags: 'guardar armari roba' },
  { name: 'Planxar', emoji: '👔', points: 5, tags: 'planxa roba camises' },
  { name: 'Escombrar', emoji: '🧹', points: 3, tags: 'escombra terra' },
  { name: 'Fregar el terra', emoji: '🪣', points: 4, tags: 'fregona terra' },
  { name: "Passar l'aspiradora", emoji: '🌪️', points: 4, tags: 'aspirar aspiradora' },
  { name: 'Netejar el bany', emoji: '🚽', points: 6, tags: 'lavabo vater dutxa banyera' },
  { name: 'Treure la pols', emoji: '🪶', points: 3, tags: 'pols mobles' },
  { name: 'Netejar els vidres', emoji: '🪟', points: 5, tags: 'finestres vidres miralls' },
  { name: 'Canviar els llençols', emoji: '🛏️', points: 3, tags: 'llencols llit' },
  { name: 'Fer el llit', emoji: '🛏️', points: 1, tags: 'llit' },
  { name: "Endreçar l'habitació", emoji: '🧸', points: 2, tags: 'ordenar habitacio' },
  { name: 'Endreçar el menjador', emoji: '🛋️', points: 2, tags: 'ordenar sala menjador' },
  { name: 'Regar les plantes', emoji: '🪴', points: 1, tags: 'plantes regar' },
  { name: 'Treure el gos', emoji: '🐕', points: 2, tags: 'passejar gos' },
  { name: 'Netejar la terrassa', emoji: '🌿', points: 4, tags: 'balco terrassa' },
];
const CUSTOM_EMOJI = '✨';
const POINT_CHOICES = [1, 2, 3, 5, 8];
const PERIODS = [
  { id: 'week', label: 'Setmana' },
  { id: 'month', label: 'Mes' },
  { id: 'all', label: 'Sempre' },
];
const PERIOD_KEY = 'casa.tasques.periode';

const pad = (n) => String(n).padStart(2, '0');
const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayIso = () => isoOf(new Date());
const dateOf = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};

// Primer dia de cada període (la setmana comença el dilluns).
function periodStart(period) {
  const now = new Date();
  if (period === 'week') return isoOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)));
  if (period === 'month') return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-01`;
  return '';
}

function dayTitle(iso) {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (iso === isoOf(today)) return 'Avui';
  if (iso === isoOf(yesterday)) return 'Ahir';
  const text = dateOf(iso).toLocaleDateString('ca-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const pts = (n) => `${n} ${n === 1 ? 'punt' : 'punts'}`;
const safePhoto = (photo) => (typeof photo === 'string' && photo.startsWith('data:image/') ? photo : '');
const MAX_POINTS = 20;
const validPoints = (n) => Number.isInteger(n) && n >= 1 && n <= MAX_POINTS;
const catalogTask = (name) => CATALOG.find((t) => t.name === name);
const isCounted = (chore) => Boolean(catalogTask(chore.name)?.perUnit);
const countText = (n) => `${n} ${n === 1 ? 'paella o olla' : 'paelles o olles'}`;

// Cerca per nom i per paraules relacionades, sense accents ni majúscules.
export function searchCatalog(query) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return CATALOG;
  return CATALOG.filter((task) => {
    const text = normalize(`${task.name} ${task.tags}`);
    return words.every((word) => text.includes(word));
  });
}

export function mountChores(root, { store, profile, toast }) {
  const myUid = store.uid;
  let chores = [];
  let members = [];
  const savedPeriod = localStorage.getItem(PERIOD_KEY);
  let period = PERIODS.some((p) => p.id === savedPeriod) ? savedPeriod : 'week';
  let who = 'all';
  // El que s'està apuntant o editant al full.
  let draft = null;
  let draftThumb = '';
  let draftFull; // undefined: la foto no canvia; '': s'ha tret; text: foto gran nova
  let draftCount = 1; // només per a les tasques que es compten (paelles)
  let viewingId = null;

  root.innerHTML = `
    <section class="chore-hero" id="t-hero" aria-label="Punts de la família"></section>
    <div class="composer-wrap">
      <form class="composer" id="t-composer" autocomplete="off">
        <input id="t-entry" type="text" aria-label="Cerca una tasca que has fet" placeholder="Què has fet? Ex: rentaplats, roba..."
          autocomplete="off" autocapitalize="sentences" enterkeyhint="search" maxlength="80">
        <button class="add-btn" type="submit" aria-label="Apunta la tasca">${ICONS.plus}</button>
        <div class="suggest-list" id="t-suggest" hidden></div>
      </form>
    </div>
    <div class="chips" id="t-who" role="group" aria-label="De qui"></div>
    <div id="t-feed"></div>
    <dialog class="sheet" id="t-sheet">
      <form class="sheet-body" method="dialog" id="t-form">
        <div class="sheet-head">
          <span class="item-icon" id="t-sheet-icon"></span>
          <div>
            <h2 id="t-sheet-title"></h2>
            <span class="chore-points-label" id="t-sheet-points"></span>
          </div>
        </div>
        <label class="field" id="t-name-field"><span>Nom de la tasca</span><input name="name" maxlength="80" autocomplete="off" autocapitalize="sentences"></label>
        <div class="field chore-counter" id="t-counter">
          <span>Quantes paelles o olles has fregat? Cada una és un punt</span>
          <div class="chore-counter-row">
            <button class="round-btn" type="button" id="t-count-minus" aria-label="Una menys">−</button>
            <output id="t-count" aria-live="polite">1</output>
            <button class="round-btn" type="button" id="t-count-plus" aria-label="Una més">${ICONS.plus}</button>
          </div>
        </div>
        <fieldset class="segmented chore-points" id="t-points-picker">
          <legend>Quants punts val? Més esforç, més punts</legend>
          ${POINT_CHOICES.map((n) => `<label><input type="radio" name="points" value="${n}"><span>${n}</span></label>`).join('')}
        </fieldset>
        <label class="field"><span>Quan l'has fet</span><input name="day" type="date" required></label>
        <div class="photo-field">
          <div class="photo-preview" id="t-photo-preview"></div>
          <div class="photo-actions">
            <label class="btn secondary file-btn">
              <input type="file" accept="image/*" id="t-photo-input">
              <span id="t-photo-label">Afegeix una foto</span>
            </label>
            <button class="btn danger" type="button" id="t-photo-remove">Treu la foto</button>
          </div>
        </div>
        <p class="error" id="t-error" role="alert" hidden></p>
        <button class="btn" type="submit" id="t-save">Apunta-la</button>
        <button class="btn danger" type="button" id="t-delete">Esborra la tasca</button>
      </form>
    </dialog>
    <dialog class="sheet" id="t-viewer">
      <div class="sheet-body" id="t-viewer-body"></div>
    </dialog>`;

  const hero = root.querySelector('#t-hero');
  const entry = root.querySelector('#t-entry');
  const suggest = root.querySelector('#t-suggest');
  const whoChips = root.querySelector('#t-who');
  const feed = root.querySelector('#t-feed');
  const sheet = root.querySelector('#t-sheet');
  const form = root.querySelector('#t-form');
  const error = root.querySelector('#t-error');
  const photoPreview = root.querySelector('#t-photo-preview');
  const photoInput = root.querySelector('#t-photo-input');
  const photoLabel = root.querySelector('#t-photo-label');
  const photoRemove = root.querySelector('#t-photo-remove');
  const viewer = root.querySelector('#t-viewer');
  const viewerBody = root.querySelector('#t-viewer-body');

  const findChore = (id) => chores.find((c) => c.id === id);

  // Tots els membres de la llar (també els que encara no han fet res) i qualsevol que tingui tasques.
  function people() {
    const list = new Map();
    members.forEach((m) => list.set(m.id, m.name));
    chores.forEach((c) => { if (!list.has(c.uid)) list.set(c.uid, c.addedBy ?? 'Algú'); });
    list.set(myUid, profile.name);
    return list;
  }

  const inPeriod = () => {
    const start = periodStart(period);
    return chores.filter((c) => c.day >= start);
  };

  function renderHero(names, list) {
    const totals = new Map([...names.keys()].map((uid) => [uid, { points: 0, count: 0 }]));
    list.forEach((c) => {
      const t = totals.get(c.uid);
      t.points += c.points;
      t.count += 1;
    });
    const ranking = [...totals].sort(([ua, a], [ub, b]) => b.points - a.points
      || (ua === myUid ? -1 : ub === myUid ? 1 : names.get(ua).localeCompare(names.get(ub), 'ca')));
    const best = Math.max(1, ...ranking.map(([, t]) => t.points));
    const mine = totals.get(myUid);
    const medal = ['🥇', '🥈', '🥉'];
    hero.innerHTML = `
      <div class="chore-hero-top">
        <div class="chore-mine">
          <span>Els teus punts</span>
          <strong>${mine.points}</strong>
          <small>${mine.count === 1 ? '1 tasca' : `${mine.count} tasques`}</small>
        </div>
        <div class="chore-period" role="group" aria-label="Període">
          ${PERIODS.map((p) => `<button type="button" data-period="${p.id}" aria-pressed="${p.id === period}">${p.label}</button>`).join('')}
        </div>
      </div>
      <ol class="chore-ranking">
        ${ranking.map(([uid, t], i) => `
          <li class="${uid === myUid ? 'me' : ''}">
            <span class="chore-rank">${t.points && i < 3 ? medal[i] : i + 1}</span>
            <span class="chore-who">${uid === myUid ? 'Tu' : escapeHtml(names.get(uid))}</span>
            <span class="chore-bar"><i style="width:${Math.round((t.points / best) * 100)}%"></i></span>
            <b>${t.points}</b>
          </li>`).join('')}
      </ol>`;
  }

  function choreIcon(chore) {
    const thumb = safePhoto(chore.thumb);
    return thumb
      ? `<span class="item-icon gift-thumb"><img src="${escapeHtml(thumb)}" alt="" loading="lazy"></span>`
      : `<span class="item-icon">${escapeHtml(chore.emoji || CUSTOM_EMOJI)}</span>`;
  }

  function renderFeed(names, list) {
    const shown = list.filter((c) => who === 'all' || c.uid === who)
      .sort((a, b) => b.day.localeCompare(a.day) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
    if (!shown.length) {
      const text = chores.length
        ? 'Cap tasca apuntada en aquest període.'
        : 'Encara no hi ha cap tasca apuntada. Cerca a dalt la que has fet i suma punts.';
      feed.innerHTML = `<p class="gift-empty chore-empty">${text}</p>`;
      return;
    }
    const days = new Map();
    shown.forEach((c) => {
      if (!days.has(c.day)) days.set(c.day, []);
      days.get(c.day).push(c);
    });
    feed.innerHTML = [...days].map(([day, items]) => `
      <section class="group">
        <h2 class="group-title">${escapeHtml(dayTitle(day))}<span class="count">${items.reduce((s, c) => s + c.points, 0)} pts</span></h2>
        <ul class="list">
          ${items.map((c) => {
            const own = c.uid === myUid;
            const name = own ? 'Tu' : names.get(c.uid) ?? c.addedBy ?? 'Algú';
            return `
              <li class="item" data-id="${escapeHtml(c.id)}">
                <button class="item-body" type="button" aria-label="${own ? 'Edita' : 'Mira'} ${escapeHtml(c.name)}">
                  ${choreIcon(c)}
                  <span class="item-text">
                    <span class="item-name">${escapeHtml(c.name)}</span>
                    <span class="item-meta"><b>${escapeHtml(name)}</b>${isCounted(c) ? ` · ${countText(c.points)}` : ''}${safePhoto(c.thumb) ? ' · amb foto' : ''}</span>
                  </span>
                </button>
                <span class="chore-pts">+${c.points}</span>
              </li>`;
          }).join('')}
        </ul>
      </section>`).join('');
  }

  function render() {
    const names = people();
    const list = inPeriod();
    renderHero(names, list);
    if (who !== 'all' && !names.has(who)) who = 'all';
    const chips = [['all', 'Tothom'], [myUid, 'Les meves'],
      ...[...names].filter(([uid]) => uid !== myUid).sort(([, a], [, b]) => a.localeCompare(b, 'ca'))];
    whoChips.innerHTML = chips.map(([uid, name]) => `
      <button class="chip${who === uid ? ' active' : ''}" type="button" data-who="${escapeHtml(uid)}">${escapeHtml(name)}</button>`).join('');
    renderFeed(names, list);
  }

  // Cercador: el catàleg filtrat i, si no hi és, l'opció d'apuntar-ne una altra.
  function renderSuggest() {
    const query = entry.value.replace(/\s+/g, ' ').trim();
    const matches = searchCatalog(query);
    const exact = matches.some((t) => normalize(t.name) === normalize(query));
    const rows = matches.map((t) => `
      <button class="suggest-row" type="button" data-name="${escapeHtml(t.name)}">
        <span class="item-icon">${t.emoji}</span>
        <span class="item-text"><span class="item-name">${escapeHtml(t.name)}</span></span>
        <span class="chore-pts">${t.perUnit ? '1 punt cada una' : pts(t.points)}</span>
      </button>`);
    if (query && !exact) {
      rows.push(`
        <button class="suggest-row" type="button" data-custom="1">
          <span class="item-icon">${CUSTOM_EMOJI}</span>
          <span class="item-text"><span class="item-name">Una altra: «${escapeHtml(query)}»</span>
          <span class="item-meta">Tria tu quants punts val</span></span>
        </button>`);
    }
    suggest.innerHTML = rows.join('');
    suggest.scrollTop = 0;
    suggest.hidden = !rows.length;
  }

  function showCount() {
    root.querySelector('#t-count').textContent = draftCount;
    root.querySelector('#t-count-minus').disabled = draftCount <= 1;
    root.querySelector('#t-count-plus').disabled = draftCount >= MAX_POINTS;
    root.querySelector('#t-sheet-points').textContent = `+${pts(draftCount)}`;
  }

  function showPhoto() {
    photoPreview.innerHTML = draftThumb ? `<img src="${escapeHtml(draftThumb)}" alt="Foto de la tasca">` : '<span>📷</span>';
    photoLabel.textContent = draftThumb ? 'Canvia la foto' : 'Afegeix una foto';
    photoRemove.hidden = !draftThumb;
  }

  // `chore`: una tasca ja apuntada (editar) o una del catàleg / nova (apuntar).
  function openSheet(chore, { editing = false, custom = false } = {}) {
    draft = { ...chore, editing, custom };
    draftThumb = editing ? safePhoto(chore.thumb) : '';
    draftFull = undefined;
    root.querySelector('#t-sheet-icon').textContent = chore.emoji || CUSTOM_EMOJI;
    root.querySelector('#t-sheet-title').textContent = custom && !editing ? 'Una altra tasca' : chore.name;
    root.querySelector('#t-sheet-points').textContent = custom ? '' : `+${pts(chore.points)}`;
    const counted = isCounted(chore);
    draft.counted = counted;
    root.querySelector('#t-counter').hidden = !counted;
    root.querySelector('#t-name-field').hidden = !custom;
    root.querySelector('#t-points-picker').hidden = !custom;
    form.elements.name.value = chore.name;
    const choice = POINT_CHOICES.includes(chore.points) ? chore.points : 2;
    form.querySelector(`input[name="points"][value="${choice}"]`).checked = true;
    form.elements.day.value = chore.day ?? todayIso();
    form.elements.day.max = todayIso();
    root.querySelector('#t-save').textContent = editing ? 'Desa' : 'Apunta-la';
    root.querySelector('#t-delete').hidden = !editing;
    error.hidden = true;
    draftCount = counted && editing ? chore.points : 1;
    if (counted) showCount();
    showPhoto();
    sheet.showModal();
  }

  function closeSuggest() {
    entry.value = '';
    suggest.hidden = true;
    entry.blur();
  }

  function openFromCatalog(name) {
    const task = CATALOG.find((t) => t.name === name);
    if (!task) return;
    closeSuggest();
    openSheet({ name: task.name, emoji: task.emoji, points: task.points });
  }

  function openCustom() {
    const raw = entry.value.replace(/\s+/g, ' ').trim();
    if (!raw) return;
    closeSuggest();
    openSheet({ name: raw.charAt(0).toUpperCase() + raw.slice(1), emoji: CUSTOM_EMOJI, points: 2 }, { custom: true });
  }

  function openViewer(chore) {
    const names = people();
    const thumb = safePhoto(chore.thumb);
    viewingId = chore.id;
    if (thumb) {
      store.loadPhoto(chore.id).then((full) => {
        const img = viewerBody.querySelector('.gift-photo');
        if (img && viewingId === chore.id && safePhoto(full)) img.src = full;
      });
    }
    viewerBody.innerHTML = `
      ${thumb ? `<img class="gift-photo" src="${escapeHtml(thumb)}" alt="Foto de ${escapeHtml(chore.name)}">` : ''}
      <h2>${escapeHtml(chore.emoji || CUSTOM_EMOJI)} ${escapeHtml(chore.name)}</h2>
      <p>Ho ha fet ${escapeHtml(names.get(chore.uid) ?? chore.addedBy ?? 'algú')} · ${escapeHtml(dayTitle(chore.day).toLowerCase())}${isCounted(chore) ? ` · ${countText(chore.points)}` : ''} · +${pts(chore.points)}</p>
      <button class="btn secondary" type="button" id="t-viewer-close">Tanca</button>`;
    viewer.showModal();
  }

  hero.addEventListener('click', (event) => {
    const button = event.target.closest('[data-period]');
    if (!button) return;
    period = button.dataset.period;
    try { localStorage.setItem(PERIOD_KEY, period); } catch { /* no es recorda */ }
    render();
  });

  whoChips.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-who]');
    if (!chip) return;
    who = chip.dataset.who;
    render();
  });

  entry.addEventListener('focus', renderSuggest);
  entry.addEventListener('input', renderSuggest);
  entry.addEventListener('blur', () => setTimeout(() => {
    if (document.activeElement !== entry) suggest.hidden = true;
  }, 150));
  suggest.addEventListener('mousedown', (event) => event.preventDefault());
  suggest.addEventListener('click', (event) => {
    const row = event.target.closest('.suggest-row');
    if (!row) return;
    if (row.dataset.custom) openCustom();
    else openFromCatalog(row.dataset.name);
  });
  root.querySelector('#t-composer').addEventListener('submit', (event) => {
    event.preventDefault();
    const query = entry.value.trim();
    if (!query) {
      entry.focus();
      renderSuggest();
      return;
    }
    const matches = searchCatalog(query);
    const exact = matches.find((t) => normalize(t.name) === normalize(query));
    if (exact || matches.length === 1) openFromCatalog((exact ?? matches[0]).name);
    else openCustom();
  });

  feed.addEventListener('click', (event) => {
    if (!event.target.closest('.item-body')) return;
    const chore = findChore(event.target.closest('.item')?.dataset.id);
    if (!chore) return;
    if (chore.uid === myUid) openSheet(chore, { editing: true, custom: !catalogTask(chore.name) });
    else openViewer(chore);
  });

  photoInput.addEventListener('change', async () => {
    const file = photoInput.files[0];
    photoInput.value = '';
    if (!file) return;
    photoLabel.textContent = 'Preparant la foto...';
    try {
      ({ thumb: draftThumb, full: draftFull } = await compressPhoto(file));
    } catch (problem) {
      console.error(problem);
      toast("No s'ha pogut fer servir aquesta foto");
    }
    showPhoto();
  });

  root.querySelector('#t-count-minus').addEventListener('click', () => {
    draftCount = Math.max(1, draftCount - 1);
    showCount();
  });
  root.querySelector('#t-count-plus').addEventListener('click', () => {
    draftCount = Math.min(MAX_POINTS, draftCount + 1);
    showCount();
  });

  photoRemove.addEventListener('click', () => {
    draftThumb = '';
    draftFull = '';
    showPhoto();
  });

  form.addEventListener('submit', (event) => {
    if (!draft) return;
    const name = (draft.custom ? form.elements.name.value : draft.name).replace(/\s+/g, ' ').trim();
    let { points } = draft;
    if (draft.custom) points = Number(form.querySelector('input[name="points"]:checked')?.value);
    if (draft.counted) points = draftCount;
    const day = form.elements.day.value;
    if (!name || !validPoints(points) || !/^\d{4}-\d{2}-\d{2}$/.test(day) || day > todayIso()) {
      event.preventDefault();
      error.textContent = name ? 'Tria el dia que l\'has fet (avui o abans).' : 'Escriu el nom de la tasca.';
      error.hidden = false;
      return;
    }
    const data = { name, points, day, emoji: draft.emoji || CUSTOM_EMOJI };
    if (draft.editing) {
      store.update(draft.id, draftFull === undefined ? data : { ...data, thumb: draftThumb }, draftFull);
      return;
    }
    store.add({ ...data, thumb: draftThumb, addedBy: profile.name, createdAt: Date.now() }, draftFull || '');
    toast(`+${pts(points)} per a tu 💪`);
    // Que es vegi la tasca nova encara que hi hagi el filtre d'una altra persona.
    if (who !== 'all' && who !== myUid) who = 'all';
  });

  root.querySelector('#t-delete').addEventListener('click', async () => {
    const chore = draft?.editing ? findChore(draft.id) : null;
    sheet.close();
    if (!chore) return;
    const undo = await store.remove(chore);
    toast(`${chore.name}: esborrada`, { label: 'Desfés', run: undo });
  });

  [sheet, viewer].forEach((dialog) => dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.id === 't-viewer-close') dialog.close();
  }));
  viewer.addEventListener('close', () => { viewingId = null; });

  const unsubscribe = store.subscribe((state) => {
    chores = state.chores.filter((c) => typeof c.name === 'string' && validPoints(c.points)
      && typeof c.day === 'string' && typeof c.uid === 'string');
    members = state.members;
    render();
  });
  return {
    destroy: unsubscribe,
    // El nom nou surt al rànquing i, a través de members, als altres mòbils.
    rename: render,
  };
}
