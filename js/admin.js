/**
 * ADMIN.JS - Logic for the Admin Dashboard
 */

let currentTab = 'menus';

// State - Load from window globals (data.js)
let localMenus = [];
let localCatalog = [];
let localHotels = {};

const CATEGORIES_LIST = [
    'Entrante',
    'Primer Plato',
    'Segundo Plato',
    'Tercer Plato',
    'Postre'
];

const ALLERGENS_LIST = [
    { id: 1, name: 'Pescado' },
    { id: 2, name: 'Frutos Secos' },
    { id: 3, name: 'Lácteos' },
    { id: 4, name: 'Moluscos' },
    { id: 5, name: 'Cereales' },
    { id: 6, name: 'Crustáceos' },
    { id: 7, name: 'Huevos' },
    { id: 8, name: 'Cacahuetes' },
    { id: 9, name: 'Soja' },
    { id: 10, name: 'Apio' },
    { id: 11, name: 'Mostaza' },
    { id: 12, name: 'Sésamo' },
    { id: 13, name: 'Altramuz' },
    { id: 14, name: 'Sulfitos' }
];

document.addEventListener('DOMContentLoaded', async () => {
    // Ensure data is loaded
    if (typeof MENUS_DATA === 'undefined' || typeof CATALOG_ITEMS === 'undefined') {
        console.error("Data.js not loaded correctly");
        alert("Error: No se han podido cargar los datos base (data.js)");
        return;
    }

    // Try to load from Cloud first
    const cloudLoaded = await loadCloudData();
    
    localMenus = JSON.parse(JSON.stringify(MENUS_DATA));
    localCatalog = JSON.parse(JSON.stringify(CATALOG_ITEMS));
    localHotels = JSON.parse(JSON.stringify(HOTELS));

    document.getElementById('catalogSearch')?.addEventListener('input', renderCatalog);
    document.getElementById('catalogCategoryFilter')?.addEventListener('change', renderCatalog);

    renderCurrentTab();
    updateDirtyBadge();

    if (cloudLoaded) {
        console.log("Datos cargados desde la nube");
    } else {
        showToast('No se pudo conectar con la nube: trabajando con datos locales', '#f59e0b');
    }
});

// --- Unsaved changes tracking ---
let hasUnsyncedChanges = false;

/** Save to this browser and remember that the cloud is not up to date yet. */
function persistLocal() {
    localStorage.setItem('MENUS_DATA', JSON.stringify(localMenus));
    localStorage.setItem('CATALOG_ITEMS', JSON.stringify(localCatalog));
    localStorage.setItem('HOTELS', JSON.stringify(localHotels));
    // Keep the shared globals in sync so helpers (allergens, supplements) use fresh data
    MENUS_DATA = window.MENUS_DATA = localMenus;
    CATALOG_ITEMS = window.CATALOG_ITEMS = localCatalog;
    HOTELS = window.HOTELS = localHotels;
    hasUnsyncedChanges = true;
    updateDirtyBadge();
}

function updateDirtyBadge() {
    let badge = document.getElementById('dirtyBadge');
    if (!badge) {
        badge = document.createElement('div');
        badge.id = 'dirtyBadge';
        badge.style.cssText = 'position:fixed; top:1rem; right:1.5rem; background:#fef3c7; color:#92400e; border:1px solid #f59e0b; padding:6px 14px; border-radius:99px; font-size:0.8rem; font-weight:600; z-index:900; cursor:pointer; display:none;';
        badge.textContent = '● Cambios sin subir a la nube — pulsa para guardar';
        badge.onclick = exportConfig;
        document.body.appendChild(badge);
    }
    badge.style.display = hasUnsyncedChanges ? 'block' : 'none';
}

window.addEventListener('beforeunload', e => {
    if (hasUnsyncedChanges) { e.preventDefault(); e.returnValue = ''; }
});

function resetToDefaults() {
    if (confirm('¿Estás seguro de que deseas borrar todos los cambios y volver a los datos por defecto?')) {
        localStorage.removeItem('MENUS_DATA');
        localStorage.removeItem('CATALOG_ITEMS');
        localStorage.removeItem('HOTELS');
        location.reload();
    }
}

function switchTab(tab) {
    currentTab = tab;
    
    // Update Nav UI
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.getElementById(`nav-${tab}`).classList.add('active');
    
    // Update Content UI
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');
    
    // Update Header
    const titles = {
        menus: 'Gestión de Menús',
        catalog: 'Catálogo de Platos',
        hotels: 'Hoteles',
        presentation: 'Generar Carta'
    };
    const descs = {
        menus: 'Crea y modifica la estructura de precios y platos para cada menú.',
        catalog: 'Gestiona la base de datos de platos, ingredientes y alérgenos.',
        hotels: 'Configura los datos de contacto y logos de tus establecimientos.',
        presentation: 'Prepara la carta de presentación lista para imprimir.'
    };
    document.getElementById('tabTitle').textContent = titles[tab];
    document.getElementById('tabDesc').textContent = descs[tab];
    
    renderCurrentTab();
}

function renderCurrentTab() {
    if (currentTab === 'menus') renderMenus();
    else if (currentTab === 'catalog') renderCatalog();
    else if (currentTab === 'hotels') renderHotels();
    else if (currentTab === 'presentation') renderPresentation();
}

// --- RENDERING ---

function renderMenus() {
    const grid = document.getElementById('menusGrid');
    grid.innerHTML = '';
    
    localMenus.forEach((menu, idx) => {
        const card = document.createElement('div');
        card.className = 'admin-card';
        card.innerHTML = `
            <h3>
                ${escapeHtml(menu.name)}
                ${menu.hidden ? '<span style="background:#fee2e2; color:#ef4444; font-size:0.6rem; padding:2px 6px; border-radius:4px; font-weight:700; text-transform:uppercase; margin-left:8px;">Oculto</span>' : ''}
                <div class="actions">
                    <button class="btn-icon" title="Editar" onclick="editMenu(${idx})">✏️</button>
                    <button class="btn-icon" title="Duplicar" onclick="duplicateMenu(${idx})">📄</button>
                    <button class="btn-icon btn-danger" title="Eliminar" onclick="deleteMenu(${idx})">🗑️</button>
                </div>
            </h3>
            <p style="font-weight:600; color:var(--accent);">${(Number(menu.price) || 0).toFixed(2)}€</p>
            <p style="font-size:0.9rem; color:#64748b; height:40px; overflow:hidden;">${escapeHtml(menu.desc)}</p>
            <div style="margin-top:1rem; font-size:0.8rem; color:#94a3b8;">
                ${menu.sections.length} secciones configuradas
            </div>
        `;
        grid.appendChild(card);
    });
}

function renderCatalog() {
    const tbody = document.getElementById('catalogTableBody');
    tbody.innerHTML = '';
    
    const searchTerm = document.getElementById('catalogSearch')?.value.toLowerCase() || '';
    const categoryFilter = document.getElementById('catalogCategoryFilter')?.value || 'all';

    // Group dishes by category
    const grouped = {};
    CATEGORIES_LIST.forEach(c => grouped[c] = []);
    grouped['Sin categoría'] = [];
    
    localCatalog.forEach((item, idx) => {
        const cat = item.category || 'Sin categoría';
        
        // Apply filters
        const matchesSearch = [item.t, item.desc, item.ing].some(v => (v || '').toLowerCase().includes(searchTerm));
        const matchesCategory = (categoryFilter === 'all' || cat === categoryFilter);

        if (matchesSearch && matchesCategory) {
            if (!grouped[cat]) grouped[cat] = [];
            grouped[cat].push({ ...item, originalIdx: idx });
        }
    });
    
    [...CATEGORIES_LIST, 'Sin categoría'].forEach(cat => {
        if (grouped[cat] && grouped[cat].length > 0) {
            // Sort items alphabetically within category
            grouped[cat].sort((a, b) => a.t.localeCompare(b.t));

            // Add a header row for the category
            const headerRow = document.createElement('tr');
            headerRow.innerHTML = `<td colspan="4" style="background: #f8fafc; font-weight: bold; color: #475569; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.05em; padding: 10px 15px;">${cat}</td>`;
            tbody.appendChild(headerRow);
            
            grouped[cat].forEach(item => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>
                        <strong>${escapeHtml(item.t)}</strong><br>
                        <small style="color:#64748b">${escapeHtml(item.desc || '')}</small>
                        ${item.ing ? `<br><small style="color:#94a3b8">Ing: ${escapeHtml(item.ing)}</small>` : ''}
                    </td>
                    <td>${Number(item.sup) ? `<span class="badge-sup">+${Number(item.sup).toFixed(2)}€</span>` : '-'}</td>
                    <td><small>${parseAllergenIds(item.al).map(id => `${id} ${ALLERGEN_NAMES[id]}`).join(', ') || '<span style="color:#cbd5e1">Sin alérgenos</span>'}</small></td>
                    <td>
                        <div class="actions">
                            <button class="btn-icon" onclick="editCatalogItem(${item.originalIdx})">✏️</button>
                            <button class="btn-icon btn-danger" onclick="deleteCatalogItem(${item.originalIdx})">🗑️</button>
                        </div>
                    </td>
                `;
                tbody.appendChild(row);
            });
        }
    });
}

function renderHotels() {
    const grid = document.getElementById('hotelsGrid');
    grid.innerHTML = '';
    
    Object.keys(localHotels).forEach(key => {
        const hotel = localHotels[key];
        const card = document.createElement('div');
        card.className = 'admin-card';
        card.innerHTML = `
            <div style="display:flex; align-items:center; gap:20px;">
                <img src="${escapeHtml(hotel.logoPath || '')}" onerror="this.style.visibility='hidden'" style="width:80px; height:60px; object-fit:contain; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:4px;">
                <div style="flex:1">
                    <h3 style="margin:0 0 5px 0">${escapeHtml(hotel.name)}</h3>
                    <div style="font-size:0.85rem; color:#64748b; line-height:1.4">
                        ${escapeHtml(hotel.address)}<br>
                        ${escapeHtml(hotel.tel)}<br>
                        <a href="${escapeHtml(hotelWebUrl(hotel.web))}" target="_blank" rel="noopener" style="color:#f59e0b">${escapeHtml(hotel.web)}</a>
                    </div>
                </div>
                <div class="actions">
                    <button class="btn-icon" onclick="editHotel('${key}')">✏️</button>
                    <button class="btn-icon btn-danger" onclick="deleteHotel('${key}')">🗑️</button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

// --- MODALS & FORMS ---

function openModal(title) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('adminModal').classList.add('active');
}

function closeModal() {
    document.getElementById('adminModal').classList.remove('active');
    document.getElementById('adminForm').reset();
}

function editMenu(idx) {
    const menu = localMenus[idx];
    document.getElementById('editId').value = idx;
    
    let sectionsHtml = '<div class="admin-label">Estructura del Menú (Secciones y Platos)</div>';
    menu.sections.forEach((sec, sIdx) => {
        const useCatalog = sectionUsesCatalog(sec);
        let dishesHtml = '';
        
        if (useCatalog) {
            dishesHtml = `
                <p style="font-size:0.8rem; color:#64748b; margin-top:5px; background:#f1f5f9; padding:10px; border-radius:6px; border:1px dashed #cbd5e1;">
                    <i>Esta sección está configurada para mostrar automáticamente <b>todo el Catálogo General de Platos</b>.</i>
                </p>
                <div style="margin-top:10px;">
                    <label style="font-size:0.75rem; color:#f59e0b; cursor:pointer; display:flex; align-items:center; gap:5px;">
                        <input type="checkbox" name="sec_toggle_catalog_${sIdx}" onchange="reopenAfterSave = true; this.form.requestSubmit()"> 
                        Cambiar a Selección Manual
                    </label>
                </div>
            `;
        } else {
            dishesHtml = `<div id="dishes_container_${sIdx}" style="margin-top:10px;">`;
            const currentDishes = Array.isArray(sec.items) ? sec.items : [];
            currentDishes.forEach((dish, dIdx) => {
                const dishTitle = typeof dish === 'object' ? dish.t : dish;
                dishesHtml += `
                    <div style="display:flex; gap:8px; margin-bottom:5px;">
                        <select class="admin-select" name="sec_${sIdx}_dish_${dIdx}" style="font-size:0.85rem">
                            ${getCatalogOptionsHtml(dishTitle, sec.title)}
                        </select>
                        <button type="button" class="btn-icon btn-danger" onclick="this.parentElement.remove()">🗑️</button>
                    </div>
                `;
            });
            dishesHtml += `
                <div style="margin-top:15px;">
                    <button type="button" class="btn-secondary" style="font-size:0.8rem; padding:6px 12px; border-color:#cbd5e1; display:flex; align-items:center; gap:5px;" onclick="addDishField(${sIdx})">
                        <span style="font-size:1.2rem; font-weight:bold; color:#f59e0b;">+</span> Añadir otro plato a esta sección
                    </button>
                </div>
                <div style="margin-top:15px; padding-top:10px; border-top:1px dashed #e2e8f0;">
                    <label style="font-size:0.75rem; color:#64748b; cursor:pointer; display:flex; align-items:center; gap:5px;">
                        <input type="checkbox" name="sec_use_catalog_${sIdx}" onchange="reopenAfterSave = true; this.form.requestSubmit()"> Usar todo el catálogo (Desactiva selección manual)
                    </label>
                </div>
            </div>`;
        }

        sectionsHtml += `
            <div class="section-item" style="border-left: 4px solid #f59e0b; background: #fff; padding: 1.5rem; margin-bottom: 1.5rem; border-radius:8px; border:1px solid #e2e8f0;">
                <div style="display:flex; justify-content:flex-end; gap:6px; margin-bottom:8px;">
                    <button type="button" class="btn-icon" title="Subir" ${sIdx === 0 ? 'disabled style="opacity:.3"' : ''} onclick="moveSection(${idx}, ${sIdx}, -1)">▲</button>
                    <button type="button" class="btn-icon" title="Bajar" ${sIdx === menu.sections.length - 1 ? 'disabled style="opacity:.3"' : ''} onclick="moveSection(${idx}, ${sIdx}, 1)">▼</button>
                    <button type="button" class="btn-icon btn-danger" title="Eliminar sección" onclick="removeSection(${idx}, ${sIdx})">🗑️</button>
                </div>
                <div class="admin-form-group">
                    <label class="admin-label">Título de la Sección</label>
                    <input type="text" class="admin-input" name="sec_title_${sIdx}" value="${escapeHtml(sec.title)}" placeholder="Ej. Entrantes al centro">
                </div>
                <div style="display:flex; gap:10px; margin-bottom:15px;">
                    <div style="flex:1">
                        <label class="admin-label" style="font-size:0.7rem">Tipo de Sección</label>
                        <select class="admin-select" name="sec_type_${sIdx}" style="font-size:0.85rem">
                            <option value="fixed" ${sec.type === 'fixed' ? 'selected' : ''}>Fijos (Todos)</option>
                            <option value="choose_one" ${sec.type === 'choose_one' ? 'selected' : ''}>Elegir uno</option>
                            <option value="choose_many" ${sec.type === 'choose_many' ? 'selected' : ''}>Elegir varios (Con límite)</option>
                            <option value="choose_split" ${sec.type === 'choose_split' ? 'selected' : ''}>Reparto (Pax)</option>
                        </select>
                    </div>
                    <div style="flex:1">
                        <label class="admin-label" style="font-size:0.7rem">Límite / Pax</label>
                        <input type="number" class="admin-input" name="sec_limit_${sIdx}" value="${sec.limit || ''}" style="font-size:0.85rem" placeholder="Ej. 1">
                    </div>
                    <div style="flex:1; display:flex; align-items:flex-end; padding-bottom:8px;">
                        <label style="font-size:0.75rem; color:#ef4444; cursor:pointer; display:flex; align-items:center; gap:5px; font-weight:600;">
                            <input type="checkbox" name="sec_hidden_${sIdx}" ${sec.hidden ? 'checked' : ''}> Ocultar
                        </label>
                    </div>
                </div>
                <div class="admin-label" style="font-size:0.8rem; margin-bottom:5px;">Platos de esta sección</div>
                ${dishesHtml}
            </div>
        `;
    });

    document.getElementById('formFields').innerHTML = `
        <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:15px;">
            <div class="admin-form-group">
                <label class="admin-label">Nombre del Menú</label>
                <input type="text" class="admin-input" name="name" value="${escapeHtml(menu.name)}" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Precio (€)</label>
                <input type="number" step="0.01" class="admin-input" name="price" value="${menu.price}" required>
            </div>
            <div class="admin-form-group" style="display:flex; align-items:flex-end; padding-bottom:10px;">
                <label style="display:flex; align-items:center; gap:8px; font-size:0.85rem; color:#ef4444; font-weight:600; cursor:pointer;">
                    <input type="checkbox" name="menu_hidden" ${menu.hidden ? 'checked' : ''}> OCULTAR MENÚ
                </label>
            </div>
            <div style="display:none;">
                <input type="number" class="admin-input" name="id" value="${menu.id || ''}">
            </div>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Descripción Publicitaria</label>
            <textarea class="admin-textarea" name="desc" rows="2">${escapeHtml(menu.desc)}</textarea>
        </div>
        ${sectionsHtml}
        <button type="button" class="btn-secondary" style="width:100%; border-style:dashed;" onclick="addSection(${idx})">+ Añadir sección</button>
    `;
    openModal(`Editar ${menu.name}`);
}

function addDishField(sIdx) {
    const sectionTitle = document.querySelector(`[name="sec_title_${sIdx}"]`)?.value || '';
    const container = document.getElementById(`dishes_container_${sIdx}`);
    const div = document.createElement('div');
    div.style.cssText = "display:flex; gap:8px; margin-bottom:5px;";
    div.innerHTML = `
        <select class="admin-select" name="sec_${sIdx}_newdish" style="font-size:0.85rem">
            ${getCatalogOptionsHtml('', sectionTitle)}
        </select>
        <button type="button" class="btn-icon btn-danger" onclick="this.parentElement.remove()">🗑️</button>
    `;
    container.insertBefore(div, container.lastElementChild);
}

function getCatalogOptionsHtml(selectedTitle, sectionTitle = '') {
    let options = '<option value="">-- Seleccionar Plato --</option>';
    
    // Determine preferred category based on section title
    const preferredCategory = inferCategory(sectionTitle);

    // Filter catalog
    let filteredCatalog = [...localCatalog]; // Copy to avoid mutation issues
    if (preferredCategory) {
        filteredCatalog = filteredCatalog.filter(item => item.category === preferredCategory);
    }
    
    // Sort filtered catalog alphabetically
    filteredCatalog.sort((a, b) => a.t.localeCompare(b.t));

    // Group filtered catalog by category
    const grouped = {};
    const catsToShow = preferredCategory ? [preferredCategory] : CATEGORIES_LIST;
    
    catsToShow.forEach(c => grouped[c] = []);
    if (!preferredCategory) grouped['Sin categoría'] = [];
    
    filteredCatalog.forEach(item => {
        const cat = item.category || 'Sin categoría';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(item);
    });
    
    [...catsToShow, ...(preferredCategory ? [] : ['Sin categoría'])].forEach(cat => {
        if (grouped[cat] && grouped[cat].length > 0) {
            options += `<optgroup label="${cat.toUpperCase()}">`;
            grouped[cat].forEach(item => {
                const isSelected = (item.t === selectedTitle) ? 'selected' : '';
                options += `<option value="${escapeHtml(item.t)}" ${isSelected}>${escapeHtml(item.t)}</option>`;
            });
            options += `</optgroup>`;
        }
    });

    // If preferredCategory was used, add an "Others" section at the end just in case
    if (preferredCategory) {
        const others = localCatalog.filter(item => item.category !== preferredCategory);
        if (others.length > 0) {
            options += `<optgroup label="RESTO DEL CATÁLOGO (Otros)">`;
            others.forEach(item => {
                const isSelected = (item.t === selectedTitle) ? 'selected' : '';
                options += `<option value="${escapeHtml(item.t)}" ${isSelected}>${escapeHtml(item.t)}</option>`;
            });
            options += `</optgroup>`;
        }
    }
    
    // If the selectedTitle is not empty and not found in catalog, add it as custom
    if (selectedTitle && !localCatalog.find(i => i.t === selectedTitle)) {
        options += `<optgroup label="PERSONALIZADO"><option value="${escapeHtml(selectedTitle)}" selected>${escapeHtml(selectedTitle)}</option></optgroup>`;
    }
    
    return options;
}

function editCatalogItem(idx) {
    const item = localCatalog[idx];
    const currentAllergens = item.al || "";
    const currentIds = parseAllergenIds(currentAllergens);
    const allergensHtml = ALLERGENS_LIST.map(a => {
        const isChecked = currentIds.includes(a.id) ? 'checked' : '';
        return `
            <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; background:#f1f5f9; padding:5px 10px; border-radius:6px; cursor:pointer;">
                <input type="checkbox" name="allergens" value="${a.id}" ${isChecked}> ${a.id}. ${a.name}
            </label>
        `;
    }).join('');

    document.getElementById('editId').value = idx;
    document.getElementById('formFields').innerHTML = `
        <div class="admin-form-group">
            <label class="admin-label">Categoría del Plato</label>
            <select class="admin-select" name="category">
                <option value="">-- Seleccionar Categoría --</option>
                ${CATEGORIES_LIST.map(c => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
            </select>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Título del Plato</label>
            <input type="text" class="admin-input" name="t" value="${escapeHtml(item.t)}" required>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Suplemento (€)</label>
            <input type="number" step="0.01" min="0" class="admin-input" name="sup" value="${item.sup || 0}">
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Descripción corta</label>
            <input type="text" class="admin-input" name="desc" value="${escapeHtml(item.desc || '')}">
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Ingredientes</label>
            <input type="text" class="admin-input" name="ing" value="${escapeHtml(item.ing || '')}" placeholder="Ej. leche, jamón, harina, huevo">
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Alérgenos (Selecciona los que correspondan)</label>
            <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap:8px; background:#fff; border:1px solid #e2e8f0; padding:15px; border-radius:8px;">
                ${allergensHtml}
            </div>
        </div>
    `;
    openModal(`Editar Plato`);
}

function editHotel(key) {
    const hotel = localHotels[key];
    document.getElementById('editId').value = key;
    document.getElementById('formFields').innerHTML = `
        <div class="admin-form-group">
            <label class="admin-label">Nombre Comercial</label>
            <input type="text" class="admin-input" name="name" value="${escapeHtml(hotel.name)}" required>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Dirección</label>
            <input type="text" class="admin-input" name="address" value="${escapeHtml(hotel.address)}" required>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Teléfono</label>
            <input type="text" class="admin-input" name="tel" value="${escapeHtml(hotel.tel)}" required>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Web</label>
            <input type="text" class="admin-input" name="web" value="${escapeHtml(hotel.web)}" required>
        </div>
        <div class="admin-form-group">
            <label class="admin-label">Logo del Hotel</label>
            <div style="display:flex; align-items:center; gap:15px;">
                <img id="logoPreview" src="${hotel.logoPath || 'img/placeholder-logo.png'}" style="height:60px; width:auto; background:#f8fafc; border:1px solid #e2e8f0; border-radius:4px; padding:5px;">
                <input type="file" id="logoFile" accept="image/*" class="admin-input" style="font-size:0.8rem">
                <input type="hidden" name="logoPath" id="logoBase64" value="${hotel.logoPath || ''}">
            </div>
            <p style="font-size:0.7rem; color:#64748b; margin-top:5px;">Se recomienda formato PNG con fondo transparente.</p>
        </div>
    `;
    
    // Preview logic
    document.getElementById('logoFile').addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(readerEvt) {
                const base64 = readerEvt.target.result;
                document.getElementById('logoPreview').src = base64;
                document.getElementById('logoBase64').value = base64;
            };
            reader.readAsDataURL(file);
        }
    });

    openModal(`Editar ${hotel.name}`);
}

let reopenAfterSave = false;

/** Read the menu editor form into localMenus[idx]. */
function applyMenuForm(form, idx) {
    const formData = new FormData(form);
    const menu = localMenus[idx];
    menu.name = formData.get('name');
    menu.price = parseFloat(formData.get('price')) || 0;
    menu.desc = formData.get('desc');
    menu.hidden = formData.get('menu_hidden') === 'on';
    const newId = parseInt(formData.get('id'), 10);
    if (newId && !localMenus.some((m, i) => i !== idx && m.id === newId)) menu.id = newId;

    menu.sections.forEach((sec, sIdx) => {
        if (formData.get(`sec_title_${sIdx}`) === null) return; // section not in the form
        sec.title = formData.get(`sec_title_${sIdx}`);
        sec.type = formData.get(`sec_type_${sIdx}`);
        sec.hidden = formData.get(`sec_hidden_${sIdx}`) === 'on';
        const limit = formData.get(`sec_limit_${sIdx}`);
        if (limit !== "" && limit !== null) sec.limit = parseInt(limit, 10);
        else delete sec.limit;

        const wantsCatalog = formData.get(`sec_use_catalog_${sIdx}`) === 'on';
        const wantsManual = formData.get(`sec_toggle_catalog_${sIdx}`) === 'on';

        if (wantsCatalog) {
            sec.useCatalog = true;
            sec.items = [];
        } else if (wantsManual) {
            sec.useCatalog = false;
            sec.items = [];
        } else if (!sectionUsesCatalog(sec)) {
            const newDishes = [];
            form.querySelectorAll(`[name^="sec_${sIdx}_dish_"], [name="sec_${sIdx}_newdish"]`).forEach(input => {
                const v = input.value.trim();
                if (v && !newDishes.includes(v)) newDishes.push(v);
            });
            sec.items = newDishes;
        }
    });
}

function currentMenuIdx() {
    return parseInt(document.getElementById('editId').value, 10);
}

function addSection(idx) {
    applyMenuForm(document.getElementById('adminForm'), idx);
    localMenus[idx].sections.push({ title: 'Nueva sección', type: 'fixed', items: [] });
    persistLocal();
    editMenu(idx);
}

function removeSection(idx, sIdx) {
    if (!confirm('¿Eliminar esta sección del menú?')) return;
    applyMenuForm(document.getElementById('adminForm'), idx);
    localMenus[idx].sections.splice(sIdx, 1);
    persistLocal();
    editMenu(idx);
}

function moveSection(idx, sIdx, dir) {
    applyMenuForm(document.getElementById('adminForm'), idx);
    const secs = localMenus[idx].sections;
    const to = sIdx + dir;
    if (to < 0 || to >= secs.length) return;
    [secs[sIdx], secs[to]] = [secs[to], secs[sIdx]];
    persistLocal();
    editMenu(idx);
}

function nextMenuId() {
    return Math.max(0, ...localMenus.map(m => Number(m.id) || 0)) + 1;
}

function duplicateMenu(idx) {
    const copy = JSON.parse(JSON.stringify(localMenus[idx]));
    copy.id = nextMenuId();
    copy.name = `${copy.name} (copia)`;
    copy.hidden = true;
    localMenus.splice(idx + 1, 0, copy);
    persistLocal();
    renderMenus();
    showToast('Menú duplicado (oculto hasta que lo actives)');
}

/** When a dish is renamed in the catalog, update every menu that uses it. */
function renameDishInMenus(oldTitle, newTitle) {
    if (!oldTitle || oldTitle === newTitle) return 0;
    let count = 0;
    localMenus.forEach(menu => menu.sections.forEach(sec => {
        sec.items = (sec.items || []).map(item => {
            if (dishTitle(item) !== oldTitle) return item;
            count++;
            return typeof item === 'object' ? { ...item, t: newTitle } : newTitle;
        });
    }));
    return count;
}

function handleFormSubmit(e) {
    e.preventDefault();
    const form = e.target;
    const formData = new FormData(form);
    const id = document.getElementById('editId').value;
    let message = 'Cambios guardados en este navegador';

    if (currentTab === 'menus') {
        if (id === "new") {
            localMenus.push({
                id: nextMenuId(),
                name: formData.get('name'),
                price: parseFloat(formData.get('price')) || 0,
                desc: formData.get('desc'),
                hidden: false,
                sections: [
                    { title: "Entrantes al centro", type: "fixed", items: [] },
                    { title: "Primer Plato", type: "fixed", items: [] },
                    { title: "Segundo Plato", type: "fixed", items: [] },
                    { title: "Postre", type: "fixed", items: [] }
                ]
            });
        } else {
            applyMenuForm(form, parseInt(id, 10));
        }
    } else if (currentTab === 'catalog') {
        const selectedIds = Array.from(form.querySelectorAll('input[name="allergens"]:checked'))
            .map(cb => parseInt(cb.value, 10)).sort((a, b) => a - b);
        const allergenNames = selectedIds.map(aid => `${aid} ${ALLERGEN_NAMES[aid]}`).join('; ');
        const title = (formData.get('t') || '').trim();

        const duplicate = localCatalog.findIndex((it, i) => it.t === title && String(i) !== id);
        if (duplicate !== -1) {
            alert('Ya existe un plato con ese nombre en el catálogo.');
            return;
        }

        const previous = id === "new" ? {} : localCatalog[parseInt(id, 10)];
        const newItem = {
            ...previous, // keep any field not shown in the form
            t: title,
            category: formData.get('category'),
            sup: parseFloat(formData.get('sup')) || 0,
            desc: formData.get('desc'),
            ing: formData.get('ing') || '',
            al: allergenNames
        };

        if (id === "new") {
            localCatalog.push(newItem);
        } else {
            const renamed = renameDishInMenus(previous.t, title);
            localCatalog[parseInt(id, 10)] = newItem;
            if (renamed) message = `Plato actualizado también en ${renamed} sección(es) de menús`;
        }
    } else if (currentTab === 'hotels') {
        if (id === "new") {
            const hotelKey = (formData.get('hotelKey') || '').trim().toUpperCase().replace(/[^A-Z0-9_\-]/g, '_');
            if (!hotelKey) return;
            if (localHotels[hotelKey] && !confirm('Ya existe un hotel con ese identificador. ¿Reemplazarlo?')) return;
            localHotels[hotelKey] = {
                name: formData.get('name'),
                address: formData.get('address'),
                tel: formData.get('tel'),
                web: formData.get('web'),
                logoPath: formData.get('logoPath')
            };
        } else {
            Object.assign(localHotels[id], {
                name: formData.get('name'),
                address: formData.get('address'),
                tel: formData.get('tel'),
                web: formData.get('web'),
                logoPath: formData.get('logoPath')
            });
        }
    }

    persistLocal();
    renderCurrentTab();

    if (reopenAfterSave && currentTab === 'menus' && id !== 'new') {
        reopenAfterSave = false;
        editMenu(parseInt(id, 10));
        return;
    }
    reopenAfterSave = false;
    closeModal();
    showToast(message);
}

// --- BACKUP (download / restore a JSON copy of everything) ---
function downloadBackup() {
    const payload = { version: 1, exportedAt: new Date().toISOString(), menus: localMenus, catalog: localCatalog, hotels: localHotels };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `menus-eventos-copia-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function importBackup() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
        const file = input.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const data = JSON.parse(reader.result);
                if (!Array.isArray(data.menus) || !Array.isArray(data.catalog) || typeof data.hotels !== 'object') {
                    throw new Error('Formato no válido');
                }
                if (!confirm(`Se cargarán ${data.menus.length} menús, ${data.catalog.length} platos y ${Object.keys(data.hotels).length} hoteles, reemplazando los actuales. ¿Continuar?`)) return;
                localMenus = normalizeMenus(data.menus);
                localCatalog = data.catalog;
                localHotels = data.hotels;
                persistLocal();
                renderCurrentTab();
                showToast('Copia restaurada. Pulsa "Guardar Permanente" para subirla a la nube.');
            } catch (err) {
                alert('No se pudo leer el archivo: ' + err.message);
            }
        };
        reader.readAsText(file);
    };
    input.click();
}

function showToast(msg, color = '#10b981') {
    const toast = document.createElement('div');
    toast.style.cssText = `
        position: fixed; bottom: 2rem; left: 50%; transform: translateX(-50%);
        background: ${color}; color: white; padding: 0.75rem 1.5rem;
        border-radius: 99px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1);
        z-index: 2000; font-weight: 500; animation: slideUp 0.3s ease-out;
    `;
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.5s';
        setTimeout(() => toast.remove(), 500);
    }, 3000);
}

function openCreateModal() {
    document.getElementById('editId').value = "new";
    
    if (currentTab === 'catalog') {
        const allergensHtml = ALLERGENS_LIST.map(a => `
            <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; background:#f1f5f9; padding:5px 10px; border-radius:6px; cursor:pointer;">
                <input type="checkbox" name="allergens" value="${a.id}"> ${a.id}. ${a.name}
            </label>
        `).join('');

        document.getElementById('formFields').innerHTML = `
            <div class="admin-form-group">
                <label class="admin-label">Categoría del Plato</label>
                <select class="admin-select" name="category">
                    <option value="">-- Seleccionar Categoría --</option>
                    ${CATEGORIES_LIST.map(c => `<option value="${c}">${c}</option>`).join('')}
                </select>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Título del Plato</label>
                <input type="text" class="admin-input" name="t" placeholder="Ej. Croqueta de jamón" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Suplemento (€)</label>
                <input type="number" step="0.01" class="admin-input" name="sup" value="0">
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Descripción corta</label>
                <input type="text" class="admin-input" name="desc" placeholder="Breve descripción para el cliente">
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Ingredientes</label>
                <input type="text" class="admin-input" name="ing" placeholder="Ej. leche, jamón, harina, huevo">
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Alérgenos (Selecciona los que correspondan)</label>
                <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap:8px; background:#fff; border:1px solid #e2e8f0; padding:15px; border-radius:8px;">
                    ${allergensHtml}
                </div>
            </div>
        `;
        openModal('Añadir Nuevo Plato');
    } 
    else if (currentTab === 'menus') {
        document.getElementById('formFields').innerHTML = `
            <div class="admin-form-group">
                <label class="admin-label">Nombre del Menú</label>
                <input type="text" class="admin-input" name="name" placeholder="Ej. Menú Premium" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Precio (€)</label>
                <input type="number" step="0.01" class="admin-input" name="price" value="50" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Descripción</label>
                <textarea class="admin-textarea" name="desc" rows="2" placeholder="Breve descripción publicitaria"></textarea>
            </div>
            <p style="font-size:0.8rem; color:#64748b; margin-top:10px;"><i>* El nuevo menú se creará con una estructura base de 4 secciones (Entrantes, 1º, 2º, Postre) que podrás editar después.</i></p>
        `;
        openModal('Añadir Nuevo Menú');
    }
    else if (currentTab === 'hotels') {
        document.getElementById('formFields').innerHTML = `
            <div class="admin-form-group">
                <label class="admin-label">Identificador Único (ID)</label>
                <input type="text" class="admin-input" name="hotelKey" placeholder="Ej. HOTEL_CENTRAL" pattern="[A-Za-z0-9_\-]+" title="Solo letras, números, guiones y guiones bajos" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Nombre Comercial</label>
                <input type="text" class="admin-input" name="name" placeholder="Nombre del Hotel" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Dirección</label>
                <input type="text" class="admin-input" name="address" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Teléfono</label>
                <input type="text" class="admin-input" name="tel" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Web</label>
                <input type="text" class="admin-input" name="web" value="https://" required>
            </div>
            <div class="admin-form-group">
                <label class="admin-label">Logo del Hotel</label>
                <div style="display:flex; align-items:center; gap:15px;">
                    <img id="logoPreview" src="img/placeholder-logo.png" style="height:60px; width:auto; background:#f8fafc; border:1px solid #e2e8f0; border-radius:4px; padding:5px;">
                    <input type="file" id="logoFile" accept="image/*" class="admin-input" style="font-size:0.8rem">
                    <input type="hidden" name="logoPath" id="logoBase64" value="">
                </div>
            </div>
        `;
        
        // Preview logic for new hotel
        setTimeout(() => {
            document.getElementById('logoFile').addEventListener('change', function(e) {
                const file = e.target.files[0];
                if (file) {
                    const reader = new FileReader();
                    reader.onload = function(readerEvt) {
                        const base64 = readerEvt.target.result;
                        document.getElementById('logoPreview').src = base64;
                        document.getElementById('logoBase64').value = base64;
                    };
                    reader.readAsDataURL(file);
                }
            });
        }, 100);

        openModal('Añadir Nuevo Hotel');
    }
}

function deleteCatalogItem(idx) {
    if (confirm('¿Estás seguro de eliminar este plato del catálogo?')) {
        const title = localCatalog[idx].t;
        const used = localMenus.filter(m => m.sections.some(sec => !sectionUsesCatalog(sec) && (sec.items || []).some(i => dishTitle(i) === title)));
        if (used.length && !confirm(`Este plato se usa en: ${used.map(m => m.name).join(', ')}. Seguirá apareciendo en esos menús pero sin alérgenos. ¿Eliminar igualmente?`)) return;
        localCatalog.splice(idx, 1);
        persistLocal();
        renderCatalog();
    }
}

function deleteMenu(idx) {
    if (confirm('¿Estás seguro de eliminar este menú completo?')) {
        localMenus.splice(idx, 1);
        persistLocal();
        renderMenus();
    }
}

function deleteHotel(key) {
    if (confirm(`¿Estás seguro de eliminar el hotel "${localHotels[key].name}"?`)) {
        if (Object.keys(localHotels).length <= 1) { alert('Debe quedar al menos un hotel.'); return; }
        delete localHotels[key];
        persistLocal();
        renderHotels();
    }
}

// --- EXPORT ---

async function exportConfig() {
    // Save to localStorage as backup
    persistLocal();

    // SAVE TO CLOUD (SUPABASE)
    const btn = document.querySelector('[onclick="exportConfig()"]');
    const originalText = btn ? btn.innerHTML : '';
    if (btn) btn.innerHTML = '⌛ Guardando...';

    const success = await saveCloudData(localMenus, localCatalog, localHotels);

    if (btn) btn.innerHTML = originalText;

    if (success) {
        hasUnsyncedChanges = false;
        updateDirtyBadge();
        alert("¡Éxito! Los cambios se han guardado en la NUBE y están activos para todo el mundo.");
    } else {
        alert("Los cambios se han guardado LOCALMENTE en este navegador, pero no se pudieron subir a la nube. Revisa tu conexión.");
        
        // Manual fallback logic
        const configText = `/** DATA.JS - Manual Export */\nconst MENUS_DATA_DEFAULT = ${JSON.stringify(localMenus)};\nconst CATALOG_ITEMS_DEFAULT = ${JSON.stringify(localCatalog)};\nconst HOTELS_DEFAULT = ${JSON.stringify(localHotels)};`;
        document.getElementById('exportDataJs').textContent = configText;
        document.getElementById('exportModal').classList.add('active');
    }
}

function closeExportModal() {
    document.getElementById('exportModal').classList.remove('active');
}

function copyToClipboard(id) {
    const text = document.getElementById(id).textContent;
    navigator.clipboard.writeText(text).then(() => {
        alert('Copiado al portapapeles');
    });
}

function saveToLocal() {
    alert('Previsualización activada (Los cambios son temporales en esta sesión). Para cambios permanentes usa Exportar Código JS.');
    // We could inject into window for testing, but since it's a separate page, we'd need postMessage or similar.
    // For now, let's just use the export.
}

// --- PRESENTATION TAB LOGIC ---

function renderPresentation() {
    const hotelContainer = document.getElementById('presHotelSelector');
    const menuContainer = document.getElementById('presMenuSelector');
    if (!hotelContainer || !menuContainer) return;

    // Render Hotel Selector
    hotelContainer.innerHTML = '';
    Object.keys(localHotels).forEach((key, idx) => {
        const hotel = localHotels[key];
        const div = document.createElement('label');
        div.style.display = 'flex'; div.style.alignItems = 'center'; div.style.gap = '10px';
        div.style.padding = '12px'; div.style.background = '#f8fafc'; div.style.borderRadius = '8px';
        div.style.cursor = 'pointer'; div.style.border = '1px solid #e2e8f0';
        
        div.innerHTML = `
            <input type="radio" name="presHotel" value="${key}" ${idx === 0 ? 'checked' : ''} style="accent-color: #f59e0b;">
            <img src="${hotel.logoPath || 'img/placeholder-logo.png'}" style="height:30px; width:50px; object-fit:contain;">
            <span style="font-weight:600; color:#334155;">${escapeHtml(hotel.name)}</span>
        `;
        hotelContainer.appendChild(div);
    });

    // Render Menu Selector (Checkboxes)
    menuContainer.innerHTML = '';
    localMenus.forEach(menu => {
        if (menu.hidden) return;
        const div = document.createElement('label');
        div.style.display = 'flex'; div.style.alignItems = 'center'; div.style.gap = '10px';
        div.style.padding = '12px'; div.style.background = '#f8fafc'; div.style.borderRadius = '8px';
        div.style.cursor = 'pointer'; div.style.border = '1px solid #e2e8f0';

        div.innerHTML = `
            <input type="checkbox" class="pres-menu-cb" value="${menu.id}" checked style="accent-color: #f59e0b;">
            <div style="display:flex; flex-direction:column;">
                <span style="font-weight:600; color:#334155;">${escapeHtml(menu.name)}</span>
                <span style="font-size:0.75rem; color:#64748b;">${(Number(menu.price) || 0).toFixed(2)}€</span>
            </div>
        `;
        menuContainer.appendChild(div);
    });
}

function generateFromAdmin() {
    const hotelId = document.querySelector('input[name="presHotel"]:checked')?.value;
    const selectedCbs = document.querySelectorAll('.pres-menu-cb:checked');
    const menuIds = Array.from(selectedCbs).map(cb => cb.value);

    const titulo = (document.getElementById('presTitle')?.value || 'EVENTOS').trim().toUpperCase();
    const cliente = encodeURIComponent(document.getElementById('presClient')?.value || '');
    const fecha = document.getElementById('presDate')?.value || '';

    if (!hotelId) { alert("Por favor, selecciona un hotel."); return; }
    if (menuIds.length === 0) { alert("Selecciona al menos un menú."); return; }

    const url = `presentacion.html?hotel=${encodeURIComponent(hotelId)}&menus=${menuIds.join(',')}&titulo=${encodeURIComponent(titulo)}&cliente=${cliente}&fecha=${fecha}`;
    window.open(url, '_blank');
}

function createPremiumMenu() {
    // 1. Filter items with supplements
    const premiumItems = localCatalog.filter(item => item.sup > 0);
    
    if (premiumItems.length === 0) {
        alert("No se han encontrado platos con suplemento en el catálogo. Por favor, añade suplementos a algunos platos primero.");
        return;
    }

    // 2. Group by category
    const starters = premiumItems.filter(i => i.category === 'Entrante').map(i => i.t);
    const firsts = premiumItems.filter(i => i.category === 'Primer Plato').map(i => i.t);
    const seconds = premiumItems.filter(i => i.category === 'Segundo Plato').map(i => i.t);
    const desserts = premiumItems.filter(i => i.category === 'Postre').map(i => i.t);

    // 3. Create the menu object
    const newMenu = {
        id: nextMenuId(),
        name: "Selección Premium con Suplementos",
        price: 75.00, // Default price for premium
        desc: "Un menú exclusivo que incluye todas nuestras especialidades con suplemento para una experiencia gastronómica superior.",
        hidden: false,
        sections: [
            { title: "Entrantes Premium", type: "choose_many", limit: 4, items: starters },
            { title: "Primer Plato a Elegir", type: "choose_one", items: firsts },
            { title: "Segundo Plato a Elegir", type: "choose_one", items: seconds },
            { title: "Postre", type: "fixed", items: desserts.slice(0, 1) }
        ]
    };

    // 4. Add to local state and notify
    localMenus.push(newMenu);
    persistLocal();
    renderMenus();
    alert("¡Menú Premium Creado! Se ha generado un nuevo menú con todos los platos que tienen suplemento. Recuerda guardarlo permanentemente.");
    
    // Scroll to the new menu
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}
