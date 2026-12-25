import 'dart:async';

import 'package:flutter/material.dart';

import 'look.dart';
import 'vault.dart';

const _days = 'JanFebMarAprMayJunJulAugSepOctNovDec';
String day(DateTime at) =>
    '${_days.substring(at.month * 3 - 3, at.month * 3)} ${at.day}, ${at.year}';

/// What is private is shown by [child] once the PIN is given.
class PinGate extends StatelessWidget {
  const PinGate({super.key, required this.child});

  final Widget Function(BuildContext context, Vault vault) child;

  @override
  Widget build(BuildContext context) {
    final vault = Inside.of(context).vault;
    return ListenableBuilder(
      listenable: vault,
      builder: (context, _) =>
          vault.open ? child(context, vault) : PinPad(vault: vault),
    );
  }
}

/// Asks for the PIN, or for a new one, twice.
class PinPad extends StatefulWidget {
  const PinPad({
    super.key,
    required this.vault,
    this.changing = false,
    this.onDone,
  });

  final Vault vault;
  final bool changing;
  final VoidCallback? onDone;

  @override
  State<PinPad> createState() => _PinPadState();
}

class _PinPadState extends State<PinPad> {
  var pin = '';
  String? first;
  String? told;
  var busy = false;

  late final bool fresh = widget.changing || !widget.vault.exists;

  void _tap(String digit) {
    if (busy || pin.length == 8) return;
    setState(() {
      pin += digit;
      told = null;
    });
  }

  Future<void> _done() async {
    final given = pin;
    if (given.length < 4) {
      setState(() => told = 'Use at least four numbers.');
      return;
    }
    if (fresh && first == null) {
      setState(() {
        first = given;
        pin = '';
      });
      return;
    }
    if (fresh && first != given) {
      setState(() {
        first = null;
        pin = '';
        told = 'Those were not the same. Choose again.';
      });
      return;
    }
    setState(() => busy = true);
    String? after;
    try {
      if (widget.changing) {
        await widget.vault.changePin(given);
      } else if (fresh) {
        await widget.vault.begin(given);
      } else {
        after = switch (await widget.vault.unlock(given)) {
          Opened.yes => null,
          Opened.wrong => 'That is not the PIN.',
          Opened.wait => 'Too many tries. Wait ${_wait(widget.vault.wait)}.',
        };
      }
    } catch (error) {
      debugPrint('Journal: $error');
      after = 'The journal could not be opened.';
    }
    if (!mounted) return;
    setState(() {
      busy = false;
      pin = '';
      told = after;
    });
    if (after == null) widget.onDone?.call();
  }

  static String _wait(Duration left) => left.inSeconds < 90
      ? '${left.inSeconds + 1} seconds'
      : '${(left.inSeconds / 60).ceil()} minutes';

  Future<void> _forgot() async {
    if (await sure(
      context,
      'Forgot the PIN?',
      'Nobody can open the journal without it, not even us. You can begin again, but everything written in it is erased for good.',
      'Erase and begin again',
    )) {
      await widget.vault.erase();
      // The page is asked for a first PIN, which this state is not for.
      if (mounted) Navigator.of(context).popUntil((page) => page.isFirst);
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget key(Widget child, VoidCallback? onTap, {String? label}) => Padding(
      padding: const EdgeInsets.all(6),
      child: SizedBox.square(
        dimension: 68,
        child: Material(
          color: raised,
          shape: const CircleBorder(),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Center(
              child: Semantics(label: label, child: child),
            ),
          ),
        ),
      ),
    );
    Widget digit(String d) =>
        key(Text(d, style: title(28)), busy ? null : () => _tap(d));
    return Center(
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          children: [
            Text(
              fresh
                  ? first == null
                        ? 'Choose a PIN'
                        : 'The same PIN again'
                  : 'Your PIN',
              style: title(32),
            ),
            const SizedBox(height: 8),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 420),
              child: Text(
                fresh
                    ? 'Four to eight numbers. It keeps other people out of your journal. If you forget it, what you wrote can’t be brought back.'
                    : 'Your journal and your answers are behind it.',
                style: quiet,
                textAlign: TextAlign.center,
              ),
            ),
            const SizedBox(height: 18),
            Semantics(
              label: '${pin.length} numbers given',
              child: SizedBox(
                height: 20,
                child: busy
                    ? const SizedBox(
                        width: 160,
                        child: Center(child: LinearProgressIndicator()),
                      )
                    : Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          for (var i = 0; i < 8; i++)
                            Container(
                              width: 12,
                              height: 12,
                              margin: const EdgeInsets.all(4),
                              decoration: BoxDecoration(
                                shape: BoxShape.circle,
                                color: i < pin.length ? gold : line,
                              ),
                            ),
                        ],
                      ),
              ),
            ),
            SizedBox(
              height: 44,
              child: Center(
                child: Semantics(
                  liveRegion: true,
                  child: Text(told ?? '', style: const TextStyle(color: ember)),
                ),
              ),
            ),
            for (final row in const ['123', '456', '789'])
              Row(
                mainAxisSize: MainAxisSize.min,
                children: [for (final d in row.split('')) digit(d)],
              ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                key(
                  const Icon(Icons.backspace_outlined),
                  busy || pin.isEmpty
                      ? null
                      : () => setState(
                          () => pin = pin.substring(0, pin.length - 1),
                        ),
                  label: 'Take one back',
                ),
                digit('0'),
                key(
                  const Icon(Icons.check, color: gold),
                  busy ? null : _done,
                  label: 'Done',
                ),
              ],
            ),
            if (!fresh)
              TextButton(
                onPressed: busy ? null : _forgot,
                child: const Text('I forgot it'),
              ),
          ],
        ),
      ),
    );
  }
}

/// A field for what a step asks. Closed until the PIN is given.
class Answer extends StatelessWidget {
  const Answer({super.key, required this.id});

  final String id;

  @override
  Widget build(BuildContext context) {
    final vault = Inside.of(context).vault;
    return ListenableBuilder(
      listenable: vault,
      builder: (context, _) => vault.open
          ? Kept(
              key: ValueKey(id),
              text: vault.answers[id] ?? '',
              hint: 'Write here. Only your PIN opens it.',
              onKeep: (text) => vault.answer(id, text),
            )
          : OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (page) => Scaffold(
                    appBar: AppBar(),
                    body: PinPad(
                      vault: vault,
                      onDone: () => Navigator.of(page).pop(),
                    ),
                  ),
                ),
              ),
              icon: const Icon(Icons.lock_outline),
              label: const Text('Write about it'),
            ),
    );
  }
}

/// A field that keeps itself a moment after the last letter.
class Kept extends StatefulWidget {
  const Kept({
    super.key,
    required this.text,
    required this.hint,
    required this.onKeep,
    this.focus = false,
    this.lines = 4,
  });

  final String text;
  final String hint;
  final ValueChanged<String> onKeep;
  final bool focus;
  final int lines;

  @override
  State<Kept> createState() => _KeptState();
}

class _KeptState extends State<Kept> with WidgetsBindingObserver {
  late final words = TextEditingController(text: widget.text);
  Timer? _soon;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  void _keep() {
    if (_soon == null) return;
    _soon!.cancel();
    _soon = null;
    widget.onKeep(words.text);
  }

  // Before the app locks itself, which it does once it is hidden.
  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.inactive) _keep();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    final left = _soon;
    if (left != null) {
      left.cancel();
      final text = words.text;
      // Not while the page is being taken down.
      scheduleMicrotask(() => widget.onKeep(text));
    }
    words.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
    controller: words,
    autofocus: widget.focus,
    minLines: widget.lines,
    maxLines: null,
    // The keyboard learns nothing from what is written here.
    enableSuggestions: false,
    enableIMEPersonalizedLearning: false,
    textCapitalization: TextCapitalization.sentences,
    style: const TextStyle(fontSize: 18, height: 1.5),
    decoration: InputDecoration(hintText: widget.hint),
    onChanged: (_) {
      _soon?.cancel();
      _soon = Timer(const Duration(milliseconds: 700), _keep);
    },
  );
}

class JournalPage extends StatelessWidget {
  const JournalPage({super.key});

  void _write(BuildContext context, Vault vault, [Entry? entry]) =>
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => EntryPage(vault: vault, entry: entry),
        ),
      );

  @override
  Widget build(BuildContext context) => SafeArea(
    child: PinGate(
      child: (context, vault) => ListView(
        padding: const EdgeInsets.only(top: 28, bottom: 24),
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 8, 6),
            child: Row(
              children: [
                Expanded(child: Text('Prayer journal', style: title(36))),
                IconButton(
                  tooltip: 'Lock',
                  icon: const Icon(Icons.lock_open, color: gold),
                  onPressed: vault.lock,
                ),
              ],
            ),
          ),
          const Padding(
            padding: EdgeInsets.fromLTRB(20, 0, 20, 16),
            child: Text(
              'It locks when you leave the app. If this is not your own tablet, the people who run it may still have a right to look, so don’t write what could be used against you or anyone else.',
              style: quiet,
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            child: FilledButton.icon(
              onPressed: () => _write(context, vault),
              icon: const Icon(Icons.edit),
              label: const Text('Write a prayer'),
            ),
          ),
          for (final entry in vault.entries.reversed)
            Slab(
              name: entry.text
                  .trim()
                  .split('\n')
                  .first
                  .characters
                  .take(80)
                  .toString(),
              under: entry.answered == null
                  ? day(entry.at)
                  : '${day(entry.at)}, answered ${day(entry.answered!)}',
              trailing: entry.answered == null
                  ? null
                  : const Icon(Icons.check_circle, color: gold),
              onTap: () => _write(context, vault, entry),
            ),
          const SizedBox(height: 16),
          Center(
            child: TextButton(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (page) => Scaffold(
                    appBar: AppBar(),
                    body: PinPad(
                      vault: vault,
                      changing: true,
                      onDone: () => Navigator.of(page).pop(),
                    ),
                  ),
                ),
              ),
              child: const Text('Change the PIN'),
            ),
          ),
        ],
      ),
    ),
  );
}

class EntryPage extends StatefulWidget {
  const EntryPage({super.key, required this.vault, this.entry});

  final Vault vault;
  final Entry? entry;

  @override
  State<EntryPage> createState() => _EntryPageState();
}

class _EntryPageState extends State<EntryPage> {
  late Entry? entry = widget.entry;

  @override
  void initState() {
    super.initState();
    widget.vault.addListener(_locked);
  }

  /// The page goes once its words are behind the PIN again.
  void _locked() {
    if (!widget.vault.open && mounted) Navigator.of(context).pop();
  }

  @override
  void dispose() {
    widget.vault.removeListener(_locked);
    super.dispose();
  }

  void _keep(String text) {
    final vault = widget.vault;
    if (!vault.open) return;
    if (entry == null) {
      if (text.trim().isEmpty) return;
      vault.entries.add(entry = Entry(text, DateTime.now()));
    } else {
      entry!.text = text;
    }
    vault.save();
    if (mounted) setState(() {});
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(day(entry?.at ?? DateTime.now())),
      actions: [
        if (entry != null)
          IconButton(
            tooltip: 'Remove',
            icon: const Icon(Icons.delete_outline),
            onPressed: () async {
              if (!await sure(
                context,
                'Remove this?',
                'It can’t be brought back.',
                'Remove',
              ))
                return;
              widget.vault.entries.remove(entry);
              await widget.vault.save();
              if (context.mounted) Navigator.of(context).pop();
            },
          ),
      ],
    ),
    body: ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Kept(
          text: entry?.text ?? '',
          hint: 'Say it the way you would say it to Him.',
          focus: widget.entry == null,
          lines: 10,
          onKeep: _keep,
        ),
        if (entry case final entry?)
          CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            title: const Text('God answered this'),
            value: entry.answered != null,
            onChanged: (on) {
              setState(() => entry.answered = on! ? DateTime.now() : null);
              widget.vault.save();
            },
          ),
      ],
    ),
  );
}
