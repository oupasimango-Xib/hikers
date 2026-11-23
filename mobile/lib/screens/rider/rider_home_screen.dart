import 'package:flutter/material.dart';
import '../../models/ride.dart';
import '../../widgets/sos_beacon_button.dart';

class RiderHomeScreen extends StatefulWidget {
  final VoidCallback onTriggerSos;
  final Function(VehicleClass vClass, String paymentMethod) onRequestRide;

  const RiderHomeScreen({
    Key? key,
    required this.onTriggerSos,
    required this.onRequestRide,
  }) : super(key: key);

  @override
  State<RiderHomeScreen> createState() => _RiderHomeScreenState();
}

class _RiderHomeScreenState extends State<RiderHomeScreen> {
  VehicleClass _selectedClass = VehicleClass.standard;
  String _paymentMethod = 'cash';

  final List<Map<String, dynamic>> _categories = [
    {
      'class': VehicleClass.standard,
      'title': 'HIKERS Standard',
      'desc': 'Polo, Corolla Quest',
      'price': 48.0,
      'icon': '🚗',
    },
    {
      'class': VehicleClass.comfort,
      'title': 'HIKERS Comfort',
      'desc': 'Extra legroom & top rated',
      'price': 65.0,
      'icon': '✨',
    },
    {
      'class': VehicleClass.xl,
      'title': 'HIKERS XL',
      'desc': '6-seater Rumion or Avanza',
      'price': 85.0,
      'icon': '🚐',
    },
    {
      'class': VehicleClass.bakkie,
      'title': 'HIKERS Bakkie',
      'desc': 'Toyota Hilux utility freight',
      'price': 115.0,
      'icon': '🛻',
    },
  ];

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      floatingActionButton: SosBeaconButton(onTriggerSos: widget.onTriggerSos),
      floatingActionButtonLocation: FloatingActionButtonLocation.endTop,
      body: Stack(
        children: [
          // Simulated Map Background
          Container(
            color: const Color(0xFF0F172A),
            child: Center(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  const Icon(Icons.map_outlined, size: 72, color: Colors.white24),
                  const SizedBox(height: 8),
                  Text(
                    'South Africa Map View',
                    style: TextStyle(color: Colors.white.withOpacity(0.4), fontWeight: FontWeight.bold),
                  ),
                  Text(
                    'Sandton Gautrain 📍 → Rosebank 📍',
                    style: TextStyle(color: Colors.amber.withOpacity(0.6), fontSize: 12),
                  ),
                ],
              ),
            ),
          ),

          // Bottom Ride Booking Drawer
          Align(
            alignment: Alignment.bottomCenter,
            child: Container(
              decoration: const BoxDecoration(
                color: Color(0xFF1E293B),
                borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
                boxShadow: [
                  BoxShadow(color: Colors.black54, blurRadius: 20, offset: Offset(0, -4)),
                ],
              ),
              padding: const EdgeInsets.all(20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Center(
                    child: Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: Colors.white24,
                        borderRadius: BorderRadius.circular(2),
                      ),
                    ),
                  ),
                  const SizedBox(height: 16),
                  const Text(
                    'Select Vehicle Type',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold, color: Colors.white),
                  ),
                  const SizedBox(height: 12),

                  // Vehicle Category Cards
                  ..._categories.map((cat) {
                    final isSelected = _selectedClass == cat['class'];
                    return GestureDetector(
                      onTap: () => setState(() => _selectedClass = cat['class']),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          color: isSelected ? const Color(0xFFF59E0B).withOpacity(0.15) : const Color(0xFF0F172A),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: isSelected ? const Color(0xFFF59E0B) : Colors.white10,
                            width: isSelected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          children: [
                            Text(cat['icon'], style: const TextStyle(fontSize: 26)),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    cat['title'],
                                    style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.white),
                                  ),
                                  Text(
                                    cat['desc'],
                                    style: const TextStyle(fontSize: 11, color: Colors.white60),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              'R${(cat['price'] as double).toStringAsFixed(2)}',
                              style: const TextStyle(
                                fontSize: 16,
                                fontWeight: FontWeight.black,
                                color: Color(0xFFF59E0B),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }).toList(),

                  const SizedBox(height: 12),
                  // Payment selector
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text('Payment Method:', style: TextStyle(color: Colors.white60, fontSize: 12)),
                      DropdownButton<String>(
                        value: _paymentMethod,
                        dropdownColor: const Color(0xFF1E293B),
                        style: const TextStyle(color: Colors.amber, fontWeight: FontWeight.bold),
                        underline: const SizedBox(),
                        items: const [
                          DropdownMenuItem(value: 'cash', child: Text('💵 Cash to Driver')),
                          DropdownMenuItem(value: 'ozow', child: Text('⚡ Ozow Instant EFT')),
                          DropdownMenuItem(value: 'peach', child: Text('💳 Peach Payments Card')),
                        ],
                        onChanged: (val) {
                          if (val != null) setState(() => _paymentMethod = val);
                        },
                      ),
                    ],
                  ),

                  const SizedBox(height: 12),
                  ElevatedButton(
                    onPressed: () => widget.onRequestRide(_selectedClass, _paymentMethod),
                    child: const Text('CONFIRM HIKERS BOOKING'),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
