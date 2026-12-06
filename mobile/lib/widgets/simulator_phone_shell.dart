import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

/// Wraps mobile screens in a simulator-style phone bezel on wide screens
/// (matching mobile/simulator.html) and renders full-screen on narrow screens.
class SimulatorPhoneShell extends StatefulWidget {
  final String headerLabel;
  final Widget child;
  final Widget? topActions;

  const SimulatorPhoneShell({
    super.key,
    required this.headerLabel,
    required this.child,
    this.topActions,
  });

  @override
  State<SimulatorPhoneShell> createState() => _SimulatorPhoneShellState();
}

class _SimulatorPhoneShellState extends State<SimulatorPhoneShell> {
  Timer? _clockTimer;
  late DateTime _now;

  @override
  void initState() {
    super.initState();
    _now = DateTime.now().toLocal();
    _clockTimer = Timer.periodic(const Duration(seconds: 15), (_) {
      if (mounted) setState(() => _now = DateTime.now().toLocal());
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.of(context).size;
    final screenWidth = size.width;
    final isWide = screenWidth >= 500;
    final frameHeight = math.min(744.0, math.max(480.0, size.height - 80));
    final clockText = DateFormat('HH:mm • dd MMM').format(_now);

    final phoneContent = Column(
      children: [
        // Top Status Bar (Live Device Time + Signal/Wifi/Battery)
        Container(
          height: 32,
          color: const Color(0xFF0F172A),
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                clockText,
                style: const TextStyle(
                  color: Color(0xFF94A3B8),
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                ),
              ),
              const Row(
                children: [
                  Icon(Icons.signal_cellular_alt, size: 13, color: Color(0xFF94A3B8)),
                  SizedBox(width: 6),
                  Icon(Icons.wifi, size: 13, color: Color(0xFF94A3B8)),
                  SizedBox(width: 6),
                  Icon(Icons.battery_full, size: 14, color: Color(0xFF94A3B8)),
                ],
              ),
            ],
          ),
        ),
        Expanded(child: widget.child),
      ],
    );

    if (!isWide) {
      return Scaffold(
        backgroundColor: const Color(0xFF0F172A),
        body: SafeArea(child: phoneContent),
      );
    }

    return Scaffold(
      backgroundColor: const Color(0xFF020617), // bg-slate-950 backdrop like simulator.html
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(vertical: 20, horizontal: 16),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                // Top simulator label + role switcher pill
                SizedBox(
                  width: 384,
                  child: Row(
                    mainAxisAlignment: widget.topActions == null
                        ? MainAxisAlignment.center
                        : MainAxisAlignment.spaceBetween,
                    children: [
                      if (widget.topActions == null)
                        Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            ClipRRect(
                              borderRadius: BorderRadius.circular(5),
                              child: Image.asset('assets/logo.png', width: 20, height: 20, fit: BoxFit.cover),
                            ),
                            const SizedBox(width: 8),
                            Flexible(
                              child: Text(
                                widget.headerLabel.toUpperCase(),
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.bold,
                                  color: Color(0xFF94A3B8),
                                  letterSpacing: 1,
                                ),
                              ),
                            ),
                          ],
                        )
                      else ...[
                        Expanded(
                          child: Row(
                            children: [
                              ClipRRect(
                                borderRadius: BorderRadius.circular(5),
                                child: Image.asset('assets/logo.png', width: 20, height: 20, fit: BoxFit.cover),
                              ),
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text(
                                  widget.headerLabel.toUpperCase(),
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.bold,
                                    color: Color(0xFF94A3B8),
                                    letterSpacing: 1,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        widget.topActions!,
                      ],
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                // Phone frame (360 inner width + 12px slate-800 bezel)
                Container(
                  width: 384,
                  height: frameHeight,
                  decoration: BoxDecoration(
                    color: const Color(0xFF0F172A),
                    borderRadius: BorderRadius.circular(44),
                    border: Border.all(color: const Color(0xFF1E293B), width: 12),
                    boxShadow: [
                      BoxShadow(
                        color: Colors.black.withOpacity(0.7),
                        blurRadius: 50,
                        offset: const Offset(0, 25),
                      ),
                    ],
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(32),
                    child: phoneContent,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
