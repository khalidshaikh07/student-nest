// ─── Student Housing & Tiffin Finder – Main JS ───────────────────────────

/* ── Helpers ─────────────────────────────────────────────────────────────── */
const $ = id => document.getElementById(id);
const qs = sel => document.querySelector(sel);
const qsAll = sel => document.querySelectorAll(sel);

function stars(rating) {
  const full = Math.round(rating);
  return '★'.repeat(full) + '☆'.repeat(5 - full);
}

function formatPrice(cat, price) {
  return cat === 'housing'
    ? `₹${Number(price).toLocaleString()}<span>/mo</span>`
    : `₹${Number(price).toLocaleString()}<span>/mo</span>`;
}

function cardHTML(item, delay = 0) {
  const isHousing = item.category === 'housing';
  const badgeClass = isHousing ? 'badge-housing' : 'badge-tiffin';
  const badgeIcon  = isHousing ? '🏠' : '🍱';
  const badgeLabel = isHousing ? 'Housing' : 'Tiffin';
  const mapsBtn    = item.maps_link
    ? `<a class="btn-maps" href="${item.maps_link}" target="_blank">📍 View Map</a>`
    : '';
  const tags = [];
  if (item.room_type && item.room_type !== 'n/a') tags.push(item.room_type);
  if (item.food_type && item.food_type !== 'n/a') tags.push(item.food_type);
  if (item.university) tags.push(item.university.split(' ').slice(0,3).join(' '));

  return `
    <div class="listing-card" style="animation-delay:${delay}ms">
      <span class="card-badge ${badgeClass}">${badgeIcon} ${badgeLabel}</span>
      <div class="card-name">${escHtml(item.name)}</div>
      <div class="card-location">📍 ${escHtml(item.area)}, ${escHtml(item.city)}</div>
      <div class="card-meta">
        ${tags.map(t => `<span class="meta-tag">${escHtml(t)}</span>`).join('')}
      </div>
      ${item.description ? `<p style="font-size:.83rem;color:var(--muted);margin-bottom:.75rem">${escHtml(item.description)}</p>` : ''}
      <div class="card-contact">📞 ${escHtml(item.contact)} ${mapsBtn}</div>
      <div class="card-footer">
        <div class="card-price">${formatPrice(item.category, item.price)}</div>
        <div class="card-rating"><span class="star">${stars(item.rating)}</span> ${Number(item.rating).toFixed(1)}</div>
      </div>
    </div>`;
}

function escHtml(str) {
  return String(str || '')
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;');
}

/* ── Index Page ──────────────────────────────────────────────────────────── */
function initIndexPage() {
  // Tab toggle: housing / tiffin
  const tabs = qsAll('.tab-btn');
  tabs.forEach(btn => {
    btn.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      btn.classList.add('active');
      const cat = btn.dataset.cat;
      const roomRow  = $('row-room');
      const foodRow  = $('row-food');
      if (roomRow) roomRow.style.display = cat === 'housing' ? '' : 'none';
      if (foodRow) foodRow.style.display = cat === 'tiffin'  ? '' : 'none';
      $('hidden-category').value = cat;
    });
  });

  // Load featured listings via AJAX
  loadFeatured();

  // Sort buttons
  qsAll('.sort-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      qsAll('.sort-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      loadFeatured(btn.dataset.sort);
    });
  });

  // Check for "added=1" param (redirect after form submit)
  if (location.search.includes('added=1')) {
    showToast('✅ Listing added successfully!');
    history.replaceState({}, '', '/');
  }
}

async function loadFeatured(sortBy = 'rating') {
  const grid   = $('featured-grid');
  const loader = $('loader');
  if (!grid) return;

  loader.style.display = 'flex';
  grid.innerHTML = '';

  try {
    const res  = await fetch(`/get-listings`);
    let data = await res.json();

    if (sortBy === 'price') {
      data.sort((a, b) => a.price - b.price);
    } else {
      data.sort((a, b) => b.rating - a.rating);
    }

    loader.style.display = 'none';
    if (!data.length) {
      grid.innerHTML = emptyState('No listings found.');
      return;
    }
    grid.innerHTML = data.slice(0, 9).map((item, i) => cardHTML(item, i * 60)).join('');
  } catch (e) {
    loader.style.display = 'none';
    grid.innerHTML = emptyState('Could not load listings.');
  }
}

/* ── Search (AJAX from index) ────────────────────────────────────────────── */
async function ajaxSearch(e) {
  e.preventDefault();
  const form   = e.target;
  const params = new URLSearchParams(new FormData(form));
  const grid   = $('featured-grid');
  const loader = $('loader');

  loader.style.display = 'flex';
  grid.innerHTML = '';
  window.scrollTo({ top: grid.offsetTop - 80, behavior: 'smooth' });

  try {
    const res  = await fetch(`/search?${params}`, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' }
    });
    const data = await res.json();
    loader.style.display = 'none';

    const header = $('results-dynamic-header');
    if (header) header.textContent = `${data.length} result${data.length !== 1 ? 's' : ''} found`;

    grid.innerHTML = data.length
      ? data.map((item, i) => cardHTML(item, i * 60)).join('')
      : emptyState('No listings match your search. Try different filters.');
  } catch (err) {
    loader.style.display = 'none';
    grid.innerHTML = emptyState('Search failed. Please try again.');
  }
}

function emptyState(msg) {
  return `<div class="empty-state" style="grid-column:1/-1">
    <div class="big-icon">🔍</div>
    <h3>Nothing here yet</h3>
    <p>${msg}</p>
  </div>`;
}

/* ── Add Listing Page ────────────────────────────────────────────────────── */
function initAddPage() {
  const catBtns = qsAll('.cat-btn');
  const catInput = $('category-input');
  const housingFields = $('housing-fields');
  const tiffinFields  = $('tiffin-fields');

  catBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      catBtns.forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      const cat = btn.dataset.cat;
      catInput.value = cat;
      if (housingFields) housingFields.style.display = cat === 'housing' ? '' : 'none';
      if (tiffinFields)  tiffinFields.style.display  = cat === 'tiffin'  ? '' : 'none';
    });
  });
}

/* ── Toast ───────────────────────────────────────────────────────────────── */
function showToast(msg) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = msg;
  document.body.appendChild(t);
  requestAnimationFrame(() => t.classList.add('show'));
  setTimeout(() => {
    t.classList.remove('show');
    setTimeout(() => t.remove(), 400);
  }, 3000);
}

/* ── Boot ────────────────────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const page = document.body.dataset.page;
  if (page === 'index') initIndexPage();
  if (page === 'add')   initAddPage();

  // Search form (both index and results page)
  const searchForm = $('search-form');
  if (searchForm && page === 'index') {
    searchForm.addEventListener('submit', ajaxSearch);
  }
});
