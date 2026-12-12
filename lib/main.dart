import 'package:flame/game.dart';
import 'package:flutter/material.dart';
import 'package:flutter/gestures.dart';
import 'package:business_tycoon/game/city_game.dart';

void main() {
  runApp(const BusinessTycoonApp());
}

class BusinessTycoonApp extends StatelessWidget {
  const BusinessTycoonApp({super.key});

  @override
  Widget build(BuildContext context) {
    final game = CityGame();
    return MaterialApp(
      title: 'Business Tycoon',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true),
      home: Scaffold(
        body: GameWidget(
          game: game,
          gestureDetectors: {
            DragGestureRecognizer: (gesture) {
              gesture.onUpdate = (details) => game.panBy(details.delta);
            },
            ScaleGestureRecognizer: (gesture) {
              gesture.onUpdate = (details) =>
                  game.zoomBy(details.scale, details.focalPoint);
            },
            TapGestureRecognizer: (gesture) {
              gesture.onTapUp = (details) => game.tapAt(details.globalPosition);
            },
          },
        ),
      ),
    );
  }
}
