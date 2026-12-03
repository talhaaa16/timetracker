import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../app_scope.dart';
import '../services/log_repo.dart';
import '../services/notifications.dart';
import '../services/settings.dart';
import '../services/summary.dart';
import '../theme.dart';
import '../widgets/common.dart';
import 'history_screen.dart' show exportCsv;
import 'today_screen.dart' show parseHours;

const appVersion = '2.0.0';

class SettingsScreen extends StatelessWidget {
  const SettingsScreen({super.key});

  void _notifChanged() {
    App.tracker.refreshNotifications();
    final s = App.settings;
    Notifier.instance.scheduleDailyReminders(
        enabled: s.dailyReminder, time: s.reminderTime, weekdays: s.reminderWeekdays);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.settings, App.repo]),
      builder: (context, _) {
        final s = App.settings;
        final r = App.repo;
        final cs = Theme.of(context).colorScheme;
        void set(void Function(Settings) f, {bool notif = false}) {
          App.tap();
          s.update(f);
          if (notif) _notifChanged();
        }

        return Scaffold(
          appBar: AppBar(title: const Text('Settings')),
          body: ListView(
            padding: const EdgeInsets.only(bottom: 32),
            children: [
              // ------------------------------------------------ account
              _group(context, 'Account & sync'),
              ListTile(
                leading: CircleAvatar(
                  backgroundColor: cs.primaryContainer,
                  child: Text(
                    (r.name ?? r.email ?? 'P').substring(0, 1).toUpperCase(),
                    style: TextStyle(color: cs.onPrimaryContainer),
                  ),
                ),
                title: Text(r.uid == null ? 'This phone only' : (r.name ?? r.email ?? 'Signed in')),
                subtitle: Text(r.uid == null ? 'Not syncing — data stays on this device' : (r.email ?? '')),
              ),
              if (r.uid != null)
                ListTile(
                  leading: const Icon(Icons.sync_rounded),
                  title: const Text('Sync now'),
                  subtitle: Text(_syncText(r)),
                  trailing: const SyncButton(),
                  onTap: r.sync,
                ),
              ListTile(
                leading: const Icon(Icons.dns_outlined),
                title: const Text('Server address'),
                subtitle: Text(s.serverUrl.isEmpty ? 'Not set' : s.serverUrl),
                onTap: () => _editServer(context),
              ),
              ListTile(
                leading: Icon(r.uid == null ? Icons.login_rounded : Icons.logout_rounded),
                title: Text(r.uid == null ? 'Connect an account' : 'Sign out'),
                subtitle: r.uid == null ? const Text('Sync with the desktop app') : null,
                onTap: () => _signOut(context),
              ),

              // --------------------------------------------- appearance
              _group(context, 'Appearance'),
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                child: SegmentedButton<ThemeMode>(
                  segments: const [
                    ButtonSegment(value: ThemeMode.system, icon: Icon(Icons.brightness_auto), label: Text('System')),
                    ButtonSegment(value: ThemeMode.light, icon: Icon(Icons.light_mode), label: Text('Light')),
                    ButtonSegment(value: ThemeMode.dark, icon: Icon(Icons.dark_mode), label: Text('Dark')),
                  ],
                  selected: {s.themeMode},
                  onSelectionChanged: (v) => set((x) => x.themeMode = v.first),
                ),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.palette_outlined),
                title: const Text('Material You colors'),
                subtitle: const Text('Match your wallpaper (Android 12+)'),
                value: s.dynamicColor,
                onChanged: (v) => set((x) => x.dynamicColor = v),
              ),
              if (!s.dynamicColor)
                Padding(
                  padding: const EdgeInsets.fromLTRB(72, 0, 16, 8),
                  child: Wrap(spacing: 12, runSpacing: 8, children: [
                    for (final e in seedChoices.entries)
                      Tooltip(
                        message: e.value,
                        child: InkWell(
                          customBorder: const CircleBorder(),
                          onTap: () => set((x) => x.seedColor = e.key),
                          child: CircleAvatar(
                            radius: 18,
                            backgroundColor: Color(e.key),
                            child: s.seedColor == e.key ? const Icon(Icons.check, color: Colors.white, size: 18) : null,
                          ),
                        ),
                      ),
                  ]),
                ),
              SwitchListTile(
                secondary: const Icon(Icons.schedule_rounded),
                title: const Text('24-hour time'),
                value: s.use24h,
                onChanged: (v) => set((x) => x.use24h = v),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.vibration_rounded),
                title: const Text('Haptic feedback'),
                value: s.haptics,
                onChanged: (v) => set((x) => x.haptics = v),
              ),

              // -------------------------------------------------- shift
              _group(context, 'Shift'),
              ListTile(
                leading: const Icon(Icons.work_outline),
                title: const Text('Full day length'),
                trailing: Text(fmtHours(s.fullShiftHours)),
                onTap: () => _hours(context, 'Full day length', s.fullShiftHours, (v) => set((x) => x.fullShiftHours = v)),
              ),
              ListTile(
                leading: const Icon(Icons.work_history_outlined),
                title: const Text('Half day length'),
                trailing: Text(fmtHours(s.halfShiftHours)),
                onTap: () => _hours(context, 'Half day length', s.halfShiftHours, (v) => set((x) => x.halfShiftHours = v)),
              ),
              ListTile(
                leading: const Icon(Icons.flag_circle_outlined),
                title: const Text('Daily goal'),
                trailing: Text(fmtHours(s.dailyGoalHours)),
                onTap: () => _hours(context, 'Daily goal', s.dailyGoalHours, (v) => set((x) => x.dailyGoalHours = v)),
              ),
              _minutesTile(context, Icons.coffee_outlined, 'Break allowance', s.maxBreakMinutes, [0, 30, 45, 60, 90],
                  (v) => set((x) => x.maxBreakMinutes = v),
                  zero: 'No limit'),

              // ------------------------------------------ notifications
              _group(context, 'Notifications'),
              ListTile(
                leading: const Icon(Icons.notifications_active_outlined),
                title: const Text('Allow notifications'),
                subtitle: const Text('Needed for alerts and reminders'),
                onTap: () async {
                  final ok = await Notifier.instance.requestPermissions();
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
                        content: Text(ok ? 'Notifications are allowed' : 'Enable notifications in system settings')));
                  }
                },
              ),
              FutureBuilder<bool>(
                future: Notifier.instance.canExact(),
                builder: (context, snap) => ListTile(
                  leading: const Icon(Icons.alarm_on_outlined),
                  title: const Text('Exact alerts'),
                  subtitle: Text(snap.data == true
                      ? 'On — shift alerts arrive on the minute'
                      : 'Off — alerts may arrive a few minutes late. Tap to allow.'),
                  onTap: () async {
                    await Notifier.instance.requestExactAlarms();
                    _notifChanged();
                  },
                ),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.timer_outlined),
                title: const Text('Live shift notification'),
                subtitle: const Text('Running timer with Break / End day buttons'),
                value: s.ongoingNotification,
                onChanged: (v) => set((x) => x.ongoingNotification = v, notif: true),
              ),
              SwitchListTile(
                secondary: const Icon(Icons.celebration_outlined),
                title: const Text('Shift complete alert'),
                subtitle: const Text('Also warns after 1 hour of overtime'),
                value: s.shiftEndAlert,
                onChanged: (v) => set((x) => x.shiftEndAlert = v, notif: true),
              ),
              _minutesTile(context, Icons.hourglass_bottom_rounded, 'Heads-up before shift ends', s.preEndAlertMinutes,
                  [0, 5, 10, 15, 30], (v) => set((x) => x.preEndAlertMinutes = v, notif: true)),
              _minutesTile(context, Icons.free_breakfast_outlined, 'Remind me during long breaks', s.breakReminderMinutes,
                  [0, 15, 20, 30, 45, 60], (v) => set((x) => x.breakReminderMinutes = v, notif: true),
                  suffix: ' into break'),
              SwitchListTile(
                secondary: const Icon(Icons.alarm_rounded),
                title: const Text('Daily punch-in reminder'),
                subtitle: Text(s.dailyReminder
                    ? '${s.reminderTime.format(context)} · ${_days(s.reminderWeekdays)}'
                    : 'Off'),
                value: s.dailyReminder,
                onChanged: (v) => set((x) => x.dailyReminder = v, notif: true),
              ),
              if (s.dailyReminder) ...[
                ListTile(
                  contentPadding: const EdgeInsets.only(left: 72, right: 16),
                  title: const Text('Reminder time'),
                  trailing: Text(s.reminderTime.format(context)),
                  onTap: () async {
                    final t = await showTimePicker(context: context, initialTime: s.reminderTime);
                    if (t != null) set((x) => x.reminderMinuteOfDay = t.hour * 60 + t.minute, notif: true);
                  },
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(72, 0, 16, 8),
                  child: Wrap(spacing: 6, runSpacing: 6, children: [
                    for (var d = 1; d <= 7; d++)
                      FilterChip(
                        label: Text(DateFormat('E').format(DateTime(2024, 1, d))), // 2024-01-01 is a Monday
                        selected: s.reminderWeekdays.contains(d),
                        onSelected: (v) => set((x) {
                          final l = [...x.reminderWeekdays];
                          v ? l.add(d) : l.remove(d);
                          x.reminderWeekdays = l..sort();
                        }, notif: true),
                      ),
                  ]),
                ),
              ],
              ListTile(
                leading: const Icon(Icons.send_outlined),
                title: const Text('Send a test notification'),
                onTap: () async {
                  await Notifier.instance.requestPermissions();
                  await Notifier.instance
                      .showNow(Notifier.idTest, 'Notifications work 👍', 'You\'ll get shift and break alerts like this.');
                },
              ),

              // -------------------------------------------------- focus
              _group(context, 'Focus timer'),
              _minutesTile(context, Icons.center_focus_strong_outlined, 'Focus length', s.focusMinutes,
                  [15, 20, 25, 30, 45, 50, 60, 90], (v) => set((x) => x.focusMinutes = v)),
              _minutesTile(context, Icons.self_improvement_outlined, 'Short break length', s.shortBreakMinutes,
                  [3, 5, 10, 15], (v) => set((x) => x.shortBreakMinutes = v)),

              // --------------------------------------------------- data
              _group(context, 'Data'),
              ListTile(
                leading: const Icon(Icons.file_download_outlined),
                title: const Text('Export to CSV'),
                subtitle: Text('${r.logs.length} activities on this phone'),
                onTap: () => exportCsv(context),
              ),
              ListTile(
                leading: Icon(Icons.delete_sweep_outlined, color: cs.error),
                title: Text('Clear local data', style: TextStyle(color: cs.error)),
                subtitle: const Text('Removes history, tasks stay. Server data is not touched.'),
                onTap: () => _clear(context),
              ),

              _group(context, 'About'),
              const ListTile(
                leading: Icon(Icons.info_outline),
                title: Text('Timetracker for Android'),
                subtitle: Text('Version $appVersion'),
              ),
            ],
          ),
        );
      },
    );
  }

  String _syncText(LogRepo r) {
    final last = r.lastSync == null ? 'Never synced' : 'Last synced ${DateFormat('d MMM, HH:mm').format(r.lastSync!)}';
    final pending = r.pendingUploads > 0 ? ' · ${r.pendingUploads} waiting to upload' : '';
    final err = r.syncState == SyncState.error ? '\n${r.syncError}' : '';
    return '$last$pending$err';
  }

  String _days(List<int> d) {
    if (d.length == 7) return 'Every day';
    if (d.length == 5 && !d.contains(6) && !d.contains(7)) return 'Weekdays';
    return d.map((x) => DateFormat('E').format(DateTime(2024, 1, x))).join(', ');
  }

  Widget _group(BuildContext context, String title) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 24, 16, 4),
        child: Text(title,
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
                  color: Theme.of(context).colorScheme.primary,
                  fontWeight: FontWeight.w600,
                )),
      );

  Widget _minutesTile(BuildContext context, IconData icon, String title, int value, List<int> options,
      void Function(int) onPick,
      {String zero = 'Off', String suffix = ''}) {
    String label(int v) => v == 0 ? zero : '$v min$suffix';
    return ListTile(
      leading: Icon(icon),
      title: Text(title),
      trailing: Text(label(value)),
      onTap: () async {
        final v = await showModalBottomSheet<int>(
          context: context,
          showDragHandle: true,
          builder: (c) => SafeArea(
            child: SingleChildScrollView(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(title, style: Theme.of(c).textTheme.titleMedium),
                ),
                for (final o in options)
                  ListTile(
                    leading: Icon(o == value ? Icons.radio_button_checked : Icons.radio_button_off),
                    title: Text(label(o)),
                    onTap: () => Navigator.pop(c, o),
                  ),
              ]),
            ),
          ),
        );
        if (v != null) onPick(v);
      },
    );
  }

  Future<void> _hours(BuildContext context, String title, double current, void Function(double) onSave) async {
    final c = TextEditingController(text: fmtHoursInput(current));
    final v = await showDialog<double>(
      context: context,
      builder: (d) => AlertDialog(
        title: Text(title),
        content: TextField(
          controller: c,
          autofocus: true,
          keyboardType: const TextInputType.numberWithOptions(decimal: true),
          decoration: const InputDecoration(hintText: '8.25 or 8:15', suffixText: 'hours'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, parseHours(c.text)), child: const Text('Save')),
        ],
      ),
    );
    if (v != null) onSave(v);
  }

  String fmtHoursInput(double h) {
    final m = (h * 60).round();
    return '${m ~/ 60}:${(m % 60).toString().padLeft(2, '0')}';
  }

  Future<void> _editServer(BuildContext context) async {
    final c = TextEditingController(text: App.settings.serverUrl);
    final v = await showDialog<String>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Server address'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(
            controller: c,
            autofocus: true,
            keyboardType: TextInputType.url,
            decoration: const InputDecoration(hintText: 'https://your-server.com or 192.168.1.20:3000'),
          ),
          const SizedBox(height: 8),
          Text('The address of the Timetracker backend (backend/server.js).',
              style: Theme.of(d).textTheme.bodySmall),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, c.text), child: const Text('Save')),
        ],
      ),
    );
    if (v != null) {
      App.settings.update((s) => s.serverUrl = v.trim());
      App.repo.sync();
    }
  }

  Future<void> _signOut(BuildContext context) async {
    if (App.repo.uid == null) {
      await App.repo.signOut();
      return;
    }
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Sign out?'),
        content: Text(App.repo.pendingUploads > 0
            ? '${App.repo.pendingUploads} activities have not been uploaded yet. They stay on this phone.'
            : 'Activity recorded on this phone stays here.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, true), child: const Text('Sign out')),
        ],
      ),
    );
    if (ok == true) await App.repo.signOut();
  }

  Future<void> _clear(BuildContext context) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (d) => AlertDialog(
        icon: const Icon(Icons.warning_amber_rounded),
        title: const Text('Clear local history?'),
        content: const Text('This removes all activity stored on this phone and ends the current session.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d, false), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, true), child: const Text('Clear')),
        ],
      ),
    );
    if (ok == true) {
      await App.tracker.discard();
      await App.repo.clearAll();
    }
  }
}
