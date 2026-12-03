import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// Material 3 theme built from a color scheme (Material You wallpaper
/// colors when available, otherwise the chosen seed).
ThemeData buildTheme(ColorScheme scheme) {
  final base = ThemeData(useMaterial3: true, colorScheme: scheme);
  return base.copyWith(
    appBarTheme: AppBarTheme(
      backgroundColor: scheme.surface,
      surfaceTintColor: scheme.surfaceTint,
      scrolledUnderElevation: 3,
      systemOverlayStyle: SystemUiOverlayStyle(
        statusBarColor: Colors.transparent,
        statusBarIconBrightness:
            scheme.brightness == Brightness.dark ? Brightness.light : Brightness.dark,
        systemNavigationBarColor: Colors.transparent,
      ),
    ),
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: scheme.surfaceContainerLow,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    ),
    inputDecorationTheme: const InputDecorationTheme(border: OutlineInputBorder()),
    snackBarTheme: const SnackBarThemeData(behavior: SnackBarBehavior.floating),
    listTileTheme: const ListTileThemeData(contentPadding: EdgeInsets.symmetric(horizontal: 16)),
    pageTransitionsTheme: const PageTransitionsTheme(builders: {
      TargetPlatform.android: PredictiveBackPageTransitionsBuilder(),
    }),
  );
}

/// Seed colors offered when Material You is turned off.
const seedChoices = <int, String>{
  0xFF1A73E8: 'Blue',
  0xFF1E8E3E: 'Green',
  0xFF00897B: 'Teal',
  0xFFE8710A: 'Orange',
  0xFFD93025: 'Red',
  0xFF5F6368: 'Grey',
};

/// Semantic colors that stay readable in both themes.
class Tone {
  static Color work(ColorScheme s) => s.brightness == Brightness.dark ? const Color(0xFF81C995) : const Color(0xFF1E8E3E);
  static Color brk(ColorScheme s) => s.brightness == Brightness.dark ? const Color(0xFFFDD663) : const Color(0xFFB06000);
  static Color over(ColorScheme s) => s.brightness == Brightness.dark ? const Color(0xFFF28B82) : const Color(0xFFC5221F);
  static Color info(ColorScheme s) => s.primary;
}

/// Icon + color for an event name.
(IconData, Color) eventStyle(String event, ColorScheme s) {
  switch (event.toUpperCase()) {
    case 'PUNCH_IN':
    case 'IN':
      return (Icons.login_rounded, Tone.work(s));
    case 'BREAK_START':
    case 'OUT':
    case 'IDLE_BREAK':
      return (Icons.coffee_rounded, Tone.brk(s));
    case 'BREAK_END':
      return (Icons.play_arrow_rounded, s.primary);
    case 'END_DAY':
    case 'PUNCH_OUT':
      return (Icons.flag_rounded, s.tertiary);
    case 'RESUME_WORK':
      return (Icons.replay_rounded, s.primary);
    case 'OVERTIME_START':
      return (Icons.bolt_rounded, Tone.over(s));
    case 'EDIT_TIME':
    case 'EDIT_BREAK':
    case 'EDIT_SHIFT':
      return (Icons.edit_rounded, s.secondary);
    case 'SYNC_TIME':
      return (Icons.sync_rounded, s.secondary);
    case 'TASK_DONE':
      return (Icons.task_alt_rounded, Tone.work(s));
    case 'FOCUS_DONE':
      return (Icons.center_focus_strong_rounded, s.tertiary);
    default:
      return (Icons.circle_outlined, s.outline);
  }
}
