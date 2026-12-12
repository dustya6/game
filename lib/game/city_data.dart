import 'package:flutter/material.dart';

class Building {
  const Building({
    required this.x,
    required this.y,
    required this.w,
    required this.d,
    required this.h,
    required this.name,
    required this.color,
    this.owned = false,
  });

  final double x;
  final double y;
  final double w;
  final double d;
  final double h;
  final String name;
  final Color color;
  final bool owned;
}

const buildings = <Building>[
  Building(x: 1, y: 1, w: 2, d: 2, h: 26, name: 'Petit hôtel', color: Color(0xFFB0713E), owned: true),
  Building(x: 4, y: 1, w: 2, d: 2, h: 18, name: 'Garage', color: Color(0xFF7A8B99)),
  Building(x: 7, y: 1, w: 2, d: 3, h: 80, name: 'Tour de bureaux', color: Color(0xFF4E6E8E)),
  Building(x: 1, y: 4, w: 2, d: 2, h: 14, name: 'Maison', color: Color(0xFFC25E5E), owned: true),
  Building(x: 4, y: 4, w: 2, d: 2, h: 22, name: 'Restaurant', color: Color(0xFFD0913C)),
  Building(x: 7, y: 5, w: 2, d: 2, h: 48, name: 'Banque', color: Color(0xFFC9C9C9)),
  Building(x: 3, y: 7, w: 3, d: 3, h: 110, name: 'Gratte-ciel', color: Color(0xFF3E5F8A)),
  Building(x: 7, y: 8, w: 2, d: 2, h: 60, name: 'Hôtel de luxe', color: Color(0xFF8E5EA2)),
];
