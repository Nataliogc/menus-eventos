// Configuration, data and shared helpers are loaded from js/data.js

/** Backwards-compatible helper: allergen numbers of a dish as superscript (1/2/3). */
function getAllergensSup(dishName) {
    return allergenSupHtml(dishName);
}

// State
let state = {
    selectedHotel: Object.keys(HOTELS)[0] || 'GUADIANA',
    selectedMenu: null,
    selectedOptions: {}, // { menuId: { sectionIdx: [titles] | { title: qty } } }
    guestCount: 100,
    clientName: '',
    date: '',
    budgetRef: '',
    currentView: 'gallery'
};

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
    await loadCloudData();

    if (!HOTELS[state.selectedHotel]) state.selectedHotel = Object.keys(HOTELS)[0] || 'GUADIANA';

    initHotels();
    renderMenus();
    setupEventListeners();
    updateSummary();
    showGallery();
});

function showGallery() {
    state.currentView = 'gallery';
    document.getElementById('view-gallery').classList.add('active');
    document.getElementById('view-config').classList.remove('active');
    state.selectedMenu = null;
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function configureMenu(menuId) {
    const menu = MENUS_DATA.find(m => m.id === menuId);
    if (!menu) return;

    state.currentView = 'config';
    state.budgetRef = generateBudgetRef();
    document.getElementById('view-gallery').classList.remove('active');
    document.getElementById('view-config').classList.add('active');

    selectMenu(menu);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function generateBudgetRef() {
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.floor(1000 + Math.random() * 9000);
    return `REF-${dateStr}-${random}`;
}

function selectMenu(menu) {
    state.selectedMenu = menu;

    if (!state.selectedOptions[menu.id]) {
        const sel = {};
        menu.sections.forEach((sec, idx) => {
            const items = resolveSectionItems(sec);
            if (sec.type === 'fixed') {
                sel[idx] = items.map(dishTitle);
            } else if (sec.type === 'choose_split') {
                sel[idx] = {};
                items.forEach(item => { sel[idx][dishTitle(item)] = 0; });
            } else {
                sel[idx] = [];
            }
        });
        state.selectedOptions[menu.id] = sel;
    }

    renderSelectedMenuDetails(menu);
    renderMenuOptions();
    updateSummary();
}

function generatePresentation() {
    const ids = Array.from(document.querySelectorAll('.menu-print-checkbox:checked')).map(cb => cb.dataset.id);

    if (ids.length === 0) {
        alert("Por favor, selecciona al menos un menú marcando su casilla en la esquina superior.");
        return;
    }

    const titulo = (document.getElementById('eventTitle')?.value || '').trim().toUpperCase() || 'EVENTOS';
    window.location.href = `presentacion.html?hotel=${encodeURIComponent(state.selectedHotel)}&menus=${ids.join(',')}&titulo=${encodeURIComponent(titulo)}`;
}

/** Budget PDF: builds the preview first, so the printout is never empty. */
function generatePDF() {
    if (!state.selectedMenu) {
        alert("Selecciona un menú y personalízalo antes de generar el presupuesto.");
        return;
    }
    showBudgetPreview();
    const previousTitle = document.title;
    const client = state.clientName ? ` - ${state.clientName}` : '';
    document.title = `Presupuesto ${state.budgetRef}${client}`; // used as the PDF file name
    setTimeout(() => {
        window.print();
        document.title = previousTitle;
    }, 150);
}

function renderMenus() {
    const gallery = document.getElementById('menuGrid');
    gallery.innerHTML = '';

    MENUS_DATA.forEach(menu => {
        if (menu.hidden) return;

        const card = document.createElement('div');
        card.className = 'menu-card';
        card.onclick = () => configureMenu(menu.id);

        const previewItems = [];
        menu.sections.forEach(s => {
            if (s.hidden || previewItems.length >= 3) return;
            const items = resolveSectionItems(s);
            if (items.length > 0) previewItems.push(dishTitle(items[0]));
        });

        card.innerHTML = `
            <div class="menu-selection-badge" onclick="event.stopPropagation()">
                <input type="checkbox" class="menu-print-checkbox" checked data-id="${menu.id}" title="Incluir en la carta de presentación" style="width:20px; height:20px; cursor:pointer; accent-color:var(--accent);">
            </div>
            <div class="menu-header">
                <span class="menu-name">${escapeHtml(menu.name)}</span>
                <span class="menu-price">${menu.price.toFixed(2)}€</span>
            </div>
            <div style="margin-bottom:12px; font-size:0.9rem; color:var(--text-dim); height:40px; overflow:hidden;">
                ${escapeHtml(menu.desc)}
            </div>
            <ul class="menu-items">
                ${previewItems.map(item => `<li>${escapeHtml(item)}${allergenSupHtml(item)}</li>`).join('')}
            </ul>
            <button class="btn-select">Personalizar</button>
        `;
        gallery.appendChild(card);
    });

    if (!gallery.children.length) {
        gallery.innerHTML = '<p style="text-align:center; color:var(--text-dim); grid-column:1/-1;">No hay menús visibles. Actívalos desde el panel de administración.</p>';
    }
}

function renderSelectedMenuDetails(menu) {
    document.getElementById('selectedMenuCard').innerHTML = `
        <div class="menu-card active" style="margin:0;">
            <div class="menu-header">
                <span class="menu-name">${escapeHtml(menu.name)}</span>
                <span class="menu-price">${menu.price.toFixed(2)}€</span>
            </div>
            <p>${escapeHtml(menu.desc)}</p>
        </div>
    `;
}

function splitTotal(qtys) {
    return Object.values(qtys || {}).reduce((a, b) => a + (Number(b) || 0), 0);
}

function renderMenuOptions() {
    const container = document.getElementById('menuOptionsContainer');
    if (!container) return;

    container.innerHTML = '';
    const menu = state.selectedMenu;
    if (!menu) return;

    const selections = state.selectedOptions[menu.id] || {};

    menu.sections.forEach((section, idx) => {
        if (section.hidden) return;

        const items = resolveSectionItems(section);
        const limit = section.limit || 1;

        const groupEl = document.createElement('div');
        groupEl.className = 'pick-group';
        groupEl.dataset.group = idx;
        groupEl.dataset.limit = limit;

        let headerHtml = `<div class="pick-title">${escapeHtml(section.title)}`;
        if (section.type === 'choose_many') {
            headerHtml += ` <small>(${(selections[idx] || []).length}/${limit})</small>`;
        } else if (section.type === 'choose_one') {
            headerHtml += ` <small>(elige 1)</small>`;
        } else if (section.type === 'choose_split') {
            const remaining = state.guestCount - splitTotal(selections[idx]);
            headerHtml += ` <small>Restantes: ${remaining}</small>`;
        }
        headerHtml += `</div>`;
        groupEl.innerHTML = headerHtml;

        if (items.length === 0) {
            groupEl.insertAdjacentHTML('beforeend', '<div class="pick-item fixed" style="opacity:.6">Sin platos configurados en esta sección.</div>');
            container.appendChild(groupEl);
            return;
        }

        if ((section.type === 'choose_many' || section.type === 'choose_one') && typeof items[0] === 'object') {
            groupEl.classList.add('grid-options');
        }

        items.forEach(item => {
            const itemId = dishTitle(item);

            if (section.type === 'choose_split') {
                const qty = (selections[idx] && selections[idx][itemId]) || 0;
                const row = document.createElement('div');
                row.className = 'pick-item split-row';
                row.innerHTML = `
                    <div style="flex-grow:1; font-weight:500;">${escapeHtml(itemId)}${allergenSupHtml(item)}</div>
                    <div class="split-controls" style="display:flex; align-items:center; gap:10px;">
                        <button class="btn-qty minus" data-action="minus" data-group="${idx}" data-item="${escapeHtml(itemId)}" aria-label="Quitar uno">-</button>
                        <input type="number" class="input-qty" value="${qty}" min="0" max="${state.guestCount}" data-group="${idx}" data-item="${escapeHtml(itemId)}" style="width:60px; text-align:center; background:rgba(0,0,0,0.3); border:1px solid #444; color:white; border-radius:4px;">
                        <button class="btn-qty plus" data-action="plus" data-group="${idx}" data-item="${escapeHtml(itemId)}" aria-label="Añadir uno">+</button>
                    </div>
                `;
                groupEl.appendChild(row);
                return;
            }

            const selected = Array.isArray(selections[idx]) ? selections[idx] : [];
            const isSelected = selected.includes(itemId);
            const btn = document.createElement('div');
            btn.className = `pick-item ${isSelected ? 'is-selected' : ''}`;

            if (section.type === 'choose_many' && selected.length >= limit && !isSelected) {
                btn.classList.add('disabled');
            }

            btn.dataset.group = idx;
            btn.dataset.itemId = itemId;

            if (section.type === 'fixed') btn.classList.add('is-selected', 'fixed');

            if (typeof item === 'object') {
                const sup = dishSupplement(item);
                const alIds = parseAllergenIds(item.al);
                btn.classList.add('rich-item');
                let html = `<div class="rich-header"><b>${escapeHtml(item.t)}</b>`;
                if (sup) html += ` <span class="supplement">+${sup.toFixed(2)}€</span>`;
                html += `</div>`;
                if (item.desc) html += `<div class="rich-desc">${escapeHtml(item.desc)}</div>`;
                html += `<div class="rich-meta">`;
                if (item.ing) html += `<span class="pill ing">Ing: ${escapeHtml(item.ing)}</span>`;
                if (alIds.length) html += `<span class="pill al" title="${escapeHtml(alIds.map(id => ALLERGEN_NAMES[id]).join(', '))}">Al: ${alIds.map(id => `${id} ${ALLERGEN_NAMES[id]}`).join(' · ')}</span>`;
                html += `</div>`;
                btn.innerHTML = html;
            } else {
                btn.innerHTML = `${escapeHtml(item)}${allergenSupHtml(item)}`;
            }

            groupEl.appendChild(btn);
        });

        container.appendChild(groupEl);
    });
}

// --- Logic ---
function handleSelectionClick(e) {
    if (e.target.classList.contains('btn-qty')) {
        handleSplitChange(e);
        return;
    }

    const itemEl = e.target.closest('.pick-item');
    if (!itemEl || itemEl.classList.contains('fixed') || itemEl.classList.contains('split-row')) return;
    if (itemEl.classList.contains('disabled')) return;

    const menuId = state.selectedMenu?.id;
    if (!menuId) return;

    const groupIdx = itemEl.dataset.group;
    const itemId = itemEl.dataset.itemId;
    const section = state.selectedMenu.sections[groupIdx];
    if (!section || section.type === 'choose_split') return;

    const current = Array.isArray(state.selectedOptions[menuId][groupIdx]) ? state.selectedOptions[menuId][groupIdx] : [];
    const isSelected = current.includes(itemId);
    const limit = section.limit || 1;

    if (section.type === 'choose_one') {
        state.selectedOptions[menuId][groupIdx] = isSelected ? [] : [itemId];
    } else if (isSelected) {
        state.selectedOptions[menuId][groupIdx] = current.filter(id => id !== itemId);
    } else if (current.length < limit) {
        state.selectedOptions[menuId][groupIdx] = [...current, itemId];
    }

    renderMenuOptions();
    updateSummary();
}

function setSplitQty(groupIdx, itemId, requested) {
    const menuId = state.selectedMenu.id;
    const group = state.selectedOptions[menuId][groupIdx] || (state.selectedOptions[menuId][groupIdx] = {});
    const others = splitTotal(group) - (group[itemId] || 0);
    const max = Math.max(0, state.guestCount - others);
    group[itemId] = Math.min(Math.max(0, parseInt(requested, 10) || 0), max);
}

function handleSplitChange(e) {
    const btn = e.target;
    const groupIdx = btn.dataset.group;
    const itemId = btn.dataset.item;
    const group = state.selectedOptions[state.selectedMenu.id][groupIdx] || {};
    const current = group[itemId] || 0;
    setSplitQty(groupIdx, itemId, btn.dataset.action === 'plus' ? current + 1 : current - 1);
    renderMenuOptions();
}

/** When the number of guests goes down, trim the split quantities so they never exceed it. */
function clampSplits() {
    Object.values(state.selectedOptions).forEach(menuSel => {
        Object.values(menuSel).forEach(group => {
            if (!group || Array.isArray(group)) return;
            let excess = splitTotal(group) - state.guestCount;
            Object.keys(group).reverse().forEach(k => {
                if (excess <= 0) return;
                const cut = Math.min(group[k], excess);
                group[k] -= cut;
                excess -= cut;
            });
        });
    });
}

/** Price per person = menu base + supplements of every chosen dish. */
function calcPricing() {
    const menu = state.selectedMenu;
    const result = { base: 0, supPerPax: 0, supLines: [] };
    if (!menu) return result;

    result.base = Number(menu.price) || 0;
    const selections = state.selectedOptions[menu.id] || {};

    menu.sections.forEach((sec, idx) => {
        if (sec.hidden) return;
        if (sec.type === 'choose_many' || sec.type === 'choose_one') {
            (selections[idx] || []).forEach(title => {
                const sup = dishSupplement(title);
                if (sup) {
                    result.supPerPax += sup;
                    result.supLines.push({ title, sup });
                }
            });
        }
    });
    return result;
}

/** Things still to decide before sending the budget. */
function pendingChoices() {
    const menu = state.selectedMenu;
    const warnings = [];
    if (!menu) return warnings;
    const selections = state.selectedOptions[menu.id] || {};
    menu.sections.forEach((sec, idx) => {
        if (sec.hidden) return;
        if (sec.type === 'choose_many') {
            const n = (selections[idx] || []).length;
            const limit = sec.limit || 1;
            if (n < limit) warnings.push(`${sec.title}: elegidos ${n} de ${limit}`);
        } else if (sec.type === 'choose_one') {
            if (!(selections[idx] || []).length) warnings.push(`${sec.title}: pendiente de elegir`);
        } else if (sec.type === 'choose_split') {
            const left = state.guestCount - splitTotal(selections[idx]);
            if (left > 0) warnings.push(`${sec.title}: faltan ${left} comensales por asignar`);
        }
    });
    return warnings;
}

function updateSummary() {
    const totalPriceEl = document.getElementById('totalPrice');
    if (!totalPriceEl) return;
    if (!state.selectedMenu) {
        totalPriceEl.textContent = formatEuro(0);
        return;
    }
    const p = calcPricing();
    const perPax = p.base + p.supPerPax;
    const total = perPax * state.guestCount;
    totalPriceEl.innerHTML = `${formatEuro(total)}<div style="font-size:0.8rem; font-weight:400; opacity:.7; margin-top:4px;">${formatEuro(perPax)} / persona</div>`;
}

function getSelectedForPdf() {
    if (!state.selectedMenu) return {};
    const result = {};
    const selections = state.selectedOptions[state.selectedMenu.id] || {};

    state.selectedMenu.sections.forEach((sec, idx) => {
        if (sec.type === 'choose_split') {
            const lines = Object.entries(selections[idx] || {}).filter(([, q]) => q > 0).map(([item, qty]) => `${item} (${qty} pax)`);
            if (lines.length) result[sec.title] = lines;
        } else {
            const itemIds = selections[idx] || [];
            if (itemIds.length) result[sec.title] = itemIds;
        }
    });
    return result;
}

// --- Hotels ---
function preloadImages() { /* kept for compatibility */ }

function initHotels() {
    ['hotelSelector', 'hotelSelectorSidebar'].forEach(id => {
        const selector = document.getElementById(id);
        if (!selector) return;
        selector.innerHTML = '';
        Object.keys(HOTELS).forEach(key => {
            const hotel = HOTELS[key];
            const option = document.createElement('div');
            option.className = `hotel-option ${state.selectedHotel === key ? 'selected' : ''}`;
            option.onclick = () => {
                state.selectedHotel = key;
                initHotels();
                updateSummary();
            };
            option.innerHTML = `
                <img src="${escapeHtml(hotel.logo || hotel.logoPath || '')}" class="hotel-logo" alt="${escapeHtml(hotel.name)}" onerror="this.style.visibility='hidden'">
                <div style="font-size:0.75rem; font-weight:bold; line-height:1.2; margin-top:5px;">${escapeHtml(hotel.name)}</div>
            `;
            selector.appendChild(option);
        });
    });
}

function setupEventListeners() {
    const guestInput = document.getElementById('guestInput');
    if (guestInput) {
        guestInput.addEventListener('input', (e) => {
            state.guestCount = Math.max(0, parseInt(e.target.value, 10) || 0);
            clampSplits();
            updateSummary();
            renderMenuOptions();
        });
    }

    const clientInput = document.getElementById('clientName');
    if (clientInput) clientInput.addEventListener('input', e => { state.clientName = e.target.value.trim(); });

    const dateInput = document.getElementById('eventDate');
    if (dateInput) dateInput.addEventListener('change', e => { state.date = e.target.value; });

    const optionsContainer = document.getElementById('menuOptionsContainer');
    if (optionsContainer) {
        optionsContainer.addEventListener('click', handleSelectionClick);
        // Type a quantity directly in the split inputs
        optionsContainer.addEventListener('change', e => {
            if (!e.target.classList.contains('input-qty')) return;
            setSplitQty(e.target.dataset.group, e.target.dataset.item, e.target.value);
            renderMenuOptions();
        });
    }

    // Close the budget preview with Esc or by clicking outside the paper
    const modal = document.getElementById('budgetModal');
    if (modal) modal.addEventListener('click', e => { if (e.target === modal) closeBudgetPreview(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeBudgetPreview(); });
}

// --- Budget Preview Modal (Visualizar) ---
function showBudgetPreview() {
    if (!state.selectedMenu) { alert("Por favor, selecciona un menú primero."); return; }

    const modal = document.getElementById('budgetModal');
    const content = document.getElementById('previewContent');
    const hotel = HOTELS[state.selectedHotel] || Object.values(HOTELS)[0] || {};
    const menu = state.selectedMenu;
    const selections = state.selectedOptions[menu.id] || {};
    const p = calcPricing();
    const pending = pendingChoices();

    let html = `
        <div class="preview-header">
            <div class="prev-hotel-info">
                <strong>${escapeHtml(hotel.name)}</strong><br>
                ${escapeHtml(hotel.address)}<br>
                Tel: ${escapeHtml(hotel.tel)} · <a href="${escapeHtml(hotelWebUrl(hotel.web))}" target="_blank" rel="noopener" style="color:inherit;">${escapeHtml(hotel.web)}</a>
            </div>
            <img src="${escapeHtml(hotel.logoPath || hotel.logo || '')}" style="height:60px; object-fit:contain;" alt="Logo" onerror="this.style.display='none'">
        </div>

        <div style="display:flex; justify-content:space-between; align-items:flex-end; border-bottom:2px solid #e2e8f0; padding-bottom:10px; margin-bottom:20px;">
            <div class="prev-title" style="margin:0;">Presupuesto</div>
            <div style="font-size:1.2rem; font-weight:bold; color:#64748b;">${state.budgetRef}</div>
        </div>

        <div style="margin-bottom:30px; color:#64748b; font-size:0.95rem; line-height:1.8;">
            ${state.clientName ? `<strong>Cliente / Evento:</strong> ${escapeHtml(state.clientName)}<br>` : ''}
            <strong>Fecha del evento:</strong> ${state.date ? formatDateEs(state.date) : 'Por determinar'} &nbsp;&nbsp;|&nbsp;&nbsp;
            <strong>Comensales:</strong> ${state.guestCount}<br>
            <strong>Fecha del presupuesto:</strong> ${new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}
        </div>
    `;

    if (pending.length) {
        html += `<div class="no-print" style="background:#fef3c7; border:1px solid #f59e0b; color:#92400e; padding:12px 16px; border-radius:6px; margin-bottom:20px; font-size:0.9rem;">
            <strong>Pendiente antes de enviar:</strong><br>${pending.map(escapeHtml).join('<br>')}
        </div>`;
    }

    html += `<div class="prev-section">
            <div class="prev-sec-title">Menú seleccionado: ${escapeHtml(menu.name)}</div>
            <ul class="prev-list">`;

    menu.sections.forEach((sec, idx) => {
        if (sec.hidden) return;
        const selData = selections[idx];
        const title = escapeHtml(sec.title);

        if (sec.type === 'fixed') {
            const items = resolveSectionItems(sec).map(i => `${escapeHtml(dishTitle(i))}${allergenSupHtml(i)}`);
            if (items.length) html += `<li><strong>${title}:</strong> ${items.join(', ')}</li>`;
        } else if (sec.type === 'choose_one') {
            const val = selData && selData[0];
            html += `<li><strong>${title}:</strong> ${val ? `${escapeHtml(val)}${allergenSupHtml(val)}` : '<em>Pendiente de elección</em>'}</li>`;
        } else if (sec.type === 'choose_many') {
            const items = selData || [];
            html += `<li><strong>${title}:</strong><br>`;
            if (items.length) {
                items.forEach(i => {
                    const sup = dishSupplement(i);
                    html += `&nbsp;&nbsp;• ${escapeHtml(i)}${allergenSupHtml(i)}${sup ? ` <span style="color:#d97706;">(+${sup.toFixed(2)}€)</span>` : ''}<br>`;
                });
            } else {
                html += `&nbsp;&nbsp;<em>Pendiente de elección</em>`;
            }
            html += `</li>`;
        } else if (sec.type === 'choose_split') {
            const parts = Object.entries(selData || {}).filter(([, q]) => q > 0)
                .map(([item, qty]) => `${escapeHtml(item)}${allergenSupHtml(item)} (${qty} pax)`);
            html += `<li><strong>${title}:</strong><br>&nbsp;&nbsp;${parts.length ? parts.join('<br>&nbsp;&nbsp;') : '<em>Reparto pendiente</em>'}</li>`;
        }
    });

    html += `</ul></div>`;

    const totalBase = p.base * state.guestCount;
    const totalSupp = p.supPerPax * state.guestCount;
    const grandTotal = totalBase + totalSupp;

    html += `
        <div class="prev-total-box">
            <div class="prev-total-line">
                Base menú: ${formatEuro(p.base)} x ${state.guestCount} pax = ${formatEuro(totalBase)}
            </div>
            ${p.supPerPax > 0 ? `
            <div class="prev-total-line" style="color:#d97706;">
                Suplementos: ${formatEuro(p.supPerPax)} x ${state.guestCount} pax = ${formatEuro(totalSupp)}
            </div>` : ''}
            <div class="prev-total-line">Precio por persona: <strong>${formatEuro(p.base + p.supPerPax)}</strong></div>
            <div class="prev-final-price" style="margin-top:15px;">
                TOTAL PROVISIONAL: ${formatEuro(grandTotal)}
            </div>
            <div style="font-size:0.8rem; color:#94a3b8; margin-top:10px;">
                I.V.A. incluido. Precios válidos salvo error tipográfico.
            </div>
        </div>
        <div style="font-size:0.7rem; color:#94a3b8; margin-top:20px; line-height:1.5;">
            Alérgenos: ${Object.entries(ALLERGEN_NAMES).map(([id, n]) => `${id} ${n}`).join(' · ')}.
            Consulte con nuestro personal cualquier alergia o intolerancia.
        </div>
    `;

    content.innerHTML = html;
    modal.classList.add('active');
}

function closeBudgetPreview() {
    document.getElementById('budgetModal')?.classList.remove('active');
}
