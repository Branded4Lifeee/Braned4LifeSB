/// The Bible over my city: the same walks, starting from a city near you. A
/// map opens only when asked.
library;

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../data/bible_repository.dart';
import '../i18n/i18n.dart';
import '../settings.dart';
import '../ui/cards.dart';
import '../ui/gallery.dart';
import 'moments.dart';
import 'say.dart';
import 'stage.dart';

final _winds = [
  msg('north'),
  msg('northeast'),
  msg('east'),
  msg('southeast'),
  msg('south'),
  msg('southwest'),
  msg('west'),
  msg('northwest'),
];

class CityPage extends StatefulWidget {
  const CityPage({
    super.key,
    required this.repository,
    required this.moments,
    required this.settings,
  });

  final BibleRepository repository;
  final Moments moments;
  final Settings settings;

  @override
  State<CityPage> createState() => _CityPageState();
}

class _CityPageState extends State<CityPage> {
  late final _cities = [...widget.moments.cities]
    ..sort((a, b) => a.name.compareTo(b.name));
  late var _city = _cities.firstWhere(
    (c) => c.name == widget.settings.city,
    orElse: () => _cities.firstWhere((c) => c.name == 'New York'),
  );

  String _far(double km) => sized(
    Menus.code == 'en'
        ? Amount('mile', km / 1.60934)
        : Amount('km', km),
  );

  Uri _map((double, double) at, double km) {
    final (la, lo) = (at.$1.toStringAsFixed(4), at.$2.toStringAsFixed(4));
    final zoom = km < 10
        ? 13
        : km < 60
        ? 11
        : km < 400
        ? 8
        : 6;
    return Uri.parse(
      'https://www.openstreetmap.org/?mlat=$la&mlon=$lo#map=$zoom/$la/$lo',
    );
  }

  Widget _walk(BuildContext context, Walk walk) {
    final places = widget.moments.places;
    final (km, bearing) = between(places[walk.from]!, places[walk.to]!);
    final end = land((_city.lat, _city.lon), km, bearing);
    final near = widget.moments.nearestCity(end, max(12, km * 0.25));
    final scheme = Theme.of(context).colorScheme;
    return SoftCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            walk.title,
            style: galleryTitle(
              context,
              21,
            ).copyWith(fontWeight: FontWeight.w400),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              ExcludeSemantics(
                child: CustomPaint(
                  size: const Size.square(96),
                  painter: _Compass(bearing, scheme.primary, scheme.onSurface),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('${walk.from} → ${walk.to}', style: quietOf(context)),
                    const SizedBox(height: 4),
                    Text(
                      fill(t('{distance} {way}'), {
                        'distance': _far(km),
                        'way': t(_winds[wind(bearing)]),
                      }),
                      style: TextStyle(
                        fontFamily: 'Spectral',
                        fontSize: 23,
                        height: 1.25,
                        color: scheme.primary,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Text(
            km > 30
                ? fill(t('About {n} days on foot, in a straight line.'), {
                    'n': max(2, (km / 32).round()),
                  })
                : t('Within a day on foot.'),
          ),
          if (near != null && near.name != _city.name)
            Text(
              fill(t('From here it would end near {city}.'), {
                'city': near.name,
              }),
              style: const TextStyle(fontWeight: FontWeight.w600),
            ),
          const SizedBox(height: 8),
          Text(walk.about, style: proseOf(context)),
          const SizedBox(height: 14),
          VerseWords(walk.ref, repository: widget.repository),
          TextButton.icon(
            style: TextButton.styleFrom(padding: EdgeInsets.zero),
            icon: const Icon(Icons.open_in_new, size: 18),
            label: Text(t('See on a map where it would end')),
            onPressed: () =>
                launchUrl(_map(end, km), mode: LaunchMode.externalApplication),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) => GalleryScaffold(
    title: t('The Bible over my city'),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 32),
      children: [
        DropdownMenu<City>(
          expandedInsets: EdgeInsets.zero,
          label: Text(t('Start from')),
          initialSelection: _city,
          requestFocusOnTap: false,
          menuHeight: 420,
          onSelected: (city) {
            if (city == null) return;
            widget.settings.city = city.name;
            setState(() => _city = city);
          },
          dropdownMenuEntries: [
            for (final city in _cities)
              DropdownMenuEntry(value: city, label: city.name),
          ],
        ),
        for (final walk in widget.moments.walks) ...[
          const SizedBox(height: 14),
          _walk(context, walk),
        ],
      ],
    ),
  );
}

/// A small compass with the way walked drawn on it.
class _Compass extends CustomPainter {
  const _Compass(this.bearing, this.gold, this.ink);

  final double bearing;
  final Color gold;
  final Color ink;

  @override
  void paint(Canvas canvas, Size size) {
    final centre = size.center(Offset.zero);
    final r = size.shortestSide / 2 - 4;
    final ring = Paint()
      ..style = PaintingStyle.stroke
      ..color = ink.withValues(alpha: 0.2);
    canvas
      ..drawCircle(centre, r, ring)
      ..drawCircle(centre, r / 2, ring)
      ..drawLine(
        centre - Offset(0, r),
        centre - Offset(0, r - 7),
        ring..color = ink.withValues(alpha: 0.6),
      );
    final angle = bearing * pi / 180;
    final end = centre + Offset(sin(angle), -cos(angle)) * (r - 6);
    canvas
      ..drawLine(
        centre,
        end,
        Paint()
          ..color = gold
          ..strokeWidth = 2.5
          ..strokeCap = StrokeCap.round,
      )
      ..drawCircle(end, 5, Paint()..color = gold)
      ..drawCircle(centre, 4, Paint()..color = ink);
  }

  @override
  bool shouldRepaint(_Compass old) =>
      old.bearing != bearing || old.gold != gold || old.ink != ink;
}
