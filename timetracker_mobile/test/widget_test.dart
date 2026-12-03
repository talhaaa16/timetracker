import 'package:flutter_test/flutter_test.dart';
import 'package:timetracker_mobile/models/log_entry.dart';
import 'package:timetracker_mobile/services/summary.dart';

LogEntry _l(String ev, DateTime t, [String d = '']) =>
    LogEntry(id: '${t.microsecondsSinceEpoch}$ev', eventName: ev, details: d, timestamp: t);

void main() {
  final day = DateTime(2025, 3, 10);
  DateTime at(int h, int m) => DateTime(2025, 3, 10, h, m);

  test('worked time subtracts breaks and uses END_DAY', () {
    final s = DaySummary.compute(day, [
      _l('PUNCH_IN', at(9, 0), 'Shift: 8.25h'),
      _l('BREAK_START', at(13, 0)),
      _l('BREAK_END', at(13, 30), '30m'),
      _l('END_DAY', at(18, 0)),
    ], now: DateTime(2025, 3, 11));
    expect(s.worked, const Duration(hours: 8, minutes: 30));
    expect(s.breaks, const Duration(minutes: 30));
    expect(s.overtime, const Duration(minutes: 15));
  });

  test('understands desktop Mewurk and edit events', () {
    final s = DaySummary.compute(day, [
      _l('PUNCH_IN', at(9, 30), 'Shift: 8.25h'),
      _l('EDIT_TIME', at(9, 35), 'Changed punch-in to 09:00'),
      _l('OUT', at(12, 0), '(Mewurk) Clocked OUT at 12:00:00 PM'),
      _l('IN', at(12, 20), '(Mewurk) Clocked IN at 12:20:00 PM (20m)'),
      _l('EDIT_BREAK', at(15, 0), 'Reduced break taken by 5m'),
      _l('END_DAY', at(17, 0)),
    ], now: DateTime(2025, 3, 11));
    expect(s.punchIn, at(9, 0));
    expect(s.breaks, const Duration(minutes: 15));
    expect(s.worked, const Duration(hours: 7, minutes: 45));
  });

  test('parses hours input', () {
    expect(fmtHours(8.25), '8h 15m');
    expect(fmtDur(const Duration(hours: 1, minutes: 5)), '1h 05m');
  });
}
