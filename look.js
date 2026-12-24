// =============================================================================
// Look shared by the app and the login page: accent, liquid glass and glow.
// Loaded before features.js, which adds LOOK_DEFAULTS to its preferences.
// =============================================================================
const LOOK_DEFAULTS = {
    accent: 'blue',
    liquidGlass: true,
    glassLevel: 60,
    glowColor: '#ffffff',
    bgGlow: true,
    bgGlowLevel: 40,
    cursorGlow: true,
    cursorColor: '', // empty: same as glowColor
    cursorGlowLevel: 40,
    cursorDots: true,
    sidebarGlow: true
};
let lookPrefs = LOOK_DEFAULTS;

function lookApply(prefs) {
    lookPrefs = prefs;
    const root = document.documentElement;
    root.dataset.accent = prefs.accent;
    root.style.setProperty('--glow', prefs.glowColor);
    root.style.setProperty('--cursor-color', prefs.cursorColor || prefs.glowColor);
    root.style.setProperty('--glass-level', prefs.glassLevel / 100);
    root.style.setProperty('--glow-bg', prefs.bgGlow ? prefs.bgGlowLevel / 100 : 0);
    root.style.setProperty('--glow-cursor', prefs.cursorGlowLevel / 100);
    document.body.classList.toggle('glass', !!prefs.liquidGlass);
}

// ---------- Cursor glow ----------
// A soft light under the cursor. It moves at most once per frame and does
// nothing while the cursor is still. Dots only show on the plain background; over
// the sidebar and cards just the light is seen, through the glass.
const UI_GLOW_SIZE = 300, UI_GLOW_GRID = 22;
const uiGlowEl = document.getElementById('cursor-glow'), uiGlowDots = uiGlowEl.firstElementChild;
let uiGlowFrame = 0, uiGlowEvent = null;

function uiGlowDraw() {
    uiGlowFrame = 0;
    const e = uiGlowEvent;
    if (!e) return;
    if (e.target.closest('#custom-modal, .palette-overlay')) return uiGlowOff(); // a popup is open
    const onCard = !!e.target.closest('.card, .stat-tile, .ds-tiles, .log-list-container');
    const onSidebar = !!e.target.closest('.sidebar');
    if (onSidebar ? !lookPrefs.sidebarGlow : onCard && !lookPrefs.liquidGlass) return uiGlowOff();
    const dots = lookPrefs.cursorDots && !onCard && !onSidebar;
    const left = Math.round(e.clientX - UI_GLOW_SIZE / 2), top = Math.round(e.clientY - UI_GLOW_SIZE / 2);
    uiGlowEl.style.transform = `translate(${left}px, ${top}px)`;
    // Shift the pattern the other way so the dots stay in place on the page.
    if (dots) uiGlowDots.style.backgroundPosition = `${-left % UI_GLOW_GRID}px ${-top % UI_GLOW_GRID}px`;
    uiGlowDots.style.visibility = dots ? 'inherit' : 'hidden';
    uiGlowEl.classList.add('on');
}

function uiGlowMove(e) {
    if (!lookPrefs.cursorGlow || e.pointerType === 'touch') return;
    uiGlowEvent = e;
    if (!uiGlowFrame) uiGlowFrame = requestAnimationFrame(uiGlowDraw);
}

function uiGlowOff() {
    uiGlowEvent = null;
    uiGlowEl.classList.remove('on');
}

document.addEventListener('pointermove', uiGlowMove, { passive: true });
document.documentElement.addEventListener('pointerleave', uiGlowOff);
