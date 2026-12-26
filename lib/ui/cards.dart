import 'package:flutter/material.dart';

import 'film.dart';
import 'gallery.dart';

/// The website's card (web/src/lib/Today.svelte `.card`, `.next`): a raised
/// rounded box with a fine rim, a shadow that falls down and away from a
/// light above, and a small press.
class SoftCard extends StatefulWidget {
  const SoftCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(16),
    this.radius = 20,
    this.lit = false,
  });

  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double radius;

  /// A warmer rim and a glow from above, for the card that matters most.
  final bool lit;

  @override
  State<SoftCard> createState() => _SoftCardState();
}

class _SoftCardState extends State<SoftCard> {
  var _down = false;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final radius = BorderRadius.circular(widget.radius);
    final still = MediaQuery.disableAnimationsOf(context);
    return AnimatedScale(
      scale: _down ? 0.98 : 1,
      duration: still ? Duration.zero : const Duration(milliseconds: 160),
      curve: const Cubic(0.22, 1, 0.36, 1),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          color: widget.lit ? null : scheme.surfaceContainerLow,
          gradient: widget.lit
              ? RadialGradient(
                  center: const Alignment(0, -1.3),
                  radius: 1.4,
                  colors: [
                    Color.alphaBlend(
                      scheme.primary.withValues(alpha: 0.12),
                      scheme.surfaceContainerLow,
                    ),
                    scheme.surfaceContainerLow,
                  ],
                )
              : null,
          border: Border.all(
            color: widget.lit
                ? scheme.primary.withValues(alpha: 0.35)
                : scheme.outlineVariant.withValues(alpha: 0.8),
          ),
          // One soft shadow: each blurred shadow is drawn again on every
          // frame while anything on screen moves.
          boxShadow: const [
            BoxShadow(
              color: Color(0x40000000),
              blurRadius: 6,
              spreadRadius: -1,
              offset: Offset(0, 2),
            ),
          ],
        ),
        // The ink keeps to the corners by itself, so the card needs no clip
        // layer, which is costly on every frame.
        child: Material(
          type: MaterialType.transparency,
          child: InkWell(
            borderRadius: radius,
            onTap: widget.onTap,
            onHighlightChanged: widget.onTap == null
                ? null
                : (down) => setState(() => _down = down),
            child: Padding(padding: widget.padding, child: widget.child),
          ),
        ),
      ),
    );
  }
}

/// A card with a small gold label, a serif name and a line under it, as the
/// website's "For today" boxes. Used for every menu of places to go.
class CardTile extends StatelessWidget {
  const CardTile({
    super.key,
    required this.title,
    this.label,
    this.under,
    this.icon,
    this.onTap,
    this.minHeight = 0,
  });

  final String title;
  final String? label;
  final String? under;
  final IconData? icon;
  final VoidCallback? onTap;
  final double minHeight;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return SoftCard(
      onTap: onTap,
      child: ConstrainedBox(
        constraints: BoxConstraints(minHeight: minHeight),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, color: scheme.primary, size: 24),
              const SizedBox(height: 10),
            ],
            if (label != null) ...[
              Text(
                label!,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w600,
                  color: scheme.primary,
                ),
              ),
              const SizedBox(height: 6),
            ],
            Text(
              title,
              style: galleryTitle(
                context,
                19,
              ).copyWith(fontWeight: FontWeight.w400, height: 1.2),
            ),
            if (under != null && under!.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                under!,
                style: TextStyle(
                  fontSize: 13.5,
                  height: 1.4,
                  color: scheme.onSurfaceVariant,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

/// Cards in two columns, as the website lays out its menus on a phone.
class CardGrid extends StatelessWidget {
  const CardGrid({
    super.key,
    required this.children,
    this.padding = const EdgeInsets.symmetric(horizontal: 16),
    this.columns = 2,
  });

  final List<Widget> children;
  final EdgeInsetsGeometry padding;
  final int columns;

  @override
  Widget build(BuildContext context) {
    final rows = <Widget>[];
    for (var i = 0; i < children.length; i += columns) {
      final row = children.sublist(i, (i + columns).clamp(0, children.length));
      rows.add(
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var j = 0; j < columns; j++) ...[
                if (j > 0) const SizedBox(width: 12),
                Expanded(
                  child: j < row.length ? row[j] : const SizedBox.shrink(),
                ),
              ],
            ],
          ),
        ),
      );
    }
    return Padding(
      padding: padding,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (final (i, row) in rows.indexed) ...[
            if (i > 0) const SizedBox(height: 12),
            row,
          ],
        ],
      ),
    );
  }
}

/// Cards that scroll sideways, each about two thirds of the width, as the
/// website's "For today" on a phone. Built whole so the tour can reach any.
class CardStrip extends StatelessWidget {
  const CardStrip({super.key, required this.children, this.share = 0.68});

  final List<Widget> children;

  /// How much of the width each card takes.
  final double share;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, box) {
      final width = box.maxWidth * share;
      return SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (i, card) in children.indexed) ...[
                if (i > 0) const SizedBox(width: 12),
                SizedBox(width: width, child: card),
              ],
            ],
          ),
        ),
      );
    },
  );
}

/// A heading over a group of cards, in the serif, as the website's "For today".
class CardHeading extends StatelessWidget {
  const CardHeading(this.text, {super.key});

  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(24, 32, 24, 12),
    child: Semantics(
      header: true,
      child: Text(
        text,
        style: galleryTitle(
          context,
          23,
        ).copyWith(fontWeight: FontWeight.w400, height: 1.15),
      ),
    ),
  );
}

/// A picture card, as the website's Explore rooms: the engraving fills a
/// rounded tile under a dark fade, the name sits at its foot, and the tile is
/// unveiled from below by a wipe when it first shows.
class ArtTile extends StatefulWidget {
  const ArtTile({
    super.key,
    required this.art,
    required this.title,
    required this.onTap,
    this.under,
    this.height = 176,
    this.order = 0,
    this.alignment = const Alignment(0, -0.3),
    this.lit = 1,
  });

  final ImageProvider art;
  final String title;
  final String? under;
  final VoidCallback onTap;
  final double height;

  /// Its place among the tiles, which staggers the unveiling.
  final int order;
  final Alignment alignment;

  /// How much a dark picture is lifted; 1 leaves it.
  final double lit;

  @override
  State<ArtTile> createState() => _ArtTileState();
}

class _ArtTileState extends State<ArtTile> with SingleTickerProviderStateMixin {
  /// Tiles already unveiled since the app opened. Coming back to a page
  /// shows them at once, rather than playing the entrance every time.
  static final _seen = <String>{};

  late final _in = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: 560 + widget.order * 60),
  );
  late final Animation<double> _rise = CurvedAnimation(
    parent: _in,
    curve: Interval(
      widget.order * 60 / (560 + widget.order * 60),
      1,
      curve: const Cubic(0.22, 1, 0.36, 1),
    ),
  );
  var _down = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_in.isAnimating || _in.value > 0) return;
    final key = '${widget.title}|${widget.order}';
    if (filmMotion(context) && _seen.add(key)) {
      _in.forward();
    } else {
      _in.value = 1;
    }
  }

  @override
  void dispose() {
    _in.dispose();
    super.dispose();
  }

  /// The grade the website gives these pictures. It is painted with the
  /// picture itself, so no extra layer is needed.
  static ColorFilter _grade(double lit) => ColorFilter.matrix([
    0.62 * lit, 0.38 * lit, 0.07 * lit, 0, -6, //
    0.21 * lit, 0.73 * lit, 0.06 * lit, 0, -6, //
    0.17 * lit, 0.33 * lit, 0.42 * lit, 0, -6, //
    0, 0, 0, 1, 0,
  ]);

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final radius = BorderRadius.circular(20);
    // Taller where the words are larger, so that none are cut off.
    final larger = MediaQuery.textScalerOf(context).scale(16) / 16;
    final tile = SizedBox(
      height: widget.height * (larger > 1.15 ? 1 + (larger - 1.15) * 0.75 : 1),
      child: DecoratedBox(
        decoration: BoxDecoration(
          borderRadius: radius,
          boxShadow: const [
            BoxShadow(
              color: Color(0x59000000),
              blurRadius: 14,
              spreadRadius: -6,
              offset: Offset(0, 8),
            ),
          ],
        ),
        position: DecorationPosition.background,
        child: DecoratedBox(
          // The picture, its grade and the shade for the words, all drawn
          // straight into the rounded box: no clip and no layer.
          decoration: BoxDecoration(
            borderRadius: radius,
            border: Border.all(color: scheme.primary.withValues(alpha: 0.14)),
            image: DecorationImage(
              image: widget.art,
              fit: BoxFit.cover,
              alignment: widget.alignment,
              colorFilter: _grade(widget.lit),
              filterQuality: FilterQuality.medium,
            ),
          ),
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: radius,
              gradient: const LinearGradient(
                begin: Alignment.bottomCenter,
                end: Alignment.topCenter,
                colors: [
                  Color(0xF00B0908),
                  Color(0x4D0B0908),
                  Color(0x000B0908),
                ],
                stops: [0.1, 0.55, 0.8],
              ),
            ),
            child: Material(
              type: MaterialType.transparency,
              child: InkWell(
                borderRadius: radius,
                onTap: widget.onTap,
                onHighlightChanged: (down) => setState(() => _down = down),
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Positioned(
                      left: 14,
                      right: 12,
                      bottom: 12,
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Text(
                            widget.title,
                            style: const TextStyle(
                              fontFamily: 'Spectral',
                              fontSize: 24,
                              height: 1.12,
                              color: Color(0xFFF2EBDF),
                              shadows: [
                                Shadow(
                                  color: Color(0x99000000),
                                  blurRadius: 6,
                                  offset: Offset(0, 1),
                                ),
                              ],
                            ),
                          ),
                          if (widget.under case final under?)
                            Text(
                              under,
                              style: const TextStyle(
                                fontSize: 13,
                                color: Color(0xFFCFC3B2),
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
    // The unveiling only moves and fades a finished picture of the tile,
    // which costs next to nothing per frame; the tile is drawn once.
    return AnimatedScale(
      scale: _down ? 0.98 : 1,
      duration: const Duration(milliseconds: 150),
      child: FadeTransition(
        opacity: _rise,
        child: AnimatedBuilder(
          animation: _rise,
          builder: (context, child) => Transform.translate(
            offset: Offset(0, 28 * (1 - _rise.value)),
            child: child,
          ),
          child: RepaintBoundary(child: tile),
        ),
      ),
    );
  }
}
