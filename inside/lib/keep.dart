import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';

/// Where the reader is and how they like the page: nothing private.
class Keep extends ChangeNotifier {
  Keep(Directory folder) : _file = File('${folder.path}/place.json') {
    try {
      _all = jsonDecode(_file.readAsStringSync()) as Map<String, Object?>;
    } catch (_) {
      // Nothing kept yet.
    }
  }

  final File _file;
  var _all = <String, Object?>{};

  /// Such as "PSA 51".
  String get reading => _all['reading'] as String? ?? 'JHN 1';
  set reading(String at) => _set('reading', at);

  double get size => (_all['size'] as num? ?? 19).toDouble();
  set size(double size) => _set('size', size.clamp(15, 34));

  bool get kjv => _all['kjv'] == true;
  set kjv(bool on) => _set('kjv', on);

  /// The step a path is at, from 0, or null when it was never begun.
  int? step(String path) => _all['path-$path'] as int?;
  void setStep(String path, int at) {
    _all['last'] = path;
    _set('path-$path', at);
  }

  String? get lastPath => _all['last'] as String?;

  void _set(String name, Object value) {
    _all[name] = value;
    _file.writeAsStringSync(jsonEncode(_all));
    notifyListeners();
  }

  void erase() {
    _all = {};
    if (_file.existsSync()) _file.deleteSync();
    notifyListeners();
  }
}
