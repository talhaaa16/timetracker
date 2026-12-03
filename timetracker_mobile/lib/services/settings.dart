import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// User preferences, persisted in SharedPreferences.
class Settings extends ChangeNotifier {
  Settings(this._prefs) {
    _load();
  }

  final SharedPreferences _prefs;

  // Appearance
  ThemeMode themeMode = ThemeMode.system;
  bool dynamicColor = true;
  int seedColor = 0xFF1A73E8; // Google blue fallback when Material You is off
  bool use24h = true;
  bool haptics = true;

  // Shift
  double fullShiftHours = 8.25;
  double halfShiftHours = 4.25;
  double dailyGoalHours = 8;
  int maxBreakMinutes = 60;

  // Notifications
  bool ongoingNotification = true;
  bool shiftEndAlert = true;
  int preEndAlertMinutes = 15; // 0 = off
  int breakReminderMinutes = 30; // 0 = off
  bool dailyReminder = false;
  int reminderMinuteOfDay = 9 * 60 + 30;
  List<int> reminderWeekdays = [1, 2, 3, 4, 5]; // DateTime.monday..friday

  // Focus
  int focusMinutes = 25;
  int shortBreakMinutes = 5;

  // Sync
  String serverUrl = '';

  static const _key = 'settings_v1';

  void _load() {
    final raw = _prefs.getString(_key);
    if (raw == null) return;
    try {
      final j = jsonDecode(raw) as Map<String, dynamic>;
      themeMode = ThemeMode.values[(j['themeMode'] as int?) ?? 0];
      dynamicColor = j['dynamicColor'] as bool? ?? dynamicColor;
      seedColor = j['seedColor'] as int? ?? seedColor;
      use24h = j['use24h'] as bool? ?? use24h;
      haptics = j['haptics'] as bool? ?? haptics;
      fullShiftHours = (j['fullShiftHours'] as num?)?.toDouble() ?? fullShiftHours;
      halfShiftHours = (j['halfShiftHours'] as num?)?.toDouble() ?? halfShiftHours;
      dailyGoalHours = (j['dailyGoalHours'] as num?)?.toDouble() ?? dailyGoalHours;
      maxBreakMinutes = j['maxBreakMinutes'] as int? ?? maxBreakMinutes;
      ongoingNotification = j['ongoingNotification'] as bool? ?? ongoingNotification;
      shiftEndAlert = j['shiftEndAlert'] as bool? ?? shiftEndAlert;
      preEndAlertMinutes = j['preEndAlertMinutes'] as int? ?? preEndAlertMinutes;
      breakReminderMinutes = j['breakReminderMinutes'] as int? ?? breakReminderMinutes;
      dailyReminder = j['dailyReminder'] as bool? ?? dailyReminder;
      reminderMinuteOfDay = j['reminderMinuteOfDay'] as int? ?? reminderMinuteOfDay;
      reminderWeekdays = (j['reminderWeekdays'] as List?)?.cast<int>() ?? reminderWeekdays;
      focusMinutes = j['focusMinutes'] as int? ?? focusMinutes;
      shortBreakMinutes = j['shortBreakMinutes'] as int? ?? shortBreakMinutes;
      serverUrl = j['serverUrl'] as String? ?? serverUrl;
    } catch (_) {
      // Corrupt settings: keep defaults.
    }
  }

  Map<String, dynamic> toJson() => {
        'themeMode': themeMode.index,
        'dynamicColor': dynamicColor,
        'seedColor': seedColor,
        'use24h': use24h,
        'haptics': haptics,
        'fullShiftHours': fullShiftHours,
        'halfShiftHours': halfShiftHours,
        'dailyGoalHours': dailyGoalHours,
        'maxBreakMinutes': maxBreakMinutes,
        'ongoingNotification': ongoingNotification,
        'shiftEndAlert': shiftEndAlert,
        'preEndAlertMinutes': preEndAlertMinutes,
        'breakReminderMinutes': breakReminderMinutes,
        'dailyReminder': dailyReminder,
        'reminderMinuteOfDay': reminderMinuteOfDay,
        'reminderWeekdays': reminderWeekdays,
        'focusMinutes': focusMinutes,
        'shortBreakMinutes': shortBreakMinutes,
        'serverUrl': serverUrl,
      };

  /// Apply a change and persist it.
  void update(void Function(Settings s) change) {
    change(this);
    _prefs.setString(_key, jsonEncode(toJson()));
    notifyListeners();
  }

  TimeOfDay get reminderTime =>
      TimeOfDay(hour: reminderMinuteOfDay ~/ 60, minute: reminderMinuteOfDay % 60);

  String get normalizedServerUrl {
    var u = serverUrl.trim();
    if (u.isEmpty) return u;
    if (!u.startsWith('http://') && !u.startsWith('https://')) u = 'http://$u';
    while (u.endsWith('/')) {
      u = u.substring(0, u.length - 1);
    }
    return u;
  }
}
