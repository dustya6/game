import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:business_tycoon/game/city_data.dart';
import 'package:business_tycoon/game/city_world.dart';

class CityGame extends FlameGame {
  CityGame() : world = CityWorld();

  final CityWorld world;
  Offset viewOffset = const Offset(200, 80);
  double zoom = 1.0;
  Building? selected;

  @override
  Future<void> onLoad() async {
    world.game = this;
    await add(world);
  }

  void panBy(Offset delta) {
    viewOffset += delta;
  }

  void zoomBy(double scale, Offset focal) {
    final next = (zoom * scale).clamp(0.4, 4.0);
    if (next == zoom) return;
    viewOffset = focal - (focal - viewOffset) * (next / zoom);
    zoom = next;
  }

  void tapAt(Offset global) {
    selected = world.buildingAt(global, viewOffset, zoom);
  }
}
