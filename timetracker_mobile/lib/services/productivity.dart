import 'dart:async';
import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/log_entry.dart';
import 'log_repo.dart';
import 'notifications.dart';
import 'settings.dart';

/// Tasks checklist and the scratchpad note.
class Workspace extends ChangeNotifier {
  Workspace(this._prefs, this._repo) {
    try {
      final raw = _prefs.getString('tasks_v1');
      if (raw != null) {
        tasks = (jsonDecode(raw) as List)
            .map((e) => TaskItem.fromJson(e as Map<String, dynamic>))
            .toList();
      }
    } catch (_) {}
    note = _prefs.getString('note_v1') ?? '';
  }

  final SharedPreferences _prefs;
  final LogRepo _repo;

  List<TaskItem> tasks = [];
  String note = '';
  Timer? _noteDebounce;

  List<TaskItem> get open => tasks.where((t) => !t.done).toList();
  List<TaskItem> get done => tasks.where((t) => t.done).toList()
    ..sort((a, b) => (b.doneAt ?? b.createdAt).compareTo(a.doneAt ?? a.createdAt));

  void _saveTasks() =>
      _prefs.setString('tasks_v1', jsonEncode(tasks.map((t) => t.toJson()).toList()));

  void addTask(String title) {
    title = title.trim();
    if (title.isEmpty) return;
    tasks.insert(0, TaskItem(id: LogEntry.newId(), title: title, createdAt: DateTime.now()));
    _saveTasks();
    notifyListeners();
  }

  void toggle(TaskItem t) {
    t.done = !t.done;
    t.doneAt = t.done ? DateTime.now() : null;
    if (t.done) _repo.add('TASK_DONE', t.title);
    _saveTasks();
    notifyListeners();
  }

  void rename(TaskItem t, String title) {
    if (title.trim().isEmpty) return;
    t.title = title.trim();
    _saveTasks();
    notifyListeners();
  }

  void delete(TaskItem t) {
    tasks.removeWhere((x) => x.id == t.id);
    _saveTasks();
    notifyListeners();
  }

  void restore(TaskItem t, int index) {
    tasks.insert(index.clamp(0, tasks.length), t);
    _saveTasks();
    notifyListeners();
  }

  void clearDone() {
    tasks.removeWhere((t) => t.done);
    _saveTasks();
    notifyListeners();
  }

  void setNote(String v) {
    note = v;
    _noteDebounce?.cancel();
    _noteDebounce = Timer(const Duration(milliseconds: 400), () => _prefs.setString('note_v1', note));
  }
}

enum FocusPhase { idle, focus, rest }

/// Pomodoro-style focus timer. The end time is persisted, so the timer
/// survives the app being closed and the notification fires regardless.
class FocusTimer extends ChangeNotifier {
  FocusTimer(this._prefs, this._settings, this._repo) {
    final end = _prefs.getString('focus_end');
    final ph = _prefs.getInt('focus_phase');
    if (end != null && ph != null) {
      endsAt = DateTime.tryParse(end);
      phase = FocusPhase.values[ph];
      total = Duration(seconds: _prefs.getInt('focus_total') ?? 0);
      if (endsAt != null) _startTicker();
    }
    completedToday = _todayCount();
  }

  final SharedPreferences _prefs;
  final Settings _settings;
  final LogRepo _repo;

  FocusPhase phase = FocusPhase.idle;
  DateTime? endsAt;
  Duration total = Duration.zero;
  int completedToday = 0;
  Timer? _t;

  Duration get left {
    if (endsAt == null) return Duration.zero;
    final l = endsAt!.difference(DateTime.now());
    return l.isNegative ? Duration.zero : l;
  }

  double get progress =>
      total.inSeconds == 0 ? 0 : 1 - left.inSeconds / total.inSeconds;

  int _todayCount() {
    final now = DateTime.now();
    return _repo.logs
        .where((l) =>
            l.eventName == 'FOCUS_DONE' &&
            l.timestamp.year == now.year &&
            l.timestamp.month == now.month &&
            l.timestamp.day == now.day)
        .length;
  }

  void start([FocusPhase p = FocusPhase.focus]) {
    phase = p;
    total = Duration(minutes: p == FocusPhase.focus ? _settings.focusMinutes : _settings.shortBreakMinutes);
    endsAt = DateTime.now().add(total);
    _persist();
    Notifier.instance.scheduleAt(
      Notifier.idFocus,
      endsAt!,
      p == FocusPhase.focus ? 'Focus session complete 🎯' : 'Break over',
      p == FocusPhase.focus
          ? 'Great work! ${_settings.focusMinutes} minutes of focus done. Take a short break.'
          : 'Ready for another focus session?',
      kind: 'focus',
      payload: 'focus',
    );
    _startTicker();
    notifyListeners();
  }

  void stop() {
    _t?.cancel();
    phase = FocusPhase.idle;
    endsAt = null;
    _persist();
    Notifier.instance.cancel(Notifier.idFocus);
    notifyListeners();
  }

  void _startTicker() {
    _t?.cancel();
    _t = Timer.periodic(const Duration(seconds: 1), (_) {
      if (endsAt != null && !DateTime.now().isBefore(endsAt!)) {
        _complete();
      }
      notifyListeners();
    });
  }

  void _complete() {
    _t?.cancel();
    if (phase == FocusPhase.focus) {
      _repo.add('FOCUS_DONE', '${total.inMinutes}m focus', endsAt);
      completedToday = _todayCount(); // add() inserts synchronously
    }
    phase = FocusPhase.idle;
    endsAt = null;
    _persist();
  }

  void _persist() {
    if (endsAt == null) {
      _prefs.remove('focus_end');
      _prefs.remove('focus_phase');
      _prefs.remove('focus_total');
    } else {
      _prefs.setString('focus_end', endsAt!.toIso8601String());
      _prefs.setInt('focus_phase', phase.index);
      _prefs.setInt('focus_total', total.inSeconds);
    }
  }
}
