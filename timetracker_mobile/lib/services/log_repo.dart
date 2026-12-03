import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/log_entry.dart';
import 'api.dart';
import 'settings.dart';
import 'summary.dart';

enum SyncState { idle, syncing, ok, error, offline }

/// Account + activity log storage with an offline upload queue.
class LogRepo extends ChangeNotifier {
  LogRepo(this._prefs, this._settings) {
    _load();
  }

  final SharedPreferences _prefs;
  final Settings _settings;

  static const _logsKey = 'logs_v1';

  String? uid;
  String? token;
  String? email;
  String? name;
  bool offlineMode = false;

  List<LogEntry> _logs = [];
  SyncState syncState = SyncState.idle;
  String? syncError;
  DateTime? lastSync;

  bool get isSignedIn => uid != null || offlineMode;
  bool get canSync => uid != null && _settings.normalizedServerUrl.isNotEmpty;
  int get pendingUploads => _logs.where((e) => e.isPendingUpload).length;

  /// All logs, newest first.
  List<LogEntry> get logs => _logs;

  Map<DateTime, DaySummary>? _summaries;

  /// Per-day summaries, cached until the logs change.
  Map<DateTime, DaySummary> get summaries => _summaries ??= DaySummary.all(_logs);

  @override
  void notifyListeners() {
    _summaries = null;
    super.notifyListeners();
  }

  void _load() {
    uid = _prefs.getString('uid');
    token = _prefs.getString('token');
    email = _prefs.getString('email');
    name = _prefs.getString('name');
    offlineMode = _prefs.getBool('offline') ?? false;
    final ls = _prefs.getString('lastSync');
    lastSync = ls == null ? null : DateTime.tryParse(ls);
    final raw = _prefs.getString(_logsKey);
    if (raw != null) {
      try {
        _logs = (jsonDecode(raw) as List)
            .map((e) => LogEntry.fromJson(e as Map<String, dynamic>))
            .toList();
        _sort();
      } catch (_) {
        _logs = [];
      }
    }
  }

  void _sort() => _logs.sort((a, b) => b.timestamp.compareTo(a.timestamp));

  Future<void> _save() =>
      _prefs.setString(_logsKey, jsonEncode(_logs.map((e) => e.toJson()).toList()));

  Api get _api => Api(_settings.normalizedServerUrl);

  // ---------------------------------------------------------------- account

  Future<void> signIn(AuthResult r) async {
    uid = r.uid;
    token = r.token;
    email = r.email;
    name = r.name.isEmpty ? null : r.name;
    offlineMode = false;
    await _prefs.setString('uid', r.uid);
    await _prefs.setString('token', r.token);
    await _prefs.setString('email', r.email);
    if (name != null) await _prefs.setString('name', name!);
    await _prefs.setBool('offline', false);
    notifyListeners();
    sync();
  }

  Future<void> useOffline() async {
    offlineMode = true;
    await _prefs.setBool('offline', true);
    notifyListeners();
  }

  Future<void> signOut({bool keepLocalData = true}) async {
    uid = token = email = name = null;
    offlineMode = false;
    for (final k in ['uid', 'token', 'email', 'name', 'offline', 'lastSync']) {
      await _prefs.remove(k);
    }
    if (!keepLocalData) {
      _logs = [];
      await _save();
    } else {
      // Remote copies belong to the account; keep only what was recorded here.
      _logs = _logs.where((e) => e.source == 'mobile').toList();
      await _save();
    }
    notifyListeners();
  }

  // ------------------------------------------------------------------- logs

  Future<LogEntry> add(String event, [String details = '', DateTime? at]) async {
    final e = LogEntry(
      id: LogEntry.newId(),
      eventName: event,
      details: details,
      timestamp: at ?? DateTime.now(),
    );
    _logs.insert(0, e);
    _sort();
    await _save();
    notifyListeners();
    if (canSync) _pushPending();
    return e;
  }

  Future<void> remove(LogEntry e) async {
    _logs.removeWhere((x) => x.id == e.id);
    await _save();
    notifyListeners();
  }

  List<LogEntry> forDay(DateTime day) => _logs
      .where((e) =>
          e.timestamp.year == day.year &&
          e.timestamp.month == day.month &&
          e.timestamp.day == day.day)
      .toList();

  Future<void> clearAll() async {
    _logs = [];
    await _save();
    notifyListeners();
  }

  // ------------------------------------------------------------------- sync

  bool _pushing = false;

  Future<void> _pushPending() async {
    if (_pushing || !canSync) return;
    _pushing = true;
    try {
      for (final e in _logs.where((e) => e.isPendingUpload).toList()) {
        final sid = await _api.postLog(uid!, token, e);
        final i = _logs.indexWhere((x) => x.id == e.id);
        if (i >= 0) _logs[i] = e.copyWith(serverId: sid.isEmpty ? 'unknown' : sid);
      }
      await _save();
      notifyListeners();
    } catch (_) {
      // Stays queued; next sync retries.
    } finally {
      _pushing = false;
    }
  }

  /// Upload queued entries, then pull the full history from the server.
  Future<void> sync() async {
    if (!canSync) {
      syncState = SyncState.offline;
      notifyListeners();
      return;
    }
    if (syncState == SyncState.syncing) return;
    syncState = SyncState.syncing;
    syncError = null;
    notifyListeners();
    try {
      await _pushPending();
      final remote = await _api.fetchLogs(uid!, token);
      final mine = _logs.where((e) => e.source == 'mobile').toList();
      final uploadedIds = mine.map((e) => e.serverId).whereType<String>().toSet();
      _logs = [
        ...mine,
        ...remote.where((r) => !uploadedIds.contains(r.serverId)),
      ];
      _sort();
      await _save();
      lastSync = DateTime.now();
      await _prefs.setString('lastSync', lastSync!.toIso8601String());
      syncState = SyncState.ok;
    } on ApiException catch (e) {
      syncState = SyncState.error;
      syncError = e.message;
    } catch (e) {
      syncState = SyncState.error;
      syncError = e.toString();
    }
    notifyListeners();
  }
}
