// =============================================================================
// Look shared by the app and the login page: accent, liquid glass and glow.
// Loaded before features.js, which adds LOOK_DEFAULTS to its preferences.
// =============================================================================
const LOOK_DEFAULTS = {
    baseSurface: 'oled', // 'oled' | 'dim' | 'charcoal'
    bgPattern: 'none',   // 'none' | 'dots' | 'grid' | 'aurora'
    accent: 'blue',
    accentColor: '', // custom hex when accent === 'custom'
    workColor: '#3ecf8e',
    breakColor: '#f2c14e',
    liquidGlass: true,
    glassLevel: 60,
    glowColor: '#ffffff',
    bgGlow: true,
    bgGlowLevel: 40,
    cursorGlow: true,
    cursorColor: '', // empty: same as glowColor
    cursorGlowLevel: 40,
    cursorStyle: 'dots', // 'dots' | 'none' | 'grid' | 'plus' | 'ring' | 'diagonal'
    cursorDots: true,
    sidebarGlow: true,
    characterType: 'off',  // 'off' | 'dragon' | 'phoenix' | 'wolf' | 'koi' | 'owl' | 'kitsune'
    characterStyle: 'swoop',
    characterInterval: 5,  // minutes: 1 | 2 | 5 | 10 | 15
    characterOpacity: 70,  // 20..100
    characterColor: '',    // '' = match theme accent, or '#rrggbb'
    motion: 'full',        // 'full' | 'subtle' | 'off'
    corners: 'auto',     // 'auto' | 'sharp' | 'soft' | 'round'
    timerFont: 'sans',   // 'sans' | 'mono'
    density: 'default',  // 'compact' | 'default' | 'comfortable'
    navStyle: 'white',   // 'white' | 'accent' | 'bar'
    showSeconds: true,
    showFeed: true,
    showTrack: true,
    showNavLive: true,
};
let lookPrefs = LOOK_DEFAULTS;

const UI_CURSOR_STYLES = ['dots', 'none', 'grid', 'plus', 'ring', 'diagonal'];
function lookResolveCursorStyle(prefs) {
    const raw = prefs && prefs.cursorStyle;
    if (UI_CURSOR_STYLES.includes(raw)) return raw;
    return prefs && prefs.cursorDots === false ? 'none' : 'dots';
}

function lookApply(prefs) {
    const cursorStyle = lookResolveCursorStyle(prefs);
    lookPrefs = { ...LOOK_DEFAULTS, ...prefs, cursorStyle };
    const root = document.documentElement;
    root.dataset.surface = lookPrefs.baseSurface || 'oled';
    root.dataset.bgPattern = lookPrefs.bgPattern || 'none';
    root.dataset.accent = lookPrefs.accent;
    root.dataset.cursorStyle = cursorStyle;
    const validChars = ['off', 'dragon', 'phoenix', 'wolf', 'koi', 'owl', 'kitsune'];
    const charType = validChars.includes(lookPrefs.characterType) ? lookPrefs.characterType : 'off';
    root.dataset.characterType = charType;
    const charOp = Math.max(20, Math.min(100, Number(lookPrefs.characterOpacity) || 70));
    root.style.setProperty('--char-opacity', String(charOp / 100));
    if (/^#[0-9a-f]{6}$/i.test(lookPrefs.characterColor || '')) {
        root.style.setProperty('--char-custom', lookPrefs.characterColor);
    } else {
        root.style.removeProperty('--char-custom');
    }
    root.dataset.motion = lookPrefs.motion || 'full';
    root.dataset.corners = lookPrefs.corners || 'auto';
    root.dataset.timerFont = lookPrefs.timerFont || 'sans';
    root.dataset.density = lookPrefs.density || 'default';
    root.dataset.navStyle = lookPrefs.navStyle || 'white';
    root.dataset.showSeconds = String(lookPrefs.showSeconds !== false);
    root.dataset.showFeed = String(lookPrefs.showFeed !== false);
    root.dataset.showTrack = String(lookPrefs.showTrack !== false);
    root.dataset.showNavLive = String(lookPrefs.showNavLive !== false);

    if (lookPrefs.accent === 'custom' && /^#[0-9a-f]{6}$/i.test(lookPrefs.accentColor || '')) {
        root.style.setProperty('--accent-color', lookPrefs.accentColor);
    } else {
        root.style.removeProperty('--accent-color');
    }
    if (/^#[0-9a-f]{6}$/i.test(lookPrefs.workColor || '')) {
        root.style.setProperty('--in-color', lookPrefs.workColor);
        root.style.setProperty('--success-color', lookPrefs.workColor);
    }
    if (/^#[0-9a-f]{6}$/i.test(lookPrefs.breakColor || '')) {
        root.style.setProperty('--pause-color', lookPrefs.breakColor);
        root.style.setProperty('--warning-color', lookPrefs.breakColor);
    }
    root.style.setProperty('--glow', lookPrefs.glowColor);
    root.style.setProperty('--cursor-color', lookPrefs.cursorColor || lookPrefs.glowColor);
    root.style.setProperty('--glass-level', lookPrefs.glassLevel / 100);
    root.style.setProperty('--glow-bg', lookPrefs.bgGlow ? lookPrefs.bgGlowLevel / 100 : 0);
    root.style.setProperty('--glow-cursor', lookPrefs.cursorGlowLevel / 100);
    document.body.classList.toggle('glass', !!lookPrefs.liquidGlass);
}

// ---------- Cursor glow ----------
// A soft light under the cursor. It moves at most once per frame and does
// nothing while the cursor is still. Patterns only show on the plain background; over
// the sidebar and cards just the light is seen, through the glass.
const UI_GLOW_SIZE = 300, UI_GLOW_GRID = 22, UI_GLOW_DIAG = 16;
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
    const style = lookPrefs.cursorStyle || 'dots';
    const showPattern = style !== 'none' && !onCard && !onSidebar;
    const left = Math.round(e.clientX - UI_GLOW_SIZE / 2), top = Math.round(e.clientY - UI_GLOW_SIZE / 2);
    uiGlowEl.style.transform = `translate(${left}px, ${top}px)`;
    // Shift anchored patterns the other way so they stay in place on the page.
    if (showPattern && style !== 'ring') {
        const step = style === 'diagonal' ? UI_GLOW_DIAG : UI_GLOW_GRID;
        const pos = `${-left % step}px ${-top % step}px`;
        if (style === 'plus') uiGlowDots.style.setProperty('--gp', pos);
        else uiGlowDots.style.backgroundPosition = pos;
    }
    uiGlowDots.style.visibility = showPattern ? 'inherit' : 'hidden';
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
