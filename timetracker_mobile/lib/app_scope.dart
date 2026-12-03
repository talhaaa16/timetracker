import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'services/log_repo.dart';
import 'services/productivity.dart';
import 'services/settings.dart';
import 'services/tracker.dart';

/// App-wide singletons. Widgets listen to the ChangeNotifiers they need
/// with ListenableBuilder.
class App {
  App._();
  static late Settings settings;
  static late LogRepo repo;
  static late Tracker tracker;
  static late Workspace workspace;
  static late FocusTimer focus;

  static Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    settings = Settings(prefs);
    repo = LogRepo(prefs, settings);
    tracker = Tracker(prefs, settings, repo);
    workspace = Workspace(prefs, repo);
    focus = FocusTimer(prefs, settings, repo);
  }

  static void tap() {
    if (settings.haptics) HapticFeedback.selectionClick();
  }

  static void heavy() {
    if (settings.haptics) HapticFeedback.mediumImpact();
  }
}
