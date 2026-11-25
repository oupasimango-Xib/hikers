import 'package:flutter/material.dart';

class LoginScreen extends StatefulWidget {
  final Function(String phone, String role) onOtpRequested;

  const LoginScreen({Key? key, required this.onOtpRequested}) : super(key: key);

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phoneController = TextEditingController(text: '0821234567');
  String _selectedRole = 'passenger';
  bool _isLoading = false;

  void _submit() {
    final raw = _phoneController.text.trim();
    if (raw.isEmpty) return;

    // Convert local 082... format to +2782...
    final formatted = raw.startsWith('0') ? '+27${raw.substring(1)}' : raw;

    setState(() => _isLoading = true);
    widget.onOtpRequested(formatted, _selectedRole);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Spacer(),
              const Center(
                child: Text('🚕', style: TextStyle(fontSize: 64)),
              ),
              const SizedBox(height: 16),
              const Center(
                child: Text(
                  'HIKERS',
                  style: TextStyle(
                    fontSize: 32,
                    fontWeight: FontWeight.w900,
                    color: Color(0xFFF59E0B),
                    letterSpacing: 2,
                  ),
                ),
              ),
              const Center(
                child: Text(
                  'South African Ride-Hailing Platform',
                  style: TextStyle(color: Colors.white60, fontSize: 13),
                ),
              ),
              const Spacer(),

              // Role toggle
              Container(
                decoration: BoxDecoration(
                  color: const Color(0xFF1E293B),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.white12),
                ),
                padding: const EdgeInsets.all(4),
                child: Row(
                  children: [
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _selectedRole = 'passenger'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          decoration: BoxDecoration(
                            color: _selectedRole == 'passenger'
                                ? const Color(0xFFF59E0B)
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            'Rider',
                            style: TextStyle(
                              color: _selectedRole == 'passenger'
                                  ? Colors.black
                                  : Colors.white70,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    ),
                    Expanded(
                      child: GestureDetector(
                        onTap: () => setState(() => _selectedRole = 'driver'),
                        child: Container(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          decoration: BoxDecoration(
                            color: _selectedRole == 'driver'
                                ? const Color(0xFFF59E0B)
                                : Colors.transparent,
                            borderRadius: BorderRadius.circular(8),
                          ),
                          alignment: Alignment.center,
                          child: Text(
                            'Driver Partner',
                            style: TextStyle(
                              color: _selectedRole == 'driver'
                                  ? Colors.black
                                  : Colors.white70,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),

              // Phone Number Field
              TextField(
                controller: _phoneController,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: Colors.white, fontSize: 16),
                decoration: InputDecoration(
                  labelText: 'Phone Number (South Africa)',
                  labelStyle: const TextStyle(color: Colors.white54),
                  prefixIcon: const Icon(Icons.phone_android, color: Color(0xFFF59E0B)),
                  prefixText: '+27 ',
                  prefixStyle: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 16,
                  ),
                  filled: true,
                  fillColor: const Color(0xFF1E293B),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide.none,
                  ),
                ),
              ),
              const SizedBox(height: 20),

              ElevatedButton(
                onPressed: _isLoading ? null : _submit,
                child: _isLoading
                    ? const CircularProgressIndicator(color: Colors.black)
                    : const Text('CONTINUE WITH OTP'),
              ),
              const SizedBox(height: 16),
              const Center(
                child: Text(
                  'Standard network SMS rates apply. Dev OTP code is 123456.',
                  style: TextStyle(color: Colors.white38, fontSize: 11),
                ),
              ),
              const SizedBox(height: 20),
            ],
          ),
        ),
      ),
    );
  }
}
