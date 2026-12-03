import 'package:fl_chart/fl_chart.dart';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../app_scope.dart';
import '../services/summary.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'today_screen.dart' show computeStreak;

class InsightsScreen extends StatefulWidget {
  const InsightsScreen({super.key});

  @override
  State<InsightsScreen> createState() => _InsightsScreenState();
}

class _InsightsScreenState extends State<InsightsScreen> {
  int _days = 7;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.repo, App.settings]),
      builder: (context, _) {
        final cs = Theme.of(context).colorScheme;
        final tt = Theme.of(context).textTheme;
        final sums = App.repo.summaries;
        final today = DaySummary.dayOf(DateTime.now());
        final days = [
          for (var i = _days - 1; i >= 0; i--)
            DaySummary.dayOf(today.subtract(Duration(days: i))),
        ];
        DaySummary sumFor(DateTime d) {
          if (d == today && App.tracker.active) {
            return DaySummary.compute(d, App.repo.forDay(d));
          }
          return sums[d] ?? DaySummary(date: d);
        }

        final period = days.map(sumFor).toList();
        final worked = period.where((s) => s.hasWork).toList();
        final total = worked.fold(Duration.zero, (a, s) => a + s.worked);
        final avg = worked.isEmpty ? Duration.zero : total ~/ worked.length;
        final ot = worked.fold(Duration.zero, (a, s) => a + s.overtime);
        final brk = worked.isEmpty ? Duration.zero : worked.fold(Duration.zero, (a, s) => a + s.breaks) ~/ worked.length;
        final focus = period.fold(0, (a, s) => a + s.focusSessions);
        final tasks = period.fold(0, (a, s) => a + s.tasksDone);
        final ins = worked.where((s) => s.punchIn != null).map((s) => s.punchIn!.hour * 60 + s.punchIn!.minute).toList();
        final avgIn = ins.isEmpty ? null : ins.reduce((a, b) => a + b) ~/ ins.length;
        final best = worked.isEmpty ? null : worked.reduce((a, b) => a.worked >= b.worked ? a : b);
        final goalH = App.settings.dailyGoalHours;
        final maxH = [
          goalH + 1,
          ...period.map((s) => s.worked.inMinutes / 60 + 0.5),
        ].reduce((a, b) => a > b ? a : b);

        // Event mix in the period
        final counts = <String, int>{};
        for (final l in App.repo.logs) {
          if (!l.timestamp.isBefore(days.first)) {
            counts[l.eventName] = (counts[l.eventName] ?? 0) + 1;
          }
        }
        final mix = counts.entries.toList()..sort((a, b) => b.value.compareTo(a.value));
        final mixTotal = counts.values.fold(0, (a, b) => a + b);

        return Scaffold(
          appBar: AppBar(title: const Text('Insights'), actions: const [SyncButton()]),
          body: ListView(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
            children: [
              SegmentedButton<int>(
                segments: const [
                  ButtonSegment(value: 7, label: Text('7 days')),
                  ButtonSegment(value: 14, label: Text('14 days')),
                  ButtonSegment(value: 30, label: Text('30 days')),
                ],
                selected: {_days},
                onSelectionChanged: (s) => setState(() => _days = s.first),
              ),
              const SectionHeader('Hours worked'),
              Card(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(8, 20, 16, 8),
                  child: SizedBox(
                    height: 220,
                    child: BarChart(
                      BarChartData(
                        maxY: maxH,
                        alignment: BarChartAlignment.spaceAround,
                        gridData: FlGridData(
                          drawVerticalLine: false,
                          horizontalInterval: 2,
                          getDrawingHorizontalLine: (_) => FlLine(color: cs.outlineVariant.withValues(alpha: 0.5), strokeWidth: 1),
                        ),
                        borderData: FlBorderData(show: false),
                        extraLinesData: ExtraLinesData(horizontalLines: [
                          HorizontalLine(
                            y: goalH,
                            color: cs.tertiary,
                            strokeWidth: 1.5,
                            dashArray: [6, 4],
                            label: HorizontalLineLabel(
                              show: true,
                              alignment: Alignment.topRight,
                              style: tt.labelSmall?.copyWith(color: cs.tertiary),
                              labelResolver: (_) => 'Goal',
                            ),
                          ),
                        ]),
                        barTouchData: BarTouchData(
                          touchTooltipData: BarTouchTooltipData(
                            getTooltipColor: (_) => cs.inverseSurface,
                            getTooltipItem: (g, _, rod, __) => BarTooltipItem(
                              '${DateFormat('EEE d').format(days[g.x])}\n${fmtDur(period[g.x].worked)}',
                              TextStyle(color: cs.onInverseSurface, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                        titlesData: FlTitlesData(
                          topTitles: const AxisTitles(),
                          rightTitles: const AxisTitles(),
                          leftTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              interval: 2,
                              reservedSize: 28,
                              getTitlesWidget: (v, m) => Text('${v.toInt()}h', style: tt.labelSmall),
                            ),
                          ),
                          bottomTitles: AxisTitles(
                            sideTitles: SideTitles(
                              showTitles: true,
                              reservedSize: 24,
                              getTitlesWidget: (v, m) {
                                final i = v.toInt();
                                final step = _days <= 7 ? 1 : (_days <= 14 ? 2 : 5);
                                if (i < 0 || i >= days.length || (days.length - 1 - i) % step != 0) {
                                  return const SizedBox.shrink();
                                }
                                return Padding(
                                  padding: const EdgeInsets.only(top: 6),
                                  child: Text(
                                    _days <= 7 ? DateFormat('E').format(days[i]) : DateFormat('d').format(days[i]),
                                    style: tt.labelSmall,
                                  ),
                                );
                              },
                            ),
                          ),
                        ),
                        barGroups: [
                          for (var i = 0; i < period.length; i++)
                            BarChartGroupData(x: i, barRods: [
                              BarChartRodData(
                                toY: period[i].worked.inMinutes / 60,
                                width: _days <= 7 ? 22 : (_days <= 14 ? 12 : 6),
                                borderRadius: BorderRadius.circular(6),
                                color: period[i].worked.inMinutes >= goalH * 60 ? Tone.work(cs) : cs.primary,
                              ),
                            ]),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
              const SectionHeader('Summary'),
              GridView.count(
                crossAxisCount: 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                mainAxisSpacing: 8,
                crossAxisSpacing: 8,
                childAspectRatio: 2.3,
                children: [
                  StatTile(icon: Icons.timer_rounded, label: 'Total worked', value: fmtDur(total), color: Tone.work(cs)),
                  StatTile(icon: Icons.av_timer_rounded, label: 'Average / day', value: fmtDur(avg)),
                  StatTile(
                    icon: Icons.login_rounded,
                    label: 'Avg punch-in',
                    value: avgIn == null
                        ? '—'
                        : App.tracker.fmtTime(DateTime(2000, 1, 1, avgIn ~/ 60, avgIn % 60)),
                    color: cs.secondary,
                  ),
                  StatTile(icon: Icons.coffee_rounded, label: 'Avg break', value: fmtDur(brk), color: Tone.brk(cs)),
                  StatTile(icon: Icons.bolt_rounded, label: 'Overtime', value: fmtDur(ot), color: Tone.over(cs)),
                  StatTile(
                    icon: Icons.local_fire_department_rounded,
                    label: 'Goal streak',
                    value: '${computeStreak()} days',
                    color: Tone.over(cs),
                  ),
                  StatTile(icon: Icons.calendar_today_rounded, label: 'Days worked', value: '${worked.length} / $_days'),
                  StatTile(
                    icon: Icons.emoji_events_rounded,
                    label: best == null ? 'Best day' : 'Best · ${DateFormat('EEE d MMM').format(best.date)}',
                    value: best == null ? '—' : fmtDur(best.worked),
                    color: cs.tertiary,
                  ),
                  StatTile(icon: Icons.center_focus_strong_rounded, label: 'Focus sessions', value: '$focus', color: cs.tertiary),
                  StatTile(icon: Icons.task_alt_rounded, label: 'Tasks done', value: '$tasks', color: Tone.work(cs)),
                ],
              ),
              const SectionHeader('Activity mix'),
              if (mix.isEmpty)
                const EmptyState(icon: Icons.donut_large_rounded, title: 'No activity in this period')
              else
                Card(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Column(children: [
                      for (final e in mix.take(10))
                        Builder(builder: (context) {
                          final (icon, color) = eventStyle(e.key, cs);
                          final frac = e.value / mixTotal;
                          return ListTile(
                            leading: Icon(icon, color: color),
                            title: Text(e.key.replaceAll('_', ' ').toLowerCase()),
                            subtitle: Padding(
                              padding: const EdgeInsets.only(top: 6),
                              child: LinearProgressIndicator(
                                value: frac,
                                color: color,
                                minHeight: 6,
                                borderRadius: BorderRadius.circular(6),
                              ),
                            ),
                            trailing: Text('${e.value}', style: tt.titleSmall),
                          );
                        }),
                    ]),
                  ),
                ),
            ],
          ),
        );
      },
    );
  }
}
