import 'dart:math';

/// One activity event, either recorded on this phone or pulled from the
/// server (desktop app / Mewurk sync).
class LogEntry {
  final String id;
  final String eventName;
  final String details;
  final DateTime timestamp;

  /// Where the entry came from: 'mobile' (recorded here) or 'remote'.
  final String source;

  /// Server id once a mobile entry has been uploaded; null while queued.
  final String? serverId;

  const LogEntry({
    required this.id,
    required this.eventName,
    required this.details,
    required this.timestamp,
    this.source = 'mobile',
    this.serverId,
  });

  bool get isPendingUpload => source == 'mobile' && serverId == null;

  static String newId() {
    final r = Random();
    return '${DateTime.now().microsecondsSinceEpoch}-${r.nextInt(1 << 32)}';
  }

  LogEntry copyWith({String? serverId}) => LogEntry(
        id: id,
        eventName: eventName,
        details: details,
        timestamp: timestamp,
        source: source,
        serverId: serverId ?? this.serverId,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'event_name': eventName,
        'details': details,
        'timestamp': timestamp.toIso8601String(),
        'source': source,
        'serverId': serverId,
      };

  factory LogEntry.fromJson(Map<String, dynamic> j) => LogEntry(
        id: j['id'] as String,
        eventName: (j['event_name'] ?? 'UNKNOWN') as String,
        details: (j['details'] ?? '') as String,
        timestamp: DateTime.parse(j['timestamp'] as String).toLocal(),
        source: (j['source'] ?? 'mobile') as String,
        serverId: j['serverId'] as String?,
      );

  /// Shape returned by the backend's GET /logs/:uid.
  factory LogEntry.fromServer(Map<String, dynamic> j) => LogEntry(
        id: 'srv-${j['_id']}',
        eventName: (j['event_name'] ?? 'UNKNOWN').toString(),
        details: (j['details'] ?? '').toString(),
        timestamp: DateTime.parse(j['timestamp'].toString()).toLocal(),
        source: 'remote',
        serverId: j['_id']?.toString(),
      );

  String get prettyName {
    final n = eventName.replaceAll('_', ' ').toLowerCase();
    return n.isEmpty ? n : n[0].toUpperCase() + n.substring(1);
  }
}

class TaskItem {
  final String id;
  String title;
  bool done;
  final DateTime createdAt;
  DateTime? doneAt;

  TaskItem({
    required this.id,
    required this.title,
    this.done = false,
    required this.createdAt,
    this.doneAt,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'done': done,
        'createdAt': createdAt.toIso8601String(),
        'doneAt': doneAt?.toIso8601String(),
      };

  factory TaskItem.fromJson(Map<String, dynamic> j) => TaskItem(
        id: j['id'] as String,
        title: j['title'] as String,
        done: j['done'] as bool? ?? false,
        createdAt: DateTime.parse(j['createdAt'] as String),
        doneAt: j['doneAt'] == null ? null : DateTime.parse(j['doneAt'] as String),
      );
}
