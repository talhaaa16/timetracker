import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../app_scope.dart';
import '../services/summary.dart';
import '../services/tracker.dart';
import '../theme.dart';
import '../widgets/common.dart';

class TodayScreen extends StatelessWidget {
  const TodayScreen({super.key});

  String _greeting() {
    final h = DateTime.now().hour;
    final part = h < 12 ? 'Good morning' : (h < 17 ? 'Good afternoon' : 'Good evening');
    final n = App.repo.name?.split(' ').first;
    return n == null || n.isEmpty ? part : '$part, $n';
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.tracker, App.repo, App.settings]),
      builder: (context, _) {
        final t = App.tracker;
        return Scaffold(
          body: RefreshIndicator(
            onRefresh: App.repo.sync,
            child: CustomScrollView(
              slivers: [
                SliverAppBar.large(
                  title: Text(_greeting()),
                  actions: const [SyncButton()],
                ),
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 32),
                  sliver: SliverList.list(children: [
                    Text(DateFormat('EEEE, d MMMM').format(DateTime.now()),
                        style: Theme.of(context)
                            .textTheme
                            .titleMedium
                            ?.copyWith(color: Theme.of(context).colorScheme.onSurfaceVariant)),
                    const SizedBox(height: 16),
                    _RingCard(t: t),
                    const SizedBox(height: 12),
                    _Actions(t: t),
                    if (t.active) ...[
                      const SizedBox(height: 12),
                      _Stats(t: t),
                      _Adjust(t: t),
                    ],
                    _GoalCard(),
                    const _TodayTimeline(),
                  ]),
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}

class _RingCard extends StatelessWidget {
  const _RingCard({required this.t});
  final Tracker t;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    final s = t.status;
    final (label, color, icon) = switch (s) {
      ShiftStatus.idle => ('Not started', cs.outline, Icons.schedule_rounded),
      ShiftStatus.working =>
        t.overtime > Duration.zero ? ('Overtime', Tone.over(cs), Icons.bolt_rounded) : ('Working', Tone.work(cs), Icons.work_rounded),
      ShiftStatus.onBreak => ('On break', Tone.brk(cs), Icons.coffee_rounded),
      ShiftStatus.ended => ('Day ended', cs.tertiary, Icons.flag_rounded),
    };
    final overFrac = t.target.inSeconds == 0 ? 0.0 : t.overtime.inSeconds / t.target.inSeconds;

    return Card(
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
        child: Column(
          children: [
            Chip(
              avatar: Icon(icon, size: 18, color: color),
              label: Text(label),
              side: BorderSide(color: color.withValues(alpha: 0.4)),
              backgroundColor: color.withValues(alpha: 0.10),
            ),
            const SizedBox(height: 16),
            ProgressRing(
              progress: s == ShiftStatus.idle ? 0 : t.progress,
              overflow: overFrac,
              color: s == ShiftStatus.onBreak ? Tone.brk(cs) : Tone.work(cs),
              overflowColor: Tone.over(cs),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    s == ShiftStatus.onBreak ? fmtDur(t.breakSessionElapsed, seconds: true) : fmtDur(t.worked, seconds: true),
                    style: tt.displaySmall?.copyWith(
                      fontWeight: FontWeight.w600,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                  Text(
                    switch (s) {
                      ShiftStatus.idle => 'Ready when you are',
                      ShiftStatus.onBreak => 'break in progress',
                      _ => 'worked of ${fmtHours(t.shiftHours)}',
                    },
                    style: tt.bodyMedium?.copyWith(color: cs.onSurfaceVariant),
                  ),
                  if (t.active) ...[
                    const SizedBox(height: 8),
                    Text(
                      t.overtime > Duration.zero ? '+${fmtDur(t.overtime)} overtime' : '${fmtDur(t.remaining)} left',
                      style: tt.titleSmall?.copyWith(
                        color: t.overtime > Duration.zero ? Tone.over(cs) : cs.primary,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Actions extends StatelessWidget {
  const _Actions({required this.t});
  final Tracker t;

  Future<void> _custom(BuildContext context) async {
    final ctrl = TextEditingController();
    final hours = await showDialog<double>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Custom shift'),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(labelText: 'Length', hintText: '7.5 or 7:30', suffixText: 'hours'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(c, parseHours(ctrl.text)), child: const Text('Start')),
        ],
      ),
    );
    if (hours != null) {
      App.heavy();
      await t.startShift(hours);
    } else if (ctrl.text.isNotEmpty && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Enter between 0.25 and 16 hours')));
    }
  }

  Future<void> _startEarlier(BuildContext context) async {
    final picked = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(DateTime.now().subtract(const Duration(minutes: 30))),
      helpText: 'When did you punch in?',
    );
    if (picked == null) return;
    final now = DateTime.now();
    final at = DateTime(now.year, now.month, now.day, picked.hour, picked.minute);
    if (at.isAfter(now)) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('That time is in the future')));
      }
      return;
    }
    await t.startShift(App.settings.fullShiftHours, at: at);
  }

  @override
  Widget build(BuildContext context) {
    final s = App.settings;
    const big = Size.fromHeight(56);
    switch (t.status) {
      case ShiftStatus.idle:
        return Column(children: [
          FilledButton.icon(
            style: FilledButton.styleFrom(minimumSize: big),
            onPressed: () {
              App.heavy();
              t.startShift(s.fullShiftHours);
            },
            icon: const Icon(Icons.play_arrow_rounded),
            label: Text('Punch in · Full day (${fmtHours(s.fullShiftHours)})'),
          ),
          const SizedBox(height: 8),
          Row(children: [
            Expanded(
              child: FilledButton.tonal(
                style: FilledButton.styleFrom(minimumSize: big),
                onPressed: () {
                  App.heavy();
                  t.startShift(s.halfShiftHours);
                },
                child: Text('Half day (${fmtHours(s.halfShiftHours)})'),
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              child: OutlinedButton(
                style: OutlinedButton.styleFrom(minimumSize: big),
                onPressed: () => _custom(context),
                child: const Text('Custom…'),
              ),
            ),
          ]),
          TextButton.icon(
            onPressed: () => _startEarlier(context),
            icon: const Icon(Icons.history_rounded),
            label: const Text('I punched in earlier'),
          ),
        ]);
      case ShiftStatus.working:
        return Row(children: [
          Expanded(
            flex: 3,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(minimumSize: big),
              onPressed: () {
                App.heavy();
                t.startBreak();
              },
              icon: const Icon(Icons.coffee_rounded),
              label: const Text('Start break'),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            flex: 2,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(minimumSize: big),
              onPressed: () => _confirmEnd(context),
              icon: const Icon(Icons.flag_outlined),
              label: const Text('End day'),
            ),
          ),
        ]);
      case ShiftStatus.onBreak:
        return Row(children: [
          Expanded(
            flex: 3,
            child: FilledButton.icon(
              style: FilledButton.styleFrom(minimumSize: big),
              onPressed: () {
                App.heavy();
                t.endBreak();
              },
              icon: const Icon(Icons.play_arrow_rounded),
              label: const Text('End break'),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            flex: 2,
            child: OutlinedButton.icon(
              style: OutlinedButton.styleFrom(minimumSize: big),
              onPressed: () => _confirmEnd(context),
              icon: const Icon(Icons.flag_outlined),
              label: const Text('End day'),
            ),
          ),
        ]);
      case ShiftStatus.ended:
        return Column(children: [
          FilledButton.tonalIcon(
            style: FilledButton.styleFrom(minimumSize: big),
            onPressed: () => t.resume(),
            icon: const Icon(Icons.replay_rounded),
            label: const Text('Resume work'),
          ),
          TextButton(
            onPressed: () => t.discard(),
            child: const Text('Start a new session'),
          ),
        ]);
    }
  }

  Future<void> _confirmEnd(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        icon: const Icon(Icons.flag_rounded),
        title: const Text('End your day?'),
        content: Text(t.remaining > Duration.zero
            ? 'You still have ${fmtDur(t.remaining)} left on your shift.'
            : 'Nice work — you worked ${fmtDur(t.worked)} today.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('End day')),
        ],
      ),
    );
    if (ok == true) {
      App.heavy();
      await t.endDay();
    }
  }
}

double? parseHours(String v) {
  v = v.trim();
  double? h;
  final hm = RegExp(r'^(\d{1,2}):(\d{2})$').firstMatch(v);
  if (hm != null) {
    h = int.parse(hm.group(1)!) + int.parse(hm.group(2)!) / 60;
  } else {
    h = double.tryParse(v);
  }
  return h != null && h >= 0.25 && h <= 16 ? h : null;
}

class _Stats extends StatelessWidget {
  const _Stats({required this.t});
  final Tracker t;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final eta = t.eta!;
    final maxBreak = App.settings.maxBreakMinutes;
    final tiles = [
      StatTile(
        icon: Icons.login_rounded,
        label: 'Punched in · tap to edit',
        value: t.fmtTime(t.punchIn!),
        color: Tone.work(cs),
        onTap: () async {
          final p = await showTimePicker(context: context, initialTime: TimeOfDay.fromDateTime(t.punchIn!));
          if (p != null) await t.editPunchIn(p);
        },
      ),
      StatTile(
        icon: Icons.logout_rounded,
        label: t.status == ShiftStatus.ended ? 'Ended at' : 'Leave at',
        value: t.fmtTime(t.status == ShiftStatus.ended ? t.endedAt! : eta),
        color: cs.primary,
      ),
      StatTile(
        icon: Icons.coffee_rounded,
        label: maxBreak > 0 ? 'Break · ${fmtDur(t.breakLeft)} left' : 'Break taken',
        value: fmtDur(t.currentBreak),
        color: t.currentBreak.inMinutes > maxBreak && maxBreak > 0 ? Tone.over(cs) : Tone.brk(cs),
      ),
      StatTile(
        icon: Icons.bolt_rounded,
        label: 'Overtime',
        value: fmtDur(t.overtime),
        color: Tone.over(cs),
      ),
    ];
    return GridView.count(
      crossAxisCount: 2,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 8,
      crossAxisSpacing: 8,
      childAspectRatio: 2.3,
      children: tiles,
    );
  }
}

class _Adjust extends StatelessWidget {
  const _Adjust({required this.t});
  final Tracker t;

  @override
  Widget build(BuildContext context) {
    Widget chip(String label, int mins) => ActionChip(
          label: Text(label),
          onPressed: () async {
            App.tap();
            await t.adjustBreak(mins);
            if (context.mounted) {
              ScaffoldMessenger.of(context).hideCurrentSnackBar();
              ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                content: Text(mins > 0 ? 'Added ${mins}m break' : 'Removed ${-mins}m break'),
                action: SnackBarAction(label: 'Undo', onPressed: () => t.adjustBreak(-mins)),
              ));
            }
          },
        );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SectionHeader('Adjust'),
        Wrap(spacing: 8, runSpacing: 4, children: [
          chip('−5m break', -5),
          chip('+5m break', 5),
          chip('+15m break', 15),
          ActionChip(
            avatar: const Icon(Icons.tune_rounded, size: 18),
            label: Text('Shift ${fmtHours(t.shiftHours)}'),
            onPressed: () => _changeShift(context),
          ),
        ]),
      ],
    );
  }

  Future<void> _changeShift(BuildContext context) async {
    final s = App.settings;
    final picked = await showModalBottomSheet<double>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          for (final h in {s.fullShiftHours, s.halfShiftHours, 6.0, 9.0})
            ListTile(
              leading: Icon(h == t.shiftHours ? Icons.radio_button_checked : Icons.radio_button_off),
              title: Text(fmtHours(h)),
              onTap: () => Navigator.pop(c, h),
            ),
        ]),
      ),
    );
    if (picked != null) await t.changeShift(picked);
  }
}

class _GoalCard extends StatelessWidget {
  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    final goal = App.settings.dailyGoalHours;
    final today = DaySummary.compute(DateTime.now(), App.repo.forDay(DateTime.now()));
    final worked = App.tracker.active ? App.tracker.worked : today.worked;
    final p = goal <= 0 ? 0.0 : (worked.inMinutes / (goal * 60)).clamp(0.0, 1.0);
    final streak = computeStreak();
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      const SectionHeader('Daily goal'),
      Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(child: Text('${fmtDur(worked)} of ${fmtHours(goal)}', style: tt.titleMedium)),
              Icon(Icons.local_fire_department_rounded, color: streak > 0 ? Tone.over(cs) : cs.outline),
              const SizedBox(width: 4),
              Text('$streak day streak', style: tt.labelLarge),
            ]),
            const SizedBox(height: 12),
            LinearProgressIndicator(value: p, minHeight: 8, borderRadius: BorderRadius.circular(8)),
            const SizedBox(height: 8),
            Text(
              p >= 1 ? 'Goal reached — great job!' : '${(p * 100).round()}% complete',
              style: tt.bodySmall?.copyWith(color: cs.onSurfaceVariant),
            ),
          ]),
        ),
      ),
    ]);
  }
}

/// Consecutive weekdays (ending today or yesterday) that met the daily goal.
int computeStreak() {
  final goal = Duration(minutes: (App.settings.dailyGoalHours * 60).round());
  final sums = App.repo.summaries;
  var day = DaySummary.dayOf(DateTime.now());
  var streak = 0;
  bool met(DateTime d) {
    if (d == DaySummary.dayOf(DateTime.now()) && App.tracker.active) return App.tracker.worked >= goal;
    final s = sums[d];
    return s != null && s.worked >= goal;
  }

  if (!met(day)) day = day.subtract(const Duration(days: 1));
  for (var i = 0; i < 366; i++) {
    if (day.weekday >= DateTime.saturday) {
      if (met(day)) streak++;
    } else if (met(day)) {
      streak++;
    } else {
      break;
    }
    day = day.subtract(const Duration(days: 1));
  }
  return streak;
}

class _TodayTimeline extends StatelessWidget {
  const _TodayTimeline();

  @override
  Widget build(BuildContext context) {
    final logs = App.repo.forDay(DateTime.now());
    return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
      SectionHeader('Today\'s activity', trailing: Text('${logs.length}')),
      if (logs.isEmpty)
        const EmptyState(icon: Icons.timeline_rounded, title: 'Nothing yet', subtitle: 'Your punches and breaks show up here.')
      else
        Card(
          child: Column(children: [for (final l in logs) LogTile(l)]),
        ),
    ]);
  }
}
