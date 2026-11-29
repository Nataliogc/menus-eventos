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
    await ensureLogin();

    if (cloudLoaded === true) {
        console.log("Datos cargados desde la nube");
    } else if (cloudLoaded === 'empty') {
        hasUnsyncedChanges = true;
        updateDirtyBadge();
        document.getElementById('syncStateTitle').textContent = 'Nube vacía';
        document.getElementById('syncStateText').textContent = 'Aún no hay menús en la nube. Pulsa «Guardar en la nube» para subir los de este navegador.';
    } else {
        showToast('Sin conexión con la nube: trabajando con los datos guardados en este navegador', '#9C7424');
        document.getElementById('syncStateTitle').textContent = 'Sin conexión';
        document.getElementById('syncStateText').textContent = 'Se muestran los datos de este navegador. Puede que no sean los últimos.';
        document.getElementById('syncState').classList.add('dirty');
    }
});

// --- LOGIN ---
let currentEditor = null;

async function ensureLogin() {
    const overlay = document.getElementById('loginOverlay');
    if (!supabaseClient) {
        showLoginError('No se pudo conectar con la nube. Revisa internet y recarga la página.');
        overlay.classList.add('active');
        return;
    }
    if (window.AUTH_LINK_ERROR) {
        overlay.classList.add('active');
        const d = decodeURIComponent(window.AUTH_LINK_ERROR.replace(/\+/g, ' '));
        showLoginError(/expired|invalid/i.test(d)
            ? 'El enlace del correo ha caducado o ya se usó. Pide otro con «¿Olvidaste la contraseña?».'
            : 'El enlace del correo no es válido: ' + d);
        history.replaceState(null, '', location.pathname);
        return;
    }
    if (window.AUTH_RECOVERY) {
        overlay.classList.add('active');
        showNewPasswordForm();
        return;
    }
    const user = await getCurrentUser();
    if (user && await isAuthorizedEditor()) {
        setEditor(user);
    } else {
        if (user) await signOutEditor();
        overlay.classList.add('active');
        setTimeout(() => document.getElementById('loginEmail')?.focus(), 50);
    }
}

function setEditor(user) {
    currentEditor = user;
    document.getElementById('loginOverlay').classList.remove('active');
    const who = document.getElementById('editorEmail');
    if (who) who.textContent = user.email;
    document.getElementById('editorBox')?.removeAttribute('hidden');
}

function showLoginError(msg) {
    const el = document.getElementById('loginError');
    el.textContent = msg;
    el.hidden = !msg;
}

let recoveryMode = false;

function showNewPasswordForm() {
    recoveryMode = true;
    signupMode = false;
    document.getElementById('loginOverlay').classList.add('active');
    document.getElementById('loginEmail').closest('.admin-form-group').hidden = true;
    document.getElementById('loginEmail').required = false;
    document.getElementById('loginPassword2Group').hidden = false;
    document.getElementById('loginPassword2').required = true;
    document.getElementById('loginPassword').autocomplete = 'new-password';
    document.getElementById('loginPassword').previousElementSibling.textContent = 'Nueva contraseña';
    document.getElementById('loginSub').textContent = 'Elige tu nueva contraseña (mínimo 8 caracteres). Será la misma para tus otras apps de este proyecto.';
    document.getElementById('loginBtn').textContent = 'Guardar contraseña';
    document.getElementById('loginForgot').hidden = true;
    document.getElementById('loginSwitch').hidden = true;
    showLoginError('');
    showLoginInfo('');
    setTimeout(() => document.getElementById('loginPassword').focus(), 50);
}

async function handleNewPassword() {
    const p1 = document.getElementById('loginPassword').value;
    const p2 = document.getElementById('loginPassword2').value;
    if (p1 !== p2) { showLoginError('Las contraseñas no coinciden.'); return; }
    const btn = document.getElementById('loginBtn');
    btn.disabled = true; btn.textContent = 'Guardando…';
    try {
        const user = await setNewPassword(p1);
        history.replaceState(null, '', location.pathname);
        window.AUTH_RECOVERY = false;
        if (await isAuthorizedEditor()) {
            location.reload(); // vuelve a cargar el panel ya con la sesión iniciada
        } else {
            await signOutEditor();
            showLoginError('Contraseña cambiada, pero este correo no tiene permiso para editar los menús.');
        }
    } catch (err) {
        const m = String(err?.message || err);
        if (/should be different/i.test(m)) showLoginError('La nueva contraseña debe ser distinta de la anterior.');
        else if (/session|expired|jwt/i.test(m)) showLoginError('El enlace ha caducado. Pide otro con «¿Olvidaste la contraseña?».');
        else showLoginError('No se pudo cambiar la contraseña: ' + m);
    } finally {
        btn.disabled = false; btn.textContent = 'Guardar contraseña';
    }
}

async function forgotPassword() {
    const email = document.getElementById('loginEmail').value.trim();
    showLoginError('');
    showLoginInfo('');
    if (!email || !document.getElementById('loginEmail').checkValidity()) {
        showLoginError('Escribe tu correo arriba y vuelve a pulsar «¿Olvidaste la contraseña?».');
        document.getElementById('loginEmail').focus();
        return;
    }
    const link = document.getElementById('loginForgot');
    link.disabled = true;
    try {
        await sendPasswordReset(email);
        showLoginInfo(`Si ${email} tiene cuenta, te llegará un correo para elegir una contraseña nueva. Mira también en correo no deseado. El enlace te traerá de vuelta aquí.`);
    } catch (err) {
        const m = String(err?.message || err);
        if (/rate limit|seconds/i.test(m)) showLoginError('Ya se envió un correo hace poco. Espera un minuto y vuelve a intentarlo.');
        else showLoginError('No se pudo enviar el correo: ' + m);
    } finally {
        link.disabled = false;
    }
}

let signupMode = false;

function toggleSignupMode() {
    signupMode = !signupMode;
    showLoginError('');
    showLoginInfo('');
    document.getElementById('loginPassword2Group').hidden = !signupMode;
    document.getElementById('loginPassword2').required = signupMode;
    document.getElementById('loginPassword').autocomplete = signupMode ? 'new-password' : 'current-password';
    document.getElementById('loginSub').textContent = signupMode
        ? 'Elige la contraseña con la que entrarás al panel (mínimo 8 caracteres).'
        : 'Inicia sesión para editar los menús.';
    document.getElementById('loginBtn').textContent = signupMode ? 'Crear contraseña' : 'Entrar';
    document.getElementById('loginSwitch').textContent = signupMode ? 'Ya tengo contraseña: iniciar sesión' : '¿Primera vez? Crear contraseña';
}

function showLoginInfo(msg) {
    const el = document.getElementById('loginInfo');
    el.textContent = msg;
    el.hidden = !msg;
}

async function handleSignup() {
    const email = document.getElementById('loginEmail').value.trim();
    const p1 = document.getElementById('loginPassword').value;
    const p2 = document.getElementById('loginPassword2').value;
    if (p1 !== p2) { showLoginError('Las contraseñas no coinciden.'); return; }
    const btn = document.getElementById('loginBtn');
    btn.disabled = true; btn.textContent = 'Creando…';
    try {
        const data = await signUpEditor(email, p1);
        document.getElementById('loginPassword').value = '';
        document.getElementById('loginPassword2').value = '';
        // Supabase answers "ok" without sending anything when the e-mail already has an account
        if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
            toggleSignupMode();
            showLoginInfo('Este correo ya tiene cuenta. Inicia sesión con tu contraseña de siempre (la misma de tus otras apps de este proyecto).');
            return;
        }
        if (data.session) {
            if (await isAuthorizedEditor()) { setEditor(data.user); return; }
            await signOutEditor();
            showLoginError('Cuenta creada, pero este correo no tiene permiso para editar los menús.');
        } else {
            toggleSignupMode();
            showLoginInfo(`Te hemos enviado un correo a ${email}. Abre el enlace para confirmar y después inicia sesión aquí.`);
        }
    } catch (err) {
        const m = String(err?.message || err);
        if (/already registered|already exists/i.test(m)) showLoginError('Ese correo ya tiene contraseña. Inicia sesión.');
        else if (/password/i.test(m)) showLoginError('La contraseña no es válida: usa al menos 8 caracteres.');
        else if (/signups? not allowed|disabled/i.test(m)) showLoginError('El registro está desactivado en Supabase. Crea el usuario desde Authentication → Users.');
        else if (/rate limit/i.test(m)) showLoginError('Demasiados intentos. Espera unos minutos.');
        else showLoginError('No se pudo crear la contraseña: ' + m);
    } finally {
        btn.disabled = false;
        btn.textContent = signupMode ? 'Crear contraseña' : 'Entrar';
    }
}

async function handleLogin(e) {
    e.preventDefault();
    if (recoveryMode) { showLoginError(''); return handleNewPassword(); }
    if (signupMode) { showLoginError(''); return handleSignup(); }
    const btn = document.getElementById('loginBtn');
    const email = document.getElementById('loginEmail').value.trim();
    const password = document.getElementById('loginPassword').value;
    showLoginError('');
    showLoginInfo('');
    btn.disabled = true; btn.textContent = 'Entrando…';
    try {
        const user = await signInEditor(email, password);
        if (!(await isAuthorizedEditor())) {
            await signOutEditor();
            showLoginError('Este correo no tiene permiso para editar los menús.');
            return;
        }
        document.getElementById('loginPassword').value = '';
        setEditor(user);
    } catch (err) {
        const m = String(err?.message || err);
        if (/invalid login credentials/i.test(m)) showLoginError('Correo o contraseña incorrectos.');
        else if (/email not confirmed/i.test(m)) showLoginError('El correo aún no está confirmado en Supabase.');
        else if (/fetch|network/i.test(m)) showLoginError('No hay conexión con la nube. Revisa internet.');
        else showLoginError('No se pudo iniciar sesión: ' + m);
    } finally {
        btn.disabled = false; btn.textContent = 'Entrar';
    }
}

async function logout() {
    if (hasUnsyncedChanges && !confirm('Tienes cambios sin subir a la nube. ¿Cerrar sesión igualmente? Seguirán guardados en este navegador.')) return;
    await signOutEditor();
    currentEditor = null;
    document.getElementById('editorBox')?.setAttribute('hidden', '');
    document.getElementById('loginOverlay').classList.add('active');
}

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
    const box = document.getElementById('syncState');
    if (!box) return;
    box.classList.toggle('dirty', hasUnsyncedChanges);
    document.getElementById('syncStateTitle').textContent = hasUnsyncedChanges ? 'Cambios sin subir' : 'Todo guardado';
    document.getElementById('syncStateText').textContent = hasUnsyncedChanges
        ? 'Solo están en este navegador. Pulsa «Guardar en la nube» para que los vea todo el equipo.'
        : 'Los cambios están en la nube.';
    const btn = document.getElementById('btnSave');
    if (btn) btn.className = hasUnsyncedChanges ? 'btn btn-primary' : 'btn btn-secondary';
}

document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (document.getElementById('exportModal')?.classList.contains('active')) closeExportModal();
    else if (document.getElementById('adminModal')?.classList.contains('active')) closeModal();
});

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

const TAB_INFO = {
    menus: { title: 'Menús', desc: 'Precios, platos y secciones de cada menú.', add: 'Nuevo menú' },
    catalog: { title: 'Catálogo de platos', desc: 'Todos los platos con sus ingredientes, alérgenos y suplementos.', add: 'Nuevo plato' },
    hotels: { title: 'Hoteles', desc: 'Datos de contacto y logo que aparecen en presupuestos y cartas.', add: 'Nuevo hotel' },
    presentation: { title: 'Generar carta', desc: 'Elige el hotel y los menús, y obtén la carta lista para imprimir.', add: null }
};

function switchTab(tab) {
    currentTab = tab;
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.getElementById(`nav-${tab}`).classList.add('active');
    document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
    document.getElementById(`tab-${tab}`).classList.add('active');

    const info = TAB_INFO[tab];
    document.getElementById('tabTitle').textContent = info.title;
    document.getElementById('tabDesc').textContent = info.desc;
    const add = document.getElementById('btnAddNew');
    add.hidden = !info.add;
    if (info.add) document.getElementById('btnAddNewLabel').textContent = info.add;
    document.getElementById('btnPremium').hidden = tab !== 'menus';

    renderCurrentTab();
}

function renderCurrentTab() {
    if (currentTab === 'menus') renderMenus();
    else if (currentTab === 'catalog') renderCatalog();
    else if (currentTab === 'hotels') renderHotels();
    else if (currentTab === 'presentation') renderPresentation();
}

// --- RENDERING ---

const ICON = name => `<svg class="i"><use href="#i-${name}"/></svg>`;

function renderMenus() {
    const grid = document.getElementById('menusGrid');
    grid.innerHTML = '';
    if (!localMenus.length) {
        grid.innerHTML = '<div class="empty" style="grid-column:1/-1">Aún no hay menús. Crea el primero con «Nuevo menú».</div>';
        return;
    }

    localMenus.forEach((menu, idx) => {
        const visibleSecs = menu.sections.filter(s => !s.hidden).length;
        const card = document.createElement('article');
        card.className = `admin-card${menu.hidden ? ' is-hidden' : ''}`;
        card.innerHTML = `
            <div class="card-top">
                <h3 class="card-name">${escapeHtml(menu.name)}</h3>
                <span class="card-price">${(Number(menu.price) || 0).toFixed(2).replace('.', ',')} €</span>
            </div>
            <p class="card-desc">${escapeHtml(menu.desc || '')}</p>
            <div class="card-foot">
                <div class="card-meta">
                    ${menu.hidden ? `<span class="chip chip-hidden">${ICON('eye-off')}Oculto</span>` : ''}
                    <span>${visibleSecs} ${visibleSecs === 1 ? 'sección' : 'secciones'}</span>
                </div>
                <div class="actions">
                    <button class="btn-icon" title="Editar" aria-label="Editar ${escapeHtml(menu.name)}" onclick="editMenu(${idx})">${ICON('edit')}</button>
                    <button class="btn-icon" title="Duplicar" aria-label="Duplicar ${escapeHtml(menu.name)}" onclick="duplicateMenu(${idx})">${ICON('copy')}</button>
                    <button class="btn-icon btn-danger" title="Eliminar" aria-label="Eliminar ${escapeHtml(menu.name)}" onclick="deleteMenu(${idx})">${ICON('trash')}</button>
                </div>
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

    const grouped = {};
    [...CATEGORIES_LIST, 'Sin categoría'].forEach(c => grouped[c] = []);

    localCatalog.forEach((item, idx) => {
        const cat = item.category || 'Sin categoría';
        const matchesSearch = [item.t, item.desc, item.ing].some(v => (v || '').toLowerCase().includes(searchTerm));
        const matchesCategory = categoryFilter === 'all' || cat === categoryFilter;
        if (matchesSearch && matchesCategory) (grouped[cat] = grouped[cat] || []).push({ ...item, originalIdx: idx });
    });

    let shown = 0;
    Object.keys(grouped).forEach(cat => {
        const list = grouped[cat];
        if (!list.length) return;
        list.sort((a, b) => a.t.localeCompare(b.t));
        shown += list.length;

        const headerRow = document.createElement('tr');
        headerRow.innerHTML = `<td colspan="4" class="cat-row">${escapeHtml(cat === 'Entrante' ? 'Entrantes' : cat === 'Postre' ? 'Postres' : cat)} <span style="font-family:var(--sans); font-size:0.8rem; color:var(--faint); font-weight:500;">${list.length}</span></td>`;
        tbody.appendChild(headerRow);

        list.forEach(item => {
            const alIds = parseAllergenIds(item.al);
            const sup = Number(item.sup) || 0;
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>
                    <div class="dish-name">${escapeHtml(item.t)}</div>
                    ${item.desc ? `<div class="dish-sub">${escapeHtml(item.desc)}</div>` : ''}
                    ${item.ing ? `<div class="dish-sub" style="color:var(--faint)">${escapeHtml(item.ing)}</div>` : ''}
                </td>
                <td>${sup ? `<span class="badge-sup">+${sup.toFixed(2).replace('.', ',')} €</span>` : '<span style="color:var(--faint)">—</span>'}</td>
                <td>${alIds.length
                    ? `<div class="al-list">${alIds.map(id => `<span class="al-chip">${id} ${ALLERGEN_NAMES[id]}</span>`).join('')}</div>`
                    : '<span style="color:var(--faint); font-size:0.82rem;">Sin alérgenos</span>'}</td>
                <td>
                    <div class="actions" style="justify-content:flex-end">
                        <button class="btn-icon" title="Editar" aria-label="Editar ${escapeHtml(item.t)}" onclick="editCatalogItem(${item.originalIdx})">${ICON('edit')}</button>
                        <button class="btn-icon btn-danger" title="Eliminar" aria-label="Eliminar ${escapeHtml(item.t)}" onclick="deleteCatalogItem(${item.originalIdx})">${ICON('trash')}</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    });

    if (!shown) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:40px; color:var(--muted);">Ningún plato coincide con la búsqueda.</td></tr>`;
    }
}

function renderHotels() {
    const grid = document.getElementById('hotelsGrid');
    grid.innerHTML = '';

    Object.keys(localHotels).forEach(key => {
        const hotel = localHotels[key];
        const card = document.createElement('article');
        card.className = 'admin-card hotel-card';
        card.innerHTML = `
            <img class="hotel-logo" src="${escapeHtml(hotel.logoPath || '')}" alt="" onerror="this.style.visibility='hidden'">
            <div class="hotel-info">
                <h3 class="card-name">${escapeHtml(hotel.name)}</h3>
                ${escapeHtml(hotel.address)}<br>
                ${escapeHtml(hotel.tel)}<br>
                <a href="${escapeHtml(hotelWebUrl(hotel.web))}" target="_blank" rel="noopener">${escapeHtml(hotel.web)}</a>
            </div>
            <div class="actions" style="flex-direction:column">
                <button class="btn-icon" title="Editar" aria-label="Editar ${escapeHtml(hotel.name)}" onclick="editHotel('${escapeHtml(key)}')">${ICON('edit')}</button>
                <button class="btn-icon btn-danger" title="Eliminar" aria-label="Eliminar ${escapeHtml(hotel.name)}" onclick="deleteHotel('${escapeHtml(key)}')">${ICON('trash')}</button>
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
                <p style="font-size:0.8rem; color:var(--muted); margin-top:5px; background:var(--paper); padding:10px; border-radius:6px; border:1px dashed var(--line-strong);">
                    <i>Esta sección está configurada para mostrar automáticamente <b>todo el Catálogo General de Platos</b>.</i>
                </p>
                <div style="margin-top:10px;">
                    <label style="font-size:0.75rem; color:var(--green); cursor:pointer; display:flex; align-items:center; gap:5px;">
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
                        <button type="button" class="btn-icon btn-danger" onclick="this.parentElement.remove()"><svg class="i"><use href="#i-trash"/></svg></button>
                    </div>
                `;
            });
            dishesHtml += `
                <div style="margin-top:15px;">
                    <button type="button" class="btn btn-secondary" style="font-size:0.8rem; padding:6px 12px; border-color:var(--line-strong); display:flex; align-items:center; gap:5px;" onclick="addDishField(${sIdx})">
                        <span style="font-size:1.2rem; font-weight:bold; color:var(--green);">+</span> Añadir otro plato a esta sección
                    </button>
                </div>
                <div style="margin-top:15px; padding-top:10px; border-top:1px dashed var(--line);">
                    <label style="font-size:0.75rem; color:var(--muted); cursor:pointer; display:flex; align-items:center; gap:5px;">
                        <input type="checkbox" name="sec_use_catalog_${sIdx}" onchange="reopenAfterSave = true; this.form.requestSubmit()"> Usar todo el catálogo (Desactiva selección manual)
                    </label>
                </div>
            </div>`;
        }

        sectionsHtml += `
            <div class="section-item" style="border-left: 4px solid var(--green); background: #fff; padding: 1.5rem; margin-bottom: 1.5rem; border-radius:8px; border:1px solid var(--line);">
                <div style="position:absolute; top:12px; right:12px; display:flex; gap:2px;">
                    <button type="button" class="btn-icon" title="Subir" ${sIdx === 0 ? 'disabled style="opacity:.3"' : ''} onclick="moveSection(${idx}, ${sIdx}, -1)"><svg class="i"><use href="#i-chev-up"/></svg></button>
                    <button type="button" class="btn-icon" title="Bajar" ${sIdx === menu.sections.length - 1 ? 'disabled style="opacity:.3"' : ''} onclick="moveSection(${idx}, ${sIdx}, 1)"><svg class="i"><use href="#i-chev-down"/></svg></button>
                    <button type="button" class="btn-icon btn-danger" title="Eliminar sección" onclick="removeSection(${idx}, ${sIdx})"><svg class="i"><use href="#i-trash"/></svg></button>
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
                        <label style="font-size:0.75rem; color:var(--danger); cursor:pointer; display:flex; align-items:center; gap:5px; font-weight:600;">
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
                <label style="display:flex; align-items:center; gap:8px; font-size:0.85rem; color:var(--danger); font-weight:600; cursor:pointer;">
                    <input type="checkbox" name="menu_hidden" ${menu.hidden ? 'checked' : ''}> Ocultar menú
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
        <button type="button" class="btn btn-secondary" style="width:100%; border-style:dashed;" onclick="addSection(${idx})">+ Añadir sección</button>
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
        <button type="button" class="btn-icon btn-danger" onclick="this.parentElement.remove()"><svg class="i"><use href="#i-trash"/></svg></button>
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
            <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; background:var(--paper); padding:5px 10px; border-radius:6px; cursor:pointer;">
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
            <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap:8px; background:#fff; border:1px solid var(--line); padding:15px; border-radius:8px;">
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
                <img id="logoPreview" src="${hotel.logoPath || 'img/placeholder-logo.png'}" style="height:60px; width:auto; background:var(--paper); border:1px solid var(--line); border-radius:4px; padding:5px;">
                <input type="file" id="logoFile" accept="image/*" class="admin-input" style="font-size:0.8rem">
                <input type="hidden" name="logoPath" id="logoBase64" value="${hotel.logoPath || ''}">
            </div>
            <p style="font-size:0.7rem; color:var(--muted); margin-top:5px;">Se recomienda formato PNG con fondo transparente.</p>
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

function showToast(msg, color = '#2D5A27') {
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
            <label style="display:flex; align-items:center; gap:8px; font-size:0.8rem; background:var(--paper); padding:5px 10px; border-radius:6px; cursor:pointer;">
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
                <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap:8px; background:#fff; border:1px solid var(--line); padding:15px; border-radius:8px;">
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
            <p style="font-size:0.8rem; color:var(--muted); margin-top:10px;"><i>* El nuevo menú se creará con una estructura base de 4 secciones (Entrantes, 1º, 2º, Postre) que podrás editar después.</i></p>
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
                    <img id="logoPreview" src="img/placeholder-logo.png" style="height:60px; width:auto; background:var(--paper); border:1px solid var(--line); border-radius:4px; padding:5px;">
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
    persistLocal();

    const btn = document.getElementById('btnSave');
    const label = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = 'Guardando…'; }

    const success = await saveCloudData(localMenus, localCatalog, localHotels);

    if (btn) { btn.disabled = false; btn.innerHTML = label; }

    if (success) {
        hasUnsyncedChanges = false;
        updateDirtyBadge();
        showToast('Guardado en la nube. Ya está visible para todo el equipo.');
    } else {
        const err = window.lastCloudError;
        const reason = describeCloudError(err);
        document.getElementById('exportReason').innerHTML = reason;
        const configText = `/** DATA.JS - Manual Export */\nconst MENUS_DATA_DEFAULT = ${JSON.stringify(localMenus)};\nconst CATALOG_ITEMS_DEFAULT = ${JSON.stringify(localCatalog)};\nconst HOTELS_DEFAULT = ${JSON.stringify(localHotels)};`;
        document.getElementById('exportDataJs').textContent = configText;
        document.getElementById('exportModal').classList.add('active');
    }
}

/** Turn a Supabase/network error into a plain explanation. */
function describeCloudError(err) {
    if (!window.supabase || !supabaseClient) {
        return 'No se pudo cargar la conexión con la nube (puede que no haya internet o que un bloqueador lo impida).';
    }
    if (!err) return 'La nube no respondió.';
    const msg = String(err.message || err);
    const code = err.code || '';
    let text = 'La nube rechazó el guardado.';
    if (code === '42501' || /row-level security|permission denied/i.test(msg)) {
        text = 'Tu sesión no tiene permiso para guardar. Cierra sesión y vuelve a entrar con un correo autorizado.';
    } else if (code === '42P01' || /does not exist/i.test(msg)) {
        text = 'No existe la tabla <b>menus_config</b> en Supabase.';
    } else if (/Failed to fetch|NetworkError|network/i.test(msg)) {
        text = 'No hay conexión con la nube. Revisa internet e inténtalo de nuevo.';
    } else if (/payload|too large|413/i.test(msg)) {
        text = 'Los datos son demasiado grandes (normalmente por un logo muy pesado). Usa un logo más pequeño.';
    }
    return `${text}<br><span style="color:var(--faint); font-size:0.8rem;">Detalle técnico: ${escapeHtml(code ? code + ' · ' : '')}${escapeHtml(msg)}</span>`;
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

    const previousHotel = document.querySelector('input[name="presHotel"]:checked')?.value;
    const hotelKeys = Object.keys(localHotels);
    const selectedHotel = hotelKeys.includes(previousHotel) ? previousHotel : hotelKeys[0];

    hotelContainer.innerHTML = hotelKeys.map(key => {
        const hotel = localHotels[key];
        return `<label class="choice choice-radio">
            <input type="radio" name="presHotel" value="${escapeHtml(key)}" ${key === selectedHotel ? 'checked' : ''} onchange="updatePresSummary()">
            <span class="tick"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
            <img class="choice-logo" src="${escapeHtml(hotel.logoPath || '')}" alt="" onerror="this.style.visibility='hidden'">
            <span class="choice-name">${escapeHtml(hotel.name)}</span>
        </label>`;
    }).join('');

    const previouslyChecked = new Set([...document.querySelectorAll('.pres-menu-cb:checked')].map(cb => cb.value));
    const firstRender = !menuContainer.children.length;

    menuContainer.innerHTML = localMenus.filter(m => !m.hidden).map(menu => {
        const checked = firstRender || previouslyChecked.has(String(menu.id));
        return `<label class="choice">
            <input type="checkbox" class="pres-menu-cb" value="${menu.id}" ${checked ? 'checked' : ''} onchange="updatePresSummary()">
            <span class="tick"><svg viewBox="0 0 24 24"><use href="#i-check"/></svg></span>
            <span>
                <span class="choice-name" style="display:block">${escapeHtml(menu.name)}</span>
                <span class="choice-sub">${(Number(menu.price) || 0).toFixed(2).replace('.', ',')} €</span>
            </span>
        </label>`;
    }).join('') || '<div class="empty" style="grid-column:1/-1">No hay menús visibles.</div>';

    updatePresSummary();
}

function setAllPresMenus(value) {
    document.querySelectorAll('.pres-menu-cb').forEach(cb => { cb.checked = value; });
    updatePresSummary();
}

/** Live preview of the cover and a summary of what will be printed. */
function updatePresSummary() {
    const cover = document.getElementById('presCoverPreview');
    const list = document.getElementById('presSummary');
    if (!cover || !list) return;

    const hotel = localHotels[document.querySelector('input[name="presHotel"]:checked')?.value] || {};
    const title = (document.getElementById('presTitle')?.value || '').trim() || 'EVENTOS';
    const client = (document.getElementById('presClient')?.value || '').trim();
    const date = document.getElementById('presDate')?.value || '';
    const count = document.querySelectorAll('.pres-menu-cb:checked').length;
    const menuPages = Math.ceil(count / 2);

    cover.innerHTML = `
        ${hotel.logoPath ? `<img src="${escapeHtml(hotel.logoPath)}" alt="" onerror="this.style.display='none'">` : ''}
        <div class="summary-cover-title">${escapeHtml(title)}</div>
        ${client ? `<div class="summary-cover-client">${escapeHtml(client)}</div>` : ''}
        ${date ? `<div class="summary-cover-date">${escapeHtml(formatDateEs(date))}</div>` : ''}
    `;
    list.innerHTML = `
        <li><span>Hotel</span><span>${escapeHtml(hotel.name || '—')}</span></li>
        <li><span>Menús</span><span>${count}</span></li>
        <li><span>Páginas</span><span>${count ? `portada + ${menuPages}` : '—'}</span></li>
    `;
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
