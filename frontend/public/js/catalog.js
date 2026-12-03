import {
  api, CATEGORIES, categoryName, el, clear, debounce, formatMoney, placeholderImage, safeImage,
  todayISO, toCount, toast, emptyState
} from './api.js';
import { addToCart, getEvent, saveEvent } from './rental.js';

function availabilityOf(item, hasDate) {
  const units = toCount(item.available) ?? toCount(item.stock);
  if (item.active === false || units === 0) return { level: 'agotado', text: 'Agotado' };
  if (units === null) return { level: 'disponible', text: 'Consulta disponibilidad' };
  const suffix = hasDate ? ' para tu fecha' : '';
  if (units <= 2) return { level: 'pocas', text: `Quedan ${units}${suffix}` };
  return { level: 'disponible', text: `${units} disponibles${suffix}` };
}

function initCatalog() {
  const grid = document.getElementById('catalogGrid');
  if (!grid) return;

  const chipsBox = document.getElementById('categoryChips');
  const searchInput = document.getElementById('searchInput');
  const dateInput = document.getElementById('eventDate');
  const statusBox = document.getElementById('catalogStatus');
  const clearBtn = document.getElementById('clearFilters');
  const heroForm = document.getElementById('heroDateForm');
  const heroDate = document.getElementById('heroDate');

  const state = { category: '', q: '', date: '' };
  let requestId = 0;

  const initialCategory = new URLSearchParams(window.location.search).get('categoria');
  if (CATEGORIES.some((c) => c.slug === initialCategory)) state.category = initialCategory;

  const today = todayISO();
  dateInput.min = today;
  heroDate.min = today;
  const savedDate = getEvent().date;
  if (savedDate && savedDate >= today) {
    state.date = savedDate;
    dateInput.value = savedDate;
    heroDate.value = savedDate;
  }

  function renderChips() {
    clear(chipsBox);
    [{ slug: '', name: 'Todas' }, ...CATEGORIES].forEach((c) => {
      chipsBox.append(
        el('button', {
          type: 'button', class: 'chip', text: c.name, 'aria-pressed': String(state.category === c.slug),
          onclick: () => { state.category = c.slug; renderChips(); load(); }
        })
      );
    });
  }

  function setDate(value) {
    if (value && value < today) {
      toast('Elige una fecha de hoy en adelante.', 'error');
      value = '';
    }
    state.date = value;
    dateInput.value = value;
    heroDate.value = value;
    saveEvent({ date: value });
  }

  function buildCard(item) {
    const avail = availabilityOf(item, Boolean(state.date));
    const soldOut = avail.level === 'agotado';
    const img = el('img', {
      alt: String(item.name ?? 'Ítem'), width: 400, height: 300, loading: 'lazy'
    });
    img.src = safeImage(item.image_url, item.category);
    img.addEventListener('error', () => { img.src = placeholderImage(item.category); }, { once: true });
    const addBtn = el('button', {
      type: 'button', class: 'btn btn-navy w-100', disabled: soldOut,
      text: soldOut ? 'No disponible' : 'Agregar al alquiler',
      onclick: () => {
        const result = addToCart(item);
        toast(result.ok ? `${item.name} se agregó a tu alquiler.` : result.message, result.ok ? 'success' : 'error');
      }
    });
    return el('div', { class: 'col-sm-6 col-lg-4 col-xl-3' },
      el('article', { class: 'item-card' },
        el('div', { class: 'item-media' }, img),
        el('div', { class: 'item-body' },
          el('p', { class: 'item-cat', text: categoryName(item.category) }),
          el('h3', { class: 'item-name', text: String(item.name ?? 'Ítem sin nombre') }),
          item.description ? el('p', { class: 'item-desc', text: String(item.description) }) : null,
          el('div', { class: 'item-foot' },
            el('p', { class: 'item-price' }, formatMoney(item.price), el('span', { class: 'item-unit', text: ' por unidad' })),
            el('p', { class: `item-avail avail-${avail.level}`, text: avail.text }),
            addBtn
          )
        )
      )
    );
  }

  function render(items) {
    clear(grid);
    const valid = items.filter((i) => i && typeof i === 'object' && i.id !== undefined && i.id !== null);
    if (!valid.length) {
      statusBox.textContent = 'Sin resultados.';
      grid.append(el('div', { class: 'col-12' },
        emptyState('No encontramos ítems con esos filtros', 'Prueba con otra categoría, otra palabra o una fecha distinta.',
          el('button', { type: 'button', class: 'btn btn-outline-navy', text: 'Quitar filtros', onclick: resetFilters })
        )
      ));
      return;
    }
    statusBox.textContent = `${valid.length} ${valid.length === 1 ? 'ítem encontrado' : 'ítems encontrados'}.`;
    valid.forEach((item) => grid.append(buildCard(item)));
  }

  function renderError(err) {
    clear(grid);
    statusBox.textContent = 'No se pudo cargar el catálogo.';
    grid.append(el('div', { class: 'col-12' },
      el('div', { class: 'empty-state', role: 'alert' },
        el('h3', { text: 'No pudimos cargar el catálogo' }),
        el('p', { text: err.message }),
        el('button', { type: 'button', class: 'btn btn-navy', text: 'Reintentar', onclick: load })
      )
    ));
  }

  async function load() {
    const id = ++requestId;
    statusBox.textContent = 'Cargando catálogo…';
    grid.setAttribute('aria-busy', 'true');
    clear(grid);
    for (let i = 0; i < 8; i += 1) {
      grid.append(el('div', { class: 'col-sm-6 col-lg-4 col-xl-3' }, el('div', { class: 'skeleton', 'aria-hidden': 'true' })));
    }
    try {
      const items = await api.listItems({ category: state.category, q: state.q, date: state.date });
      if (id === requestId) render(items);
    } catch (err) {
      if (id === requestId) renderError(err);
    } finally {
      if (id === requestId) grid.setAttribute('aria-busy', 'false');
    }
  }

  function resetFilters() {
    state.category = '';
    state.q = '';
    searchInput.value = '';
    setDate('');
    renderChips();
    load();
  }

  searchInput.addEventListener('input', debounce(() => {
    state.q = searchInput.value.trim().slice(0, 80);
    load();
  }, 350));
  dateInput.addEventListener('change', () => { setDate(dateInput.value); load(); });
  clearBtn.addEventListener('click', resetFilters);

  heroForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!heroDate.value) {
      heroDate.focus();
      return;
    }
    setDate(heroDate.value);
    load();
    document.getElementById('catalogo').scrollIntoView();
    searchInput.focus({ preventScroll: true });
  });

  document.querySelectorAll('[data-category]').forEach((link) => {
    link.addEventListener('click', () => {
      const slug = link.dataset.category;
      if (!CATEGORIES.some((c) => c.slug === slug)) return;
      state.category = slug;
      renderChips();
      load();
    });
  });

  renderChips();
  load();
}

initCatalog();
