import 'package:dynamic_color/dynamic_color.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:quick_actions/quick_actions.dart';

import 'app_scope.dart';
import 'screens/home_shell.dart';
import 'screens/login_screen.dart';
import 'services/notifications.dart';
import 'services/tracker.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  await Notifier.instance.init();
  await App.init();
  runApp(const TimetrackerApp());
}

/// Runs a notification / app-shortcut action against the tracker.
Future<void> handleAction(String action) async {
  final t = App.tracker;
  switch (action) {
    case 'punch_in':
      if (t.status == ShiftStatus.idle) await t.startShift(App.settings.fullShiftHours);
      HomeShell.tab.value = 0;
      break;
    case 'break':
      if (t.status == ShiftStatus.idle) await t.startShift(App.settings.fullShiftHours);
      await t.startBreak();
      HomeShell.tab.value = 0;
      break;
    case 'resume':
      await t.endBreak();
      HomeShell.tab.value = 0;
      break;
    case 'end':
      await t.endDay();
      HomeShell.tab.value = 0;
      break;
    case 'focus':
      HomeShell.tab.value = 3;
      break;
    default:
      break;
  }
}

class TimetrackerApp extends StatefulWidget {
  const TimetrackerApp({super.key});

  @override
  State<TimetrackerApp> createState() => _TimetrackerAppState();
}

class _TimetrackerAppState extends State<TimetrackerApp> {
  @override
  void initState() {
    super.initState();
    Notifier.instance.actions.stream.listen(handleAction);
    final launch = Notifier.instance.launchAction;
    if (launch != null) {
      Notifier.instance.launchAction = null;
      WidgetsBinding.instance.addPostFrameCallback((_) => handleAction(launch));
    }
    _setupShortcuts();
    App.tracker.refreshNotifications();
    final s = App.settings;
    Notifier.instance.scheduleDailyReminders(
        enabled: s.dailyReminder, time: s.reminderTime, weekdays: s.reminderWeekdays);
    if (App.repo.canSync) App.repo.sync();
  }

  void _setupShortcuts() {
    const qa = QuickActions();
    qa.initialize((type) => handleAction(type));
    qa.setShortcutItems(const [
      ShortcutItem(type: 'punch_in', localizedTitle: 'Punch in'),
      ShortcutItem(type: 'break', localizedTitle: 'Start break'),
      ShortcutItem(type: 'resume', localizedTitle: 'End break'),
      ShortcutItem(type: 'focus', localizedTitle: 'Focus timer'),
    ]);
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.settings, App.repo]),
      builder: (context, _) {
        final s = App.settings;
        return DynamicColorBuilder(builder: (lightDynamic, darkDynamic) {
          final useDyn = s.dynamicColor && lightDynamic != null && darkDynamic != null;
          final light = useDyn
              ? lightDynamic.harmonized()
              : ColorScheme.fromSeed(seedColor: Color(s.seedColor));
          final dark = useDyn
              ? darkDynamic.harmonized()
              : ColorScheme.fromSeed(seedColor: Color(s.seedColor), brightness: Brightness.dark);
          return MaterialApp(
            title: 'Timetracker',
            debugShowCheckedModeBanner: false,
            themeMode: s.themeMode,
            theme: buildTheme(light),
            darkTheme: buildTheme(dark),
            home: App.repo.isSignedIn ? const HomeShell() : const LoginScreen(),
          );
        });
      },
    );
  }
}
