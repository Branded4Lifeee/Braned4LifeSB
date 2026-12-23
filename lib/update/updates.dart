import 'dart:async';
import 'dart:convert';
import 'dart:ffi' show Abi;
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'changelog.dart';
import 'update_install.dart';

const releasesAddress =
    'https://github.com/Branded4Lifeee/Braned4LifeSB/releases';

/// Published beside every release; the address always leads to the latest.
final updateAddress = Uri.parse('$releasesAddress/latest/download/update.json');

/// The kind of phone this copy of the app runs as, by Android's name for it, or
/// null where only the universal APK will do.
String? get phoneKind {
  final abi = Abi.current();
  if (abi == Abi.androidArm64) return 'arm64-v8a';
  if (abi == Abi.androidArm) return 'armeabi-v7a';
  return null;
}

/// A published version newer than the one installed.
class Update {
  const Update({
    required this.version,
    required this.build,
    required this.download,
    required this.size,
    required this.sha256,
    required this.releases,
  });

  final String version;
  final int build;
  final Uri download;

  /// Size in bytes and checksum of the APK.
  final int size;
  final String sha256;

  /// The whole changelog, newest first.
  final List<Release> releases;

  /// Reads update.json, choosing the smaller APK made for [kind] of phone when
  /// there is one and the universal APK otherwise. Throws if it is not what a
  /// release publishes.
  factory Update.read(String text, {String? kind}) {
    final data = jsonDecode(text) as Map<String, dynamic>;
    final kinds = data['kinds'] as Map<String, dynamic>?;
    final file = kinds?[kind] as Map<String, dynamic>? ?? data;
    final download = Uri.parse(file['apk'] as String);
    // Only ever send the reader to this project's own releases.
    if (!download.toString().startsWith('$releasesAddress/download/')) {
      throw const FormatException('Unexpected download address');
    }
    final size = file['size'] as int;
    final sha256 = file['sha256'] as String;
    if (size <= 0 || !RegExp(r'^[0-9a-f]{64}$').hasMatch(sha256)) {
      throw const FormatException('Unexpected size or checksum');
    }
    return Update(
      version: data['version'] as String,
      build: data['build'] as int,
      download: download,
      size: size,
      sha256: sha256,
      releases: parseChangelog(data['changelog'] as String),
    );
  }
}

enum Checked { newer, current, failed }

/// Looks for a newer version. This is the only thing the app does online by
/// itself, and the app never waits for it or depends on it.
class Updates extends ChangeNotifier {
  Updates(
    this._store, {
    required this.installed,
    required this.installedBuild,
    Future<String> Function(Uri)? fetch,
    DateTime Function()? now,
    Uri? address,
    String? kind,
    this.installer,
  }) : _kind = kind ?? phoneKind,
       _address = address ?? updateAddress,
       _fetch = fetch ?? _get,
       _now = now ?? DateTime.now {
    // What was found last time is still known without a connection.
    final saved = _store.getString(_manifest);
    if (saved != null) {
      try {
        _keepIfNewer(Update.read(saved, kind: _kind));
      } catch (_) {
        _store.remove(_manifest);
      }
    }
    installer?.restore(_latest);
  }

  static const _manifest = 'updates.manifest';
  static const _automatic = 'updates.automatic';
  static const _checked = 'updates.checked';
  static const _skipped = 'updates.skipped';
  static const _announced = 'updates.announced';
  static const _between = Duration(minutes: 30);

  final SharedPreferences _store;

  /// Downloads and installs; null where updates can only be announced.
  final UpdateInstall? installer;
  final String installed;
  final int installedBuild;
  final Future<String> Function(Uri) _fetch;
  final Uri _address;
  final String? _kind;
  final DateTime Function() _now;

  Update? _latest;
  Future<Checked>? _running;

  /// The newer version known about, or null.
  Update? get latest => _latest;

  /// [latest], unless the reader chose to skip it.
  Update? get offered =>
      _latest?.build == _store.getInt(_skipped) ? null : _latest;

  bool get automatic => _store.getBool(_automatic) ?? true;

  set automatic(bool value) {
    _store.setBool(_automatic, value);
    notifyListeners();
  }

  /// The version to announce with a message: once each time the app is
  /// opened, until it is installed or skipped.
  Update? announce() {
    final update = offered;
    if (update == null || _announcedNow == update.build) return null;
    seen(update);
    return update;
  }

  int? _announcedNow;

  /// The reader has had the message for this version, this time round.
  void seen(Update update) {
    _announcedNow = update.build;
    _store.setInt(_announced, update.build);
  }

  void skip() {
    final build = _latest?.build;
    if (build == null) return;
    _store.setInt(_skipped, build);
    notifyListeners();
  }

  /// Looks each time the app is opened (unless turned off), and on coming
  /// back to it at most every half hour; silent when there is no internet.
  Future<void> checkQuietly({bool opening = false}) async {
    if (!automatic) return;
    final last = _store.getInt(_checked);
    if (!opening &&
        last != null &&
        _now().difference(DateTime.fromMillisecondsSinceEpoch(last)).abs() <
            _between) {
      return;
    }
    await check();
  }

  Future<Checked> check() =>
      _running ??= _check().whenComplete(() => _running = null);

  Future<Checked> _check() async {
    try {
      final text = await _fetch(_address).timeout(const Duration(seconds: 20));
      final update = Update.read(text, kind: _kind);
      await _store.setString(_manifest, text);
      await _store.setInt(_checked, _now().millisecondsSinceEpoch);
      _keepIfNewer(update);
      notifyListeners();
      return _latest == null ? Checked.current : Checked.newer;
    } catch (_) {
      // Offline, blocked or nothing published: try again another time.
      return Checked.failed;
    }
  }

  void _keepIfNewer(Update update) =>
      _latest = update.build > installedBuild ? update : null;

  static Future<String> _get(Uri address) async {
    final client = HttpClient()
      ..connectionTimeout = const Duration(seconds: 10);
    try {
      final response = await (await client.getUrl(address)).close();
      if (response.statusCode != HttpStatus.ok) {
        throw HttpException('Status ${response.statusCode}', uri: address);
      }
      final bytes = <int>[];
      await for (final chunk in response) {
        bytes.addAll(chunk);
        if (bytes.length > 512 * 1024) {
          throw HttpException('Too large', uri: address);
        }
      }
      return utf8.decode(bytes);
    } finally {
      client.close(force: true);
    }
  }
}
