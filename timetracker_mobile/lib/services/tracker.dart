import 'dart:async';
import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'log_repo.dart';
import 'notifications.dart';
import 'settings.dart';
import 'summary.dart';

enum ShiftStatus { idle, working, onBreak, ended }

/// The live shift on this phone: punch in, breaks, end of day.
/// Mirrors the desktop app's rules (ETA = punch-in + shift + breaks).
class Tracker extends ChangeNotifier with WidgetsBindingObserver {
  Tracker(this._prefs, this._settings, this._repo) {
    _load();
    _ticker = Timer.periodic(const Duration(seconds: 1), (_) => _tick());
    WidgetsBinding.instance.addObserver(this);
  }

  final SharedPreferences _prefs;
  final Settings _settings;
  final LogRepo _repo;
  late final Timer _ticker;

  static const _key = 'session_v1';

  DateTime? punchIn;
  double shiftHours = 8.25;
  int breakMs = 0; // finished breaks + manual adjustments
  DateTime? breakStart;
  DateTime? endedAt;
  bool overtimeLogged = false;

  // --------------------------------------------------------------- derived

  ShiftStatus get status {
    if (punchIn == null) return ShiftStatus.idle;
    if (endedAt != null) return ShiftStatus.ended;
    if (breakStart != null) return ShiftStatus.onBreak;
    return ShiftStatus.working;
  }

  bool get active => punchIn != null;
  DateTime get _now => endedAt ?? DateTime.now();
  Duration get target => Duration(milliseconds: (shiftHours * 3600000).round());

  Duration get currentBreak => Duration(
      milliseconds: breakMs + (breakStart == null ? 0 : _now.difference(breakStart!).inMilliseconds));

  Duration get breakSessionElapsed =>
      breakStart == null ? Duration.zero : DateTime.now().difference(breakStart!);

  Duration get worked {
    if (punchIn == null) return Duration.zero;
    final w = _now.difference(punchIn!) - currentBreak;
    return w.isNegative ? Duration.zero : w;
  }

  Duration get remaining {
    final r = target - worked;
    return r.isNegative ? Duration.zero : r;
  }

  Duration get overtime {
    final o = worked - target;
    return o.isNegative ? Duration.zero : o;
  }

  double get progress =>
      target.inMilliseconds == 0 ? 0 : (worked.inMilliseconds / target.inMilliseconds).clamp(0.0, 1.0);

  DateTime? get eta => punchIn?.add(target + currentBreak);

  Duration get breakLeft {
    final l = Duration(minutes: _settings.maxBreakMinutes) - currentBreak;
    return l.isNegative ? Duration.zero : l;
  }

  String fmtTime(DateTime t) => DateFormat(_settings.use24h ? 'HH:mm' : 'h:mm a').format(t);

  // ----------------------------------------------------------- persistence

  void _load() {
    final raw = _prefs.getString(_key);
    if (raw == null) return;
    try {
      final j = jsonDecode(raw) as Map<String, dynamic>;
      DateTime? p(String k) => j[k] == null ? null : DateTime.parse(j[k] as String);
      punchIn = p('punchIn');
      shiftHours = (j['shiftHours'] as num?)?.toDouble() ?? 8.25;
      breakMs = j['breakMs'] as int? ?? 0;
      breakStart = p('breakStart');
      endedAt = p('endedAt');
      overtimeLogged = j['overtimeLogged'] as bool? ?? false;
    } catch (_) {
      _clear();
    }
    _rolloverIfNewDay();
  }

  Future<void> _save() => _prefs.setString(
      _key,
      jsonEncode({
        'punchIn': punchIn?.toIso8601String(),
        'shiftHours': shiftHours,
        'breakMs': breakMs,
        'breakStart': breakStart?.toIso8601String(),
        'endedAt': endedAt?.toIso8601String(),
        'overtimeLogged': overtimeLogged,
      }));

  void _clear() {
    punchIn = breakStart = endedAt = null;
    breakMs = 0;
    overtimeLogged = false;
  }

  /// Yesterday's session shouldn't block today's punch-in.
  void _rolloverIfNewDay() {
    if (punchIn == null) return;
    if (DaySummary.dayOf(punchIn!) != DaySummary.dayOf(DateTime.now())) {
      _clear();
      _save();
      Notifier.instance.cancel(Notifier.idLive);
    }
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _rolloverIfNewDay();
      notifyListeners();
    }
  }

  int _lastLiveMinute = -1;

  void _tick() {
    if (status == ShiftStatus.working || status == ShiftStatus.onBreak) {
      if (!overtimeLogged && worked >= target) {
        overtimeLogged = true;
        _save();
        _repo.add('OVERTIME_START', 'Shift target reached at ${fmtTime(DateTime.now())}');
      }
      // Body text shows the ETA; refresh it once a minute (chronometer ticks itself).
      final m = DateTime.now().minute;
      if (m != _lastLiveMinute) {
        _lastLiveMinute = m;
        _updateLive();
      }
      notifyListeners();
    }
  }

  // ---------------------------------------------------------------- actions

  Future<void> startShift(double hours, {DateTime? at}) async {
    _clear();
    punchIn = at ?? DateTime.now();
    shiftHours = hours;
    await _save();
    await _repo.add('PUNCH_IN', 'Shift: ${double.parse(hours.toStringAsFixed(2))}h', punchIn);
    await _afterChange();
  }

  Future<void> startBreak() async {
    if (status != ShiftStatus.working) return;
    breakStart = DateTime.now();
    await _save();
    await _repo.add('BREAK_START');
    await _afterChange();
  }

  Future<void> endBreak() async {
    if (breakStart == null) return;
    final d = DateTime.now().difference(breakStart!);
    breakMs += d.inMilliseconds;
    breakStart = null;
    await _save();
    await _repo.add('BREAK_END', '${d.inMinutes}m');
    await _afterChange();
  }

  Future<void> endDay() async {
    if (!active || endedAt != null) return;
    if (breakStart != null) {
      breakMs += DateTime.now().difference(breakStart!).inMilliseconds;
      breakStart = null;
    }
    endedAt = DateTime.now();
    await _save();
    await _repo.add('END_DAY', 'Worked ${fmtDur(worked)}');
    await _afterChange();
  }

  Future<void> resume() async {
    if (endedAt == null) return;
    breakMs += DateTime.now().difference(endedAt!).inMilliseconds;
    endedAt = null;
    await _save();
    await _repo.add('RESUME_WORK', 'Returned from Ended Day status');
    await _afterChange();
  }

  Future<void> adjustBreak(int minutes) async {
    if (!active || minutes == 0) return;
    breakMs = (breakMs + minutes * 60000).clamp(0, 24 * 3600000);
    await _save();
    await _repo.add(
        'EDIT_BREAK',
        minutes > 0
            ? 'Manually added ${minutes}m to break taken'
            : 'Reduced break taken by ${-minutes}m');
    await _afterChange();
  }

  Future<void> editPunchIn(TimeOfDay t) async {
    if (punchIn == null) return;
    final p = punchIn!;
    final next = DateTime(p.year, p.month, p.day, t.hour, t.minute);
    if (next.isAfter(DateTime.now())) return;
    punchIn = next;
    overtimeLogged = worked >= target;
    await _save();
    final hh = t.hour.toString().padLeft(2, '0'), mm = t.minute.toString().padLeft(2, '0');
    await _repo.add('EDIT_TIME', 'Changed punch-in to $hh:$mm');
    await _afterChange();
  }

  Future<void> changeShift(double hours) async {
    if (!active) return;
    shiftHours = hours;
    overtimeLogged = worked >= target;
    await _save();
    await _repo.add('EDIT_SHIFT', 'Shift: ${double.parse(hours.toStringAsFixed(2))}h');
    await _afterChange();
  }

  /// Wipe the current session without logging (e.g. started by mistake).
  Future<void> discard() async {
    _clear();
    await _save();
    await _afterChange();
  }

  /// Re-apply every notification for the current state.
  Future<void> refreshNotifications() => _afterChange(notify: false);

  Future<void> _afterChange({bool notify = true}) async {
    if (notify) notifyListeners();
    final n = Notifier.instance;
    await _updateLive();

    final e = eta;
    final running = status == ShiftStatus.working;
    if (running && e != null && _settings.shiftEndAlert) {
      await n.scheduleAt(Notifier.idShiftEnd, e, 'Shift complete 🎉',
          'You have worked ${fmtHours(shiftHours)}. Time to wrap up!');
      if (_settings.preEndAlertMinutes > 0) {
        await n.scheduleAt(
            Notifier.idPreEnd,
            e.subtract(Duration(minutes: _settings.preEndAlertMinutes)),
            '${_settings.preEndAlertMinutes} minutes left',
            'Your shift ends at ${fmtTime(e)}. Start wrapping up.');
      } else {
        await n.cancel(Notifier.idPreEnd);
      }
      await n.scheduleAt(Notifier.idOvertime, e.add(const Duration(hours: 1)), 'One hour of overtime',
          'You are an hour past your shift. Consider ending your day.');
    } else {
      await n.cancel(Notifier.idShiftEnd);
      await n.cancel(Notifier.idPreEnd);
      await n.cancel(Notifier.idOvertime);
    }

    if (status == ShiftStatus.onBreak && _settings.breakReminderMinutes > 0) {
      await n.scheduleAt(
          Notifier.idBreak,
          breakStart!.add(Duration(minutes: _settings.breakReminderMinutes)),
          'Break reminder ☕',
          'You have been on break for ${_settings.breakReminderMinutes} minutes.',
          kind: 'reminders',
          payload: 'resume_prompt');
    } else {
      await n.cancel(Notifier.idBreak);
    }
  }

  Future<void> _updateLive() async {
    final n = Notifier.instance;
    final s = status;
    if (!_settings.ongoingNotification || (s != ShiftStatus.working && s != ShiftStatus.onBreak)) {
      await n.cancel(Notifier.idLive);
      return;
    }
    if (s == ShiftStatus.onBreak) {
      await n.showLive(
        title: 'On break',
        body: 'Break total ${fmtDur(currentBreak)} · leave at ${fmtTime(eta!)}',
        chronoFrom: breakStart!,
        onBreak: true,
        color: const Color(0xFFF29900),
      );
    } else {
      final ot = overtime > Duration.zero;
      await n.showLive(
        title: ot ? 'Overtime +${fmtDur(overtime)}' : 'Working · ${fmtDur(remaining)} left',
        body: ot ? 'Shift completed at ${fmtTime(eta!)}' : 'Leave at ${fmtTime(eta!)} · breaks ${fmtDur(currentBreak)}',
        chronoFrom: DateTime.now().subtract(worked),
        onBreak: false,
        color: const Color(0xFF1E8E3E),
      );
    }
  }

  @override
  void dispose() {
    _ticker.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }
}
