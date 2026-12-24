// =============================================================================
// Timetracker feature pack
//   Tasks · Focus timer · Insights · Smart reminders · Idle detection
//   Command palette & shortcuts · Always-on-top · Custom shift
//   Break budget · Export / backup
//
// Loaded after the main inline script in index.html, so it can use its
// globals: api, state, mewurkData, showToast, openModal, logEvent, saveState,
// switchView, updateDashboard, getSessionMetrics, formatTime,
// formatDurationShort, toLocalDateKey, ...
// Classic scripts share one global scope, so everything here is prefixed `tt`
// (or is an onclick handler referenced from index.html).
// =============================================================================

// ---------------------------------------------------------------------------
// Storage helpers
// ---------------------------------------------------------------------------
function ttLoadJson(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
        return fallback;
    }
}

function ttSaveJson(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { /* storage unavailable — non-critical */ }
}

function ttEsc(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function ttTodayKey() {
    return toLocalDateKey(new Date());
}

// ---------------------------------------------------------------------------
// Preferences (device-level, survive logout)
// ---------------------------------------------------------------------------
const TT_PREF_KEY = 'tt-prefs-v1';
const TT_DEFAULT_PREFS = {
    desktopNotifications: true,
    notifyBeforeEnd: true,
    notifyBeforeEndMins: 15,
    notifyOvertime: true,
    notifyLongBreak: true,
    longBreakMins: 30,
    wellnessReminder: false,
    wellnessMins: 45,
    idleDetect: true,
    idleMins: 10,
    breakBudgetMins: 60,
    alwaysOnTop: false,
    focusMins: 25,
    shortBreakMins: 5,
    longBreakFocusMins: 15,
    lastCustomShift: '9:00',
    timeFormat: '12h'
};
let ttPrefs = { ...TT_DEFAULT_PREFS, ...ttLoadJson(TT_PREF_KEY, {}) };

function ttSavePrefs() {
    ttSaveJson(TT_PREF_KEY, ttPrefs);
}

function setPref(key, value) {
    if (typeof TT_DEFAULT_PREFS[key] === 'number') {
        value = Number(value);
        if (!isFinite(value) || value <= 0) {
            ttSyncPrefInputs();
            showToast('Please enter a valid number');
            return;
        }
    }
    ttPrefs[key] = value;
    ttSavePrefs();
    if (key === 'breakBudgetMins' && typeof updateDashboard === 'function') updateDashboard();
    if (key === 'timeFormat') ttRerenderTimes();
}

// Redraws everything that shows a clock time after the 12h/24h setting changes.
function ttRerenderTimes() {
    const run = fn => { try { fn(); } catch (e) { /* view not ready */ } };
    if (state.punchInTime) run(renderPunchIn);
    if (state.isActive && !state.isEnded) run(updateDashboard);
    if (state.isEnded) run(() => {
        const el = document.getElementById('end-time-display');
        if (el && state.endedAt) el.innerText = fmtClock(state.endedAt);
    });
    run(refreshLogs);
    run(renderInsights);
    if (typeof dsState !== 'undefined' && dsState.lastData) run(() => dsRender(dsState.lastData));
}

function ttSyncPrefInputs() {
    Object.keys(ttPrefs).forEach(key => {
        const el = document.getElementById('pref-' + key);
        if (!el) return;
        if (el.type === 'checkbox') el.checked = !!ttPrefs[key];
        else el.value = ttPrefs[key];
    });
}

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------
function ttNotify(title, body) {
    showToast(body ? `${title} — ${body}` : title);
    if (!ttPrefs.desktopNotifications || typeof Notification === 'undefined') return;
    try {
        new Notification(title, { body: body || '' });
    } catch (e) { /* notifications unavailable */ }
}

// Fire-once-per-day bookkeeping for reminders.
let ttFiredDay = null;
let ttFired = new Set();

function ttOnce(id, fn) {
    const key = 'tt-fired-' + ttTodayKey();
    if (ttFiredDay !== key) {
        ttFiredDay = key;
        ttFired = new Set(ttLoadJson(key, []));
    }
    if (ttFired.has(id)) return;
    ttFired.add(id);
    ttSaveJson(key, [...ttFired]);
    fn();
}

function ttCleanupFiredKeys() {
    try {
        const keep = 'tt-fired-' + ttTodayKey();
        for (let i = localStorage.length - 1; i >= 0; i--) {
            const k = localStorage.key(i);
            if (k && k.startsWith('tt-fired-') && k !== keep) localStorage.removeItem(k);
        }
    } catch (e) { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Confirm dialog (themed replacement for window.confirm)
// ---------------------------------------------------------------------------
function ttConfirm({ title, message, okText = 'OK', cancelText = 'Cancel' }) {
    return new Promise(resolve => {
        const overlay = document.getElementById('tt-confirm');
        const ok = document.getElementById('tt-confirm-ok');
        const cancel = document.getElementById('tt-confirm-cancel');
        document.getElementById('tt-confirm-title').textContent = title;
        document.getElementById('tt-confirm-msg').textContent = message;
        ok.textContent = okText;
        cancel.textContent = cancelText;
        overlay.classList.add('active');

        const done = (value) => {
            overlay.classList.remove('active');
            ok.onclick = null;
            cancel.onclick = null;
            resolve(value);
        };
        ok.onclick = () => done(true);
        cancel.onclick = () => done(false);
    });
}

// ---------------------------------------------------------------------------
// Hooks called from index.html
// ---------------------------------------------------------------------------
let ttLastSummarySave = 0;

// Called every second by updateDashboard() while a session is running.
function onSessionTick(m) {
    ttRenderBreakBudget(m);
    ttCheckReminders(m);
    if (Date.now() - ttLastSummarySave > 60000) {
        ttLastSummarySave = Date.now();
        ttRecordDaySummary();
    }
}

function onDayEnded() {
    if (ttTasks.some(t => t.runningSince)) pauseRunningTask();
    ttRecordDaySummary();
}

function onViewChanged(view) {
    if (view === 'tasks') renderTasks();
    if (view === 'focus') renderFocus();
    if (view === 'insights') renderInsights();
    if (view === 'settings') ttSyncPrefInputs();
    if (view === 'devstree' && typeof dsOnShow === 'function') dsOnShow();
}

// ---------------------------------------------------------------------------
// Feature: Break budget meter
// ---------------------------------------------------------------------------
function ttRenderBreakBudget(m) {
    const fill = document.getElementById('break-budget-fill');
    const text = document.getElementById('break-budget-text');
    if (!fill || !text) return;
    const budgetMins = ttPrefs.breakBudgetMins;
    const budgetMs = budgetMins * 60000;
    const over = m.totalBreaks > budgetMs;
    fill.style.width = `${Math.min(100, (m.totalBreaks / budgetMs) * 100)}%`;
    fill.classList.toggle('over', over);
    text.classList.toggle('over', over);
    text.textContent = over
        ? `${formatDurationShort(m.totalBreaks - budgetMs)} over ${budgetMins}m budget`
        : `${Math.floor((budgetMs - m.totalBreaks) / 60000)}m left of ${budgetMins}m budget`;
}

// ---------------------------------------------------------------------------
// Feature: Smart reminders
// ---------------------------------------------------------------------------
let ttWellnessAnchor = Date.now();

function ttCheckReminders(m) {
    const p = ttPrefs;
    const hhmm = d => fmtClock(d);

    if (p.notifyBeforeEnd && m.remainingMs > 0 && m.remainingMs <= p.notifyBeforeEndMins * 60000 && !state.breakActive) {
        ttOnce('before-end', () => ttNotify('Shift ending soon', `${Math.ceil(m.remainingMs / 60000)} min left · done at ${hhmm(m.endTime)}`));
    }

    if (p.notifyOvertime && m.remainingMs <= 0) {
        ttOnce('overtime', () => ttNotify('Shift complete', 'Target reached — overtime timer started.'));
    }

    if (p.notifyLongBreak && state.breakActive && state.lastBreakStartTime) {
        const start = new Date(state.lastBreakStartTime);
        if (m.now - start >= p.longBreakMins * 60000) {
            ttOnce('long-break-' + start.getTime(), () => ttNotify('Long break', `You've been on break for ${p.longBreakMins}+ min.`));
        }
    }

    if (state.breakActive) {
        ttWellnessAnchor = Date.now();
    } else if (p.wellnessReminder && Date.now() - ttWellnessAnchor >= p.wellnessMins * 60000) {
        ttWellnessAnchor = Date.now();
        ttNotify('Wellness break', 'Stand up, stretch and grab some water.');
    }
}

// ---------------------------------------------------------------------------
// Feature: Idle detection (system-wide idle time via Electron powerMonitor)
// ---------------------------------------------------------------------------
let ttIdle = null;
let ttIdleChecking = false;

async function ttCheckIdle() {
    if (ttIdleChecking) return;
    if (!ttPrefs.idleDetect || !state.isActive || state.isEnded) {
        ttIdle = null;
        return;
    }
    ttIdleChecking = true;
    try {
        const idleSec = await api.invoke('get-idle-time');
        if (typeof idleSec !== 'number') return;
        const threshold = ttPrefs.idleMins * 60;

        if (!ttIdle && idleSec >= threshold && !state.breakActive) {
            ttIdle = { since: Date.now() - idleSec * 1000 };
            ttNotify('Are you still there?', `No activity for ${Math.round(idleSec / 60)} min.`);
        } else if (ttIdle && idleSec < Math.min(60, threshold / 2)) {
            const awayMs = (Date.now() - idleSec * 1000) - ttIdle.since;
            ttIdle = null;
            if (state.breakActive || state.isEnded || awayMs < 60000) return;

            if (getAttendanceSource()) {
                showToast(`Welcome back! Away ~${formatDurationShort(awayMs)} — breaks follow your ${getAttendanceSourceLabel()} punches.`);
                return;
            }
            const ok = await ttConfirm({
                title: 'Welcome back',
                message: `You were away for about ${formatDurationShort(awayMs)}. Count it as break time?`,
                okText: 'Add as break',
                cancelText: 'Keep as work'
            });
            if (ok && state.isActive && !state.isEnded) {
                state.totalBreakTaken = (state.totalBreakTaken || 0) + awayMs;
                saveState();
                updateDashboard();
                logEvent('IDLE_BREAK', `Added ${Math.round(awayMs / 60000)}m idle time as break`);
                showToast('Idle time added to break');
            }
        }
    } catch (e) {
        console.error('Idle check failed:', e);
    } finally {
        ttIdleChecking = false;
    }
}

// ---------------------------------------------------------------------------
// Feature: Always on top
// ---------------------------------------------------------------------------
function ttRenderPin() {
    const btn = document.getElementById('pin-btn');
    if (btn) {
        btn.classList.toggle('pinned', !!ttPrefs.alwaysOnTop);
        btn.title = ttPrefs.alwaysOnTop ? 'Unpin window' : 'Keep window on top';
    }
    const cb = document.getElementById('pref-alwaysOnTop');
    if (cb) cb.checked = !!ttPrefs.alwaysOnTop;
}

async function toggleAlwaysOnTop(force, silent = false) {
    const next = typeof force === 'boolean' ? force : !ttPrefs.alwaysOnTop;
    let result = next;
    try {
        result = await api.invoke('set-always-on-top', next);
    } catch (e) {
        console.error('Always-on-top failed:', e);
    }
    ttPrefs.alwaysOnTop = !!result;
    ttSavePrefs();
    ttRenderPin();
    if (!silent) showToast(ttPrefs.alwaysOnTop ? 'Window pinned on top' : 'Window unpinned');
}

// ---------------------------------------------------------------------------
// Feature: Custom shift length
// ---------------------------------------------------------------------------
function ttParseHours(value) {
    const v = String(value || '').trim();
    let hours;
    const hm = v.match(/^(\d{1,2}):([0-5]\d)$/);
    if (hm) hours = Number(hm[1]) + Number(hm[2]) / 60;
    else if (/^\d+(\.\d+)?$/.test(v)) hours = parseFloat(v);
    else return null;
    return hours >= 0.25 && hours <= 16 ? hours : null;
}

function startCustomSession() {
    openModal(
        'Custom Shift',
        'Shift length — e.g. 9, 7.5 or 7:30:',
        ttPrefs.lastCustomShift || '9:00',
        (value) => {
            const hours = ttParseHours(value);
            if (!hours) {
                showToast('Enter a length between 0:15 and 16:00');
                return;
            }
            ttPrefs.lastCustomShift = String(value).trim();
            ttSavePrefs();
            startSession(hours);
        }
    );
}

// ---------------------------------------------------------------------------
// Feature: Tasks with per-task time tracking
// ---------------------------------------------------------------------------
let ttTasks = [];
let ttTaskFilter = 'active';

async function ttLoadTasks() {
    try {
        const saved = await api.invoke('get-session', 'tasks');
        if (Array.isArray(saved)) ttTasks = saved;
    } catch (e) {
        console.error('Failed to load tasks:', e);
    }
    renderTasks();
}

function ttSaveTasks() {
    Promise.resolve(api.invoke('save-session', 'tasks', ttTasks)).catch(e => console.error('Failed to save tasks:', e));
}

function ttTaskElapsed(task, now = Date.now()) {
    const running = task.runningSince ? Math.max(0, now - new Date(task.runningSince).getTime()) : 0;
    return (task.totalMs || 0) + running;
}

function ttStopTask(task) {
    if (!task.runningSince) return;
    task.totalMs = ttTaskElapsed(task);
    task.runningSince = null;
}

function ttFindTask(id) {
    return ttTasks.find(t => t.id === id);
}

function addTask() {
    const input = document.getElementById('task-input');
    const title = input.value.trim();
    if (!title) return;
    ttTasks.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        title: title.slice(0, 200),
        createdAt: new Date().toISOString(),
        totalMs: 0,
        runningSince: null,
        done: false,
        doneAt: null
    });
    input.value = '';
    if (ttTaskFilter === 'done') setTaskFilter('active');
    ttSaveTasks();
    renderTasks();
}

function toggleTaskTimer(id) {
    const task = ttFindTask(id);
    if (!task || task.done) return;
    if (task.runningSince) {
        ttStopTask(task);
    } else {
        if (state.breakActive) {
            showToast('End your break to start a task');
            return;
        }
        ttTasks.forEach(ttStopTask); // only one task runs at a time
        task.runningSince = new Date().toISOString();
    }
    ttSaveTasks();
    renderTasks();
}

function pauseRunningTask() {
    ttTasks.forEach(ttStopTask);
    ttSaveTasks();
    renderTasks();
}

function toggleTaskDone(id) {
    const task = ttFindTask(id);
    if (!task) return;
    task.done = !task.done;
    if (task.done) {
        ttStopTask(task);
        task.doneAt = new Date().toISOString();
        logEvent('TASK_DONE', `${task.title} (${formatDurationShort(task.totalMs)})`);
    } else {
        task.doneAt = null;
    }
    ttSaveTasks();
    renderTasks();
}

async function deleteTask(id) {
    const task = ttFindTask(id);
    if (!task) return;
    if (ttTaskElapsed(task) > 60000) {
        const ok = await ttConfirm({ title: 'Delete task?', message: `"${task.title}" has ${formatDurationShort(ttTaskElapsed(task))} tracked.`, okText: 'Delete' });
        if (!ok) return;
    }
    ttTasks = ttTasks.filter(t => t.id !== id);
    ttSaveTasks();
    renderTasks();
}

function renameTask(id) {
    const task = ttFindTask(id);
    if (!task) return;
    openModal('Rename Task', 'Task title:', task.title, (value) => {
        const title = String(value || '').trim();
        if (!title) return;
        task.title = title.slice(0, 200);
        ttSaveTasks();
        renderTasks();
    });
}

function clearDoneTasks() {
    const count = ttTasks.filter(t => t.done).length;
    if (!count) {
        showToast('No completed tasks to clear');
        return;
    }
    ttTasks = ttTasks.filter(t => !t.done);
    ttSaveTasks();
    renderTasks();
    showToast(`Cleared ${count} completed task${count === 1 ? '' : 's'}`);
}

function setTaskFilter(filter) {
    ttTaskFilter = filter;
    document.querySelectorAll('#task-filter .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.filter === filter));
    renderTasks();
}

function ttFocusTaskInput() {
    switchView('tasks');
    setTimeout(() => {
        const input = document.getElementById('task-input');
        if (input) input.focus();
    }, 50);
}

function renderTasks() {
    const list = document.getElementById('task-list');
    if (!list) return;

    const totalEl = document.getElementById('tasks-total-today');
    if (totalEl) totalEl.textContent = formatDurationShort(ttTasks.reduce((s, t) => s + ttTaskElapsed(t), 0));

    const visible = ttTasks.filter(t => ttTaskFilter === 'all' || (ttTaskFilter === 'done' ? t.done : !t.done));
    if (!visible.length) {
        const msg = ttTaskFilter === 'done' ? 'No completed tasks yet.' : 'No tasks yet — add what you are working on above.';
        list.innerHTML = `<div class="empty-state"><i class="fa-solid fa-list-check"></i>${msg}</div>`;
        return;
    }

    list.innerHTML = visible.map(t => {
        const running = !!t.runningSince;
        return `<div class="task-item ${running ? 'running' : ''} ${t.done ? 'done' : ''}">
            <span class="task-check" onclick="toggleTaskDone('${t.id}')" title="${t.done ? 'Mark as not done' : 'Mark as done'}"><i class="fa-solid fa-check"></i></span>
            <span class="task-title" ondblclick="renameTask('${t.id}')" title="Double-click to rename">${ttEsc(t.title)}</span>
            <span class="task-time" data-task-time="${t.id}">${formatTime(ttTaskElapsed(t))}</span>
            ${t.done ? '' : `<button class="icon-btn" onclick="toggleTaskTimer('${t.id}')" title="${running ? 'Pause' : 'Start'}"><i class="fa-solid fa-${running ? 'pause' : 'play'}"></i></button>`}
            <button class="icon-btn danger" onclick="deleteTask('${t.id}')" title="Delete"><i class="fa-solid fa-trash"></i></button>
        </div>`;
    }).join('');
}

// Live-updates task timers + dashboard chip without re-rendering the list.
function ttTickTasks() {
    const running = ttTasks.find(t => t.runningSince);

    if (running && state.breakActive) {
        pauseRunningTask();
        showToast('Task paused while on break');
        return;
    }

    const chip = document.getElementById('current-task-chip');
    if (chip) {
        chip.style.display = running ? 'flex' : 'none';
        if (running) {
            document.getElementById('current-task-title').textContent = running.title;
            document.getElementById('current-task-time').textContent = formatTime(ttTaskElapsed(running));
        }
    }

    if (running) {
        const el = document.querySelector(`[data-task-time="${running.id}"]`);
        if (el) el.textContent = formatTime(ttTaskElapsed(running));
        const totalEl = document.getElementById('tasks-total-today');
        if (totalEl) totalEl.textContent = formatDurationShort(ttTasks.reduce((s, t) => s + ttTaskElapsed(t), 0));
    }
}

// Lines appended to the "Copy Summary" standup text.
function getTaskSummaryLines() {
    const today = new Date().toDateString();
    const lines = [];
    ttTasks.forEach(t => {
        const elapsed = ttTaskElapsed(t);
        if (t.done && t.doneAt && new Date(t.doneAt).toDateString() === today) {
            lines.push(`- Done: ${t.title} (${formatDurationShort(elapsed)})`);
        } else if (!t.done && elapsed > 0) {
            lines.push(`- In progress: ${t.title} (${formatDurationShort(elapsed)})`);
        }
    });
    return lines;
}

// ---------------------------------------------------------------------------
// Feature: Focus timer (Pomodoro)
// ---------------------------------------------------------------------------
const TT_FOCUS_KEY = 'tt-focus-v1';
const TT_RING_CIRC = 2 * Math.PI * 88;

function ttFocusDuration(mode) {
    const mins = mode === 'focus' ? ttPrefs.focusMins : mode === 'short' ? ttPrefs.shortBreakMins : ttPrefs.longBreakFocusMins;
    return mins * 60000;
}

let ttFocus = ttLoadJson(TT_FOCUS_KEY, null);
if (!ttFocus || ttFocus.date !== toLocalDateKey(new Date())) {
    ttFocus = { mode: 'focus', running: false, endsAt: null, remainingMs: ttFocusDuration('focus'), plannedMs: ttFocusDuration('focus'), completed: 0, date: toLocalDateKey(new Date()) };
}

function ttSaveFocus() {
    ttSaveJson(TT_FOCUS_KEY, ttFocus);
}

function ttFocusRemaining() {
    return ttFocus.running ? Math.max(0, ttFocus.endsAt - Date.now()) : ttFocus.remainingMs;
}

function setFocusMode(mode) {
    ttFocus.mode = mode;
    ttFocus.running = false;
    ttFocus.endsAt = null;
    ttFocus.remainingMs = ttFocusDuration(mode);
    ttFocus.plannedMs = ttFocus.remainingMs;
    ttSaveFocus();
    renderFocus();
}

function toggleFocus() {
    if (ttFocus.running) {
        ttFocus.remainingMs = ttFocusRemaining();
        ttFocus.running = false;
        ttFocus.endsAt = null;
    } else {
        if (ttFocus.remainingMs <= 0) ttFocus.remainingMs = ttFocusDuration(ttFocus.mode);
        if (!ttFocus.plannedMs) ttFocus.plannedMs = ttFocus.remainingMs;
        ttFocus.endsAt = Date.now() + ttFocus.remainingMs;
        ttFocus.running = true;
    }
    ttSaveFocus();
    renderFocus();
}

function resetFocus() {
    setFocusMode(ttFocus.mode);
}

function skipFocus() {
    ttFocusAdvance(false);
}

function ttFocusAdvance(completedFocus) {
    let next = 'focus';
    if (ttFocus.mode === 'focus') {
        next = completedFocus && ttFocus.completed > 0 && ttFocus.completed % 4 === 0 ? 'long' : 'short';
    }
    setFocusMode(next);
}

function ttFocusComplete() {
    const wasFocus = ttFocus.mode === 'focus';
    if (wasFocus) {
        ttFocus.completed += 1;
        const mins = Math.round((ttFocus.plannedMs || ttFocusDuration('focus')) / 60000);
        const running = ttTasks.find(t => t.runningSince);
        logEvent('FOCUS_DONE', `${mins}m focus${running ? ' · ' + running.title : ''}`);
        ttNotify('Focus session complete', 'Nice work — time for a short break.');
    } else {
        ttNotify('Break over', 'Ready for another focus session?');
    }
    ttFocusAdvance(wasFocus);
}

function updateFocusDurations() {
    ['focusMins', 'shortBreakMins', 'longBreakFocusMins'].forEach(key => {
        const el = document.getElementById('pref-' + key);
        const v = Number(el && el.value);
        if (isFinite(v) && v > 0) ttPrefs[key] = Math.min(180, Math.round(v));
        else if (el) el.value = ttPrefs[key];
    });
    ttSavePrefs();
    if (!ttFocus.running) setFocusMode(ttFocus.mode);
}

function renderFocus() {
    const timeEl = document.getElementById('focus-time');
    if (!timeEl) return;

    // Roll the daily counter over at midnight.
    const today = toLocalDateKey(new Date());
    if (ttFocus.date !== today) {
        ttFocus.date = today;
        ttFocus.completed = 0;
        ttSaveFocus();
    }

    const remaining = ttFocusRemaining();
    const total = ttFocus.plannedMs || ttFocusDuration(ttFocus.mode);
    const totalSec = Math.ceil(remaining / 1000);
    const mm = Math.floor(totalSec / 60);
    const ss = totalSec % 60;
    timeEl.textContent = `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;

    const ring = document.getElementById('focus-ring-progress');
    ring.style.strokeDasharray = TT_RING_CIRC;
    ring.style.strokeDashoffset = TT_RING_CIRC * (1 - Math.max(0, Math.min(1, remaining / total)));
    ring.classList.toggle('break', ttFocus.mode !== 'focus');

    const labels = { focus: 'Focus', short: 'Short Break', long: 'Long Break' };
    document.getElementById('focus-mode-label').textContent = labels[ttFocus.mode] + (ttFocus.running ? '' : ' · paused');
    document.querySelectorAll('#focus-modes .seg-btn').forEach(b => b.classList.toggle('active', b.dataset.mode === ttFocus.mode));

    const btn = document.getElementById('focus-start-btn');
    const started = remaining < total;
    btn.innerHTML = ttFocus.running
        ? '<i class="fa-solid fa-pause"></i> Pause'
        : `<i class="fa-solid fa-play"></i> ${started ? 'Resume' : 'Start'}`;

    document.getElementById('focus-count').textContent = ttFocus.completed;
    const dotsCount = Math.max(4, Math.ceil(ttFocus.completed / 4) * 4);
    document.getElementById('focus-dots').innerHTML = Array.from({ length: dotsCount }, (_, i) =>
        `<span class="${i < ttFocus.completed ? 'on' : ''}"></span>`).join('');

    const running = ttTasks.find(t => t.runningSince);
    document.getElementById('focus-task-label').innerHTML = running
        ? `<i class="fa-solid fa-circle-play" style="color: var(--success-color);"></i> ${ttEsc(running.title)}`
        : '';
}

function ttTickFocus() {
    if (ttFocus.running && Date.now() >= ttFocus.endsAt) {
        ttFocusComplete();
        return;
    }
    const view = document.getElementById('view-focus');
    if (view && view.classList.contains('active-view')) renderFocus();
}

// ---------------------------------------------------------------------------
// Feature: Insights (per-day history, stored in SQLite per user)
// ---------------------------------------------------------------------------
async function ttRecordDaySummary() {
    const s = ttCurrentDaySummary();
    if (!s) return;
    try {
        await api.invoke('save-day-summary', s.date, s);
    } catch (e) {
        console.error('Failed to save day summary:', e);
    }
}

function ttCurrentDaySummary() {
    if (!state.isActive || !state.punchInTime) return null;
    const at = state.isEnded && state.endedAt ? new Date(state.endedAt) : new Date();
    const m = getSessionMetrics(at);
    if (!m) return null;
    return {
        date: toLocalDateKey(m.punchIn),
        punchIn: m.punchIn.toISOString(),
        endedAt: state.isEnded ? at.toISOString() : null,
        requiredMs: m.requiredMs,
        workedMs: m.workedMs,
        breakMs: m.totalBreaks,
        overtimeMs: m.overtimeMs
    };
}

async function ttGetHistory(limit = 60) {
    let history = [];
    try {
        history = (await api.invoke('get-day-history', limit)) || [];
    } catch (e) {
        console.error('Failed to load history:', e);
    }
    const byDate = new Map(history.map(h => [h.date, h]));
    const live = ttCurrentDaySummary();
    if (live) byDate.set(live.date, { ...live, live: !state.isEnded });
    return byDate;
}

async function renderInsights() {
    const chart = document.getElementById('ins-chart');
    if (!chart) return;
    const byDate = await ttGetHistory(60);
    const entries = [...byDate.values()].sort((a, b) => b.date.localeCompare(a.date));
    const now = new Date();
    const dayKey = (offset) => {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
        return { key: toLocalDateKey(d), date: d };
    };
    const hours = ms => (ms / 3600000).toFixed(1) + 'h';

    // This week (Mon → today)
    const mondayOffset = (now.getDay() + 6) % 7;
    let weekWorked = 0, weekTarget = 0, weekDays = 0;
    for (let i = 0; i <= mondayOffset; i++) {
        const e = byDate.get(dayKey(i).key);
        if (e) { weekWorked += e.workedMs || 0; weekTarget += e.requiredMs || 0; weekDays++; }
    }
    document.getElementById('ins-week').textContent = formatDurationShort(weekWorked);
    document.getElementById('ins-week-sub').textContent = weekDays ? `${weekDays} day${weekDays === 1 ? '' : 's'} · target ${formatDurationShort(weekTarget)}` : 'No days tracked yet';

    // Overtime bank (30 days)
    const cutoff30 = dayKey(29).key;
    const otBank = entries.filter(e => e.date >= cutoff30).reduce((s, e) => s + (e.overtimeMs || 0), 0);
    document.getElementById('ins-ot').textContent = '+' + formatDurationShort(otBank);

    // Avg per day (last 7 tracked days within 7 days)
    const cutoff7 = dayKey(6).key;
    const last7 = entries.filter(e => e.date >= cutoff7);
    const avg = last7.length ? last7.reduce((s, e) => s + (e.workedMs || 0), 0) / last7.length : 0;
    document.getElementById('ins-avg').textContent = formatDurationShort(avg);
    document.getElementById('ins-avg-sub').textContent = `${last7.length} of 7 days tracked`;

    // Avg punch-in + avg break (last 14 entries)
    const recent = entries.slice(0, 14).filter(e => e.punchIn);
    if (recent.length) {
        const avgMin = recent.reduce((s, e) => {
            const d = new Date(e.punchIn);
            return s + d.getHours() * 60 + d.getMinutes();
        }, 0) / recent.length;
        const d = new Date();
        d.setHours(Math.floor(avgMin / 60), Math.round(avgMin % 60), 0, 0);
        document.getElementById('ins-in').textContent = fmtClock(d);
        const avgBreak = recent.reduce((s, e) => s + (e.breakMs || 0), 0) / recent.length;
        document.getElementById('ins-break-sub').textContent = `Avg break ${formatDurationShort(avgBreak)}`;
    } else {
        document.getElementById('ins-in').textContent = '--:--';
        document.getElementById('ins-break-sub').textContent = '--';
    }

    // 7-day bar chart
    const days = [];
    for (let i = 6; i >= 0; i--) {
        const { key, date } = dayKey(i);
        days.push({ key, date, entry: byDate.get(key) });
    }
    const targetMs = (entries.find(e => e.requiredMs) || {}).requiredMs || 8.25 * 3600000;
    const maxMs = Math.max(targetMs * 1.15, ...days.map(d => (d.entry ? d.entry.workedMs : 0)));
    const BAR_AREA = 90, LABEL_H = 22;
    const todayKey = dayKey(0).key;

    chart.innerHTML = days.map(d => {
        const worked = d.entry ? d.entry.workedMs || 0 : 0;
        const met = d.entry && worked >= (d.entry.requiredMs || targetMs);
        const h = d.entry ? Math.max(2, (worked / maxMs) * BAR_AREA) : 2;
        const label = d.date.toLocaleDateString([], { weekday: 'short' }).slice(0, 3);
        return `<div class="bar-col" title="${d.date.toDateString()}: ${d.entry ? formatDurationShort(worked) : 'no data'}">
            <div class="bar-val">${d.entry ? hours(worked) : ''}</div>
            <div class="bar ${met ? 'met' : ''} ${d.key === todayKey ? 'today' : ''}" style="height:${h}px; ${d.entry ? '' : 'opacity:0.25;'}"></div>
            <div class="bar-label">${label}</div>
        </div>`;
    }).join('') + `<div class="bar-target" style="bottom:${LABEL_H + (targetMs / maxMs) * BAR_AREA}px"></div>`;

    // Recent days table
    const table = document.getElementById('ins-table');
    if (!entries.length) {
        table.innerHTML = '<div class="empty-state"><i class="fa-solid fa-chart-column"></i>History builds up as you track days.</div>';
        return;
    }
    const t = iso => iso ? fmtClock(iso) : '--';
    table.innerHTML = `<div class="ins-row head"><span>Date</span><span>In</span><span>Worked</span><span>Break</span><span>OT</span></div>` +
        entries.slice(0, 14).map(e => {
            const d = new Date(e.date + 'T00:00:00');
            return `<div class="ins-row">
                <span style="color:#fff;">${d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}${e.live ? ' <span style="color:var(--success-color); font-size:9px;">LIVE</span>' : ''}</span>
                <span>${t(e.punchIn)}</span>
                <span>${formatDurationShort(e.workedMs || 0)}</span>
                <span>${formatDurationShort(e.breakMs || 0)}</span>
                <span style="color:${e.overtimeMs > 0 ? 'var(--success-color)' : 'var(--text-secondary)'};">${e.overtimeMs > 0 ? '+' + formatDurationShort(e.overtimeMs) : '—'}</span>
            </div>`;
        }).join('');
}

// ---------------------------------------------------------------------------
// Feature: Export & backup
// ---------------------------------------------------------------------------
function ttDownload(filename, content, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function ttCsv(rows) {
    return rows.map(r => r.map(v => {
        const s = String(v == null ? '' : v);
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    }).join(',')).join('\n');
}

async function exportLogsCsv() {
    try {
        const logs = (await api.invoke('get-all-logs')) || [];
        if (!logs.length) {
            showToast('No activity to export');
            return;
        }
        const rows = [['timestamp', 'date', 'time', 'event', 'details']];
        logs.slice().reverse().forEach(l => {
            const d = new Date(l.timestamp);
            rows.push([l.timestamp, d.toLocaleDateString(), d.toLocaleTimeString(), l.event_name, l.details || '']);
        });
        ttDownload(`timetracker-activity-${ttTodayKey()}.csv`, ttCsv(rows), 'text/csv');
        showToast(`Exported ${logs.length} activity entries`);
    } catch (e) {
        console.error('Export failed:', e);
        showToast('Export failed');
    }
}

async function exportHistoryCsv() {
    const byDate = await ttGetHistory(365);
    const entries = [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
    if (!entries.length) {
        showToast('No history to export yet');
        return;
    }
    const t = iso => iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const rows = [['date', 'punch_in', 'ended_at', 'target_hours', 'worked_hours', 'break_minutes', 'overtime_minutes']];
    entries.forEach(e => rows.push([
        e.date, t(e.punchIn), t(e.endedAt),
        ((e.requiredMs || 0) / 3600000).toFixed(2),
        ((e.workedMs || 0) / 3600000).toFixed(2),
        Math.round((e.breakMs || 0) / 60000),
        Math.round((e.overtimeMs || 0) / 60000)
    ]));
    ttDownload(`timetracker-history-${ttTodayKey()}.csv`, ttCsv(rows), 'text/csv');
    showToast(`Exported ${entries.length} days`);
}

async function exportBackup() {
    try {
        const notes = await api.invoke('get-session', 'dev-notes');
        const history = (await api.invoke('get-day-history', 365)) || [];
        const backup = {
            app: 'timetracker',
            version: 1,
            exportedAt: new Date().toISOString(),
            notes: notes || '',
            tasks: ttTasks,
            prefs: ttPrefs,
            history
        };
        ttDownload(`timetracker-backup-${ttTodayKey()}.json`, JSON.stringify(backup, null, 2), 'application/json');
        showToast('Backup exported');
    } catch (e) {
        console.error('Backup failed:', e);
        showToast('Backup failed');
    }
}

async function importBackup(input) {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    try {
        const data = JSON.parse(await file.text());
        if (!data || data.app !== 'timetracker') throw new Error('Not a timetracker backup');

        const ok = await ttConfirm({
            title: 'Restore backup?',
            message: `From ${data.exportedAt ? new Date(data.exportedAt).toLocaleString() : 'unknown date'}. This replaces your notes, tasks and preferences, and merges day history. Your current session is not changed.`,
            okText: 'Restore'
        });
        if (!ok) return;

        if (typeof data.notes === 'string') {
            document.getElementById('dev-notes').value = data.notes;
            await api.invoke('save-session', 'dev-notes', data.notes);
        }
        if (Array.isArray(data.tasks)) {
            ttTasks = data.tasks.filter(t => t && t.id && typeof t.title === 'string');
            ttTasks.forEach(t => { t.runningSince = null; });
            ttSaveTasks();
            renderTasks();
        }
        if (data.prefs && typeof data.prefs === 'object') {
            ttPrefs = { ...TT_DEFAULT_PREFS, ...data.prefs };
            ttSavePrefs();
            ttSyncPrefInputs();
            toggleAlwaysOnTop(!!ttPrefs.alwaysOnTop, true);
        }
        if (Array.isArray(data.history)) {
            for (const entry of data.history) {
                if (!entry || !/^\d{4}-\d{2}-\d{2}$/.test(entry.date)) continue;
                const { date, ...rest } = entry;
                await api.invoke('save-day-summary', date, rest);
            }
        }
        showToast('Backup restored');
    } catch (e) {
        console.error('Restore failed:', e);
        showToast('Restore failed: ' + e.message);
    }
}

// ---------------------------------------------------------------------------
// Feature: Command palette + keyboard shortcuts
// ---------------------------------------------------------------------------
const TT_VIEW_ORDER = ['dashboard', 'scratchpad', 'logs', 'tasks', 'focus', 'insights', 'mewurk', 'devstree', 'settings'];

function ttQuickBreak() {
    if (!state.isActive || state.isEnded) {
        showToast('No active session');
        return;
    }
    if (getAttendanceSource()) {
        showToast(`Breaks are synced from your ${getAttendanceSourceLabel()} punches`);
        return;
    }
    toggleBreak();
    showToast(state.breakActive ? 'Break started' : 'Back to work');
}

function ttRequireSession(fn) {
    return () => {
        if (!state.isActive || !state.punchInTime) {
            showToast('Start a session first');
            return;
        }
        fn();
    };
}

const TT_COMMANDS = [
    { label: 'Go to Dashboard', icon: 'fa-stopwatch', hint: 'Ctrl+1', run: () => switchView('dashboard') },
    { label: 'Go to Dev Scratchpad', icon: 'fa-code', hint: 'Ctrl+2', run: () => switchView('scratchpad') },
    { label: 'Go to Event Logs', icon: 'fa-list-ul', hint: 'Ctrl+3', run: () => switchView('logs') },
    { label: 'Go to Tasks', icon: 'fa-list-check', hint: 'Ctrl+4', run: () => switchView('tasks') },
    { label: 'Go to Focus Timer', icon: 'fa-hourglass-half', hint: 'Ctrl+5', run: () => switchView('focus') },
    { label: 'Go to Insights', icon: 'fa-chart-column', hint: 'Ctrl+6', run: () => switchView('insights') },
    { label: 'Go to Mewurk HRMS', icon: 'fa-building', hint: 'Ctrl+7', run: () => switchView('mewurk') },
    { label: 'Go to Devstree Attendance', icon: 'fa-fingerprint', hint: 'Ctrl+8', run: () => switchView('devstree') },
    { label: 'Go to Settings', icon: 'fa-cog', hint: 'Ctrl+9', run: () => switchView('settings') },
    { label: 'Take / end break', icon: 'fa-mug-hot', hint: 'Ctrl+B', run: ttQuickBreak },
    { label: 'Sync punch-in & breaks (Devstree / Mewurk)', icon: 'fa-rotate', hint: 'Ctrl+Shift+S', run: () => syncPunchInFromMewurk() },
    { label: 'Edit punch-in time', icon: 'fa-pencil', run: () => editPunchInTime() },
    { label: 'New task', icon: 'fa-plus', hint: 'Ctrl+N', run: ttFocusTaskInput },
    { label: 'Pause running task', icon: 'fa-pause', run: pauseRunningTask },
    { label: 'Start / pause focus timer', icon: 'fa-hourglass-half', hint: 'Ctrl+Shift+F', run: toggleFocus },
    { label: 'Log standup meeting', icon: 'fa-users', run: () => addQuickLog('Meeting', 'Scrum / Standup') },
    { label: 'Log client call', icon: 'fa-phone', run: () => addQuickLog('Meeting', 'Client Call') },
    { label: 'Copy standup summary', icon: 'fa-copy', run: ttRequireSession(generateStandup) },
    { label: 'Toggle always on top', icon: 'fa-thumbtack', run: () => toggleAlwaysOnTop() },
    { label: 'Export activity CSV', icon: 'fa-file-csv', run: exportLogsCsv },
    { label: 'Export history CSV', icon: 'fa-table', run: exportHistoryCsv },
    { label: 'Export backup', icon: 'fa-download', run: exportBackup },
    {
        label: 'Refresh Mewurk data', icon: 'fa-building', run: () => {
            if (mewurkData && mewurkData.isLoggedIn) refreshMewurkData();
            else { switchView('mewurk'); showToast('Login to Mewurk first'); }
        }
    },
    {
        label: 'End day', icon: 'fa-stop-circle', run: () => {
            if (state.isActive && !state.isEnded) endDay();
            else showToast('No active session');
        }
    }
];

let ttPaletteItems = [];
let ttPaletteIndex = 0;

function openCommandPalette() {
    const overlay = document.getElementById('cmd-palette');
    const input = document.getElementById('cmd-input');
    overlay.classList.add('active');
    input.value = '';
    ttRenderPalette('');
    setTimeout(() => input.focus(), 10);
}

function closeCommandPalette() {
    document.getElementById('cmd-palette').classList.remove('active');
}

function ttRenderPalette(query) {
    const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
    ttPaletteItems = TT_COMMANDS.filter(c => tokens.every(t => c.label.toLowerCase().includes(t)));
    ttPaletteIndex = 0;
    ttPaintPalette();
}

function ttPaintPalette() {
    const list = document.getElementById('cmd-list');
    if (!ttPaletteItems.length) {
        list.innerHTML = '<div class="palette-item" style="cursor:default; color: var(--text-secondary);">No matching commands</div>';
        return;
    }
    list.innerHTML = ttPaletteItems.map((c, i) =>
        `<div class="palette-item ${i === ttPaletteIndex ? 'selected' : ''}" data-index="${i}">
            <i class="fa-solid ${c.icon}"></i><span>${ttEsc(c.label)}</span>${c.hint ? `<span class="hint">${c.hint}</span>` : ''}
        </div>`).join('');
    const sel = list.querySelector('.selected');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
}

function ttRunPaletteItem(index) {
    const cmd = ttPaletteItems[index];
    if (!cmd) return;
    closeCommandPalette();
    try {
        cmd.run();
    } catch (e) {
        console.error('Command failed:', e);
        showToast('Command failed');
    }
}

function ttInitPalette() {
    const input = document.getElementById('cmd-input');
    const list = document.getElementById('cmd-list');
    input.addEventListener('input', () => ttRenderPalette(input.value));
    input.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            ttPaletteIndex = Math.min(ttPaletteItems.length - 1, ttPaletteIndex + 1);
            ttPaintPalette();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            ttPaletteIndex = Math.max(0, ttPaletteIndex - 1);
            ttPaintPalette();
        } else if (e.key === 'Enter') {
            e.preventDefault();
            ttRunPaletteItem(ttPaletteIndex);
        } else if (e.key === 'Escape') {
            e.preventDefault();
            closeCommandPalette();
        }
    });
    list.addEventListener('click', (e) => {
        const item = e.target.closest('[data-index]');
        if (item) ttRunPaletteItem(Number(item.dataset.index));
    });
}

function ttIsOverlayOpen() {
    const modal = document.getElementById('custom-modal');
    return (modal && modal.style.display === 'flex') || document.getElementById('tt-confirm').classList.contains('active');
}

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.getElementById('cmd-palette').classList.contains('active')) {
        closeCommandPalette();
        return;
    }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();

    if (key === 'k' && !e.shiftKey) {
        e.preventDefault();
        if (document.getElementById('cmd-palette').classList.contains('active')) closeCommandPalette();
        else if (!ttIsOverlayOpen()) openCommandPalette();
        return;
    }
    if (ttIsOverlayOpen() || document.getElementById('cmd-palette').classList.contains('active')) return;

    const typing = e.target && e.target.matches && e.target.matches('input, textarea, [contenteditable="true"]');

    if (!e.shiftKey && /^[1-9]$/.test(e.key)) {
        e.preventDefault();
        switchView(TT_VIEW_ORDER[Number(e.key) - 1]);
    } else if (!e.shiftKey && key === 'b' && !typing) {
        e.preventDefault();
        ttQuickBreak();
    } else if (!e.shiftKey && key === 'n') {
        e.preventDefault();
        ttFocusTaskInput();
    } else if (e.shiftKey && key === 'f') {
        e.preventDefault();
        toggleFocus();
        showToast(ttFocus.running ? 'Focus timer started' : 'Focus timer paused');
    } else if (e.shiftKey && key === 's') {
        e.preventDefault();
        syncPunchInFromMewurk();
    }
});

// ---------------------------------------------------------------------------
// Init
// ---------------------------------------------------------------------------
(function ttInit() {
    ttCleanupFiredKeys();
    ttSyncPrefInputs();
    ttRenderPin();
    ttInitPalette();
    ttLoadTasks();
    renderFocus();

    if (ttPrefs.alwaysOnTop) toggleAlwaysOnTop(true, true);

    setInterval(() => {
        ttTickTasks();
        ttTickFocus();
    }, 1000);
    setInterval(ttCheckIdle, 15000);

    // Record today's summary shortly after the saved session has been restored.
    window.addEventListener('load', () => setTimeout(ttRecordDaySummary, 5000));
})();
