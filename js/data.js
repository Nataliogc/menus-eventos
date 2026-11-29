/**
 * DATA.JS - Centralized storage for menus and items
 */

// APP VERSION — súbela en cada cambio, cambia también ?v= en los <script>/<link> de los HTML y apunta qué cambió en CHANGELOG.md
const APP_VERSION = '2.6';
const APP_VERSION_DATE = '29/11/2026';

function renderAppVersion() {
    document.querySelectorAll('[data-app-version]').forEach(el => {
        el.textContent = `Versión ${APP_VERSION} · ${APP_VERSION_DATE}`;
    });
    document.querySelectorAll('[data-app-version-short]').forEach(el => { el.textContent = `v${APP_VERSION}`; });
}
document.addEventListener('DOMContentLoaded', renderAppVersion);

// SUPABASE CONFIGURATION
// Proyecto «Nataliogc's Project». Tablas: menus_config (datos) y menus_editors (quién puede guardar).
// La clave publicable solo permite leer; para guardar hay que iniciar sesión con un correo autorizado.
const SUPABASE_URL = 'https://moxvzltqkngmmbrwckqf.supabase.co';
const SUPABASE_KEY = 'sb_publishable_SyilgFxShzFpGSYrbYohIA_CbrBm7n1';
const supabaseClient = window.supabase ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY) : null;

// Password-reset links come back with "type=recovery" in the URL; remember it before supabase-js cleans the URL.
window.AUTH_RECOVERY = /type=recovery/.test(location.hash) || /type=recovery/.test(location.search);
window.AUTH_LINK_ERROR = (location.hash.match(/error_description=([^&]+)/) || [])[1] || null;
if (supabaseClient) {
    supabaseClient.auth.onAuthStateChange(event => {
        if (event === 'PASSWORD_RECOVERY') {
            window.AUTH_RECOVERY = true;
            if (typeof showNewPasswordForm === 'function') showNewPasswordForm();
        }
    });
}

const CATALOG_ITEMS_DEFAULT = [
    { t: 'Croqueta de jamón con tomate cassé', category: 'Entrante', desc: 'Crujiente por fuera, cremosa por dentro.', ing: 'leche, jamón, harina, huevo', al: '3 Lácteos; 5 Cereales con gluten; 7 Huevo', sup: 0 },
    { t: 'Setas a la sartén con patatas y cremoso de yema', category: 'Entrante', desc: 'Salteado suave con toque de yema.', ing: 'setas, patatas, huevo', al: '7 Huevo', sup: 0 },
    { t: 'Huevo a 62º con parmentier y pulpitos fritos', category: 'Entrante', desc: 'Baja temperatura y contraste crujiente.', ing: 'huevo, leche, moluscos', al: '3 Lácteos; 4 Moluscos; 7 Huevo', sup: 0 },
    { t: 'Escalope de foie asado, cebolla caramelizada y pan de especias', category: 'Entrante', desc: 'Dulce‑salado con especias.', ing: 'foie, cebolla, azúcar, harina, mantequilla', al: '3 Lácteos; 5 Cereales con gluten', sup: 0 },
    { t: 'Ensalada de jamón de pato, dulce de higos y granada', category: 'Entrante', desc: 'Fresco y con contraste ácido.', ing: 'pato, higo, granada, lechugas, vinagre, aceite', al: '', sup: 0 },
    { t: 'Coca de verduras y pulpo frito', category: 'Entrante', desc: 'Base crujiente y mar.', ing: 'pan, harina, moluscos, verduras', al: '4 Moluscos; 5 Cereales con gluten', sup: 0 },
    { t: 'Verduras a la plancha con crema de queso', category: 'Entrante', desc: 'Verduras de temporada.', ing: 'verduras, queso, nata', al: '1 Pescado; 5 Cereales con gluten', sup: 0 },
    { t: 'Fritura de pescados', category: 'Entrante', desc: 'Selección de lonja.', ing: 'pescado, harina, aceite, sal', al: '1 Pescado; 5 Cereales con gluten', sup: 0 },
    { t: 'Salmorejo de mango, huevo y jamón', category: 'Entrante', desc: 'Versión tropical.', ing: 'tomate, mango, pan, ajo, aceite de oliva suave, vinagre, sal, queso, jamón serrano', al: '5 Cereales con gluten; 14 Sulfitos', sup: 0 },
    { t: 'Presa, boletus y vino tinto', category: 'Entrante', desc: 'Intenso y jugoso.', ing: 'presa, boletus, vino tinto, azúcar', al: '14 Sulfitos', sup: 0 },
    { t: 'Salmón ahumado con queso y salsa de cítricos', category: 'Entrante', desc: 'Ahumado suave con cítricos.', ing: 'salmón, queso, cítricos', al: '1 Pescado; 3 Lácteos', sup: 0 },
    { t: 'Pulpito frito con parmesano', category: 'Entrante', desc: 'Crujiente y sabroso.', ing: 'molusco, queso, harina, aceite de oliva', al: '3 Lácteos; 4 Moluscos; 5 Cereales con gluten', sup: 0 },
    { t: 'Brandada de bacalao crujiente', category: 'Entrante', desc: 'Clásico con textura.', ing: 'pasta filo, bacalao, leche, A.O.V.E., ajo, huevo', al: '1 Pescado; 3 Lácteos; 5 Cereales con gluten; 7 Huevo', sup: 0 },
    { t: 'Buñuelos de queso', category: 'Entrante', desc: 'Bocado ligero y lácteo.', ing: 'queso, huevo, harina, pan, aceite de oliva', al: '3 Lácteos; 5 Cereales con gluten; 7 Huevo', sup: 0 },
    { t: 'Ensalada de burrata, tomate, aguacate y aceitunas', category: 'Entrante', desc: 'Fresco y cremoso.', ing: 'burrata, tomate, aguacate, aceitunas, A.O.V.E., vinagre', al: '3 Lácteos; 14 Sulfitos', sup: 0 },
    { t: 'Ensalada de langostinos, mango y aguacate', category: 'Entrante', sup: 1.00, desc: 'Sustituye a estándar (+1.00€).', ing: 'lechugas, mango, aguacate, vinagre, A.O.V.E.', al: '14 Sulfitos' },
    { t: 'Almejas a la marinera', category: 'Entrante', sup: 1.75, desc: 'Sustituye a estándar (+1.75€).', ing: 'almejas, ajos, guindilla, vino, perejil', al: '4 Moluscos; 14 Sulfitos' },
    { t: 'Ensalada de perdiz en escabeche', category: 'Entrante', sup: 1.50, desc: 'Sustituye a estándar (+1.50€).', ing: 'perdiz, verduras, vinagre, A.O.V.E., lechugas, aceite, champiñón', al: '14 Sulfitos' },
    { t: 'Ibéricos con queso manchego', category: 'Entrante', sup: 1.75, desc: 'Sustituye a estándar (+1.75€).', ing: 'queso', al: '5 Cereales con gluten' },
    { t: 'Tataki de salmón y langostinos', category: 'Entrante', sup: 1.00, desc: 'Sustituye a estándar (+1.00€).', ing: 'salmón, langostino, vinagre, soja, sésamo, azúcar, cebolleta, huevas de trucha', al: '1 Pescado; 6 Crustáceos; 9 Soja; 12 Sésamo; 14 Sulfitos' },
    { t: 'Corte de foie con ensalada', category: 'Entrante', sup: 1.75, desc: 'Sustituye a estándar (+1.75€).', ing: 'lechugas, foie gras, aceite, vinagre, P.X.', al: '14 Sulfitos' },
    { t: 'Espárrago a la plancha, langostino, jamón y salsa trufada', category: 'Entrante', sup: 1.50, desc: 'Sustituye a estándar (+1.50€).', ing: 'espárragos, langostinos, jamón, trufa, apio', al: '6 Crustáceos; 10 Apio' },
    { t: 'Boletus con mollejitas de cordero', category: 'Entrante', sup: 1.50, desc: 'Sustituye a estándar (+1.50€).', ing: 'boletus, mollejas de cordero, aceite de oliva, sal', al: '' },
    { t: 'Salteado de chipirón o pulpo, setas, espárragos y patata cinta con huevo frito', category: 'Entrante', sup: 1.00, desc: 'Sustituye a estándar (+1.00€).', ing: 'chipirón, pulpo, setas, espárragos, patata, huevo, aceite de oliva', al: '4 Moluscos; 7 Huevo' },
    { t: 'Milhojas de foie con queso de cabra y compota de manzana', category: 'Entrante', sup: 1.50, desc: 'Sustituye a estándar (+1.50€).', ing: 'foie, queso, manzana, azúcar', al: '3 Lácteos' },
    { t: 'Gambón con verduras', category: 'Entrante', sup: 1.50, desc: 'Sustituye a estándar (+1.50€).', ing: 'gambón, verduras, aceite de oliva', al: '6 Crustáceos' },
    // NUEVOS PLATOS PDF 2026
    { t: 'Ensalada de aguacate, mango y gambón con vinagreta de granada', category: 'Entrante', al: '6, 9, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Mini coca crujiente de salmón, tomate seco, queso y piparra', category: 'Entrante', al: '1, 3, 5, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Boquerones crujientes con alioli de cítricos', category: 'Entrante', al: '1, 3, 5, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Zamburiñas gratinadas', category: 'Entrante', al: '3, 4, 5', desc: 'Sugerencia PDF 2026' },
    { t: 'Lomito de merluza con flan de gambas, su cristal y crema de sus cabezas', category: 'Primer Plato', al: '1, 3, 5, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Solomillo ibérico con salsa de avellanas y gratén de patatas', category: 'Segundo Plato', al: '2, 3, 5, 6, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Brownie de chocolate blanco y pistacho con sopa de chocolate helado de turrón', category: 'Postre', al: '2, 3, 5, 7, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Ensalada templada de perdiz escabechada con crujiente de jamón', category: 'Entrante', al: '14', desc: 'Sugerencia PDF 2026' },
    { t: 'Buñuelos de marisco y queso brie empanado, acompañados de alioli de almendras', category: 'Entrante', al: '2, 3, 5, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Mejillones a la francesa', category: 'Entrante', al: '3, 4, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Gambones a la sal y zamburiñas', category: 'Primer Plato', al: '3, 5, 6, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Bacalao gratinado con alioli de ajo negro, crema de pisto y torrezno crujiente', category: 'Primer Plato', al: '1, 3, 5, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Entrecot de añoja a la brasa con salsa mojo y patata chafada', category: 'Segundo Plato', al: '14', desc: 'Sugerencia PDF 2026' },
    { t: 'Mousse de mandarina y vodka con helado de chocolate blanco', category: 'Postre', al: '3, 7, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Ensalada de boletus con presa ibérica, parmesano y vinagreta de albahaca', category: 'Entrante', al: '3, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Alcachofas al azafrán con langostinos y zamburiña', category: 'Entrante', al: '4, 6', desc: 'Sugerencia PDF 2026' },
    { t: 'Creps de txangurro con crema mariscada', category: 'Entrante', al: '3, 4, 5, 6, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Lomo de lubina a la sal de limón', category: 'Primer Plato', al: '1, 3', desc: 'Sugerencia PDF 2026' },
    { t: 'Paletilla de lechal al horno con panaderas', category: 'Segundo Plato', al: '14', desc: 'Sugerencia PDF 2026' },
    { t: 'Tarta de turrón y chocolate blanco con helado de leche merengada', category: 'Postre', al: '3, 5, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Tosta crujiente de salmón, queso y mango', category: 'Entrante', al: '1, 3, 5', desc: 'Sugerencia PDF 2026' },
    { t: 'Ensalada de foie, frutos rojos y vinagreta de naranja', category: 'Entrante', al: '14', desc: 'Sugerencia PDF 2026' },
    { t: 'Croquetas surtidas de la casa', category: 'Entrante', al: '1, 3, 5, 7', desc: 'Sugerencia PDF 2026' },
    { t: 'Rape con salsa de piquillo y chips vegetales', category: 'Primer Plato', al: '1, 3, 14', desc: 'Sugerencia PDF 2026' },
    { t: 'Cochinillo asado con puré de manzana y patata', category: 'Segundo Plato', al: '14', desc: 'Sugerencia PDF 2026' },
    { t: 'Coulant de Lotus y Peta Zeta con helado de Oreo', category: 'Postre', al: '3, 5, 7', desc: 'Sugerencia PDF 2026' }
];

const MENUS_DATA_DEFAULT = [
    {
        id: 1,
        name: "Menú 1",
        price: 65.00,
        desc: "Indicado para bodas y celebraciones formales con equilibrio mar por tierra.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Ensalada con ½ langosta, frutas tropicales y vinagre de Fórum Chardonnay"] },
            {
                title: "Segundo Plato (Reparto)",
                type: "choose_split",
                items: ["½ Rape negro, gamba roja, jugo de crustáceos y crujiente de tinta", "½ Cochinillo asado, puré de membrillo y patata trufada"]
            },
            { title: "Postre", type: "fixed", items: ["Bomba de chocolate"] }
        ]
    },
    {
        id: 2,
        name: "Menú 2",
        price: 60.00,
        desc: "Recomendado para grupos que valoran el arroz y el producto de mar.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Arroz caldoso con bogavante"] },
            {
                title: "Segundo Plato (Reparto)",
                type: "choose_split",
                items: ["Merluza a la gallega", "Entrecot de ternera a la brasa"]
            },
            { title: "Postre", type: "fixed", items: ["Tarta de queso con frutos rojos"] }
        ]
    },
    {
        id: 3,
        name: "Menú 3 (Personalizable)",
        price: 58.00,
        desc: "Ideal para celebraciones informales. 100% Configurable.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Crema de calabaza con virutas de ibérico"] },
            {
                title: "Segundo Plato (Reparto)",
                type: "choose_split",
                items: ["Bacalao al pil-pil", "Magret de pato con salsa de frutos rojos"]
            },
            { title: "Postre", type: "fixed", items: ["Helado artesano de turrón"] }
        ]
    },
    {
        id: 4,
        name: "Menú 4",
        price: 62.00,
        desc: "Pensado para eventos de empresa o reuniones formales.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Sopa castellana con huevo poché"] },
            {
                title: "Segundo Plato (Reparto)",
                type: "choose_split",
                items: ["Merluza en salsa verde", "Cochinillo al horno"]
            },
            { title: "Postre", type: "fixed", items: ["Flan de queso manchego"] }
        ]
    },
    {
        id: 5,
        name: "Menú 5",
        price: 55.00,
        desc: "Buen ajuste para grupos amplios con presupuesto contenido.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Ensalada templada de setas"] },
            {
                title: "Segundo Plato (Reparto)",
                type: "choose_split",
                items: ["Lenguado a la meniere", "Carrillada de ibérico al vino tinto"]
            },
            { title: "Postre", type: "fixed", items: ["Coulant de chocolate"] }
        ]
    },
    {
        id: 6,
        name: "Menú 6 (Premium)",
        price: 70.00,
        desc: "Para eventos premium: producto top y doble elección.",
        sections: [
            { title: "Entrantes (Elige 4)", type: "choose_many", limit: 4, items: CATALOG_ITEMS_DEFAULT },
            { title: "Primer Plato", type: "fixed", items: ["Lasaña de bogavante y setas"] },
            { title: "Segundo Plato", type: "fixed", items: ["Rodaballo salvaje al horno"] },
            {
                title: "Tercer Plato (Reparto)",
                type: "choose_split",
                items: ["Solomillo de buey con foie", "Pichón estofado al oporto"]
            },
            { title: "Postre", type: "fixed", items: ["Tarta de tres chocolates"] }
        ]
    },
    {
        id: 7,
        name: "Menú 7",
        price: 52.00,
        desc: "Encaja con celebraciones familiares con entrantes clásicos.",
        sections: [
            { title: "Entrantes (Fijos)", type: "fixed", items: ["Ensaladilla rusa de bogavante", "Croquetas de jamón ibérico", "Tartar de atún rojo"] },
            { title: "Primer Plato", type: "fixed", items: ["Crema de marisco"] },
            { title: "Segundo Plato", type: "fixed", items: ["Entrecot de ternera gallega"] },
            { title: "Postre", type: "fixed", items: ["Tarta de zanahoria"] }
        ]
    },
    {
        id: 8,
        name: "Menú 8",
        price: 50.00,
        desc: "Práctico para comidas de empresa o grupos.",
        sections: [
            { title: "Entrantes (Fijos)", type: "fixed", items: ["Jamón y queso manchego", "Timbal de verduras", "Ensalada césar"] },
            { title: "Primer Plato", type: "fixed", items: ["Sopa de pescado"] },
            { title: "Segundo Plato", type: "fixed", items: ["Pollo de corral a la brasa"] },
            { title: "Postre", type: "fixed", items: ["Natillas caseras"] }
        ]
    },
    // NUEVOS MENÚS PDF 2026
    {
        id: 9,
        name: "Sugerencia A (PDF)",
        price: 40.00,
        desc: "Basado en la propuesta 1 del PDF de eventos.",
        sections: [
            { title: "Entrantes al centro", type: "fixed", items: ["Ensalada de aguacate, mango y gambón con vinagreta de granada", "Mini coca crujiente de salmón, tomate seco, queso y piparra", "Boquerones crujientes con alioli de cítricos", "Zamburiñas gratinadas"] },
            { title: "Plato único a elegir", type: "choose_split", items: ["Lomito de merluza con flan de gambas, su cristal y crema de sus cabezas", "Solomillo ibérico con salsa de avellanas y gratén de patatas"] },
            { title: "Postre", type: "fixed", items: ["Brownie de chocolate blanco y pistacho con sopa de chocolate helado de turrón"] }
        ]
    },
    {
        id: 10,
        name: "Sugerencia B (PDF)",
        price: 45.00,
        desc: "Basado en la propuesta 2 del PDF de eventos.",
        sections: [
            { title: "Entrantes al centro", type: "fixed", items: ["Ensalada templada de perdiz escabechada con crujiente de jamón", "Buñuelos de marisco y queso brie empanado, acompañados de alioli de almendras", "Mejillones a la francesa", "Gambones a la sal y zamburiñas"] },
            { title: "Plato único a elegir", type: "choose_split", items: ["Bacalao gratinado con alioli de ajo negro, crema de pisto y torrezno crujiente", "Entrecot de añoja a la brasa con salsa mojo y patata chafada"] },
            { title: "Postre", type: "fixed", items: ["Mousse de mandarina y vodka con helado de chocolate blanco"] }
        ]
    },
    {
        id: 11,
        name: "Sugerencia C (PDF)",
        price: 50.00,
        desc: "Basado en la propuesta 3 del PDF de eventos.",
        sections: [
            { title: "Entrantes al centro", type: "fixed", items: ["Ensalada de boletus con presa ibérica, parmesano y vinagreta de albahaca", "Alcachofas al azafrán con langostinos y zamburiña", "Creps de txangurro con crema mariscada", "Gambones a la sal y zamburiñas"] },
            { title: "Plato único a elegir", type: "choose_split", items: ["Lomo de lubina a la sal de limón", "Paletilla de lechal al horno con panaderas"] },
            { title: "Postre", type: "fixed", items: ["Tarta de turrón y chocolate blanco con helado de leche merengada"] }
        ]
    },
    {
        id: 12,
        name: "Sugerencia D (PDF)",
        price: 60.00,
        desc: "Basado en la propuesta 4 del PDF de eventos.",
        sections: [
            { title: "Entrantes al centro", type: "fixed", items: ["Tosta crujiente de salmón, queso y mango", "Ensalada de foie, frutos rojos y vinagreta de naranja", "Croquetas surtidas de la casa"] },
            { title: "Primer plato", type: "fixed", items: ["Gambones a la sal y zamburiñas"] },
            { title: "Segundo plato a elegir", type: "choose_split", items: ["Rape con salsa de piquillo y chips vegetales", "Cochinillo asado con puré de manzana y patata"] },
            { title: "Postre", type: "fixed", items: ["Coulant de Lotus y Peta Zeta con helado de Oreo"] }
        ]
    }
];

const HOTELS_DEFAULT = {
    'GUADIANA': {
        name: 'Sercotel Guadiana',
        logoPath: 'img/guadiana logo.jpg',
        address: 'C/ Guadiana, 36 - 13002 Ciudad Real',
        tel: '926 22 33 13',
        web: 'www.hotelguadiana.es'
    },
    'CUMBRIA': {
        name: 'Cumbria Spa&Hotel',
        logoPath: 'img/cumbria logo.jpg',
        address: 'Ctra. de Toledo, 26 - 13005 Ciudad Real',
        tel: '926 25 04 04',
        web: 'www.cumbriahotel.es'
    }
};

// SYNC LOGIC: Load from localStorage if available (Source of Truth)
function readLocal(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
        console.warn(`Dato local corrupto en ${key}, se usan los valores por defecto`, e);
        return fallback;
    }
}

window.MENUS_DATA = normalizeMenus(readLocal('MENUS_DATA', MENUS_DATA_DEFAULT));
window.CATALOG_ITEMS = readLocal('CATALOG_ITEMS', CATALOG_ITEMS_DEFAULT);
window.HOTELS = readLocal('HOTELS', HOTELS_DEFAULT);

// Map to global for easy access by other scripts
let MENUS_DATA = window.MENUS_DATA;
let CATALOG_ITEMS = window.CATALOG_ITEMS;
let HOTELS = window.HOTELS;

/* ============================================================
   SHARED HELPERS (used by index, admin and presentación)
   ============================================================ */

const ALLERGEN_NAMES = {
    1: 'Pescado', 2: 'Frutos secos', 3: 'Lácteos', 4: 'Moluscos', 5: 'Cereales con gluten',
    6: 'Crustáceos', 7: 'Huevo', 8: 'Cacahuetes', 9: 'Soja', 10: 'Apio',
    11: 'Mostaza', 12: 'Sésamo', 13: 'Altramuces', 14: 'Sulfitos'
};

/** Escape text before inserting it into HTML (also safe inside attributes). */
function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Title of a dish whether it is stored as a string or as a catalog object. */
function dishTitle(item) {
    return item && typeof item === 'object' ? item.t : item;
}

/**
 * Allergen ids from any stored format: "3 Lácteos; 5 Cereales", "1, 3, 5" or "14".
 * Only the leading number of each entry counts, so "14" is never read as "1" + "4".
 */
function parseAllergenIds(al) {
    if (!al) return [];
    const ids = String(al).split(/[;,]/)
        .map(part => parseInt(part.trim(), 10))
        .filter(n => n >= 1 && n <= 14);
    return [...new Set(ids)].sort((a, b) => a - b);
}

function findCatalogItem(name) {
    if (!name) return null;
    return (CATALOG_ITEMS || []).find(i => i.t === name) || null;
}

/** Allergens of a dish: from the catalog (current data) or from the embedded object. */
function getDishAllergenIds(item) {
    const found = findCatalogItem(dishTitle(item));
    if (found) return parseAllergenIds(found.al);
    if (item && typeof item === 'object') return parseAllergenIds(item.al);
    return [];
}

function allergenSupHtml(item) {
    const ids = getDishAllergenIds(item);
    return ids.length ? `<sup>(${ids.join('/')})</sup>` : '';
}

/** Guess the catalog category a section refers to, from its title. */
function inferCategory(sectionTitle) {
    const st = String(sectionTitle || '').toLowerCase();
    if (st.includes('postre')) return 'Postre';
    if (st.includes('entrante') || st.includes('centro') || st.includes('cóctel') || st.includes('coctel')) return 'Entrante';
    if (st.includes('primer') || st.includes('1º')) return 'Primer Plato';
    if (st.includes('segundo') || st.includes('2º')) return 'Segundo Plato';
    if (st.includes('tercer') || st.includes('3º')) return 'Tercer Plato';
    return '';
}

/** A section shows the whole catalog when flagged, or when it embeds a full copy of it (legacy data). */
function sectionUsesCatalog(section) {
    if (!section) return false;
    if (section.useCatalog === true) return true;
    if (section.useCatalog === false) return false;
    const items = section.items || [];
    return items.length > 20 && typeof items[0] === 'object';
}

/**
 * Items a section really offers, always using the current catalog data
 * (so edits in the catalog — supplements, allergens — reach every menu).
 */
function resolveSectionItems(section) {
    if (!section) return [];
    if (sectionUsesCatalog(section)) {
        const cat = inferCategory(section.title);
        const all = CATALOG_ITEMS || [];
        const filtered = cat ? all.filter(i => i.category === cat) : all;
        return filtered.length ? filtered : all;
    }
    return (section.items || []).map(item => findCatalogItem(dishTitle(item)) || item);
}

function dishSupplement(item) {
    const found = findCatalogItem(dishTitle(item)) || (typeof item === 'object' ? item : null);
    const sup = found ? parseFloat(found.sup) : 0;
    return isNaN(sup) ? 0 : sup;
}

function formatEuro(value) {
    return (Number(value) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
}

/** "2026-05-20" -> "20 de mayo de 2026" without timezone shifts. */
function formatDateEs(isoDate) {
    if (!isoDate) return '';
    const [y, m, d] = isoDate.split('-').map(Number);
    if (!y || !m || !d) return isoDate;
    return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
}

/** Make sure prices are numbers and sections are arrays (data may come from older versions). */
function normalizeMenus(list) {
    if (!Array.isArray(list)) return list;
    list.forEach(m => {
        m.price = parseFloat(m.price) || 0;
        if (!Array.isArray(m.sections)) m.sections = [];
        m.sections.forEach(sec => { if (!Array.isArray(sec.items)) sec.items = []; });
    });
    return list;
}

function hotelWebUrl(web) {
    if (!web) return '#';
    return /^https?:\/\//i.test(web) ? web : `https://${web}`;
}

// SUPABASE CLOUD SYNC
async function loadCloudData() {
    if (!supabaseClient) return;
    try {
        const { data, error } = await supabaseClient.from('menus_config').select('data').eq('id', 1).maybeSingle();
        if (error) throw error;
        if (data && data.data && Object.keys(data.data).length > 0) {
            const cloud = data.data;
            if (cloud.menus) { normalizeMenus(cloud.menus); window.MENUS_DATA = cloud.menus; MENUS_DATA = cloud.menus; localStorage.setItem('MENUS_DATA', JSON.stringify(cloud.menus)); }
            if (cloud.catalog) { window.CATALOG_ITEMS = cloud.catalog; CATALOG_ITEMS = cloud.catalog; localStorage.setItem('CATALOG_ITEMS', JSON.stringify(cloud.catalog)); }
            if (cloud.hotels) { window.HOTELS = cloud.hotels; HOTELS = cloud.hotels; localStorage.setItem('HOTELS', JSON.stringify(cloud.hotels)); }
            console.log("Cloud data synced successfully");
            return true;
        }
        return 'empty'; // connected, but nothing saved yet
    } catch (e) {
        console.warn("Cloud sync failed, using local data", e);
    }
    return false;
}

async function saveCloudData(menus, catalog, hotels) {
    window.lastCloudError = null;
    if (!supabaseClient) return false;
    const payload = { menus, catalog, hotels };
    try {
        const { data: sess } = await supabaseClient.auth.getSession();
        const email = sess?.session?.user?.email || null;
        const { error } = await supabaseClient.from('menus_config').upsert({ id: 1, data: payload, updated_at: new Date().toISOString(), updated_by: email });
        if (error) throw error;
        console.log("Data saved to cloud successfully");
        return true;
    } catch (e) {
        console.error("Cloud save failed", e);
        window.lastCloudError = e;
        return false;
    }
}

// --- AUTH (panel de administración) ---
async function getCurrentUser() {
    if (!supabaseClient) return null;
    const { data } = await supabaseClient.auth.getSession();
    return data?.session?.user || null;
}

async function signInEditor(email, password) {
    if (!supabaseClient) throw new Error('Sin conexión con la nube.');
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
}

async function signOutEditor() {
    if (supabaseClient) await supabaseClient.auth.signOut();
}

/** True if the signed-in user is in menus_editors (allowed to save). */
async function isAuthorizedEditor() {
    const user = await getCurrentUser();
    if (!user) return false;
    const { data, error } = await supabaseClient.from('menus_editors').select('email').maybeSingle();
    return !error && !!data;
}

/** First-time setup: the editor chooses their own password. */
async function signUpEditor(email, password) {
    if (!supabaseClient) throw new Error('Sin conexión con la nube.');
    const { data, error } = await supabaseClient.auth.signUp({
        email, password,
        options: { emailRedirectTo: location.origin + location.pathname }
    });
    if (error) throw error;
    return data; // data.session is null when e-mail confirmation is required
}

async function sendPasswordReset(email) {
    if (!supabaseClient) throw new Error('Sin conexión con la nube.');
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    if (error) throw error;
}

async function setNewPassword(password) {
    const { data, error } = await supabaseClient.auth.updateUser({ password });
    if (error) throw error;
    return data.user;
}
