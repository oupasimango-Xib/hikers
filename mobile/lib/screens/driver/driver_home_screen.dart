import 'package:flutter/material.dart';

class DriverHomeScreen extends StatefulWidget {
  final VoidCallback onTriggerSos;

  const DriverHomeScreen({Key? key, required this.onTriggerSos}) : super(key: key);

  @override
  State<DriverHomeScreen> createState() => _DriverHomeScreenState();
}

class _DriverHomeScreenState extends State<DriverHomeScreen> {
  bool _isOnline = true;
  bool _hasIncomingRequest = false;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('HIKERS Driver Partner'),
        actions: [
          IconButton(
            icon: const Icon(Icons.shield_outlined, color: Colors.redAccent),
            onPressed: widget.onTriggerSos,
          ),
        ],
      ),
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(20.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Online / Offline Duty Switch Card
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: _isOnline ? const Color(0xFF10B981).withOpacity(0.15) : const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: _isOnline ? const Color(0xFF10B981) : Colors.white12,
                    width: 1.5,
                  ),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
                      children: [
                        Icon(
                          _isOnline ? Icons.radio_button_checked : Icons.radio_button_off,
                          color: _isOnline ? const Color(0xFF10B981) : Colors.grey,
                        ),
                        const SizedBox(width: 12),
                        Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _isOnline ? 'You are ONLINE' : 'You are OFFLINE',
                              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                            ),
                            Text(
                              _isOnline ? 'Ready to receive ride dispatch' : 'Go online to start earning ZAR',
                              style: const TextStyle(color: Colors.white54, fontSize: 12),
                            ),
                          ],
                        ),
                      ],
                    ),
                    Switch(
                      value: _isOnline,
                      activeColor: const Color(0xFF10B981),
                      onChanged: (val) => setState(() => _isOnline = val),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),

              // Earnings Summary Widget
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  color: const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: Colors.white10),
                ),
                child: Column(
                  children: [
                    const Text('Today\'s Payout Balance', style: TextStyle(color: Colors.white60, fontSize: 12)),
                    const SizedBox(height: 6),
                    const Text(
                      'R 840.50',
                      style: TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.black,
                        color: Color(0xFFF59E0B),
                        fontFamily: 'monospace',
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceAround,
                      children: [
                        _buildStat('Trips Completed', '7'),
                        _buildStat('Hours Online', '5.4 hrs'),
                        _buildStat('Driver Rating', '⭐ 4.95'),
                      ],
                    ),
                  ],
                ),
              ),

              const Spacer(),

              // Simulated Incoming Request Action for Demo
              if (!_hasIncomingRequest)
                OutlinedButton.icon(
                  icon: const Icon(Icons.send_and_archive),
                  label: const Text('SIMULATE INCOMING RIDE REQUEST'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: const Color(0xFFF59E0B),
                    side: const BorderSide(color: Color(0xFFF59E0B)),
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  onPressed: () => setState(() => _hasIncomingRequest = true),
                )
              else
                // Incoming Request Drawer
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF1E293B),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFF59E0B), width: 2),
                  ),
                  child: Column(
                    children: [
                      const Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text('INCOMING RIDE REQUEST', style: TextStyle(color: Colors.amber, fontWeight: FontWeight.bold)),
                          Text('⏱️ 15s', style: TextStyle(color: Colors.redAccent, fontWeight: FontWeight.bold)),
                        ],
                      ),
                      const Divider(color: Colors.white12, height: 20),
                      const Text(
                        'R 75.00',
                        style: TextStyle(fontSize: 28, fontWeight: FontWeight.black, color: Colors.amber),
                      ),
                      const Text('Gautrain Sandton → Melrose Arch (3.8 km)', style: TextStyle(color: Colors.white70, fontSize: 12)),
                      const SizedBox(height: 16),
                      Row(
                        children: [
                          Expanded(
                            child: ElevatedButton(
                              style: ElevatedButton.styleFrom(backgroundColor: const Color(0xFF10B981)),
                              onPressed: () {
                                setState(() => _hasIncomingRequest = false);
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('Ride Accepted! Routing to passenger...')),
                                );
                              },
                              child: const Text('ACCEPT'),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: OutlinedButton(
                              style: OutlinedButton.styleFrom(foregroundColor: Colors.white60),
                              onPressed: () => setState(() => _hasIncomingRequest = false),
                              child: const Text('DECLINE'),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildStat(String label, String value) {
    return Column(
      children: [
        Text(value, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14, color: Colors.white)),
        const SizedBox(height: 2),
        Text(label, style: const TextStyle(fontSize: 10, color: Colors.white54)),
      ],
    );
  }
}
