import 'package:flutter/material.dart';

class SosBeaconButton extends StatelessWidget {
  final VoidCallback onTriggerSos;

  const SosBeaconButton({Key? key, required this.onTriggerSos}) : super(key: key);

  void _showConfirmDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: const Color(0xFF1E293B),
        title: const Row(
          children: [
            Icon(Icons.warning_amber_rounded, color: Colors.redAccent, size: 28),
            SizedBox(width: 8),
            Text('EMERGENCY SOS', style: TextStyle(color: Colors.redAccent, fontWeight: FontWeight.bold)),
          ],
        ),
        content: const Text(
          'This will immediately alert HIKERS 24/7 South Africa Armed Response dispatch and notify your emergency contacts with your live GPS location.',
          style: TextStyle(color: Colors.white70, fontSize: 14),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx),
            child: const Text('CANCEL', style: TextStyle(color: Colors.grey)),
          ),
          ElevatedButton(
            style: ElevatedButton.styleFrom(
              backgroundColor: Colors.redAccent,
              foregroundColor: Colors.white,
            ),
            onPressed: () {
              Navigator.pop(ctx);
              onTriggerSos();
            },
            child: const Text('TRIGGER BEACON NOW'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return FloatingActionButton.extended(
      backgroundColor: Colors.redAccent,
      foregroundColor: Colors.white,
      elevation: 6,
      icon: const Icon(Icons.shield_outlined, size: 20),
      label: const Text(
        'SOS BEACON',
        style: TextStyle(fontWeight: FontWeight.bold, letterSpacing: 1),
      ),
      onPressed: () => _showConfirmDialog(context),
    );
  }
}
