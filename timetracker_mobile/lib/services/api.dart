import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import '../models/log_entry.dart';

class ApiException implements Exception {
  final String message;
  ApiException(this.message);
  @override
  String toString() => message;
}

class AuthResult {
  final String token;
  final String uid;
  final String email;
  final String name;
  AuthResult(this.token, this.uid, this.email, this.name);
}

/// Thin client for the Node.js backend in /backend.
class Api {
  Api(this.baseUrl);
  final String baseUrl;

  static const _timeout = Duration(seconds: 12);

  Uri _u(String path) {
    if (baseUrl.isEmpty) throw ApiException('No server configured');
    return Uri.parse('$baseUrl$path');
  }

  Future<AuthResult> login(String email, String password) =>
      _auth('/auth/login', {'email': email, 'password': password});

  Future<AuthResult> signup(String email, String password, String first, String last) =>
      _auth('/auth/signup', {
        'email': email,
        'password': password,
        'firstName': first,
        'lastName': last,
      });

  Future<AuthResult> _auth(String path, Map<String, String> body) async {
    final res = await _send(() => http.post(
          _u(path),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode(body),
        ));
    final data = _decode(res);
    if (res.statusCode != 200) {
      throw ApiException((data is Map ? data['error'] : null)?.toString() ?? 'Request failed (${res.statusCode})');
    }
    final name = [data['firstName'], data['lastName']]
        .where((e) => e != null && e.toString().trim().isNotEmpty)
        .join(' ');
    return AuthResult(
      data['token'].toString(),
      data['uid'].toString(),
      (data['email'] ?? body['email']).toString(),
      name,
    );
  }

  Future<List<LogEntry>> fetchLogs(String uid, String? token) async {
    final res = await _send(() => http.get(_u('/logs/$uid'), headers: _headers(token)));
    if (res.statusCode != 200) throw ApiException('Could not load logs (${res.statusCode})');
    final data = _decode(res);
    if (data is! List) throw ApiException('Unexpected server response');
    return data
        .whereType<Map<String, dynamic>>()
        .where((j) => j['timestamp'] != null)
        .map(LogEntry.fromServer)
        .toList();
  }

  /// Uploads one log and returns the server id.
  Future<String> postLog(String uid, String? token, LogEntry e) async {
    final res = await _send(() => http.post(
          _u('/logs'),
          headers: {'Content-Type': 'application/json', ..._headers(token)},
          body: jsonEncode({
            'uid': uid,
            'event_name': e.eventName,
            'details': e.details,
            'timestamp': e.timestamp.toUtc().toIso8601String(),
            'source': 'mobile',
          }),
        ));
    if (res.statusCode != 200) throw ApiException('Upload failed (${res.statusCode})');
    final data = _decode(res);
    return (data is Map ? data['_id'] : null)?.toString() ?? '';
  }

  Map<String, String> _headers(String? token) =>
      token == null ? {} : {'Authorization': 'Bearer $token'};

  Future<http.Response> _send(Future<http.Response> Function() f) async {
    try {
      return await f().timeout(_timeout);
    } on TimeoutException {
      throw ApiException('Server did not respond');
    } on ApiException {
      rethrow;
    } catch (_) {
      throw ApiException('Cannot reach server. Check the server address and your connection.');
    }
  }

  dynamic _decode(http.Response r) {
    try {
      return jsonDecode(r.body);
    } catch (_) {
      return null;
    }
  }
}
