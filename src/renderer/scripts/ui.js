// =============================================================================
// Interface layer: appearance preferences (accent, clock format, sidebar) and
// the small live bits of the shell (sidebar timer, dashboard activity).
// Loaded after features.js; uses ttPrefs, setPref, state and switchView.
// =============================================================================

// ---------- Appearance ----------
const uiNarrow = window.matchMedia('(max-width: 900px)');

// Lightens a color until it is easy to read on black (contrast of at least 4.5).
function uiReadable(hex) {
    let rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    const luminance = () => rgb.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)
        .reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    while (luminance() < .18) rgb = rgb.map(v => v + (255 - v) * .08);
    return `rgb(${rgb.map(Math.round).join(', ')})`;
}

const UI_THEME_KEYS = [...Object.keys(LOOK_DEFAULTS), 'trackStyle', 'overColor'];

const UI_LOOK_PRESETS = {
    oled: {
        baseSurface: 'oled', bgPattern: 'none',
        accent: 'white', accentColor: '', workColor: '#3ecf8e', breakColor: '#f2c14e', overColor: '#ffffff',
        liquidGlass: false, glassLevel: 50,
        bgGlow: false, bgGlowLevel: 25, glowColor: '#ffffff',
        cursorGlow: true, cursorColor: '#ffffff', cursorGlowLevel: 25, cursorStyle: 'none',
        trackStyle: 'outline', corners: 'soft', timerFont: 'sans', navStyle: 'white',
    },
    aurora: {
        baseSurface: 'dim', bgPattern: 'aurora',
        accent: 'teal', accentColor: '', workColor: '#35c9d6', breakColor: '#a78bfa', overColor: '#35c9d6',
        liquidGlass: true, glassLevel: 70,
        bgGlow: true, bgGlowLevel: 55, glowColor: '#35c9d6',
        cursorGlow: true, cursorColor: '#a78bfa', cursorGlowLevel: 50, cursorStyle: 'dots',
        trackStyle: 'outline', corners: 'round', timerFont: 'sans', navStyle: 'accent',
    },
    terminal: {
        baseSurface: 'oled', bgPattern: 'grid',
        accent: 'green', accentColor: '', workColor: '#3ecf8e', breakColor: '#f2c14e', overColor: '#3ecf8e',
        liquidGlass: false, glassLevel: 40,
        bgGlow: true, bgGlowLevel: 25, glowColor: '#3ecf8e',
        cursorGlow: true, cursorColor: '#3ecf8e', cursorGlowLevel: 35, cursorStyle: 'plus',
        trackStyle: 'filled', corners: 'sharp', timerFont: 'mono', navStyle: 'bar',
    },
    sunset: {
        baseSurface: 'charcoal', bgPattern: 'aurora',
        accent: 'rose', accentColor: '', workColor: '#ff7eb0', breakColor: '#ff9350', overColor: '#ff9350',
        liquidGlass: true, glassLevel: 65,
        bgGlow: true, bgGlowLevel: 50, glowColor: '#ff7eb0',
        cursorGlow: true, cursorColor: '#ff9350', cursorGlowLevel: 45, cursorStyle: 'ring',
        trackStyle: 'filled', corners: 'round', timerFont: 'sans', navStyle: 'accent',
    },
};

function uiSnapshotTheme() {
    const snap = {};
    for (const k of UI_THEME_KEYS) snap[k] = ttPrefs[k];
    return snap;
}

function uiTogglePresetDetails() {
    const card = document.getElementById('presets-card');
    const btn = document.getElementById('preset-details-btn');
    if (!card || !btn) return;
    const expanded = card.classList.toggle('expanded');
    btn.setAttribute('aria-expanded', String(expanded));
    btn.innerHTML = expanded
        ? '<i class="fa-solid fa-chevron-up"></i> Hide details'
        : '<i class="fa-solid fa-chevron-down"></i> Details';
}

function uiApplyPreset(name) {
    const preset = UI_LOOK_PRESETS[name];
    if (!preset) return;
    Object.assign(ttPrefs, preset);
    ttSavePrefs();
    uiApplyAppearance();
    ttSyncPrefInputs();
    const label = document.querySelector(`.preset-card[data-preset="${name}"] .preset-name`);
    showToast(`Applied ${label ? label.textContent : name} preset`);
}

function uiSaveCustomPreset() {
    openModal('Save Theme Preset', 'Give your current look a name:', '', (value) => {
        const name = String(value || '').trim().slice(0, 28);
        if (!name) return;
        const list = Array.isArray(ttPrefs.customPresets) ? [...ttPrefs.customPresets] : [];
        list.push({ id: Date.now().toString(36), name, theme: uiSnapshotTheme() });
        ttPrefs.customPresets = list;
        ttSavePrefs();
        uiRenderCustomPresets();
        showToast(`Saved "${name}" preset`);
    });
}

function uiApplyCustomPreset(id) {
    const list = Array.isArray(ttPrefs.customPresets) ? ttPrefs.customPresets : [];
    const p = list.find(x => x.id === id);
    if (!p || !p.theme) return;
    Object.assign(ttPrefs, p.theme);
    ttSavePrefs();
    uiApplyAppearance();
    ttSyncPrefInputs();
    showToast(`Applied "${p.name}"`);
}

function uiDeleteCustomPreset(id) {
    const list = Array.isArray(ttPrefs.customPresets) ? ttPrefs.customPresets : [];
    ttPrefs.customPresets = list.filter(x => x.id !== id);
    ttSavePrefs();
    uiRenderCustomPresets();
    showToast('Preset deleted');
}

function uiRenderCustomPresets() {
    const wrap = document.getElementById('custom-presets-list');
    if (!wrap) return;
    const accentHexMap = { blue: '#5b9bff', green: '#3ecf8e', teal: '#35c9d6', violet: '#a78bfa', rose: '#ff7eb0', amber: '#f2c14e', white: '#f2f2f4' };
    const list = Array.isArray(ttPrefs.customPresets) ? ttPrefs.customPresets : [];
    wrap.innerHTML = list.map(p => {
        const c = p.theme && p.theme.accent === 'custom' && p.theme.accentColor ? p.theme.accentColor : (accentHexMap[p.theme && p.theme.accent] || '#5b9bff');
        return `<span class="custom-preset-chip">
            <button onclick="uiApplyCustomPreset('${ttEsc(p.id)}')" title="Apply ${ttEsc(p.name)}"><i class="cp-dot" style="--cp-c:${ttEsc(c)}"></i>${ttEsc(p.name)}</button>
            <button class="cp-del" onclick="uiDeleteCustomPreset('${ttEsc(p.id)}')" title="Delete preset" aria-label="Delete ${ttEsc(p.name)}"><i class="fa-solid fa-xmark"></i></button>
        </span>`;
    }).join('');
}

function uiExportThemeCode() {
    try {
        const code = 'TT-THEME:' + btoa(JSON.stringify(uiSnapshotTheme()));
        api.copyText(code);
        showToast('Theme code copied to clipboard');
    } catch (e) {
        showToast('Could not export theme');
    }
}

function uiImportThemeCode() {
    openModal('Import Theme Code', 'Paste a TT-THEME:... code to apply it:', '', (raw) => {
        try {
            const text = String(raw || '').trim();
            const payload = text.startsWith('TT-THEME:') ? text.slice(9) : text;
            const data = JSON.parse(atob(payload));
            if (!data || typeof data !== 'object') throw new Error('Invalid');
            for (const k of UI_THEME_KEYS) {
                if (Object.prototype.hasOwnProperty.call(data, k)) ttPrefs[k] = data[k];
            }
            ttSavePrefs();
            uiApplyAppearance();
            ttSyncPrefInputs();
            showToast('Theme imported!');
        } catch (e) {
            showToast('Invalid theme code');
        }
    });
}

function uiResetLook() {
    Object.assign(ttPrefs, LOOK_DEFAULTS, { trackStyle: 'outline', overColor: '#5b9bff' });
    ttSavePrefs();
    uiApplyAppearance();
    ttSyncPrefInputs();
    showToast('Appearance reset to defaults');
}

function uiActivePreset() {
    for (const [name, p] of Object.entries(UI_LOOK_PRESETS)) {
        if (Object.entries(p).every(([k, v]) => ttPrefs[k] === v)) return name;
    }
    return '';
}

function uiApplyAppearance() {
    lookApply(ttPrefs);
    const cursorColor = ttPrefs.cursorColor || ttPrefs.glowColor;
    const accentHexMap = { blue: '#5b9bff', green: '#3ecf8e', teal: '#35c9d6', violet: '#a78bfa', rose: '#ff7eb0', amber: '#f2c14e', white: '#f2f2f4' };
    for (const [group, value] of [['accent', ttPrefs.accent], ['glow', ttPrefs.glowColor], ['cursor', cursorColor], ['over', ttPrefs.overColor], ['work', ttPrefs.workColor || '#3ecf8e'], ['break', ttPrefs.breakColor || '#f2c14e']]) {
        const all = [...document.querySelectorAll(`#${group}-swatches [data-value]`)];
        all.forEach(b => {
            b.classList.toggle('active', b.dataset.value === value);
            b.setAttribute('aria-pressed', b.dataset.value === value);
        });
        const custom = document.querySelector(`#${group}-swatches .swatch-custom`);
        if (custom) custom.classList.toggle('active', group === 'accent' ? value === 'custom' : !all.some(b => b.dataset.value === value));
    }
    const accentInput = document.getElementById('pref-accentColor');
    if (accentInput) accentInput.value = (ttPrefs.accent === 'custom' && ttPrefs.accentColor) ? ttPrefs.accentColor : (accentHexMap[ttPrefs.accent] || '#5b9bff');
    for (const key of ['glassLevel', 'bgGlowLevel', 'cursorGlowLevel']) document.getElementById('out-' + key).textContent = `${ttPrefs[key]}%`;
    document.getElementById('pref-glowColor').value = ttPrefs.glowColor;
    document.getElementById('pref-cursorColor').value = cursorColor;
    document.getElementById('pref-overColor').value = ttPrefs.overColor;
    const workInput = document.getElementById('pref-workColor');
    if (workInput) workInput.value = ttPrefs.workColor || '#3ecf8e';
    const breakInput = document.getElementById('pref-breakColor');
    if (breakInput) breakInput.value = ttPrefs.breakColor || '#f2c14e';
    document.documentElement.style.setProperty('--over-color', uiReadable(ttPrefs.overColor));
    document.body.classList.toggle('track-outline', ttPrefs.trackStyle === 'outline');
    document.querySelectorAll('#time-format .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.format === ttPrefs.timeFormat));
    document.querySelectorAll('#surface-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.surface === (ttPrefs.baseSurface || 'oled')));
    document.querySelectorAll('#bg-pattern-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.pattern === (ttPrefs.bgPattern || 'none')));
    document.querySelectorAll('#density-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.density === (ttPrefs.density || 'default')));
    document.querySelectorAll('#nav-style-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.navStyle === (ttPrefs.navStyle || 'white')));
    document.querySelectorAll('#motion-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.motion === (ttPrefs.motion || 'full')));
    document.querySelectorAll('#corners-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.corners === (ttPrefs.corners || 'auto')));
    document.querySelectorAll('#timer-font-pick .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.font === (ttPrefs.timerFont || 'sans')));
    const activePreset = uiActivePreset();
    document.querySelectorAll('#look-presets .preset-card').forEach(b => {
        const active = b.dataset.preset === activePreset;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
    });
    uiRenderCustomPresets();
    document.querySelectorAll('#track-pick .pick-tile').forEach(b => b.setAttribute('aria-pressed', b.dataset.track === ttPrefs.trackStyle));
    const cursorStyle = lookResolveCursorStyle(ttPrefs);
    document.querySelectorAll('#dots-pick .pick-tile').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === cursorStyle));
    if (typeof ttSyncCharUI === 'function') ttSyncCharUI();
    document.body.classList.toggle('nav-narrow', uiNarrow.matches);
    document.body.classList.toggle('nav-rail', uiNarrow.matches || !!ttPrefs.sidebarCollapsed);
    uiMoveNav();
    const cb = document.getElementById('pref-sidebarCollapsed');
    if (cb) cb.checked = !!ttPrefs.sidebarCollapsed;
    for (const k of ['showSeconds', 'showFeed', 'showTrack', 'showNavLive']) {
        const el = document.getElementById('pref-' + k);
        if (el) el.checked = ttPrefs[k] !== false;
    }
    uiApplyDashCards();
}

// ---------- Customizable dashboard cards (reorder + show/hide) ----------
const UI_DASH_CARDS = {
    break: { label: 'Break taken', icon: 'fa-mug-hot' },
    punch: { label: 'Punched in', icon: 'fa-sign-in-alt' },
    week:  { label: 'This week', icon: 'fa-chart-column' },
};
const UI_DASH_DEFAULT_ORDER = ['break', 'punch', 'week'];

function uiNormalizeDashOrder(order) {
    const valid = Array.isArray(order) ? order.filter(k => UI_DASH_CARDS[k]) : [];
    const seen = new Set();
    const out = [];
    for (const k of [...valid, ...UI_DASH_DEFAULT_ORDER]) {
        if (!seen.has(k)) { seen.add(k); out.push(k); }
    }
    return out;
}

function uiGetDashVisibility() {
    const saved = ttPrefs.dashCards && typeof ttPrefs.dashCards === 'object' ? ttPrefs.dashCards : {};
    const out = {};
    for (const k of UI_DASH_DEFAULT_ORDER) out[k] = saved[k] !== false;
    return out;
}

function uiApplyDashCards() {
    const grid = document.getElementById('dash-grid');
    if (!grid) return;
    const order = uiNormalizeDashOrder(ttPrefs.dashOrder);
    const vis = uiGetDashVisibility();
    let visibleCount = 0;
    for (const key of order) {
        const card = grid.querySelector(`[data-card="${key}"]`);
        if (!card) continue;
        grid.appendChild(card);
        card.hidden = !vis[key];
        if (vis[key]) visibleCount++;
    }
    grid.dataset.cols = String(visibleCount);
    uiRenderDashCardPrefs();
}

function uiRenderDashCardPrefs() {
    const list = document.getElementById('dash-cards-list');
    if (!list) return;
    const order = uiNormalizeDashOrder(ttPrefs.dashOrder);
    const vis = uiGetDashVisibility();
    list.innerHTML = order.map((key, i) => {
        const meta = UI_DASH_CARDS[key];
        return `<div class="pref-row dash-pref-row">
            <span class="dash-pref-name"><i class="fa-solid ${meta.icon}"></i>${meta.label}</span>
            <span class="dash-pref-controls">
                <button class="icon-btn dash-move-btn" onclick="uiMoveDashCard('${key}', -1)" ${i === 0 ? 'disabled' : ''} title="Move earlier" aria-label="Move ${meta.label} earlier"><i class="fa-solid fa-chevron-up"></i></button>
                <button class="icon-btn dash-move-btn" onclick="uiMoveDashCard('${key}', 1)" ${i === order.length - 1 ? 'disabled' : ''} title="Move later" aria-label="Move ${meta.label} later"><i class="fa-solid fa-chevron-down"></i></button>
                <input type="checkbox" class="tt-switch" ${vis[key] ? 'checked' : ''} onchange="uiToggleDashCard('${key}', this.checked)" aria-label="Show ${meta.label}">
            </span>
        </div>`;
    }).join('');
}

function uiMoveDashCard(key, dir) {
    const order = uiNormalizeDashOrder(ttPrefs.dashOrder);
    const i = order.indexOf(key);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    setPref('dashOrder', order);
}

function uiToggleDashCard(key, visible) {
    const vis = uiGetDashVisibility();
    vis[key] = !!visible;
    setPref('dashCards', vis);
}

function uiResetDashCards() {
    ttPrefs.dashOrder = [...UI_DASH_DEFAULT_ORDER];
    ttPrefs.dashCards = { break: true, punch: true, week: true };
    ttSavePrefs();
    uiApplyDashCards();
    showToast('Dashboard cards reset');
}

function uiInitDashDrag() {
    const grid = document.getElementById('dash-grid');
    if (!grid) return;
    let dragging = null;
    let startOrder = '';
    let allowDrag = false;

    const currentOrder = () => [...grid.querySelectorAll('[data-card]')].map(el => el.dataset.card);
    const clearDragState = () => {
        grid.querySelectorAll('.dragging, .drag-over').forEach(el => el.classList.remove('dragging', 'drag-over'));
    };

    // Keep buttons, links and inputs inside cards fully clickable (not draggable).
    // When SortableJS attaches (see index.html), let Sortable handle dragging for
    // the same smooth sliding animation as Mewurk widgets.
    grid.addEventListener('pointerdown', e => {
        if (grid.dataset.sortable) return;
        allowDrag = !e.target.closest('button, a, input, label, select, textarea');
    });

    grid.addEventListener('dragstart', e => {
        if (grid.dataset.sortable) return;
        const card = e.target.closest('[data-card]');
        if (!card || !allowDrag) { e.preventDefault(); return; }
        dragging = card;
        startOrder = currentOrder().join(',');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', card.dataset.card);
        requestAnimationFrame(() => card.classList.add('dragging'));
    });

    grid.addEventListener('dragover', e => {
        if (grid.dataset.sortable || !dragging) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        const target = e.target.closest('[data-card]');
        grid.querySelectorAll('.drag-over').forEach(el => { if (el !== target) el.classList.remove('drag-over'); });
        if (!target || target === dragging) return;
        target.classList.add('drag-over');
        const rect = target.getBoundingClientRect();
        const after = e.clientX > rect.left + rect.width / 2;
        if (after) target.after(dragging);
        else target.before(dragging);
    });

    grid.addEventListener('drop', e => {
        if (grid.dataset.sortable || !dragging) return;
        e.preventDefault();
    });

    grid.addEventListener('dragend', () => {
        if (grid.dataset.sortable || !dragging) return;
        const order = currentOrder();
        dragging = null;
        clearDragState();
        if (order.join(',') !== startOrder) {
            setPref('dashOrder', order);
            showToast('Dashboard layout saved');
        }
    });
}

function toggleSidebar() {
    setPref('sidebarCollapsed', !ttPrefs.sidebarCollapsed);
}

function uiSettingsTab(name) {
    document.querySelectorAll('.set-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    document.querySelectorAll('.set-pages > section').forEach(s => { s.hidden = s.dataset.tab !== name; });
}

const UI_LOOK_PREFS = new Set(['baseSurface', 'bgPattern', 'accent', 'accentColor', 'workColor', 'breakColor', 'overColor', 'timeFormat', 'trackStyle', 'sidebarCollapsed', 'liquidGlass', 'glassLevel', 'glowColor', 'bgGlow', 'bgGlowLevel', 'cursorGlowLevel', 'cursorColor', 'cursorStyle', 'cursorDots', 'characterType', 'characterStyle', 'characterInterval', 'characterOpacity', 'characterColor', 'motion', 'corners', 'timerFont', 'density', 'navStyle', 'showSeconds', 'showFeed', 'showTrack', 'showNavLive', 'dashOrder', 'dashCards']);

// Called by setPref() for every change.
function uiOnPrefChanged(key) {
    if (key === 'cursorStyle') {
        ttPrefs.cursorDots = ttPrefs.cursorStyle !== 'none';
        ttSavePrefs();
    }
    if (UI_LOOK_PREFS.has(key)) uiApplyAppearance();
    if (key === 'cursorGlow' && !ttPrefs.cursorGlow) uiGlowOff();
    if ((key === 'characterType' || key === 'characterInterval' || key === 'motion') && typeof ttScheduleCharacter === 'function') {
        ttScheduleCharacter();
    }
    if (key === 'characterStyle' && typeof ttTriggerCharacter === 'function' && (ttPrefs.characterType || 'off') !== 'off') {
        ttTriggerCharacter(false);
    }
}

// ---------- Shell ----------
function uiSetUser(user) {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email || '';
    document.getElementById('nav-user-name').textContent = name;
    document.getElementById('nav-avatar').textContent = (name[0] || '?').toUpperCase();
}

// Slides the white pill behind the active sidebar item.
function uiMoveNav() {
    const pill = document.getElementById('nav-indicator');
    const active = document.querySelector('.nav-icon.active');
    if (!pill || !active) return;
    pill.style.width = active.offsetWidth + 'px';
    pill.style.height = active.offsetHeight + 'px';
    pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
}

// Date line and the logo, whose hands show the real time.
function uiRenderClock() {
    const now = new Date();
    document.getElementById('dash-date').textContent = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    // Counted from midnight, so the hands never spin back when an hour ends.
    const minutes = now.getHours() * 60 + now.getMinutes();
    document.getElementById('mark-minute').style.transform = `rotate(${minutes * 6}deg)`;
    document.getElementById('mark-hour').style.transform = `rotate(${minutes / 2}deg)`;
}

// ---------- Dashboard timer ----------
const uiCalm = window.matchMedia('(prefers-reduced-motion: reduce)');

// Writes the time digit by digit so only the digits that changed roll in.
function uiSetTimer(el, text) {
    if (el.children.length !== text.length) {
        el.innerHTML = [...text].map((c, i) =>
            `<span class="${c === ':' ? 'colon' : 'digit'}${i >= text.length - 3 ? ' sec' : ''}">${c}</span>`).join('');
        return;
    }
    [...text].forEach((c, i) => {
        const d = el.children[i];
        if (d.textContent === c) return;
        d.textContent = c;
        if (!uiCalm.matches && ttPrefs.motion !== 'off') d.animate(
            [{ transform: 'translateY(-22%)', opacity: 0 }, { transform: 'none', opacity: 1 }],
            { duration: ttPrefs.motion === 'subtle' ? 180 : 280, easing: 'cubic-bezier(.22, 1.2, .36, 1)' });
    });
}

// Remembers when a break happened (ms timestamps) for the timeline.
function uiAddBreak(from, to) {
    const span = [new Date(from).getTime(), new Date(to).getTime()];
    if (span[1] > span[0]) state.breaks = [...(state.breaks || []), span];
}

// ---------- Day track ----------
// One solid block per work session or break, sized by its length.
// seg: { type: 'work' | 'break' | 'over' | 'left', from, to, live? } (ms)
const uiClock = (t, seconds) => fmtClock(t, { seconds });

function uiDuration(ms, seconds = false) {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, pad = n => String(n).padStart(2, '0');
    if (!seconds) return h ? `${h}h ${pad(m)}m` : `${m}m`;
    return h ? `${h}h ${pad(m)}m ${pad(s % 60)}s` : `${m}m ${pad(s % 60)}s`;
}

// Splits [start, now] into work and break blocks, then adds overtime / time left.
function uiSegments(start, now, target, breaks) {
    const segs = [];
    const work = (a, b) => {
        if (b <= a) return;
        if (a < target) segs.push({ type: 'work', from: a, to: Math.min(b, target) });
        if (b > target) segs.push({ type: 'over', from: Math.max(a, target), to: b });
    };
    let at = start;
    [...breaks].sort((x, y) => x[0] - y[0]).forEach(([a, b]) => {
        a = Math.max(a, at); b = Math.min(b, now);
        if (b <= a) return;
        work(at, a);
        segs.push({ type: 'break', from: a, to: b });
        at = b;
    });
    work(at, now);
    return segs;
}

function uiRenderTrack(el, segs) {
    const names = { work: 'Worked', break: 'Break', over: 'Overtime', left: 'Left' };
    // "left" always starts at the current moment, so its start can't be part of the key.
    const id = s => s.type + (s.type === 'left' ? '' : s.from);
    const key = segs.map(s => id(s) + !!s.live).join() + ttPrefs.timeFormat;
    if (el.dataset.key !== key) {
        el.innerHTML = segs.map((s, i) => `<div class="track-seg ${s.type}${s.live ? ' live' : ''}">
            <button class="track-block" data-id="${id(s)}"><span></span></button>
            <div class="track-time">${s.type === 'left' ? '' : uiClock(s.from)}</div>${i === segs.length - 1 ? '<div class="track-end"></div>' : ''}</div>`).join('')
            + '<output class="track-tip"></output>';
        if (!el.dataset.key) uiTrackEvents(el);
    }
    el.dataset.key = key;
    segs.forEach((s, i) => {
        const node = el.children[i], block = node.firstElementChild;
        node.style.flexGrow = Math.max(1, (s.to - s.from) / 1000);
        block.querySelector('span').textContent = uiDuration(s.to - s.from) + (s.type === 'left' ? ' left' : '');
        block.dataset.tip = `${names[s.type]} ${uiDuration(s.to - s.from, true)} · ${uiClock(s.from)} to ${uiClock(s.to)}`;
        block.setAttribute('aria-label', block.dataset.tip);
    });
    el.querySelector('.track-end').textContent = uiClock(segs[segs.length - 1].to);
    uiTrackTip(el);
}

// Pointing at a block shows its details; a click keeps them open until the next click.
function uiTrackEvents(el) {
    const hover = e => {
        const block = e.target.closest('.track-block');
        el.dataset.hover = block ? block.dataset.id : '';
        uiTrackTip(el);
    };
    el.addEventListener('pointerover', hover);
    el.addEventListener('focusin', hover);
    for (const type of ['pointerleave', 'focusout']) el.addEventListener(type, () => { el.dataset.hover = ''; uiTrackTip(el); });
    document.addEventListener('click', e => {
        const block = e.target.closest('.track-block');
        const id = block && el.contains(block) ? block.dataset.id : '';
        el.dataset.pinned = id === el.dataset.pinned ? '' : id;
        uiTrackTip(el);
    });
}

function uiTrackTip(el) {
    const blocks = [...el.querySelectorAll('.track-block')], tip = el.querySelector('.track-tip');
    blocks.forEach(b => b.setAttribute('aria-pressed', b.dataset.id === el.dataset.pinned));
    const block = blocks.find(b => b.dataset.id === el.dataset.hover) || blocks.find(b => b.dataset.id === el.dataset.pinned);
    tip.classList.toggle('on', !!block);
    if (!block) return;
    tip.textContent = block.dataset.tip;
    const seg = block.parentElement, left = seg.offsetLeft + seg.offsetWidth / 2 - tip.offsetWidth / 2;
    tip.style.left = Math.round(Math.max(0, Math.min(left, el.offsetWidth - tip.offsetWidth))) + 'px';
}

function uiRenderDayTrack(m) {
    const now = m.now.getTime(), target = m.endTime.getTime();
    const breaks = [...(state.breaks || [])];
    if (state.breakActive && state.lastBreakStartTime) breaks.push([new Date(state.lastBreakStartTime).getTime(), now]);
    const segs = uiSegments(m.punchIn.getTime(), now, target, breaks);
    if (!segs.length) segs.push({ type: 'work', from: m.punchIn.getTime(), to: now });
    segs[segs.length - 1].live = true;
    if (target > now) segs.push({ type: 'left', from: now, to: target });
    uiRenderTrack(document.getElementById('day-track'), segs);
}

let uiWeekAt = 0;

async function uiRenderWeek() {
    uiWeekAt = Date.now();
    const byDate = await ttGetHistory(14);
    const today = new Date();
    const monday = (today.getDay() + 6) % 7;
    const days = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - monday + i);
        return { d, e: byDate.get(toLocalDateKey(d)), today: i === monday };
    });
    const session = getSessionMetrics();
    const live = session && !state.isEnded ? session.workedMs : 0; // saved history lags by up to a minute
    const worked = x => (x.today && live) || (x.e && x.e.workedMs) || 0;
    const max = Math.max(8.25 * 3600000, ...days.map(worked));
    document.getElementById('week-total').textContent = formatDurationShort(days.reduce((s, x) => s + worked(x), 0));
    document.getElementById('week-bars').innerHTML = days.map(x => {
        const cls = [worked(x) && 'has', x.e && worked(x) >= (x.e.requiredMs || Infinity) && 'met', x.today && 'today'].filter(Boolean).join(' ');
        const name = x.d.toLocaleDateString('en-GB', { weekday: 'long' });
        return `<div class="${cls}" style="--h:${(worked(x) / max).toFixed(3)}" data-value="${formatDurationShort(worked(x))}" title="${name}: ${worked(x) ? formatDurationShort(worked(x)) : 'no data'}"><i></i>${name[0]}</div>`;
    }).join('');
}

// Called every second by updateDashboard().
function uiOnTick(m, isOvertime) {
    document.body.dataset.state = state.breakActive ? 'break' : isOvertime ? 'overtime' : 'working';
    document.body.classList.toggle('overtime', isOvertime);
    document.getElementById('status-text').textContent = state.breakActive ? 'On Break' : isOvertime ? 'Day completed' : 'Working';
    document.getElementById('nav-live-time').textContent = (isOvertime ? '+' : '') + formatTime(isOvertime ? m.overtimeMs : m.remainingMs).slice(0, 5);
    document.getElementById('nav-live-label').textContent = state.breakActive ? 'on break' : isOvertime ? 'overtime' : 'left';

    document.getElementById('timeline-break').textContent = formatDurationShort(m.totalBreaks);
    document.getElementById('timeline-left-label').textContent = isOvertime ? 'Overtime' : 'Left';
    document.getElementById('timeline-left').textContent = (isOvertime ? '+' : '') + formatDurationShort(isOvertime ? m.overtimeMs : m.remainingMs);
    uiRenderDayTrack(m);
    uiTickFeed();
    if (Date.now() - uiWeekAt > 60000) uiRenderWeek();
}

// ---------- Activity ----------
const UI_EVENT_LABELS = {
    PUNCH_IN: 'Punched in', BREAK_START: 'Break started', BREAK_END: 'Break ended',
    OUT: 'Punched out', IN: 'Punched in', END_DAY: 'Day ended', RESUME_WORK: 'Resumed work',
    OVERTIME_START: 'Overtime started', SYNC_TIME: 'Time synced', EDIT_TIME: 'Punch-in edited',
    EDIT_BREAK: 'Break edited', TASK_DONE: 'Task done', FOCUS_DONE: 'Focus session done', IDLE_BREAK: 'Idle break'
};

function uiEventLabel(name) {
    return UI_EVENT_LABELS[name] || ttEsc(String(name).replace(/_/g, ' '));
}

// IN is green, OUT is red, breaks are yellow; everything else stays neutral.
const UI_EVENT_TONE = {
    PUNCH_IN: 'in', IN: 'in', BREAK_END: 'in', RESUME_WORK: 'in',
    OUT: 'out', END_DAY: 'out',
    BREAK_START: 'pause', IDLE_BREAK: 'pause'
};
const UI_PUNCH_EVENTS = new Set(['PUNCH_IN', 'IN', 'OUT', 'BREAK_START', 'BREAK_END']);
const UI_AWAY_EVENTS = new Set(['OUT', 'BREAK_START', 'END_DAY']);

let uiPunches = [];   // today's real Devstree punches: { type, at, source }
let uiTodayLogs = [];

// Called by the Devstree dashboard sync with the signed-in user's punches.
function uiSetPunches(punches) {
    const sig = p => p.map(x => x.type + x.at.getTime()).join();
    if (sig(punches) === sig(uiPunches)) return;
    uiPunches = punches;
    uiRenderActivity(uiTodayLogs);
}

// Today's events, newest first. Real punches replace the app's own punch log
// entries, which only exist for the hours the app was open.
function uiTodayEvents() {
    const events = uiTodayLogs.map(l => ({ name: l.event_name, at: new Date(l.timestamp), details: l.details || '' }))
        .filter(e => !uiPunches.length || !UI_PUNCH_EVENTS.has(e.name));
    uiPunches.forEach((p, i) => {
        const prev = uiPunches[i - 1];
        const gap = prev ? uiDuration(p.at - prev.at, true) : '';
        const note = !gap ? '' : UI_AWAY_EVENTS.has(prev.type) ? `Away for ${gap}` : `Worked ${gap}`;
        events.push({ name: p.type, at: p.at, details: [note, p.source].filter(Boolean).join(' · '), note });
    });
    return events.sort((a, b) => b.at - a.at);
}

const uiEventIcon = e => `<span class="log-icon ${UI_EVENT_TONE[e.name] || ''}"><i class="${getLogMeta(e.name).icon}"></i></span>`;

function uiRenderActivity(logs) {
    uiTodayLogs = logs;
    const events = uiTodayEvents();

    document.getElementById('full-log-list').innerHTML = events.map(e => `<div class="log-item">
            ${uiEventIcon(e)}
            <div style="flex:1; min-width:0;">
                <div class="log-name">${uiEventLabel(e.name)}</div>
                ${e.details ? `<div class="log-details">${ttEsc(e.details)}</div>` : ''}
            </div>
            <div class="log-time">${uiClock(e.at, true)}</div>
        </div>`).join('')
        || '<div class="empty-state"><i class="fa-solid fa-list-ul"></i>Nothing logged yet. Punches, breaks and meetings show up here.</div>';

    // Dashboard feed: today without bookkeeping entries. Four rows show, the rest scroll.
    const recent = events.filter(e => e.name !== 'SYNC_TIME');
    // The newest punch says what is happening right now, so its line counts up.
    const current = state.isEnded ? null : recent.find(e => UI_PUNCH_EVENTS.has(e.name));
    const feed = document.getElementById('dash-recent'), scrolled = feed.scrollTop;
    feed.innerHTML = recent.map(e => {
        const open = e === current;
        const note = open ? `<span id="feed-live" data-since="${e.at.getTime()}" data-label="${UI_AWAY_EVENTS.has(e.name) ? 'Away' : 'Working'}"></span>`
            : ttEsc(e.note === undefined ? e.details : e.note);
        return `<div class="feed-item">${uiEventIcon(e)}
            <div class="feed-text"><b>${uiEventLabel(e.name)}</b>${note ? `<small>${note}</small>` : ''}</div>
            <time>${uiClock(e.at, true)}</time></div>`;
    }).join('') || '<div class="log-details">Nothing logged yet.</div>';
    feed.scrollTop = scrolled;
    uiFeedEdge();
    uiTickFeed();
}

// Fades the last row while there is more to scroll to.
function uiFeedEdge() {
    const f = document.getElementById('dash-recent');
    f.classList.toggle('scrolls', f.scrollHeight > f.clientHeight);
    f.classList.toggle('more', f.scrollHeight - f.scrollTop - f.clientHeight > 4);
}

// Live "Working 1h 19m 05s" under the newest punch.
function uiTickFeed() {
    const el = document.getElementById('feed-live');
    if (el) el.textContent = `${el.dataset.label} for ${uiDuration(Date.now() - el.dataset.since, true)}`;
}

uiNarrow.addEventListener('change', uiApplyAppearance);
uiInitDashDrag();
uiApplyAppearance();
if (typeof ttInitCharacters === 'function') ttInitCharacters();
uiRenderClock();
setInterval(uiRenderClock, 10000);
new ResizeObserver(uiMoveNav).observe(document.querySelector('.sidebar'));
new ResizeObserver(uiFeedEdge).observe(document.getElementById('dash-recent'));
ttSyncPrefInputs();
