/// The verse alarm: birdsong, then a morning verse in the chosen voice. The
/// phone rings by itself (VerseAlarm.kt); this page chooses when, and hands
/// over the verses with their place in recordings kept on the phone.
library;

import 'dart:convert';

import 'package:flutter/material.dart';

import '../data/bible_repository.dart';
import '../device/device.dart';
import '../i18n/i18n.dart';
import '../moments/stage.dart';
import '../settings.dart';
import '../voice/voices.dart';
import 'listen_pages.dart';
import 'listening.dart';

class AlarmPage extends StatefulWidget {
  const AlarmPage(this.content, this.repository, this.settings, {super.key});

  final Listening content;
  final BibleRepository repository;
  final Settings settings;

  @override
  State<AlarmPage> createState() => _AlarmPageState();
}

class _AlarmPageState extends State<AlarmPage> {
  /// How many mornings are recorded ahead; after them they come round again.
  static const _mornings = 14;
  static const _letters = {
    1: 'M',
    2: 'T',
    3: 'W',
    4: 'T',
    5: 'F',
    6: 'S',
    7: 'S',
  };

  late var _alarm = widget.settings.verseAlarm;
  var _busy = false;
  var _exact = true;

  /// The verses, with where each is in a recording if the chosen voice has
  /// one that can be fetched.
  Future<List<Map<String, Object>>> _entries() async {
    final voice = Voice.byId(widget.settings.voice);
    final store = MomentHooks.player?.store;
    final out = <Map<String, Object>>[];
    for (final part in widget.content.morning.take(_mornings)) {
      final verses = widget.repository.chapter(part.passage);
      final from = part.from ?? 0, to = part.to ?? from;
      final book = widget.repository.book(part.passage.book);
      final entry = <String, Object>{
        'text': [
          for (final verse in verses.getRange(from, to + 1)) verse.english,
        ].join(' '),
        'ref':
            '${part.code == 'PSA' ? t('Psalm') : book.name} '
            '${part.passage.chapter}:${verses[from].label}'
            '${to > from ? '-${verses[to].label}' : ''}',
      };
      if (store != null && voice.kind != VoiceKind.phone) {
        try {
          final sound = await store.chapter(
            voice.forBook(part.code),
            part.code,
            part.passage.chapter,
          );
          final first = sound.timings?.of(from), last = sound.timings?.of(to);
          if (first != null && last != null) {
            entry.addAll({
              'path': sound.sound.path,
              'start': first.start,
              'end': last.end,
            });
          }
        } on Object catch (error) {
          // The phone's own voice says this one.
          debugPrint('Not recorded for the alarm: $error');
        }
      }
      out.add(entry);
    }
    return out;
  }

  Future<void> _save(int minutes, Set<int> days) async {
    final device = DeviceScope.of(context);
    if (_busy) return;
    if (days.isEmpty) return _off();
    setState(() {
      _busy = true;
      _alarm = (minutes: minutes, days: days);
    });
    try {
      if (device != null) {
        await device.allowNotifications();
        final plan = jsonEncode({
          'minutes': minutes,
          'days': (days.toList()..sort()),
          'entries': await _entries(),
          'title': t('Verse alarm'),
          'stop': t('Stop'),
          'snooze': t('Snooze'),
        });
        _exact = await device.setAlarm(plan);
      }
      widget.settings.verseAlarm = (minutes: minutes, days: days);
    } on Object catch (error) {
      debugPrint('Alarm not set: $error');
      _alarm = widget.settings.verseAlarm;
    }
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _off() async {
    final device = DeviceScope.of(context);
    widget.settings.verseAlarm = null;
    setState(() => _alarm = null);
    try {
      await device?.setAlarm(null);
    } on Object catch (error) {
      debugPrint('Alarm not taken off: $error');
    }
  }

  Future<void> _pick() async {
    final minutes = _alarm?.minutes ?? 6 * 60 + 30;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay(hour: minutes ~/ 60, minute: minutes % 60),
    );
    if (time == null || !mounted) return;
    await _save(
      time.hour * 60 + time.minute,
      _alarm?.days ?? const {1, 2, 3, 4, 5, 6, 7},
    );
  }

  @override
  Widget build(BuildContext context) {
    final device = DeviceScope.of(context);
    final alarm = _alarm;
    final words = MaterialLocalizations.of(context);
    return ListenRoom(
      title: t('Verse alarm'),
      children: [
        Text(
          t('Birdsong first, then a morning verse read to you.'),
          style: proseOf(context),
        ),
        const SizedBox(height: 20),
        if (alarm != null) ...[
          Text(
            words.formatTimeOfDay(
              TimeOfDay(hour: alarm.minutes ~/ 60, minute: alarm.minutes % 60),
              alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(
                context,
              ),
            ),
            style: Theme.of(context).textTheme.displayLarge?.copyWith(
              fontFamily: 'Spectral',
              color: Theme.of(context).colorScheme.primary,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final day in _letters.keys)
                FilterChip(
                  showCheckmark: false,
                  // Named from Sunday, 0, in the menus' language.
                  label: Text(
                    Menus.code == 'en'
                        ? _letters[day]!
                        : words.narrowWeekdays[day % 7],
                  ),
                  selected: alarm.days.contains(day),
                  onSelected: _busy
                      ? null
                      : (on) => _save(alarm.minutes, {
                          ...alarm.days.where((each) => each != day),
                          if (on) day,
                        }),
                ),
            ],
          ),
          const SizedBox(height: 20),
        ],
        FilledButton(
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(56)),
          onPressed: _busy ? null : _pick,
          child: Text(
            _busy
                ? t('Getting the verses ready…')
                : alarm == null
                ? t('Set the alarm')
                : t('Change the time'),
          ),
        ),
        if (alarm != null && !_busy) ...[
          const SizedBox(height: 12),
          OutlinedButton(
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(52),
            ),
            onPressed: device == null
                ? null
                : () {
                    MomentHooks.quiet?.call();
                    device.ringAlarm().ignore();
                  },
            child: Text(t('Hear it now')),
          ),
          const SizedBox(height: 12),
          TextButton(onPressed: _off, child: Text(t('Turn the alarm off'))),
        ],
        if (!_exact) ...[
          const SizedBox(height: 12),
          Text(
            t(
              'The phone will not ring exactly on time until alarms are allowed for this app in its settings.',
            ),
            style: proseOf(context),
          ),
          TextButton(
            onPressed: () => device?.openAlarmSettings().ignore(),
            child: Text(t('Open settings')),
          ),
        ],
        const SizedBox(height: 16),
        Text(
          t(
            'It rings with the volume of your phone’s alarms, and stops by itself after ten minutes.',
          ),
          style: quietOf(context),
        ),
      ],
    );
  }
}
