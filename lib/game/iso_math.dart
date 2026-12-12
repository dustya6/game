import 'dart:ui';

class Iso {
  static const tileW = 64.0;
  static const tileH = 32.0;

  static Offset project(double x, double y, [double z = 0]) {
    return Offset((x - y) * tileW / 2, (x + y) * tileH / 2 - z);
  }
}
