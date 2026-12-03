import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../models/log_entry.dart';
import '../services/productivity.dart';
import '../services/summary.dart';
import '../widgets/common.dart';

class ToolsScreen extends StatelessWidget {
  const ToolsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Focus & tasks'),
          bottom: const TabBar(tabs: [
            Tab(icon: Icon(Icons.center_focus_strong_outlined), text: 'Focus'),
            Tab(icon: Icon(Icons.checklist_rounded), text: 'Tasks'),
            Tab(icon: Icon(Icons.sticky_note_2_outlined), text: 'Notes'),
          ]),
        ),
        body: const TabBarView(children: [_FocusTab(), _TasksTab(), _NotesTab()]),
      ),
    );
  }
}

class _FocusTab extends StatelessWidget {
  const _FocusTab();

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([App.focus, App.settings]),
      builder: (context, _) {
        final f = App.focus;
        final s = App.settings;
        final cs = Theme.of(context).colorScheme;
        final tt = Theme.of(context).textTheme;
        final running = f.phase != FocusPhase.idle;
        final isRest = f.phase == FocusPhase.rest;
        final shown = running ? f.left : Duration(minutes: s.focusMinutes);
        final mm = shown.inMinutes.toString().padLeft(2, '0');
        final ss = shown.inSeconds.remainder(60).toString().padLeft(2, '0');
        return ListView(
          padding: const EdgeInsets.all(16),
          children: [
            const SizedBox(height: 8),
            Center(
              child: ProgressRing(
                progress: running ? f.progress : 0,
                color: isRest ? cs.tertiary : cs.primary,
                size: 260,
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  Text('$mm:$ss',
                      style: tt.displayMedium?.copyWith(
                          fontWeight: FontWeight.w600, fontFeatures: const [FontFeature.tabularFigures()])),
                  Text(
                    running ? (isRest ? 'Short break' : 'Stay focused') : 'Focus session',
                    style: tt.bodyLarge?.copyWith(color: cs.onSurfaceVariant),
                  ),
                ]),
              ),
            ),
            const SizedBox(height: 24),
            if (running)
              FilledButton.tonalIcon(
                style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                onPressed: () {
                  App.tap();
                  f.stop();
                },
                icon: const Icon(Icons.stop_rounded),
                label: const Text('Stop'),
              )
            else
              Row(children: [
                Expanded(
                  flex: 3,
                  child: FilledButton.icon(
                    style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                    onPressed: () {
                      App.heavy();
                      f.start();
                    },
                    icon: const Icon(Icons.play_arrow_rounded),
                    label: Text('Focus ${s.focusMinutes}m'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  flex: 2,
                  child: OutlinedButton(
                    style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(56)),
                    onPressed: () => f.start(FocusPhase.rest),
                    child: Text('Break ${s.shortBreakMinutes}m'),
                  ),
                ),
              ]),
            const SizedBox(height: 16),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 8,
              children: [
                for (final m in [15, 25, 45, 60])
                  ChoiceChip(
                    label: Text('${m}m'),
                    selected: s.focusMinutes == m,
                    onSelected: running ? null : (_) => s.update((x) => x.focusMinutes = m),
                  ),
              ],
            ),
            const SizedBox(height: 24),
            Card(
              child: ListTile(
                leading: Icon(Icons.emoji_events_outlined, color: cs.tertiary),
                title: Text('${f.completedToday} focus sessions today'),
                subtitle: Text('${fmtDur(Duration(minutes: f.completedToday * s.focusMinutes))} of deep work · '
                    'you\'ll get a notification when a session ends'),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _TasksTab extends StatefulWidget {
  const _TasksTab();

  @override
  State<_TasksTab> createState() => _TasksTabState();
}

class _TasksTabState extends State<_TasksTab> {
  final _ctrl = TextEditingController();

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  void _add() {
    App.workspace.addTask(_ctrl.text);
    _ctrl.clear();
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: App.workspace,
      builder: (context, _) {
        final w = App.workspace;
        final open = w.open, done = w.done;
        return Column(children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
            child: TextField(
              controller: _ctrl,
              textCapitalization: TextCapitalization.sentences,
              onSubmitted: (_) => _add(),
              decoration: InputDecoration(
                hintText: 'Add a task for today',
                prefixIcon: const Icon(Icons.add_task_rounded),
                suffixIcon: IconButton(icon: const Icon(Icons.send_rounded), onPressed: _add),
              ),
            ),
          ),
          Expanded(
            child: open.isEmpty && done.isEmpty
                ? const EmptyState(
                    icon: Icons.checklist_rounded,
                    title: 'No tasks yet',
                    subtitle: 'Completed tasks are logged to your activity history.')
                : ListView(
                    padding: const EdgeInsets.only(bottom: 24),
                    children: [
                      for (final t in open) _taskTile(context, t),
                      if (done.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 12),
                          child: SectionHeader('Completed · ${done.length}',
                              trailing: TextButton(onPressed: w.clearDone, child: const Text('Clear'))),
                        ),
                      for (final t in done) _taskTile(context, t),
                    ],
                  ),
          ),
        ]);
      },
    );
  }

  Widget _taskTile(BuildContext context, TaskItem t) {
    final cs = Theme.of(context).colorScheme;
    return Dismissible(
      key: ValueKey(t.id),
      direction: DismissDirection.endToStart,
      background: Container(
        color: cs.errorContainer,
        alignment: Alignment.centerRight,
        padding: const EdgeInsets.only(right: 24),
        child: Icon(Icons.delete_outline, color: cs.onErrorContainer),
      ),
      onDismissed: (_) {
        final idx = App.workspace.tasks.indexOf(t);
        App.workspace.delete(t);
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(
          content: const Text('Task deleted'),
          action: SnackBarAction(label: 'Undo', onPressed: () => App.workspace.restore(t, idx)),
        ));
      },
      child: CheckboxListTile(
        controlAffinity: ListTileControlAffinity.leading,
        value: t.done,
        onChanged: (_) {
          App.tap();
          App.workspace.toggle(t);
        },
        title: Text(
          t.title,
          style: t.done ? TextStyle(decoration: TextDecoration.lineThrough, color: cs.onSurfaceVariant) : null,
        ),
        secondary: t.done
            ? null
            : IconButton(
                icon: const Icon(Icons.edit_outlined, size: 20),
                onPressed: () => _rename(context, t),
              ),
      ),
    );
  }

  Future<void> _rename(BuildContext context, TaskItem t) async {
    final c = TextEditingController(text: t.title);
    final v = await showDialog<String>(
      context: context,
      builder: (d) => AlertDialog(
        title: const Text('Edit task'),
        content: TextField(controller: c, autofocus: true, onSubmitted: (v) => Navigator.pop(d, v)),
        actions: [
          TextButton(onPressed: () => Navigator.pop(d), child: const Text('Cancel')),
          FilledButton(onPressed: () => Navigator.pop(d, c.text), child: const Text('Save')),
        ],
      ),
    );
    if (v != null) App.workspace.rename(t, v);
  }
}

class _NotesTab extends StatefulWidget {
  const _NotesTab();

  @override
  State<_NotesTab> createState() => _NotesTabState();
}

class _NotesTabState extends State<_NotesTab> {
  late final _ctrl = TextEditingController(text: App.workspace.note);

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Column(children: [
        Expanded(
          child: TextField(
            controller: _ctrl,
            onChanged: App.workspace.setNote,
            maxLines: null,
            expands: true,
            textAlignVertical: TextAlignVertical.top,
            textCapitalization: TextCapitalization.sentences,
            decoration: InputDecoration(
              hintText: 'Snippets, todos, standup notes…',
              filled: true,
              fillColor: cs.surfaceContainerLow,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(16), borderSide: BorderSide.none),
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(children: [
          Icon(Icons.cloud_done_outlined, size: 16, color: cs.outline),
          const SizedBox(width: 6),
          Text('Saved automatically', style: Theme.of(context).textTheme.labelSmall),
          const Spacer(),
          TextButton.icon(
            onPressed: () {
              final now = DateTime.now();
              final stamp = '\n— ${LogEntryStamp.format(now)} —\n';
              final sel = _ctrl.selection;
              final pos = sel.isValid ? sel.start : _ctrl.text.length;
              _ctrl.text = _ctrl.text.replaceRange(pos, pos, stamp);
              _ctrl.selection = TextSelection.collapsed(offset: pos + stamp.length);
              App.workspace.setNote(_ctrl.text);
            },
            icon: const Icon(Icons.schedule_rounded, size: 18),
            label: const Text('Insert time'),
          ),
        ]),
      ]),
    );
  }
}

class LogEntryStamp {
  static String format(DateTime t) =>
      '${t.day}/${t.month} ${App.tracker.fmtTime(t)}';
}
