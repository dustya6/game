import 'package:flame/components.dart';
import 'package:flutter/material.dart';
import 'package:business_tycoon/game/city_data.dart';
import 'package:business_tycoon/game/city_game.dart';
import 'package:business_tycoon/game/iso_math.dart';

class CityWorld extends Component {
  CityWorld();

  late CityGame game;

  static const gridW = 10;
  static const gridD = 10;

  bool _centered = false;

  @override
  void onGameResize(Vector2 size) {
    super.onGameResize(size);
    if (!_centered) {
      _centered = true;
      final center = Iso.project(gridW / 2, gridD / 2);
      game.viewOffset += Offset(size.x / 2 - center.dx, 100 - center.dy);
    }
  }

  @override
  void render(Canvas canvas) {
    super.render(canvas);
    canvas.save();
    canvas.translate(game.viewOffset.dx, game.viewOffset.dy);
    canvas.scale(game.zoom);
    _drawGround(canvas);
    final sorted = [...buildings]
      ..sort((a, b) => (a.x + a.y).compareTo(b.x + b.y));
    for (final b in sorted) {
      _drawBuilding(canvas, b);
    }
    canvas.restore();
    _drawSelectionLabel(canvas);
  }

  void _drawGround(Canvas canvas) {
    for (var x = 0; x < gridW; x++) {
      for (var y = 0; y < gridD; y++) {
        final p = Iso.project(x, y);
        final path = Path()
          ..moveTo(p.dx, p.dy)
          ..lineTo(p.dx + Iso.tileW / 2, p.dy + Iso.tileH / 2)
          ..lineTo(p.dx, p.dy + Iso.tileH)
          ..lineTo(p.dx - Iso.tileW / 2, p.dy + Iso.tileH / 2)
          ..close();
        final paint = Paint()
          ..color = (x + y) % 2 == 0
              ? const Color(0xFF3E7C4F)
              : const Color(0xFF377147);
        canvas.drawPath(path, paint);
      }
    }
  }

  void _drawBuilding(Canvas canvas, Building b) {
    final locked = !b.owned;
    final base = locked ? const Color(0xFF5A5F6A) : b.color;
    final top = _shade(base, 1.0);
    final east = _shade(base, 0.75);
    final south = _shade(base, 0.55);

    final p00 = Iso.project(b.x, b.y, b.h);
    final p10 = Iso.project(b.x + b.w, b.y, b.h);
    final p11 = Iso.project(b.x + b.w, b.y + b.d, b.h);
    final p01 = Iso.project(b.x, b.y + b.d, b.h);
    final e0 = Iso.project(b.x + b.w, b.y, 0);
    final e1 = Iso.project(b.x + b.w, b.y + b.d, 0);
    final s0 = Iso.project(b.x, b.y + b.d, 0);

    canvas.drawPath(
      Path()
        ..moveTo(e0.dx, e0.dy)
        ..lineTo(e1.dx, e1.dy)
        ..lineTo(p11.dx, p11.dy)
        ..lineTo(p10.dx, p10.dy)
        ..close(),
      Paint()..color = east,
    );
    canvas.drawPath(
      Path()
        ..moveTo(s0.dx, s0.dy)
        ..lineTo(e1.dx, e1.dy)
        ..lineTo(p11.dx, p11.dy)
        ..lineTo(p01.dx, p01.dy)
        ..close(),
      Paint()..color = south,
    );
    final topPath = Path()
      ..moveTo(p00.dx, p00.dy)
      ..lineTo(p10.dx, p10.dy)
      ..lineTo(p11.dx, p11.dy)
      ..lineTo(p01.dx, p01.dy)
      ..close();
    canvas.drawPath(topPath, Paint()..color = top);

    if (locked) {
      canvas.drawPath(topPath, Paint()..color = const Color(0x80000000));
    }
    if (game.selected == b) {
      canvas.drawPath(
        topPath,
        Paint()
          ..color = Colors.white
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5,
      );
    }
  }

  void _drawSelectionLabel(Canvas canvas) {
    final b = game.selected;
    if (b == null) return;
    final center = Iso.project(b.x + b.w / 2, b.y + b.d / 2, b.h);
    final screen = game.viewOffset + center * game.zoom;
    final text = b.owned ? '${b.name} — à toi ✅' : '${b.name} 🔒';
    final tp = TextPainter(
      text: TextSpan(
        text: text,
        style: const TextStyle(
          color: Colors.white,
          fontSize: 14,
          fontWeight: FontWeight.bold,
        ),
      ),
      textDirection: TextDirection.ltr,
    )..layout();
    final rect = RRect.fromRectAndRadius(
      Rect.fromLTWH(
        screen.dx - tp.width / 2 - 8,
        screen.dy - tp.height - 22,
        tp.width + 16,
        tp.height + 12,
      ),
      const Radius.circular(8),
    );
    canvas.drawRRect(rect, Paint()..color = const Color(0xCC111111));
    tp.paint(canvas, Offset(screen.dx - tp.width / 2, screen.dy - tp.height - 16));
  }

  Building? buildingAt(Offset global, Offset offset, double zoom) {
    final local = (global - offset) / zoom;
    final sorted = [...buildings]
      ..sort((a, b) => (b.x + b.y).compareTo(a.x + a.y));
    for (final b in sorted) {
      if (_hitBuilding(local, b)) return b;
    }
    return null;
  }

  bool _hitBuilding(Offset p, Building b) {
    final top = [
      Iso.project(b.x, b.y, b.h),
      Iso.project(b.x + b.w, b.y, b.h),
      Iso.project(b.x + b.w, b.y + b.d, b.h),
      Iso.project(b.x, b.y + b.d, b.h),
    ];
    if (_pointInPolygon(p, top)) return true;
    final east = [
      Iso.project(b.x + b.w, b.y, 0),
      Iso.project(b.x + b.w, b.y + b.d, 0),
      Iso.project(b.x + b.w, b.y + b.d, b.h),
      Iso.project(b.x + b.w, b.y, b.h),
    ];
    if (_pointInPolygon(p, east)) return true;
    final south = [
      Iso.project(b.x, b.y + b.d, 0),
      Iso.project(b.x + b.w, b.y + b.d, 0),
      Iso.project(b.x + b.w, b.y + b.d, b.h),
      Iso.project(b.x, b.y + b.d, b.h),
    ];
    return _pointInPolygon(p, south);
  }

  bool _pointInPolygon(Offset p, List<Offset> poly) {
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      final xi = poly[i].dx, yi = poly[i].dy;
      final xj = poly[j].dx, yj = poly[j].dy;
      if ((yi > p.dy) != (yj > p.dy) &&
          p.dx < (xj - xi) * (p.dy - yi) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }

  Color _shade(Color c, double f) {
    return Color.fromARGB(
      c.alpha,
      (c.red * f).round(),
      (c.green * f).round(),
      (c.blue * f).round(),
    );
  }
}
