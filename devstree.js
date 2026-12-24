// ===========================================================================
// Devstree Attendance — face-attendance punch IN/OUT sequence from
// Devstree Resource Management (api-resource-management.devstree.in).
//
// Access is Google sign-in only: the main process opens the Devstree sign-in
// page, captures the API token after "Continue with Google", and performs the
// API calls. The renderer never sees the token.
// ===========================================================================

const dsApi = window.electronAPI;
const DS_REFRESH_MS = 60 * 1000; // same cadence as the Devstree web dashboard

const DS_EVENT_META = {
    IN: { label: 'Punch In', icon: 'fa-right-to-bracket', cls: 'in' },
    OUT: { label: 'Punch Out', icon: 'fa-right-from-bracket', cls: 'out' },
    BREAK_START: { label: 'Break Start', icon: 'fa-mug-hot', cls: 'pause' },
    BREAK_END: { label: 'Break End', icon: 'fa-play', cls: 'in' }
};
const DS_SOURCE_LABEL = {
    FACE: 'Face (kiosk)',
    FACE_SELF: 'Face (phone)',
    MANUAL_PIN: 'PIN',
    ADMIN_ENTRY: 'Admin entry',
    SYSTEM_AUTO: 'Auto punch-out'
};
const DS_STATE_META = {
    in: { label: 'Punched In', cls: 'in' },
    out: { label: 'Punched Out', cls: 'out' },
    not_punched: { label: 'Not punched', cls: 'none' }
};

let dsState = {
    signedIn: false,
    user: null,
    date: null, // null = today
    lastData: null,
    loading: false,
    timer: null,
    viewing: null,     // { id, name, code } when looking at another employee
    employees: null,   // cached employee list for the search box
    employeesError: null,
    searchIndex: 0
};

// ---------- helpers ----------
function dsEsc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function dsTodayKey() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
}
function dsTime(iso, withSeconds = true) {
    if (!iso) return '--';
    const d = new Date(iso);
    if (isNaN(d)) return dsEsc(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', ...(withSeconds ? { second: '2-digit' } : {}) });
}
function dsMins(m) {
    if (m == null || isNaN(m)) return '--';
    m = Math.max(0, Math.round(m));
    const h = Math.floor(m / 60), r = m % 60;
    return h ? `${h}h ${String(r).padStart(2, '0')}m` : `${r}m`;
}
function dsGapMins(a, b) {
    const ms = new Date(b) - new Date(a);
    return isNaN(ms) ? null : ms / 60000;
}
function dsShowError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    if (!msg) { el.style.display = 'none'; return; }
    el.querySelector('span').textContent = msg;
    el.style.display = 'flex';
}

// ---------- view lifecycle ----------
async function dsOnShow() {
    try {
        const st = await dsApi.invoke('devstree-status');
        dsState.signedIn = !!st.signedIn;
        dsState.user = st.user || null;
    } catch (e) {
        dsState.signedIn = false;
    }
    dsRenderShell();
    if (dsState.signedIn) dsLoad();
}

function dsIsVisible() {
    const v = document.getElementById('view-devstree');
    return v && v.classList.contains('active-view');
}

function dsScheduleRefresh() {
    clearTimeout(dsState.timer);
    // Only poll while the view is open and showing today (past days don't change).
    dsState.timer = setTimeout(() => {
        if (dsState.signedIn && dsIsVisible() && !dsState.date) dsLoad(true);
        else if (dsState.signedIn) dsScheduleRefresh();
    }, DS_REFRESH_MS);
}

function dsRenderShell() {
    document.getElementById('ds-login-view').style.display = dsState.signedIn ? 'none' : 'flex';
    document.getElementById('ds-dashboard-view').style.display = dsState.signedIn ? 'block' : 'none';

    const dateInput = document.getElementById('ds-date');
    const today = dsTodayKey();
    dateInput.max = today;
    dateInput.value = dsState.date || today;
    document.getElementById('ds-today-btn').style.display = dsState.date ? 'inline-flex' : 'none';

    dsRenderViewing();

    const u = dsState.user || {};
    const parts = [u.name, u.employeeCode, u.email].filter(Boolean).map(dsEsc);
    document.getElementById('ds-user-line').innerHTML = parts.length
        ? `<i class="fa-solid fa-circle-user"></i> ${parts.join(' · ')}`
        : '';
}

// ---------- auth ----------
async function dsLogin() {
    const btn = document.getElementById('ds-login-btn');
    dsShowError('ds-login-error', null);
    btn.disabled = true;
    btn.querySelector('span').textContent = 'Waiting for Google sign-in…';
    try {
        const res = await dsApi.invoke('devstree-login');
        if (!res.success) {
            if (res.error !== 'Sign-in cancelled') dsShowError('ds-login-error', res.error);
            return;
        }
        dsState.signedIn = true;
        dsState.user = res.user;
        dsState.date = null;
        dsRenderShell();
        showToast('✓ Signed in to Devstree — your timer now follows your Devstree punches');
        dsLoad();
        updateUIState();
        dsStartDashboardSync();
    } catch (e) {
        dsShowError('ds-login-error', e.message);
    } finally {
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Continue with Google';
    }
}

async function dsLogout() {
    const ok = await ttConfirm({
        title: 'Sign out of Devstree?',
        message: 'Your punch times stop updating here until you sign in again.',
        okText: 'Sign out',
        icon: 'logout'
    });
    if (!ok) return;
    clearTimeout(dsState.timer);
    clearInterval(dsDashTimer);
    await dsApi.invoke('devstree-logout');
    dsState = { ...dsState, signedIn: false, user: null, lastData: null, date: null, viewing: null, employees: null, employeesError: null };
    document.getElementById('ds-search-input').value = '';
    dsRenderShell();
    updateUIState();
    showToast('Signed out of Devstree');
}

// ---------- data ----------
function dsSetDate(value) {
    const today = dsTodayKey();
    dsState.date = value && value !== today ? value : null;
    dsRenderShell();
    dsLoad();
}

function dsRefresh() { dsLoad(); }

async function dsLoad(silent = false) {
    if (dsState.loading) return;
    dsState.loading = true;
    const icon = document.getElementById('ds-refresh-icon');
    icon && icon.classList.add('fa-spin');
    if (!silent) {
        document.getElementById('ds-timeline').innerHTML = '<div class="ds-empty">Loading attendance…</div>';
    }
    try {
        const date = dsState.date || dsTodayKey();
        const v = dsState.viewing;
        // The fallback employee list has no ids, so those are looked up by code via ?search=.
        const target = !v ? undefined : (v.id != null ? { employeeId: v.id } : { search: v.code || v.name });
        const res = await dsApi.invoke('devstree-attendance', date, target);
        if (!res.success) {
            if (res.status === 401) {
                dsState.signedIn = false;
                dsState.user = null;
                clearInterval(dsDashTimer);
                dsRenderShell();
                updateUIState();
                dsShowError('ds-login-error', res.error);
                return;
            }
            dsShowError('ds-error', res.error || 'Could not load attendance');
            if (!silent) document.getElementById('ds-timeline').innerHTML = '<div class="ds-empty">No data</div>';
            return;
        }
        dsShowError('ds-error', null);
        dsState.lastData = res.data;
        dsRender(res.data);
        document.getElementById('ds-updated').textContent = 'Updated ' + new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
        dsShowError('ds-error', e.message);
    } finally {
        dsState.loading = false;
        icon && icon.classList.remove('fa-spin');
        dsScheduleRefresh();
    }
}

// Picks the requested employee's row (admins may get every employee back).
function dsPickRow(data) {
    const rows = (data && Array.isArray(data.rows)) ? data.rows : [];
    if (!rows.length) return null;
    const v = dsState.viewing;
    if (v) {
        // Never fall back to an arbitrary row: a restricted role may get its
        // own row back, which must not be shown as the colleague's.
        return rows.find(r => v.id != null && String(r.employeeId ?? r.userId ?? r.id) === String(v.id))
            || rows.find(r => v.code && String(r.employeeCode) === String(v.code))
            || rows.find(r => !v.code && v.id == null && r.employeeName && r.employeeName.toLowerCase() === String(v.name).toLowerCase())
            || null;
    }
    const u = dsState.user || {};
    return rows.find(r => u.employeeId != null && String(r.employeeId ?? r.userId ?? r.id) === String(u.employeeId))
        || rows.find(r => u.employeeCode && r.employeeCode === u.employeeCode)
        || rows.find(r => u.email && r.email && r.email.toLowerCase() === u.email.toLowerCase())
        || rows[0];
}

function dsRender(data) {
    const row = dsPickRow(data);
    const isToday = !dsState.date;
    const who = dsState.viewing ? (row && row.employeeName) || dsState.viewing.name : null;
    document.getElementById('ds-day-title').textContent = (isToday
        ? "Today's Punches"
        : 'Punches · ' + new Date(dsState.date + 'T00:00:00').toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
        + (who ? ` — ${who}` : '');

    if (dsState.viewing && row) {
        // Upgrade the chip with the canonical name/code from the API.
        dsState.viewing.name = row.employeeName || dsState.viewing.name;
        dsState.viewing.code = row.employeeCode || dsState.viewing.code;
        dsRenderViewing();
    }

    // Fill in the name if the sign-in payload didn't have one.
    if (!dsState.viewing && row && dsState.user && !dsState.user.name && row.employeeName) {
        dsState.user.name = row.employeeName;
        dsState.user.employeeCode = dsState.user.employeeCode || row.employeeCode;
        dsRenderShell();
    }

    dsLive = row ? { row, isToday, server: dsPunchTotals(row, Date.now()) } : null;
    dsRenderStats(row, isToday);
    dsRenderTimeline(row);
    dsTick();
}

// ---------- live seconds ----------
// Devstree reports whole minutes. The punches carry exact times, so totals are
// recomputed from them to show seconds, but only while they agree with the
// server's own numbers (it may apply rules of its own, e.g. auto punch-out).
let dsLive = null; // { row, isToday, server: totals at the time of the last fetch }

function dsPunchTotals(row, now) {
    const punches = (Array.isArray(row.punches) ? row.punches : [])
        .map(p => ({ away: DS_AWAY_EVENTS.has(p.eventType), at: new Date(p.eventTime).getTime() }))
        .filter(p => !isNaN(p.at)).sort((a, b) => a.at - b.at);
    const t = { start: null, end: null, worked: 0, breaks: [], breakMs: 0, inSince: null, outSince: null };
    for (const p of punches) {
        if (p.away) {
            if (t.inSince != null) { t.worked += p.at - t.inSince; t.inSince = null; t.outSince = p.at; }
        } else if (t.inSince == null) {
            if (t.start == null) t.start = p.at;
            if (t.outSince != null) { t.breaks.push([t.outSince, p.at]); t.breakMs += p.at - t.outSince; t.outSince = null; }
            t.inSince = p.at;
        }
        t.end = p.at;
    }
    if (t.inSince != null) { t.worked += Math.max(0, now - t.inSince); t.end = now; }
    return t;
}

const dsAgrees = (ms, minutes) => minutes != null && Math.abs(ms / 60000 - minutes) <= 2;

function dsTick() {
    if (!dsLive || !dsIsVisible()) return;
    const { row, isToday, server } = dsLive;
    // A past day with a missing OUT has no meaningful running total.
    const usable = server.start != null && (isToday || server.inSince == null) && dsAgrees(server.worked, row.workedMinutes);
    const card = document.getElementById('ds-track-card');
    card.style.display = usable ? 'block' : 'none';

    const open = document.querySelector('#ds-timeline [data-ds="open"]');
    if (open) open.textContent = `Working · ${uiDuration(Date.now() - open.dataset.since, true)} so far`;
    if (!usable) return;

    const set = (id, text) => {
        const el = document.querySelector(`#ds-stats [data-ds="${id}"]`);
        if (el && el.textContent !== text) el.textContent = text;
    };
    const now = Date.now();
    const t = dsPunchTotals(row, now);
    const required = (row.requiredMinutes || 0) * 60000;
    set('worked', uiDuration(t.worked, true));
    if (dsAgrees(server.breakMs, row.breakMinutes)) set('break', uiDuration(t.breakMs, true));
    const left = required - t.worked;
    if (required && dsAgrees(Math.max(0, required - server.worked), row.remainingMinutes)) {
        set('remaining', left > 0 ? uiDuration(left, true) : 'Done ✓');
    }
    const target = t.start + required + t.breakMs;
    if (row.expectedOutAt && dsAgrees(target, new Date(row.expectedOutAt).getTime() / 60000)) set('expected', uiClock(target, true));

    const until = isToday ? now : t.end;
    const breaks = isToday && t.outSince != null && left > 0 ? [...t.breaks, [t.outSince, now]] : t.breaks;
    const segs = uiSegments(t.start, t.outSince != null && !(isToday && left > 0) ? t.end : until, required ? t.start + required + breaks.reduce((s, [a, b]) => s + b - a, 0) : Infinity, breaks);
    if (!segs.length) { card.style.display = 'none'; return; }
    const running = isToday && (t.inSince != null || left > 0);
    if (running) segs[segs.length - 1].live = true;
    if (isToday && required && left > 0) segs.push({ type: 'left', from: now, to: now + left });
    uiRenderTrack(document.getElementById('ds-track'), segs);
}
setInterval(dsTick, 1000);

function dsRenderStats(row, isToday) {
    const el = document.getElementById('ds-stats');
    if (!row) { el.innerHTML = ''; document.getElementById('ds-track-card').style.display = 'none'; return; }
    const st = DS_STATE_META[row.state] || { label: row.state || '--', cls: 'none' };
    const badges = [];
    if (row.lateMinutes > 0) badges.push(`<span class="ds-badge warn">Late ${dsMins(row.lateMinutes)}</span>`);
    if (row.missingOut) badges.push('<span class="ds-badge bad">Missing OUT</span>');
    if (row.hasSequenceError) badges.push('<span class="ds-badge bad">Punch order broken</span>');
    if (row.isFaceEnrolled === false) badges.push('<span class="ds-badge">Face not enrolled</span>');

    const remaining = row.state === 'not_punched' ? '--' : (row.remainingMinutes === 0 ? 'Done ✓' : dsMins(row.remainingMinutes));
    const live = (id, value) => `<span data-ds="${id}">${value}</span>`;
    const tile = (label, value, extra = '') => `<div class="ds-tile ${extra}"><div class="ds-tile-label">${label}</div><div class="ds-tile-value">${value}</div></div>`;

    el.innerHTML = `
        <div class="ds-status-row">
            <span class="ds-state ${st.cls}"><span class="ds-dot"></span>${st.label}</span>
            ${badges.join('')}
        </div>
        <div class="ds-tiles">
            ${tile('First In', dsTime(row.firstIn))}
            ${tile('Last Out', dsTime(row.lastOut))}
            ${tile('Worked', live('worked', dsMins(row.workedMinutes)) + (row.requiredMinutes ? `<small> / ${dsMins(row.requiredMinutes)}</small>` : ''), 'accent')}
            ${tile('Break', live('break', dsMins(row.breakMinutes)))}
            ${tile('Remaining', live('remaining', remaining))}
            ${tile(isToday ? 'Expected Out' : 'Shift End', live('expected', dsTime(row.expectedOutAt, false)))}
        </div>`;
}

function dsRenderTimeline(row) {
    const el = document.getElementById('ds-timeline');
    const punches = row && Array.isArray(row.punches)
        ? [...row.punches].sort((a, b) => new Date(a.eventTime) - new Date(b.eventTime))
        : [];
    if (!punches.length) {
        el.innerHTML = (!row && dsState.viewing)
            ? `<div class="ds-empty"><i class="fa-solid fa-user-lock"></i><br>The server returned no attendance for <b>${dsEsc(dsState.viewing.name)}</b>.<br>
               <span class="ds-muted">Either this employee doesn't exist, or your Devstree role can only see your own attendance.</span></div>`
            : '<div class="ds-empty"><i class="fa-solid fa-fingerprint"></i><br>No punches on this day.</div>';
        return;
    }

    const items = [];
    punches.forEach((p, i) => {
        const meta = DS_EVENT_META[p.eventType] || { label: String(p.eventType || '').replace('_', ' '), icon: 'fa-circle', cls: 'out' };
        const src = [DS_SOURCE_LABEL[p.source] || p.source, p.deviceName].filter(Boolean).map(dsEsc).join(' · ');
        items.push(`
            <div class="ds-punch ${meta.cls}">
                <div class="ds-punch-icon"><i class="fa-solid ${meta.icon}"></i></div>
                <div class="ds-punch-body">
                    <div class="ds-punch-title">${dsEsc(meta.label)}${p.sequenceError ? ' <span class="ds-badge bad">Out of order</span>' : ''}</div>
                    ${src ? `<div class="ds-muted">${src}</div>` : ''}
                </div>
                <div class="ds-punch-time">${dsTime(p.eventTime)}</div>
            </div>`);

        const next = punches[i + 1];
        if (next) {
            const gap = dsGapMins(p.eventTime, next.eventTime);
            // A gap after IN/BREAK_END is work; after OUT/BREAK_START it's time away.
            const working = p.eventType === 'IN' || p.eventType === 'BREAK_END';
            if (gap != null) {
                items.push(`<div class="ds-gap ${working ? 'work' : 'away'}"><span>${working ? 'Working' : 'Away'} · ${uiDuration(gap * 60000, true)}</span></div>`);
            }
        } else if (!dsState.date && (p.eventType === 'IN' || p.eventType === 'BREAK_END')) {
            items.push(`<div class="ds-gap work live"><span data-ds="open" data-since="${new Date(p.eventTime).getTime()}"></span></div>`);
        }
    });
    el.innerHTML = `<div class="ds-timeline">${items.join('')}</div>`;
}

// ---------- employee search ----------
async function dsEnsureEmployees() {
    if (dsState.employees || dsState.employeesLoading) return;
    dsState.employeesLoading = true;
    try {
        const res = await dsApi.invoke('devstree-employees');
        if (res.success) {
            dsState.employees = res.data;
            dsState.employeesError = null;
        } else if (res.status === 401) {
            dsState.signedIn = false;
            dsRenderShell();
            dsShowError('ds-login-error', res.error);
        } else {
            dsState.employeesError = res.status === 403
                ? "Your Devstree role can't list other employees."
                : (res.error || 'Could not load employees');
        }
    } finally {
        dsState.employeesLoading = false;
    }
}

function dsSearchMatches(q) {
    q = q.trim().toLowerCase();
    const list = dsState.employees || [];
    if (!q) return list.slice(0, 30);
    return list.filter(e =>
        e.name.toLowerCase().includes(q) ||
        (e.code && String(e.code).toLowerCase().includes(q)) ||
        (e.email && e.email.toLowerCase().includes(q)) ||
        String(e.id) === q
    ).slice(0, 30);
}

async function dsOnSearchInput() {
    const dd = document.getElementById('ds-search-dropdown');
    const q = document.getElementById('ds-search-input').value;
    dsState.searchIndex = 0;
    dd.style.display = 'block';
    if (!dsState.employees && !dsState.employeesError) {
        dd.innerHTML = '<div class="ds-dd-msg"><i class="fa-solid fa-spinner fa-spin"></i> Loading employees…</div>';
        await dsEnsureEmployees();
        // The user may have kept typing while the list loaded.
        if (document.getElementById('ds-search-input').value !== q) return dsOnSearchInput();
    }
    dsRenderDropdown(q);
}

function dsRenderDropdown(q) {
    const dd = document.getElementById('ds-search-dropdown');
    const rawId = q.trim();
    const idHint = /^\d+$/.test(rawId)
        ? `<div class="ds-dd-msg">Press Enter to open employee ID <b>${dsEsc(rawId)}</b></div>` : '';
    if (dsState.employeesError) {
        dd.innerHTML = `<div class="ds-dd-msg ds-dd-err">${dsEsc(dsState.employeesError)}</div>${idHint}`;
        return;
    }
    const matches = dsSearchMatches(q);
    if (!matches.length) {
        dd.innerHTML = `<div class="ds-dd-msg">No employees match "${dsEsc(q)}"</div>${idHint}`;
        return;
    }
    // Restricted roles only get themselves back from the employee list.
    const onlySelf = (dsState.employees || []).every(dsIsSelf);
    const roleNote = onlySelf
        ? '<div class="ds-dd-msg"><i class="fa-solid fa-lock"></i> Your Devstree role can only see your own attendance.</div>' : '';
    dd.innerHTML = roleNote + matches.map((e, i) => `
        <div class="ds-dd-item${i === dsState.searchIndex ? ' active' : ''}"
             onmousedown="event.preventDefault(); dsSelectEmployee('${dsEsc(dsEmpKey(e))}')">
            <span class="ds-dd-name">${dsEsc(e.name)}${dsIsSelf(e) ? ' <span class="ds-muted">(you)</span>' : ''}</span>
            <span class="ds-muted">${dsEsc([e.code, e.id != null ? '#' + e.id : null].filter(Boolean).join(' · '))}</span>
        </div>`).join('');
}

// Employees from the fallback list have a code but no id.
function dsEmpKey(e) {
    return e.id != null ? 'id:' + e.id : 'code:' + e.code;
}

function dsIsSelf(e) {
    const u = dsState.user || {};
    return (e.id != null && u.employeeId != null && String(e.id) === String(u.employeeId))
        || (e.code && u.employeeCode && String(e.code) === String(u.employeeCode));
}

function dsOnSearchKey(ev) {
    const q = ev.target.value;
    const matches = dsState.employeesError ? [] : dsSearchMatches(q);
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (!matches.length) return;
        const d = ev.key === 'ArrowDown' ? 1 : -1;
        dsState.searchIndex = (dsState.searchIndex + d + matches.length) % matches.length;
        dsRenderDropdown(q);
    } else if (ev.key === 'Enter') {
        ev.preventDefault();
        if (matches.length) dsSelectEmployee(dsEmpKey(matches[Math.min(dsState.searchIndex, matches.length - 1)]));
        else if (/^\d+$/.test(q.trim())) dsSelectEmployee('id:' + q.trim());
    } else if (ev.key === 'Escape') {
        dsCloseDropdown();
        ev.target.blur();
    }
}

function dsCloseDropdown() {
    const dd = document.getElementById('ds-search-dropdown');
    if (dd) dd.style.display = 'none';
}

// key is "id:<employeeId>" or "code:<employeeCode>" (see dsEmpKey).
function dsSelectEmployee(key) {
    const [kind, ...rest] = String(key).split(':');
    const val = rest.join(':');
    const emp = (dsState.employees || []).find(e => dsEmpKey(e) === key)
        || { id: kind === 'id' ? val : null, code: kind === 'code' ? val : null, name: kind === 'id' ? `Employee #${val}` : val };
    dsState.viewing = dsIsSelf(emp) ? null : { id: emp.id != null ? String(emp.id) : null, name: emp.name, code: emp.code };
    const input = document.getElementById('ds-search-input');
    input.value = '';
    input.blur();
    dsCloseDropdown();
    dsRenderViewing();
    dsLoad();
}

function dsClearViewing() {
    dsState.viewing = null;
    dsRenderViewing();
    dsLoad();
}

function dsRenderViewing() {
    const el = document.getElementById('ds-viewing');
    if (!el) return;
    const v = dsState.viewing;
    if (!v) { el.style.display = 'none'; el.innerHTML = ''; return; }
    el.style.display = 'flex';
    el.innerHTML = `<i class="fa-solid fa-eye"></i> Viewing <b>${dsEsc(v.name)}</b>${v.code ? ` <span class="ds-muted">${dsEsc(v.code)}</span>` : ''}
        <button class="ds-chip-x" onclick="dsClearViewing()" title="Back to my attendance"><i class="fa-solid fa-xmark"></i> Me</button>`;
}

document.addEventListener('blur', ev => {
    if (ev.target && ev.target.id === 'ds-search-input') setTimeout(dsCloseDropdown, 120);
}, true);

// ===========================================================================
// Dashboard sync: when signed in to Devstree, the main timer (punch-in time,
// breaks, On Break / Working status) follows your Devstree face punches.
// Devstree takes priority over Mewurk; Mewurk is only used when Devstree is
// not signed in.
// ===========================================================================
const DS_DASH_SYNC_MS = 45 * 1000;
const DS_AWAY_EVENTS = new Set(['OUT', 'BREAK_START']);
let dsDashSyncing = false;
let dsDashLastSig = null;
let dsDashTimer = null;

// 'devstree' | 'mewurk' | null — which attendance system drives the dashboard.
function getAttendanceSource() {
    if (dsState.signedIn) return 'devstree';
    if (typeof mewurkData !== 'undefined' && mewurkData && mewurkData.isLoggedIn) return 'mewurk';
    return null;
}

function getAttendanceSourceLabel() {
    const s = getAttendanceSource();
    return s === 'devstree' ? 'Devstree' : s === 'mewurk' ? 'Mewurk' : null;
}

// The signed-in user's own row, regardless of who the Devstree tab is viewing.
function dsPickSelfRow(data) {
    const rows = (data && Array.isArray(data.rows)) ? data.rows : [];
    const u = dsState.user || {};
    return rows.find(r => u.employeeId != null && String(r.employeeId) === String(u.employeeId))
        || rows.find(r => u.employeeCode && String(r.employeeCode) === String(u.employeeCode))
        || (rows.length === 1 ? rows[0] : null);
}

function dsIsToday(d) {
    if (!d) return false;
    const t = d instanceof Date ? d : new Date(d);
    return !isNaN(t) && t.toDateString() === new Date().toDateString();
}

function dsFmtClock(d) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

async function dsSyncDashboard({ manual = false } = {}) {
    if (!dsState.signedIn) {
        if (manual) { showToast('Sign in to Devstree first'); switchView('devstree'); }
        return;
    }
    if (dsDashSyncing) return;
    // Only today's ended session blocks syncing; yesterday's (app left open
    // overnight) is replaced by a fresh session below.
    if (state.isActive && state.isEnded && dsIsToday(state.punchInTime)) {
        if (manual) showToast('Day already ended');
        return;
    }
    dsDashSyncing = true;
    const icon = document.getElementById('sync-punch-icon');
    if (manual && icon) icon.classList.add('fa-spin');

    try {
        const res = await dsApi.invoke('devstree-attendance', dsTodayKey());
        if (!res.success) {
            if (res.status === 401) {
                dsState.signedIn = false;
                dsState.user = null;
                clearInterval(dsDashTimer);
                dsRenderShell();
                updateUIState();
                showToast('Devstree session expired — sign in again to keep syncing');
            } else if (manual) {
                showToast('Devstree sync failed: ' + (res.error || 'unknown error'));
            }
            return;
        }

        const row = dsPickSelfRow(res.data);
        const today = new Date().toDateString();
        const punches = (row && Array.isArray(row.punches) ? row.punches : [])
            .map(p => ({ type: p.eventType, at: new Date(p.eventTime), source: [DS_SOURCE_LABEL[p.source] || p.source, p.deviceName].filter(Boolean).join(' · ') }))
            .filter(p => !isNaN(p.at) && p.at.toDateString() === today)
            .sort((a, b) => a.at - b.at);

        uiSetPunches(punches);

        const firstInPunch = punches.find(p => p.type === 'IN');
        const firstIn = row && row.firstIn ? new Date(row.firstIn) : (firstInPunch ? firstInPunch.at : null);
        if (!firstIn || isNaN(firstIn) || firstIn.toDateString() !== today) {
            if (manual) showToast('No Devstree punch-in yet today');
            return;
        }

        const sig = firstIn.getTime() + '|' + punches.map(p => p.type + p.at.getTime()).join(',');
        if (!manual && state.isActive && sig === dsDashLastSig) return; // nothing new
        dsDashLastSig = sig;

        // A session left over from a previous day (ended or not) doesn't carry over.
        if (state.isActive && !dsIsToday(state.punchInTime)) {
            state = { isActive: false };
            dsDashLastSig = null;
        }

        // 1. No session yet → start one from the real punch-in, using the
        //    shift length Devstree reports (falls back to a full 8h 15m day).
        let started = false;
        if (!state.isActive) {
            const hours = row.requiredMinutes > 0 ? row.requiredMinutes / 60 : 8.25;
            state = {
                isActive: true,
                requiredHours: hours,
                punchInTime: firstIn,
                punchInSource: 'devstree',
                breakActive: false,
                lastBreakStartTime: null,
                totalBreakTaken: 0,
                isEnded: false
            };
            started = true;
            logEvent('PUNCH_IN', `(Devstree) Punched in at ${dsFmtClock(firstIn)} · Shift: ${+hours.toFixed(2)}h`);
        }

        // 2. Punch-in time (a manual edit wins until you press sync yourself).
        const prevIn = state.punchInTime instanceof Date ? state.punchInTime : new Date(state.punchInTime);
        if (!started && (manual || state.punchInSource !== 'manual') && prevIn.getTime() !== firstIn.getTime()) {
            state.punchInTime = firstIn;
            state.punchInSource = 'devstree';
            logEvent('SYNC_TIME', `Punch-in synced from Devstree: ${dsFmtClock(firstIn)} (was ${dsFmtClock(prevIn)})`);
        } else if (!started && manual) {
            state.punchInSource = 'devstree';
        }

        // 3. Breaks = time between an OUT/BREAK_START and the next IN/BREAK_END.
        let completedBreakMs = 0;
        let awayStart = null;
        const breaks = []; // drawn on the dashboard timeline
        for (const p of punches) {
            if (p.at < firstIn) continue;
            if (DS_AWAY_EVENTS.has(p.type)) {
                if (!awayStart) awayStart = p.at;
            } else if (awayStart) {
                completedBreakMs += p.at - awayStart;
                breaks.push([awayStart.getTime(), p.at.getTime()]);
                awayStart = null;
            }
        }
        const onBreak = !!awayStart;
        if (onBreak !== !!state.breakActive && !started) {
            if (onBreak) {
                logEvent('OUT', `(Devstree) Punched OUT at ${dsFmtClock(awayStart)}`);
                showToast(`Break started: ${dsFmtClock(awayStart)}`);
            } else {
                const last = punches[punches.length - 1];
                logEvent('IN', `(Devstree) Punched IN at ${dsFmtClock(last.at)}`);
                showToast(`Back to work: ${dsFmtClock(last.at)}`);
            }
        }
        state.breaks = breaks;
        state.totalBreakTaken = completedBreakMs; // the open break is added live by getSessionMetrics
        state.breakActive = onBreak;
        state.lastBreakStartTime = onBreak ? awayStart : null;

        saveState();
        if (started) {
            showDashboard();
            showToast(`Session started from Devstree punch-in: ${dsFmtClock(firstIn)}`);
        } else {
            renderPunchIn();
            updateUIState();
            updateDashboard();
        }
        if (manual) {
            showToast(`Synced with Devstree · in ${dsFmtClock(firstIn)} · break ${dsMins(
                (completedBreakMs + (onBreak ? Math.max(0, Date.now() - awayStart) : 0)) / 60000)}`);
        }
    } catch (e) {
        console.error('Devstree dashboard sync failed:', e);
        if (manual) showToast('Devstree sync failed. Try again.');
    } finally {
        dsDashSyncing = false;
        if (icon) icon.classList.remove('fa-spin');
    }
}

function dsStartDashboardSync() {
    clearInterval(dsDashTimer);
    dsDashLastSig = null;
    if (!dsState.signedIn) return;
    dsSyncDashboard();
    dsDashTimer = setInterval(() => dsSyncDashboard(), DS_DASH_SYNC_MS);
}

// Called by index.html once the saved session state has been restored, so an
// auto-started session can never clobber (or duplicate) the restored one.
async function dsBoot() {
    try {
        const st = await dsApi.invoke('devstree-status');
        dsState.signedIn = !!st.signedIn;
        dsState.user = st.user || null;
    } catch (e) {
        dsState.signedIn = false;
    }
    updateUIState();
    dsStartDashboardSync();
}
