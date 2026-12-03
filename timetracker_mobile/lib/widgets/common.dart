import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../app_scope.dart';
import '../models/log_entry.dart';
import '../services/log_repo.dart';
import '../theme.dart';

/// Circular progress ring with content in the middle.
class ProgressRing extends StatelessWidget {
  const ProgressRing({
    super.key,
    required this.progress,
    required this.color,
    required this.child,
    this.size = 240,
    this.stroke = 16,
    this.overflow = 0,
    this.overflowColor,
  });

  final double progress;
  final double overflow;
  final Color color;
  final Color? overflowColor;
  final Widget child;
  final double size;
  final double stroke;

  @override
  Widget build(BuildContext context) {
    final track = Theme.of(context).colorScheme.surfaceContainerHighest;
    return TweenAnimationBuilder<double>(
      tween: Tween(end: progress),
      duration: const Duration(milliseconds: 600),
      curve: Curves.easeOutCubic,
      builder: (context, p, _) => SizedBox(
        width: size,
        height: size,
        child: CustomPaint(
          painter: _RingPainter(p, overflow, color, overflowColor ?? color, track, stroke),
          child: Center(child: child),
        ),
      ),
    );
  }
}

class _RingPainter extends CustomPainter {
  _RingPainter(this.p, this.over, this.color, this.overColor, this.track, this.stroke);
  final double p, over, stroke;
  final Color color, overColor, track;

  @override
  void paint(Canvas canvas, Size size) {
    final rect = Offset.zero & size;
    final r = rect.deflate(stroke / 2);
    final base = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.round;
    canvas.drawArc(r, 0, math.pi * 2, false, base..color = track);
    if (p > 0) {
      canvas.drawArc(r, -math.pi / 2, math.pi * 2 * p, false, base..color = color);
    }
    if (over > 0) {
      canvas.drawArc(r.deflate(stroke * 1.2), -math.pi / 2, math.pi * 2 * over.clamp(0, 1), false,
          base
            ..color = overColor
            ..strokeWidth = stroke * 0.5);
    }
  }

  @override
  bool shouldRepaint(_RingPainter o) => o.p != p || o.over != over || o.color != color || o.track != track;
}

class StatTile extends StatelessWidget {
  const StatTile({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.color,
    this.onTap,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color? color;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    final c = color ?? cs.primary;
    return Card(
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(color: c.withValues(alpha: 0.14), borderRadius: BorderRadius.circular(12)),
                child: Icon(icon, size: 20, color: c),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(value,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: tt.titleMedium?.copyWith(fontWeight: FontWeight.w600, fontFeatures: const [FontFeature.tabularFigures()])),
                    Text(label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SectionHeader extends StatelessWidget {
  const SectionHeader(this.title, {super.key, this.trailing});
  final String title;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final tt = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 20, 4, 8),
      child: Row(
        children: [
          Expanded(
            child: Text(title,
                style: tt.titleSmall?.copyWith(color: Theme.of(context).colorScheme.primary, fontWeight: FontWeight.w600)),
          ),
          if (trailing != null) trailing!,
        ],
      ),
    );
  }
}

class LogTile extends StatelessWidget {
  const LogTile(this.log, {super.key, this.showDate = false, this.onLongPress});
  final LogEntry log;
  final bool showDate;
  final VoidCallback? onLongPress;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final (icon, color) = eventStyle(log.eventName, cs);
    final pattern = App.settings.use24h ? 'HH:mm' : 'h:mm a';
    return ListTile(
      onLongPress: onLongPress,
      leading: CircleAvatar(
        backgroundColor: color.withValues(alpha: 0.15),
        child: Icon(icon, color: color, size: 20),
      ),
      title: Text(log.prettyName),
      subtitle: log.details.isEmpty
          ? null
          : Text(log.details, maxLines: 2, overflow: TextOverflow.ellipsis),
      trailing: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text(DateFormat(showDate ? 'd MMM, $pattern' : pattern).format(log.timestamp),
              style: Theme.of(context).textTheme.labelMedium),
          const SizedBox(height: 2),
          Icon(
            log.source == 'remote'
                ? Icons.computer_rounded
                : log.isPendingUpload
                    ? Icons.cloud_upload_outlined
                    : Icons.phone_android_rounded,
            size: 14,
            color: cs.outline,
          ),
        ],
      ),
    );
  }
}

/// Small cloud icon showing sync state; tap to sync.
class SyncButton extends StatelessWidget {
  const SyncButton({super.key});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: App.repo,
      builder: (context, _) {
        final r = App.repo;
        if (!r.canSync) return const SizedBox.shrink();
        final cs = Theme.of(context).colorScheme;
        if (r.syncState == SyncState.syncing) {
          return const Padding(
            padding: EdgeInsets.all(14),
            child: SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)),
          );
        }
        final err = r.syncState == SyncState.error;
        return IconButton(
          tooltip: err ? 'Sync failed: ${r.syncError}' : 'Sync now',
          icon: Badge(
            isLabelVisible: r.pendingUploads > 0,
            label: Text('${r.pendingUploads}'),
            child: Icon(err ? Icons.cloud_off_outlined : Icons.cloud_done_outlined, color: err ? cs.error : null),
          ),
          onPressed: () async {
            App.tap();
            await r.sync();
            if (!context.mounted) return;
            ScaffoldMessenger.of(context).showSnackBar(SnackBar(
              content: Text(r.syncState == SyncState.ok ? 'Synced ${r.logs.length} activities' : 'Sync failed: ${r.syncError}'),
            ));
          },
        );
      },
    );
  }
}

class EmptyState extends StatelessWidget {
  const EmptyState({super.key, required this.icon, required this.title, this.subtitle});
  final IconData icon;
  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 40, horizontal: 24),
      child: Column(
        children: [
          Icon(icon, size: 56, color: cs.outlineVariant),
          const SizedBox(height: 12),
          Text(title, style: tt.titleMedium, textAlign: TextAlign.center),
          if (subtitle != null) ...[
            const SizedBox(height: 4),
            Text(subtitle!, style: tt.bodyMedium?.copyWith(color: cs.onSurfaceVariant), textAlign: TextAlign.center),
          ],
        ],
      ),
    );
  }
}
