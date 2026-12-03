import 'package:flutter/material.dart';

import 'history_screen.dart';
import 'insights_screen.dart';
import 'settings_screen.dart';
import 'today_screen.dart';
import 'tools_screen.dart';

class HomeShell extends StatelessWidget {
  const HomeShell({super.key});

  /// Selected tab; notification / shortcut actions can switch it.
  static final tab = ValueNotifier<int>(0);

  static const _pages = [
    TodayScreen(),
    HistoryScreen(),
    InsightsScreen(),
    ToolsScreen(),
    SettingsScreen(),
  ];

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<int>(
      valueListenable: tab,
      builder: (context, i, _) => PopScope(
        canPop: i == 0,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) tab.value = 0;
        },
        child: Scaffold(
          body: IndexedStack(index: i, children: _pages),
          bottomNavigationBar: NavigationBar(
            selectedIndex: i,
            onDestinationSelected: (v) => tab.value = v,
            destinations: const [
              NavigationDestination(
                  icon: Icon(Icons.timer_outlined), selectedIcon: Icon(Icons.timer), label: 'Today'),
              NavigationDestination(
                  icon: Icon(Icons.calendar_month_outlined),
                  selectedIcon: Icon(Icons.calendar_month),
                  label: 'History'),
              NavigationDestination(
                  icon: Icon(Icons.insights_outlined), selectedIcon: Icon(Icons.insights), label: 'Insights'),
              NavigationDestination(
                  icon: Icon(Icons.checklist_outlined), selectedIcon: Icon(Icons.checklist), label: 'Focus'),
              NavigationDestination(
                  icon: Icon(Icons.settings_outlined), selectedIcon: Icon(Icons.settings), label: 'Settings'),
            ],
          ),
        ),
      ),
    );
  }
}
