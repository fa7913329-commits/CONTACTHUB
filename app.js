/* ------------------------------------------------------
   ContactHub – Smart Contact Manager
   Storage key & helpers
------------------------------------------------------ */
const STORAGE_KEY = 'contacthub.contacts.v1';
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => root.querySelectorAll(sel);
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

/* ------------------------------------------------------
   State
------------------------------------------------------ */
let contacts = [];
let editingId = null;

/* ------------------------------------------------------
   Elements
------------------------------------------------------ */
const listContainer = $('#listContainer');
const emptyState = $('#emptyState');
const favWidget = $('#favWidget');
const emerWidget = $('#emerWidget');

const statTotal = $('#statTotal');
const statFav   = $('#statFav');
const statEmer  = $('#statEmer');

const btnAddTop = $('#btnAddTop');
const btnAddEmpty = $('#btnAddEmpty');

const searchInput = $('#searchInput');

/* Modal + form */
const modalEl = $('#contactModal');
const modal = new bootstrap.Modal(modalEl);
const form = $('#contactForm');

const modalTitle = $('#modalTitle');
const avatarInput = $('#avatarInput');
const avatarPreview = $('#avatarPreview');

const fName = $('#fName');
const fPhone = $('#fPhone');
const fEmail = $('#fEmail');
const fAddress = $('#fAddress');
const fGroup = $('#fGroup');
const fNotes = $('#fNotes');
const fFav = $('#fFav');
const fEmer = $('#fEmer');

/* ------------------------------------------------------
   Init
------------------------------------------------------ */
init();

function init(){
  // Restore from storage
  contacts = load();
  render();

  // Add handlers
  btnAddTop.addEventListener('click', openAdd);
  btnAddEmpty.addEventListener('click', openAdd);

  form.addEventListener('submit', onSubmit);
  avatarInput.addEventListener('change', onAvatarChange);

  searchInput.addEventListener('input', () => renderList());

  // Keyboard shortcuts:
  //   A – open Add modal
  //   / – focus Search (like GitHub)
  document.addEventListener('keydown', (e)=>{
    if (e.key === '/' && !isTyping(e)) {
      e.preventDefault();
      searchInput.focus();
      searchInput.select();
    }
    if ((e.key === 'a' || e.key === 'A') && !isTyping(e)) {
      e.preventDefault();
      openAdd();
    }
  });
}

function isTyping(e){
  const t = e.target;
  return ['INPUT','TEXTAREA','SELECT'].includes(t.tagName) || t.isContentEditable;
}

/* ------------------------------------------------------
   Storage
------------------------------------------------------ */
function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  }catch{
    return [];
  }
}
function save(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
}

/* ------------------------------------------------------
   Rendering
------------------------------------------------------ */
function render(){
  renderStats();
  renderList();
  renderWidgets();
}

function renderStats(){
  const total = contacts.length;
  const fav = contacts.filter(c=>c.favorite).length;
  const emer = contacts.filter(c=>c.emergency).length;

  statTotal.textContent = total;
  statFav.textContent   = fav;
  statEmer.textContent  = emer;
}

function renderList(){
  // Remove old cards but keep empty state template element
  listContainer.querySelectorAll('.contact-card').forEach(n => n.remove());

  const q = searchInput.value.trim().toLowerCase();
  let items = [...contacts];

  // Sort: favorites first, then alphabetical
  items.sort((a,b)=>{
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  if (q){
    items = items.filter(c =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q)
    );
  }

  if (!items.length){
    emptyState.classList.remove('d-none');
  } else {
    emptyState.classList.add('d-none');
  }

  // Build cards
  items.forEach(c=>{
    const card = document.createElement('div');
    card.className = 'contact-card shadow-sm';
    card.innerHTML = `
      <div class="d-flex align-items-start gap-3">
        <img class="avatar" src="${c.avatar || placeholderAvatar(c.name)}" alt="">
        <div class="flex-grow-1">
          <div class="d-flex align-items-center gap-2">
            <h5 class="mb-1 fw-bold">${escapeHTML(c.name || '')}</h5>
            ${c.favorite ? `<i class="bi bi-star-fill text-warning" title="Favorite"></i>` : ''}
            ${c.emergency ? `<i class="bi bi-heart-pulse-fill text-danger" title="Emergency"></i>` : ''}
          </div>

          <div class="small text-secondary d-grid gap-1">
            ${lineWithIcon('telephone', c.phone)}
            ${lineWithIcon('envelope', c.email)}
            ${lineWithIcon('geo-alt', c.address)}
            ${c.group ? `<span class="badge rounded-pill text-bg-primary-subtle text-primary me-1">${escapeHTML(c.group)}</span>` : ''}
          </div>

          <div class="card-actions d-flex gap-2 mt-3">
            <a href="tel:${encodeURIComponent(c.phone)}" class="btn btn-success"><i class="bi bi-telephone-fill"></i></a>
            ${c.email ? `<a href="mailto:${encodeURIComponent(c.email)}" class="btn btn-info text-white"><i class="bi bi-envelope-fill"></i></a>` : ''}
            <button class="btn ${c.favorite ? 'btn-warning' : 'btn-outline-warning'}" data-action="toggleFav" data-id="${c.id}" title="Toggle favorite"><i class="bi bi-star${c.favorite ? '-fill' : ''}"></i></button>
            <button class="btn ${c.emergency ? 'btn-danger' : 'btn-outline-danger'}" data-action="toggleEmer" data-id="${c.id}" title="Toggle emergency"><i class="bi bi-heart-pulse${c.emergency ? '-fill' : ''}"></i></button>
            <button class="btn btn-outline-secondary" data-action="edit" data-id="${c.id}"><i class="bi bi-pencil"></i></button>
            <button class="btn btn-outline-danger" data-action="delete" data-id="${c.id}"><i class="bi bi-trash"></i></button>
          </div>
        </div>
      </div>
    `;
    listContainer.appendChild(card);
  });

  // Delegated actions
  listContainer.querySelectorAll('[data-action]').forEach(btn=>{
    btn.onclick = onCardAction;
  });
}

function lineWithIcon(icon, value){
  if (!value) return '';
  return `<div><i class="bi bi-${icon} me-1"></i>${escapeHTML(value)}</div>`;
}

function renderWidgets(){
  // Favorites
  const favs = contacts.filter(c=>c.favorite).slice(0,5);
  favWidget.innerHTML = favs.length
    ? favs.map(c => miniWidgetRow(c,'warning')).join('')
    : 'No favorites yet';

  // Emergency
  const emers = contacts.filter(c=>c.emergency).slice(0,5);
  emerWidget.innerHTML = emers.length
    ? emers.map(c => miniWidgetRow(c,'danger')).join('')
    : 'No emergency contacts';

  // add actions
  $$('#favWidget [data-id], #emerWidget [data-id]').forEach(n=>{
    n.onclick = ()=>{
      const id = n.dataset.id;
      const el = listContainer.querySelector(`[data-action="edit"][data-id="${id}"]`);
      if (el) el.scrollIntoView({behavior:'smooth', block:'center'});
    };
  });
}

function miniWidgetRow(c, tone){
  const call = `tel:${encodeURIComponent(c.phone||'')}`;
  return `
    <div class="mini d-flex justify-content-between align-items-center">
      <div class="d-flex align-items-center gap-2">
        <img src="${c.avatar || placeholderAvatar(c.name)}" class="rounded-3" style="width:36px;height:36px;object-fit:cover" alt="">
        <div>
          <div class="fw-semibold">${escapeHTML(c.name||'')}</div>
          <div class="small text-secondary">${escapeHTML(c.phone||'')}</div>
        </div>
      </div>
      <a href="${call}" class="btn btn-sm btn-${tone} text-white"><i class="bi bi-telephone-fill"></i></a>
    </div>
  `;
}

/* ------------------------------------------------------
   Actions on list cards
------------------------------------------------------ */
function onCardAction(e){
  const id = e.currentTarget.dataset.id;
  const action = e.currentTarget.dataset.action;
  const idx = contacts.findIndex(c => c.id === id);
  if (idx === -1) return;

  if (action === 'toggleFav'){
    contacts[idx].favorite = !contacts[idx].favorite;
    save(); render();
  }
  if (action === 'toggleEmer'){
    contacts[idx].emergency = !contacts[idx].emergency;
    save(); render();
  }
  if (action === 'edit'){
    openEdit(contacts[idx]);
  }
  if (action === 'delete'){
    if (confirm('Delete this contact?')){
      contacts.splice(idx,1);
      save(); render();
    }
  }
}

/* ------------------------------------------------------
   Modal open / save
------------------------------------------------------ */
function openAdd(){
  editingId = null;
  modalTitle.textContent = 'Add New Contact';
  form.reset();
  avatarPreview.src = placeholderAvatar('');
  modal.show();
}

function openEdit(c){
  editingId = c.id;
  modalTitle.textContent = 'Edit Contact';

  fName.value = c.name || '';
  fPhone.value = c.phone || '';
  fEmail.value = c.email || '';
  fAddress.value = c.address || '';
  fGroup.value = c.group || '';
  fNotes.value = c.notes || '';
  fFav.checked = !!c.favorite;
  fEmer.checked = !!c.emergency;

  avatarPreview.src = c.avatar || placeholderAvatar(c.name);
  modal.show();
}

function onAvatarChange(){
  const file = avatarInput.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => avatarPreview.src = reader.result;
  reader.readAsDataURL(file);
}

function onSubmit(e){
  e.preventDefault();
  const data = {
    id: editingId ?? uid(),
    name: fName.value.trim(),
    phone: fPhone.value.trim(),
    email: fEmail.value.trim(),
    address: fAddress.value.trim(),
    group: fGroup.value.trim(),
    notes: fNotes.value.trim(),
    favorite: !!fFav.checked,
    emergency: !!fEmer.checked,
    avatar: avatarPreview.src?.startsWith('data:') ? avatarPreview.src : ''
  };

  if (!data.name || !data.phone){
    alert('Please fill at least name and phone.');
    return;
  }

  const existsIdx = contacts.findIndex(c => c.id === data.id);
  if (existsIdx > -1){
    contacts[existsIdx] = {...contacts[existsIdx], ...data};
  } else {
    contacts.push(data);
  }

  save();
  modal.hide();
  render();
}

/* ------------------------------------------------------
   Utils
------------------------------------------------------ */
function escapeHTML(s){
  return (s ?? '').replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));
}

function placeholderAvatar(name=''){
  // Simple initials placeholder via SVG Data URL
  const initials = (name||'')
    .split(' ')
    .filter(Boolean)
    .slice(0,2)
    .map(w => w[0]?.toUpperCase())
    .join('') || '👤';
  const svg = `
  <svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'>
    <rect width='100%' height='100%' rx='18' ry='18' fill='#e9eef6'/>
    <text x='50%' y='54%' dominant-baseline='middle' text-anchor='middle'
      font-family='Inter,system-ui,Segoe UI,Roboto' font-size='36' fill='#5b6b7b'>${initials}</text>
  </svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}
