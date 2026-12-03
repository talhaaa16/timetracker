import '../models/log_entry.dart';

/// Worked/break totals for one calendar day, rebuilt from its event log.
/// Understands both mobile events and the desktop / Mewurk ones.
class DaySummary {
  final DateTime date;
  final DateTime? punchIn;
  final DateTime? end;
  final Duration worked;
  final Duration breaks;
  final Duration target;
  final int events;
  final int focusSessions;
  final int tasksDone;

  const DaySummary({
    required this.date,
    this.punchIn,
    this.end,
    this.worked = Duration.zero,
    this.breaks = Duration.zero,
    this.target = Duration.zero,
    this.events = 0,
    this.focusSessions = 0,
    this.tasksDone = 0,
  });

  bool get hasWork => punchIn != null && worked > Duration.zero;
  Duration get overtime =>
      target > Duration.zero && worked > target ? worked - target : Duration.zero;

  static final _shift = RegExp(r'Shift:\s*([\d.]+)h');
  static final _time = RegExp(r'(\d{1,2}):(\d{2})');
  static final _parenMins = RegExp(r'\((\d+)m\)');
  static final _mins = RegExp(r'(\d+)m\b');

  static DateTime dayOf(DateTime t) => DateTime(t.year, t.month, t.day);

  static DaySummary compute(DateTime day, List<LogEntry> dayLogs, {DateTime? now}) {
    now ??= DateTime.now();
    final logs = [...dayLogs]..sort((a, b) => a.timestamp.compareTo(b.timestamp));
    DateTime? punchIn;
    DateTime? end;
    DateTime? breakStart;
    var breakMs = 0;
    var targetMs = 0;
    var focus = 0;
    var tasks = 0;

    int mins(RegExp r, String s) => int.tryParse(r.firstMatch(s)?.group(1) ?? '') ?? 0;

    DateTime? timeOn(String s, DateTime base) {
      final m = _time.firstMatch(s);
      if (m == null) return null;
      final h = int.parse(m.group(1)!), mm = int.parse(m.group(2)!);
      if (h > 23 || mm > 59) return null;
      return DateTime(base.year, base.month, base.day, h, mm);
    }

    for (final l in logs) {
      final ev = l.eventName.toUpperCase();
      final d = l.details;
      switch (ev) {
        case 'PUNCH_IN':
          punchIn ??= l.timestamp;
          final s = double.tryParse(_shift.firstMatch(d)?.group(1) ?? '');
          if (s != null) targetMs = (s * 3600000).round();
          end = null;
          break;
        case 'IN':
          punchIn ??= l.timestamp;
          if (breakStart != null) {
            final m = mins(_parenMins, d);
            breakMs += m > 0 ? m * 60000 : l.timestamp.difference(breakStart).inMilliseconds;
            breakStart = null;
          }
          break;
        case 'OUT':
        case 'BREAK_START':
          if (punchIn != null) breakStart ??= l.timestamp;
          break;
        case 'BREAK_END':
          if (breakStart != null) {
            final m = mins(_mins, d);
            breakMs += m > 0 ? m * 60000 : l.timestamp.difference(breakStart).inMilliseconds;
            breakStart = null;
          }
          break;
        case 'END_DAY':
        case 'PUNCH_OUT':
          if (breakStart != null) {
            breakMs += l.timestamp.difference(breakStart).inMilliseconds;
            breakStart = null;
          }
          end = l.timestamp;
          break;
        case 'RESUME_WORK':
          if (end != null) {
            // Time between ending and resuming wasn't work.
            breakMs += l.timestamp.difference(end).inMilliseconds;
            end = null;
          }
          break;
        case 'EDIT_TIME':
        case 'SYNC_TIME':
          final t = timeOn(d, l.timestamp);
          if (t != null) punchIn = t;
          break;
        case 'EDIT_BREAK':
          final m = mins(_mins, d) * 60000;
          if (d.toLowerCase().contains('reduc')) {
            breakMs -= m;
          } else {
            breakMs += m;
          }
          break;
        case 'IDLE_BREAK':
          breakMs += mins(_mins, d) * 60000;
          break;
        case 'FOCUS_DONE':
          focus++;
          break;
        case 'TASK_DONE':
          tasks++;
          break;
      }
    }

    if (breakMs < 0) breakMs = 0;
    var workedMs = 0;
    if (punchIn != null) {
      final isToday = dayOf(now) == dayOf(day);
      DateTime stop;
      if (end != null) {
        stop = end;
      } else if (isToday) {
        stop = now;
      } else {
        // Forgot to end the day: assume the shift was completed.
        final assumed = punchIn.add(Duration(milliseconds: (targetMs == 0 ? 8.25 * 3600000 : targetMs).round() + breakMs));
        final eod = DateTime(day.year, day.month, day.day, 23, 59);
        stop = assumed.isAfter(eod) ? eod : assumed;
      }
      if (breakStart != null && stop.isAfter(breakStart)) {
        breakMs += stop.difference(breakStart).inMilliseconds;
      }
      workedMs = stop.difference(punchIn).inMilliseconds - breakMs;
      if (workedMs < 0) workedMs = 0;
    }

    return DaySummary(
      date: dayOf(day),
      punchIn: punchIn,
      end: end,
      worked: Duration(milliseconds: workedMs),
      breaks: Duration(milliseconds: breakMs),
      target: Duration(milliseconds: targetMs),
      events: logs.length,
      focusSessions: focus,
      tasksDone: tasks,
    );
  }

  /// Summaries for every day that has logs, keyed by date.
  static Map<DateTime, DaySummary> all(List<LogEntry> logs) {
    final byDay = <DateTime, List<LogEntry>>{};
    for (final l in logs) {
      byDay.putIfAbsent(dayOf(l.timestamp), () => []).add(l);
    }
    return byDay.map((d, l) => MapEntry(d, compute(d, l)));
  }
}

String fmtDur(Duration d, {bool seconds = false}) {
  final neg = d.isNegative;
  d = d.abs();
  final h = d.inHours, m = d.inMinutes.remainder(60), s = d.inSeconds.remainder(60);
  final core = seconds
      ? '${h.toString().padLeft(2, '0')}:${m.toString().padLeft(2, '0')}:${s.toString().padLeft(2, '0')}'
      : '${h}h ${m.toString().padLeft(2, '0')}m';
  return neg ? '-$core' : core;
}

String fmtHours(double h) {
  final mins = (h * 60).round();
  final hh = mins ~/ 60, mm = mins % 60;
  return mm == 0 ? '${hh}h' : '${hh}h ${mm}m';
}
