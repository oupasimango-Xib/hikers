import 'package:flutter/material.dart';
import '../../models/ride.dart';
import '../../services/auth_service.dart';
import '../../widgets/simulator_phone_shell.dart';

class RiderHomeScreen extends StatefulWidget {
  final HikersAuthUser? currentUser;
  final VoidCallback onTriggerSos;
  final Function(VehicleClass vClass, String paymentMethod) onRequestRide;
  final VoidCallback? onLogout;

  const RiderHomeScreen({
    super.key,
    this.currentUser,
    required this.onTriggerSos,
    required this.onRequestRide,
    this.onLogout,
  });

  @override
  State<RiderHomeScreen> createState() => _RiderHomeScreenState();
}

class _RiderHomeScreenState extends State<RiderHomeScreen> {
  VehicleClass _selectedClass = VehicleClass.standard;
  String _paymentMethod = 'cash';
  String _rideState = 'idle'; // 'idle', 'matching', 'en_route', 'completed'
  String _statusText = 'Ready to Book (4.2 km)';

  final List<Map<String, dynamic>> _categories = [
    {
      'class': VehicleClass.standard,
      'title': 'Standard',
      'desc': 'Polo, Corolla Quest',
      'price': 48.0,
      'icon': Icons.directions_car,
    },
    {
      'class': VehicleClass.comfort,
      'title': 'Comfort',
      'desc': 'Extra legroom & AC',
      'price': 65.0,
      'icon': Icons.auto_awesome,
    },
    {
      'class': VehicleClass.bakkie,
      'title': 'HIKERS Bakkie',
      'desc': 'Hilux / D-Max Cargo',
      'price': 95.0,
      'icon': Icons.local_shipping,
    },
  ];

  double get _currentPrice {
    final cat = _categories.firstWhere((c) => c['class'] == _selectedClass);
    return cat['price'] as double;
  }

  void _handleRequestRide() {
    setState(() {
      _rideState = 'matching';
      _statusText = 'Searching dispatch network...';
    });

    widget.onRequestRide(_selectedClass, _paymentMethod);

    // Simulate driver matching & acceptance lifecycle
    Future.delayed(const Duration(seconds: 2), () {
      if (mounted) {
        setState(() {
          _rideState = 'en_route';
          _statusText = 'Driver En Route (ETA 3 mins)';
        });
      }
    });
  }

  void _handleCompleteRide() {
    setState(() {
      _rideState = 'completed';
      _statusText = 'Trip Completed. R${_currentPrice.toStringAsFixed(2)} Paid.';
    });

    Future.delayed(const Duration(seconds: 3), () {
      if (mounted) {
        setState(() {
          _rideState = 'idle';
          _statusText = 'Ready to Book (4.2 km)';
        });
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final topActions = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (widget.onLogout != null)
          IconButton(
            onPressed: widget.onLogout,
            tooltip: 'Sign Out',
            icon: const Icon(Icons.logout, size: 15, color: Color(0xFF94A3B8)),
            padding: const EdgeInsets.all(4),
            constraints: const BoxConstraints(),
          ),
      ],
    );

    return SimulatorPhoneShell(
      headerLabel: 'HIKERS Passenger Client',
      topActions: topActions,
      child: Container(
        color: const Color(0xFF0F172A), // bg-slate-900 like simulator
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Top Action Row: Logo + Logout + SOS Beacon
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: Image.asset('assets/logo.png', width: 24, height: 24, fit: BoxFit.cover),
                        ),
                        const SizedBox(width: 6),
                        Flexible(
                          child: Text(
                            widget.currentUser != null
                                ? 'Hi, ${widget.currentUser!.name.split(' ').first}'
                                : 'HIKERS',
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontWeight: FontWeight.w900,
                              color: Color(0xFFF59E0B),
                              fontSize: 15,
                              letterSpacing: 0.6,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      if (widget.onLogout != null)
                        Padding(
                          padding: const EdgeInsets.only(right: 6.0),
                          child: InkWell(
                            onTap: widget.onLogout,
                            borderRadius: BorderRadius.circular(16),
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 5),
                              decoration: BoxDecoration(
                                color: const Color(0xFF1E293B),
                                borderRadius: BorderRadius.circular(16),
                                border: Border.all(color: const Color(0xFF334155)),
                              ),
                              child: const Icon(Icons.logout, size: 13, color: Color(0xFF94A3B8)),
                            ),
                          ),
                        ),
                      ElevatedButton.icon(
                        onPressed: widget.onTriggerSos,
                        icon: const Icon(Icons.shield, size: 13, color: Colors.white),
                        label: const Text(
                          'SOS BEACON',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 11,
                            letterSpacing: 0.4,
                          ),
                        ),
                        style: ElevatedButton.styleFrom(
                          backgroundColor: const Color(0xFFE11D48), // rose-600
                          elevation: 4,
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                          minimumSize: Size.zero,
                          tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(20),
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // 1. Simulated Map Viewport (matching simulator.html)
              Container(
                height: 170,
                decoration: BoxDecoration(
                  color: const Color(0xFF020617), // bg-slate-950
                  borderRadius: BorderRadius.circular(18),
                  border: Border.all(color: const Color(0xFF1E293B)),
                ),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(18),
                  child: Stack(
                    children: [
                      const Positioned.fill(
                        child: CustomPaint(painter: _DotGridPainter()),
                      ),
                      Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            // Route pill
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                              decoration: BoxDecoration(
                                color: const Color(0xFF0F172A).withOpacity(0.85),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(color: const Color(0xFF334155)),
                              ),
                              child: const Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Flexible(
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.location_on, size: 13, color: Color(0xFFF59E0B)),
                                        SizedBox(width: 3),
                                        Flexible(
                                          child: Text(
                                            'Sandton Gautrain',
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11, fontWeight: FontWeight.w600),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  Padding(
                                    padding: EdgeInsets.symmetric(horizontal: 4),
                                    child: Text('→', style: TextStyle(color: Color(0xFF64748B), fontSize: 12)),
                                  ),
                                  Flexible(
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.flag, size: 13, color: Color(0xFF10B981)),
                                        SizedBox(width: 3),
                                        Flexible(
                                          child: Text(
                                            'Rosebank Mall',
                                            overflow: TextOverflow.ellipsis,
                                            style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11, fontWeight: FontWeight.w600),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),

                            // Center Map Graphic
                            Column(
                              children: [
                                Image.asset('assets/logo.png', width: 42, height: 42, fit: BoxFit.contain),
                                const SizedBox(height: 4),
                                const Text(
                                  'Gauteng Live Telemetry',
                                  style: TextStyle(color: Color(0xFF475569), fontSize: 10, fontWeight: FontWeight.w600),
                                ),
                              ],
                            ),

                            // Status pill
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: const Color(0xFFF59E0B).withOpacity(0.15),
                                borderRadius: BorderRadius.circular(8),
                                border: Border.all(
                                  color: const Color(0xFFF59E0B).withOpacity(0.35),
                                ),
                              ),
                              child: Text(
                                _statusText,
                                style: const TextStyle(
                                  color: Color(0xFFFCD34D),
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 16),

                  // 2. Active Trip Box (when driver is en-route or in progress)
                  if (_rideState == 'en_route')
                    Container(
                      margin: const EdgeInsets.only(bottom: 16),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xFF3B82F6).withOpacity(0.1),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFF3B82F6).withOpacity(0.4)),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                'DRIVER ASSIGNED',
                                style: TextStyle(
                                  color: Color(0xFF60A5FA),
                                  fontWeight: FontWeight.bold,
                                  fontSize: 11,
                                ),
                              ),
                              Text(
                                'ETA 3 mins',
                                style: TextStyle(
                                  color: Color(0xFF34D399),
                                  fontWeight: FontWeight.bold,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Sipho Ndlovu • Toyota Corolla Quest',
                            style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold, fontSize: 13),
                          ),
                          const Text(
                            'Plate: GP 849-210 • 4.92 Rating (PrDP Verified)',
                            style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                          ),
                          const SizedBox(height: 10),
                          ElevatedButton(
                            style: ElevatedButton.styleFrom(
                              backgroundColor: const Color(0xFF10B981),
                              padding: const EdgeInsets.symmetric(vertical: 8),
                              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                            ),
                            onPressed: _handleCompleteRide,
                            child: const Center(
                              child: Text(
                                'SIMULATE RIDE ARRIVAL & FINISH',
                                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),

                  // 3. Choose Ride Category Heading
                  const Text(
                    'Choose Ride Category',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.bold,
                      color: Color(0xFFCBD5E1),
                    ),
                  ),
                  const SizedBox(height: 10),

                  // Vehicle Category Cards (Standard, Comfort, Bakkie)
                  ..._categories.map((cat) {
                    final isSelected = _selectedClass == cat['class'];
                    final price = cat['price'] as double;

                    return GestureDetector(
                      onTap: _rideState == 'matching' || _rideState == 'en_route'
                          ? null
                          : () => setState(() => _selectedClass = cat['class']),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 150),
                        margin: const EdgeInsets.only(bottom: 8),
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                        decoration: BoxDecoration(
                          color: isSelected
                              ? const Color(0xFFF59E0B).withOpacity(0.12)
                              : const Color(0xFF1E293B).withOpacity(0.5),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: isSelected ? const Color(0xFFF59E0B) : const Color(0xFF1E293B),
                            width: isSelected ? 1.5 : 1,
                          ),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: isSelected
                                    ? const Color(0xFFF59E0B).withOpacity(0.18)
                                    : const Color(0xFF0F172A),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Icon(
                                cat['icon'] as IconData,
                                color: const Color(0xFFF59E0B),
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    cat['title'],
                                    style: const TextStyle(
                                      fontWeight: FontWeight.bold,
                                      fontSize: 13,
                                      color: Colors.white,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    cat['desc'],
                                    style: const TextStyle(
                                      fontSize: 10,
                                      color: Color(0xFF94A3B8),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Text(
                              'R${price.toStringAsFixed(2)}',
                              style: const TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w900,
                                color: Color(0xFFF59E0B),
                                fontFamily: 'monospace',
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  }),

                  const SizedBox(height: 10),

                  // 4. Payment Mode Row
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B).withOpacity(0.6),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: const Color(0xFF334155)),
                    ),
                    child: Row(
                      children: [
                        const Text(
                          'Payment:',
                          style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                        ),
                        const SizedBox(width: 8),
                        const Icon(Icons.payments_outlined, size: 16, color: Color(0xFFF59E0B)),
                        const SizedBox(width: 4),
                        Expanded(
                          child: DropdownButton<String>(
                            isExpanded: true,
                            isDense: true,
                            alignment: AlignmentDirectional.centerEnd,
                            value: _paymentMethod,
                            dropdownColor: const Color(0xFF1E293B),
                            style: const TextStyle(
                              color: Color(0xFFF59E0B),
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                            underline: const SizedBox(),
                            items: const [
                              DropdownMenuItem(
                                value: 'cash',
                                child: Text('Cash to Driver', overflow: TextOverflow.ellipsis),
                              ),
                              DropdownMenuItem(
                                value: 'ozow',
                                child: Text('Ozow Instant EFT', overflow: TextOverflow.ellipsis),
                              ),
                              DropdownMenuItem(
                                value: 'peach',
                                child: Text('Peach Card', overflow: TextOverflow.ellipsis),
                              ),
                            ],
                            onChanged: (val) {
                              if (val != null) setState(() => _paymentMethod = val);
                            },
                          ),
                        ),
                      ],
                    ),
                  ),

                  const SizedBox(height: 18),

                  // 5. Main Action Button
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFF59E0B),
                      foregroundColor: const Color(0xFF0F172A),
                      elevation: 6,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                      padding: const EdgeInsets.symmetric(vertical: 16),
                    ),
                    onPressed: _rideState == 'matching'
                        ? null
                        : _rideState == 'en_route'
                            ? _handleCompleteRide
                            : _handleRequestRide,
                    child: Text(
                      _rideState == 'matching'
                          ? 'MATCHING NEAREST DRIVER...'
                          : _rideState == 'en_route'
                              ? 'DRIVER ARRIVING • VIEW TRIP'
                              : 'REQUEST HIKERS RIDE',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w900,
                        letterSpacing: 1,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
    );
  }
}

class _DotGridPainter extends CustomPainter {
  const _DotGridPainter();

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFF334155).withOpacity(0.45)
      ..style = PaintingStyle.fill;

    const spacing = 16.0;
    for (double x = 8; x < size.width; x += spacing) {
      for (double y = 8; y < size.height; y += spacing) {
        canvas.drawCircle(Offset(x, y), 1.0, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
