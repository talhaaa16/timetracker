import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_timezone/flutter_timezone.dart';
import 'package:timezone/data/latest_all.dart' as tzdata;
import 'package:timezone/timezone.dart' as tz;

/// Local notifications: live shift status, shift-end alerts, break and
/// punch-in reminders, focus timer.
class Notifier {
  Notifier._();
  static final Notifier instance = Notifier._();

  final _plugin = FlutterLocalNotificationsPlugin();
  bool _ready = false;

  /// Notification action taps (e.g. 'break', 'resume', 'end', 'punch_in').
  final actions = StreamController<String>.broadcast();
  String? launchAction;

  static const idLive = 1;
  static const idShiftEnd = 2;
  static const idPreEnd = 3;
  static const idBreak = 4;
  static const idFocus = 5;
  static const idOvertime = 6;
  static const idTest = 9;
  static const idReminderBase = 100; // +weekday

  static const _chLive = AndroidNotificationDetails(
    'shift_live',
    'Live shift status',
    channelDescription: 'Ongoing timer while your shift is running',
    importance: Importance.low,
    priority: Priority.low,
  );
  static const _chAlerts = AndroidNotificationDetails(
    'shift_alerts',
    'Shift alerts',
    channelDescription: 'Shift complete, time almost up and overtime alerts',
    importance: Importance.high,
    priority: Priority.high,
    category: AndroidNotificationCategory.alarm,
  );
  static const _chReminders = AndroidNotificationDetails(
    'reminders',
    'Reminders',
    channelDescription: 'Punch-in and break reminders',
    importance: Importance.high,
    priority: Priority.high,
    category: AndroidNotificationCategory.reminder,
  );
  static const _chFocus = AndroidNotificationDetails(
    'focus',
    'Focus timer',
    channelDescription: 'Focus session finished',
    importance: Importance.high,
    priority: Priority.high,
  );

  AndroidFlutterLocalNotificationsPlugin? get _android =>
      _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();

  Future<void> init() async {
    if (kIsWeb || defaultTargetPlatform != TargetPlatform.android) return;
    tzdata.initializeTimeZones();
    try {
      final info = await FlutterTimezone.getLocalTimezone();
      tz.setLocalLocation(tz.getLocation(info.identifier));
    } catch (_) {
      // One-shot schedules use absolute instants, so UTC still works.
    }
    await _plugin.initialize(
      settings: const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      ),
      onDidReceiveNotificationResponse: (r) {
        final a = r.actionId?.isNotEmpty == true ? r.actionId! : r.payload;
        if (a != null && a.isNotEmpty) actions.add(a);
      },
    );
    final launch = await _plugin.getNotificationAppLaunchDetails();
    if (launch?.didNotificationLaunchApp == true) {
      final r = launch!.notificationResponse;
      final a = r?.actionId?.isNotEmpty == true ? r!.actionId : r?.payload;
      if (a != null && a.isNotEmpty) launchAction = a;
    }
    _ready = true;
  }

  Future<bool> requestPermissions() async {
    if (!_ready) return false;
    final granted = await _android?.requestNotificationsPermission() ?? false;
    return granted;
  }

  Future<bool> canExact() async => await _android?.canScheduleExactNotifications() ?? false;

  Future<void> requestExactAlarms() async => _android?.requestExactAlarmsPermission();

  Future<AndroidScheduleMode> _mode() async => await canExact()
      ? AndroidScheduleMode.exactAllowWhileIdle
      : AndroidScheduleMode.inexactAllowWhileIdle;

  // ----------------------------------------------------------- live status

  Future<void> showLive({
    required String title,
    required String body,
    required DateTime chronoFrom,
    required bool onBreak,
    Color? color,
  }) async {
    if (!_ready) return;
    final details = AndroidNotificationDetails(
      _chLive.channelId,
      _chLive.channelName,
      channelDescription: _chLive.channelDescription,
      importance: Importance.low,
      priority: Priority.low,
      ongoing: true,
      autoCancel: false,
      onlyAlertOnce: true,
      showWhen: true,
      usesChronometer: true,
      when: chronoFrom.millisecondsSinceEpoch,
      color: color,
      category: AndroidNotificationCategory.progress,
      actions: [
        if (onBreak)
          const AndroidNotificationAction('resume', 'End break', showsUserInterface: true)
        else
          const AndroidNotificationAction('break', 'Start break', showsUserInterface: true),
        const AndroidNotificationAction('end', 'End day', showsUserInterface: true),
      ],
    );
    await _plugin.show(
      id: idLive,
      title: title,
      body: body,
      notificationDetails: NotificationDetails(android: details),
      payload: 'open',
    );
  }

  Future<void> cancel(int id) async {
    if (_ready) await _plugin.cancel(id: id);
  }

  // ------------------------------------------------------------- schedules

  Future<void> scheduleAt(int id, DateTime at, String title, String body,
      {String kind = 'alerts', String? payload}) async {
    if (!_ready) return;
    await _plugin.cancel(id: id);
    if (!at.isAfter(DateTime.now())) return;
    final ch = switch (kind) {
      'reminders' => _chReminders,
      'focus' => _chFocus,
      _ => _chAlerts,
    };
    await _plugin.zonedSchedule(
      id: id,
      scheduledDate: tz.TZDateTime.from(at, tz.local),
      notificationDetails: NotificationDetails(android: ch),
      androidScheduleMode: await _mode(),
      title: title,
      body: body,
      payload: payload ?? 'open',
    );
  }

  Future<void> showNow(int id, String title, String body, {String kind = 'alerts'}) async {
    if (!_ready) return;
    final ch = switch (kind) {
      'reminders' => _chReminders,
      'focus' => _chFocus,
      _ => _chAlerts,
    };
    await _plugin.show(
      id: id,
      title: title,
      body: body,
      notificationDetails: NotificationDetails(android: ch),
      payload: 'open',
    );
  }

  /// Weekly punch-in reminders on the chosen weekdays.
  Future<void> scheduleDailyReminders({
    required bool enabled,
    required TimeOfDay time,
    required List<int> weekdays,
  }) async {
    if (!_ready) return;
    for (var d = 1; d <= 7; d++) {
      await _plugin.cancel(id: idReminderBase + d);
    }
    if (!enabled) return;
    final now = tz.TZDateTime.now(tz.local);
    for (final wd in weekdays) {
      var t = tz.TZDateTime(tz.local, now.year, now.month, now.day, time.hour, time.minute);
      while (t.weekday != wd || !t.isAfter(now)) {
        t = t.add(const Duration(days: 1));
      }
      await _plugin.zonedSchedule(
        id: idReminderBase + wd,
        scheduledDate: t,
        notificationDetails: const NotificationDetails(
          android: AndroidNotificationDetails(
            'reminders',
            'Reminders',
            channelDescription: 'Punch-in and break reminders',
            importance: Importance.high,
            priority: Priority.high,
            actions: [
              AndroidNotificationAction('punch_in', 'Punch in now', showsUserInterface: true),
            ],
          ),
        ),
        androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
        matchDateTimeComponents: DateTimeComponents.dayOfWeekAndTime,
        title: 'Time to punch in',
        body: 'Start your shift timer so your day is tracked.',
        payload: 'open',
      );
    }
  }
}
