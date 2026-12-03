import 'dart:io';

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:table_calendar/table_calendar.dart';

import '../app_scope.dart';
import '../models/log_entry.dart';
import '../services/summary.dart';
import '../theme.dart';
import '../widgets/common.dart';

class HistoryScreen extends StatefulWidget {
  const HistoryScreen({super.key});

  @override
  State<HistoryScreen> createState() => _HistoryScreenState();
}

class _HistoryScreenState extends State<HistoryScreen> {
  DateTime _focused = DateTime.now();
  DateTime _selected = DaySummary.dayOf(DateTime.now());
  CalendarFormat _format = CalendarFormat.month;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.repo, App.settings]),
      builder: (context, _) {
        final cs = Theme.of(context).colorScheme;
        final sums = App.repo.summaries;
        final goal = Duration(minutes: (App.settings.dailyGoalHours * 60).round());
        final day = DaySummary.compute(_selected, App.repo.forDay(_selected));
        final logs = App.repo.forDay(_selected);

        return Scaffold(
          appBar: AppBar(
            title: const Text('History'),
            actions: [
              IconButton(
                tooltip: 'Search all activity',
                icon: const Icon(Icons.search),
                onPressed: () => showSearch(context: context, delegate: _LogSearch()),
              ),
              IconButton(
                tooltip: 'Export CSV',
                icon: const Icon(Icons.ios_share_rounded),
                onPressed: () => exportCsv(context),
              ),
              const SyncButton(),
            ],
          ),
          body: RefreshIndicator(
            onRefresh: App.repo.sync,
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
              children: [
                Card(
                  child: TableCalendar<int>(
                    firstDay: DateTime.utc(2020, 1, 1),
                    lastDay: DateTime.now(),
                    focusedDay: _focused,
                    calendarFormat: _format,
                    availableCalendarFormats: const {CalendarFormat.month: 'Month', CalendarFormat.week: 'Week'},
                    onFormatChanged: (f) => setState(() => _format = f),
                    startingDayOfWeek: StartingDayOfWeek.monday,
                    selectedDayPredicate: (d) => isSameDay(d, _selected),
                    onDaySelected: (sel, foc) {
                      App.tap();
                      setState(() {
                        _selected = DaySummary.dayOf(sel);
                        _focused = foc;
                      });
                    },
                    onPageChanged: (f) => _focused = f,
                    eventLoader: (d) {
                      final s = sums[DaySummary.dayOf(d)];
                      return s != null && s.hasWork ? [1] : const [];
                    },
                    headerStyle: HeaderStyle(
                      titleCentered: true,
                      formatButtonDecoration: BoxDecoration(
                        border: Border.all(color: cs.outline),
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                    calendarBuilders: CalendarBuilders(
                      markerBuilder: (context, d, events) {
                        final s = sums[DaySummary.dayOf(d)];
                        if (s == null || !s.hasWork) return null;
                        final met = s.worked >= goal;
                        return Positioned(
                          bottom: 4,
                          child: Container(
                            width: 6,
                            height: 6,
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              color: met ? Tone.work(cs) : Tone.brk(cs),
                            ),
                          ),
                        );
                      },
                    ),
                    calendarStyle: CalendarStyle(
                      outsideDaysVisible: false,
                      todayDecoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: cs.primary, width: 1.5),
                      ),
                      todayTextStyle: TextStyle(color: cs.primary, fontWeight: FontWeight.w600),
                      selectedDecoration: BoxDecoration(color: cs.primary, shape: BoxShape.circle),
                      selectedTextStyle: TextStyle(color: cs.onPrimary, fontWeight: FontWeight.w600),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
                Row(mainAxisAlignment: MainAxisAlignment.center, children: [
                  _legend(Tone.work(cs), 'Goal met'),
                  const SizedBox(width: 16),
                  _legend(Tone.brk(cs), 'Worked'),
                ]),
                SectionHeader(DateFormat('EEEE, d MMM yyyy').format(_selected)),
                GridView.count(
                  crossAxisCount: 2,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  mainAxisSpacing: 8,
                  crossAxisSpacing: 8,
                  childAspectRatio: 2.3,
                  children: [
                    StatTile(icon: Icons.timer_rounded, label: 'Worked', value: fmtDur(day.worked), color: Tone.work(cs)),
                    StatTile(icon: Icons.coffee_rounded, label: 'Breaks', value: fmtDur(day.breaks), color: Tone.brk(cs)),
                    StatTile(
                      icon: Icons.login_rounded,
                      label: 'First in',
                      value: day.punchIn == null ? '—' : App.tracker.fmtTime(day.punchIn!),
                    ),
                    StatTile(
                      icon: Icons.bolt_rounded,
                      label: 'Overtime',
                      value: fmtDur(day.overtime),
                      color: Tone.over(cs),
                    ),
                  ],
                ),
                SectionHeader('Timeline', trailing: Text('${logs.length} events')),
                if (logs.isEmpty)
                  const EmptyState(icon: Icons.event_busy_rounded, title: 'No activity on this day')
                else
                  Card(
                    child: Column(children: [
                      for (final l in logs)
                        LogTile(l, onLongPress: l.source == 'mobile' ? () => _confirmDelete(context, l) : null),
                    ]),
                  ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _legend(Color c, String label) => Row(children: [
        Container(width: 8, height: 8, decoration: BoxDecoration(color: c, shape: BoxShape.circle)),
        const SizedBox(width: 6),
        Text(label, style: Theme.of(context).textTheme.labelSmall),
      ]);

  Future<void> _confirmDelete(BuildContext context, LogEntry l) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Delete this entry?'),
        content: Text('${l.prettyName} at ${App.tracker.fmtTime(l.timestamp)} will be removed from this phone.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Delete')),
        ],
      ),
    );
    if (ok == true) await App.repo.remove(l);
  }
}

/// Exports one row per day plus the raw event log, then opens the share sheet.
Future<void> exportCsv(BuildContext context) async {
  final sums = App.repo.summaries.values.toList()..sort((a, b) => b.date.compareTo(a.date));
  if (sums.isEmpty) {
    ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Nothing to export yet')));
    return;
  }
  String esc(String v) => '"${v.replaceAll('"', '""')}"';
  final df = DateFormat('yyyy-MM-dd'), tf = DateFormat('HH:mm');
  final days = StringBuffer('date,punch_in,ended_at,target_hours,worked_hours,break_minutes,overtime_minutes,focus_sessions,tasks_done\n');
  for (final s in sums) {
    days.writeln([
      df.format(s.date),
      s.punchIn == null ? '' : tf.format(s.punchIn!),
      s.end == null ? '' : tf.format(s.end!),
      (s.target.inMinutes / 60).toStringAsFixed(2),
      (s.worked.inMinutes / 60).toStringAsFixed(2),
      s.breaks.inMinutes,
      s.overtime.inMinutes,
      s.focusSessions,
      s.tasksDone,
    ].join(','));
  }
  final events = StringBuffer('timestamp,event,details,source\n');
  for (final l in App.repo.logs) {
    events.writeln([l.timestamp.toIso8601String(), l.eventName, esc(l.details), l.source].join(','));
  }
  final dir = await getTemporaryDirectory();
  final stamp = DateFormat('yyyyMMdd').format(DateTime.now());
  final f1 = File('${dir.path}/timetracker-days-$stamp.csv')..writeAsStringSync(days.toString());
  final f2 = File('${dir.path}/timetracker-events-$stamp.csv')..writeAsStringSync(events.toString());
  await SharePlus.instance.share(ShareParams(
    files: [XFile(f1.path, mimeType: 'text/csv'), XFile(f2.path, mimeType: 'text/csv')],
    subject: 'Timetracker export',
    text: 'Timetracker export · ${sums.length} days',
  ));
}

class _LogSearch extends SearchDelegate<void> {
  String? _event;

  @override
  String get searchFieldLabel => 'Search activity';

  @override
  List<Widget>? buildActions(BuildContext context) => [
        if (query.isNotEmpty) IconButton(icon: const Icon(Icons.clear), onPressed: () => query = ''),
      ];

  @override
  Widget? buildLeading(BuildContext context) =>
      IconButton(icon: const BackButtonIcon(), onPressed: () => close(context, null));

  @override
  Widget buildResults(BuildContext context) => _results(context);

  @override
  Widget buildSuggestions(BuildContext context) => _results(context);

  Widget _results(BuildContext context) {
    return StatefulBuilder(builder: (context, setState) {
      final all = App.repo.logs;
      final types = (all.map((e) => e.eventName).toSet().toList()..sort());
      final q = query.toLowerCase();
      final res = all
          .where((l) =>
              (_event == null || l.eventName == _event) &&
              (q.isEmpty || l.eventName.toLowerCase().contains(q) || l.details.toLowerCase().contains(q)))
          .take(300)
          .toList();
      return Column(children: [
        SizedBox(
          height: 56,
          child: ListView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
            children: [
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: FilterChip(
                  label: const Text('All'),
                  selected: _event == null,
                  onSelected: (_) => setState(() => _event = null),
                ),
              ),
              for (final t in types)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: FilterChip(
                    label: Text(t.replaceAll('_', ' ').toLowerCase()),
                    selected: _event == t,
                    onSelected: (v) => setState(() => _event = v ? t : null),
                  ),
                ),
            ],
          ),
        ),
        Expanded(
          child: res.isEmpty
              ? const EmptyState(icon: Icons.search_off_rounded, title: 'No matches')
              : ListView.builder(
                  itemCount: res.length,
                  itemBuilder: (c, i) => LogTile(res[i], showDate: true),
                ),
        ),
      ]);
    });
  }
}
