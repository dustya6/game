import 'package:flutter/material.dart';

void main() {
  runApp(const BusinessTycoonApp());
}

class BusinessTycoonApp extends StatelessWidget {
  const BusinessTycoonApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Business Tycoon',
      debugShowCheckedModeBanner: false,
      theme: ThemeData.dark(useMaterial3: true),
      home: const HomeScreen(),
    );
  }
}

class HomeScreen extends StatelessWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: const [
            Icon(Icons.location_city, size: 96),
            SizedBox(height: 24),
            Text('Business Tycoon', style: TextStyle(fontSize: 32)),
            SizedBox(height: 8),
            Text('Étape 1 — le projet démarre 🚀'),
          ],
        ),
      ),
    );
  }
}
