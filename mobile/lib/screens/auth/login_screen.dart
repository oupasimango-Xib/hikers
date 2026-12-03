import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
import '../../widgets/simulator_phone_shell.dart';

class LoginScreen extends StatefulWidget {
  final Function(HikersAuthUser user) onAuthSuccess;
  final AuthService? authService;

  const LoginScreen({
    super.key,
    required this.onAuthSuccess,
    this.authService,
  });

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  late final AuthService _authService;

  final _phoneController = TextEditingController();
  final _nameController = TextEditingController();
  final _saIdController = TextEditingController();
  final _emailController = TextEditingController();
  final _vehicleController = TextEditingController();
  final _plateController = TextEditingController();
  final _prdpController = TextEditingController();
  final _otpController = TextEditingController();

  String _authMode = 'login'; // 'login' or 'register'
  String _selectedRole = 'passenger'; // 'passenger' or 'driver'
  bool _isOtpStep = false;
  bool _isLoading = false;
  String? _statusMessage;
  bool _isError = false;
  String _activeNormalizedPhone = '';

  @override
  void initState() {
    super.initState();
    _authService = widget.authService ?? AuthService();
  }

  @override
  void dispose() {
    _phoneController.dispose();
    _nameController.dispose();
    _saIdController.dispose();
    _emailController.dispose();
    _vehicleController.dispose();
    _plateController.dispose();
    _prdpController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _switchAuthMode(String mode, {String? bannerMessage, bool isError = false}) {
    setState(() {
      _authMode = mode;
      _isOtpStep = false;
      _statusMessage = bannerMessage;
      _isError = isError;
    });
  }

  Future<void> _submitForm() async {
    final rawPhone = _phoneController.text.trim();
    if (rawPhone.isEmpty) {
      setState(() {
        _statusMessage = 'Please enter your South African phone number.';
        _isError = true;
      });
      return;
    }

    if (_authMode == 'register' && _nameController.text.trim().isEmpty) {
      setState(() {
        _statusMessage = 'Please enter your full name to register.';
        _isError = true;
      });
      return;
    }

    if (_authMode == 'register' && !AuthService.isValidSaId(_saIdController.text)) {
      setState(() {
        _statusMessage = 'Please enter a valid 13-digit South African ID number.';
        _isError = true;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _statusMessage = null;
      _isError = false;
    });

    final result = await _authService.requestOtp(
      phone: rawPhone,
      role: _selectedRole,
      mode: _authMode,
    );

    if (!mounted) return;

    if (!result.ok) {
      if (result.errorCode == 'NOT_REGISTERED') {
        setState(() {
          _isLoading = false;
          _authMode = 'register';
          _statusMessage = 'Not registered yet. Please complete registration first.';
          _isError = true;
        });
        return;
      }
      if (result.errorCode == 'ALREADY_REGISTERED') {
        setState(() {
          _isLoading = false;
          _authMode = 'login';
          _statusMessage = 'Already registered! Please log in with your phone number.';
          _isError = false;
        });
        return;
      }

      setState(() {
        _isLoading = false;
        _statusMessage = result.message;
        _isError = true;
      });
      return;
    }

    setState(() {
      _isLoading = false;
      _isOtpStep = true;
      _activeNormalizedPhone = AuthService.normalizePhone(rawPhone);
      _otpController.clear();
      _statusMessage = result.message;
      _isError = false;
    });
  }

  Future<void> _submitOtp() async {
    final code = _otpController.text.trim();
    if (code.length < 4) {
      setState(() {
        _statusMessage = 'Enter the 6-digit OTP code (123456 in dev mode).';
        _isError = true;
      });
      return;
    }

    setState(() {
      _isLoading = true;
      _statusMessage = null;
      _isError = false;
    });

    final vehicleText = _vehicleController.text.trim();
    String? vehicleMake;
    String? vehicleModel;
    if (vehicleText.isNotEmpty) {
      final parts = vehicleText.split(' ');
      vehicleMake = parts.first;
      vehicleModel = parts.length > 1 ? parts.sublist(1).join(' ') : vehicleText;
    }

    final result = await _authService.verifyOtp(
      phone: _activeNormalizedPhone,
      code: code,
      role: _selectedRole,
      mode: _authMode,
      name: _authMode == 'register' ? _nameController.text.trim() : null,
      email: _authMode == 'register' ? _emailController.text.trim() : null,
      saIdNumber: _authMode == 'register' ? _saIdController.text.trim() : null,
      vehicleMake: _authMode == 'register' ? vehicleMake : null,
      vehicleModel: _authMode == 'register' ? vehicleModel : null,
      vehiclePlate: _authMode == 'register' ? _plateController.text.trim() : null,
      prdpNumber: _authMode == 'register' ? _prdpController.text.trim() : null,
    );

    if (!mounted) return;

    if (!result.ok || result.user == null) {
      setState(() {
        _isLoading = false;
        _statusMessage = result.message;
        _isError = true;
      });
      return;
    }

    setState(() => _isLoading = false);
    widget.onAuthSuccess(result.user!);
  }

  InputDecoration _inputDecoration({
    required String label,
    required IconData icon,
    String? hintText,
    String? prefixText,
  }) {
    return InputDecoration(
      labelText: label,
      hintText: hintText,
      hintStyle: const TextStyle(color: Color(0xFF475569), fontSize: 14),
      labelStyle: const TextStyle(color: Color(0xFF94A3B8), fontSize: 13),
      prefixIcon: Icon(icon, color: const Color(0xFFF59E0B), size: 20),
      prefixText: prefixText,
      prefixStyle: const TextStyle(
        color: Colors.white,
        fontWeight: FontWeight.bold,
        fontSize: 15,
      ),
      filled: true,
      fillColor: const Color(0xFF1E293B),
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFF334155)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFF334155)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFF59E0B), width: 1.5),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return SimulatorPhoneShell(
      headerLabel: _isOtpStep
          ? 'HIKERS OTP Verification'
          : _authMode == 'login'
              ? 'HIKERS Mobile Login'
              : 'HIKERS Registration',
      child: Container(
        color: const Color(0xFF0F172A),
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20.0, vertical: 16.0),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                // App Logo
                Center(
                  child: Container(
                    width: 84,
                    height: 84,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.45), width: 1.5),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withOpacity(0.35),
                          blurRadius: 16,
                          offset: const Offset(0, 8),
                        ),
                      ],
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(18),
                      child: Image.asset('assets/logo.png', fit: BoxFit.cover),
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                // Brand Title
                const Center(
                  child: Text(
                    'HIKERS',
                    style: TextStyle(
                      fontSize: 28,
                      fontWeight: FontWeight.w900,
                      color: Color(0xFFF59E0B),
                      letterSpacing: 2,
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Center(
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                    decoration: BoxDecoration(
                      color: const Color(0xFFF59E0B).withOpacity(0.12),
                      borderRadius: BorderRadius.circular(20),
                      border: Border.all(
                        color: const Color(0xFFF59E0B).withOpacity(0.3),
                      ),
                    ),
                    child: const Text(
                      '🇿🇦 South African Ride-Hailing',
                      style: TextStyle(
                        color: Color(0xFFF59E0B),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 18),

                // Status / Feedback Banner
                if (_statusMessage != null) ...[
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                    decoration: BoxDecoration(
                      color: _isError
                          ? const Color(0xFFE11D48).withOpacity(0.14)
                          : const Color(0xFF10B981).withOpacity(0.14),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: _isError
                            ? const Color(0xFFE11D48).withOpacity(0.5)
                            : const Color(0xFF10B981).withOpacity(0.5),
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(
                          _isError ? Icons.info_outline : Icons.check_circle_outline,
                          size: 16,
                          color: _isError ? const Color(0xFFFB7185) : const Color(0xFF34D399),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            _statusMessage!,
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: _isError ? const Color(0xFFFDA4AF) : const Color(0xFF6EE7B7),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                ],

                if (!_isOtpStep) ...[
                  // Login / Register Switcher Tabs
                  Container(
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: const Color(0xFF334155)),
                    ),
                    padding: const EdgeInsets.all(4),
                    child: Row(
                      children: [
                        _buildSegmentTab(
                          label: 'Login',
                          icon: Icons.login,
                          isSelected: _authMode == 'login',
                          onTap: () => _switchAuthMode('login'),
                        ),
                        _buildSegmentTab(
                          label: 'Register',
                          icon: Icons.person_add_alt_1,
                          isSelected: _authMode == 'register',
                          onTap: () => _switchAuthMode('register'),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),

                  // Role Switcher Tabs (in Register mode, or lets user see Rider vs Driver)
                  if (_authMode == 'register') ...[
                    Container(
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFF334155)),
                      ),
                      padding: const EdgeInsets.all(4),
                      child: Row(
                        children: [
                          _buildSegmentTab(
                            label: 'Rider',
                            icon: Icons.person_outline,
                            isSelected: _selectedRole == 'passenger',
                            onTap: () => setState(() => _selectedRole = 'passenger'),
                          ),
                          _buildSegmentTab(
                            label: 'Driver Partner',
                            icon: Icons.local_taxi_outlined,
                            isSelected: _selectedRole == 'driver',
                            onTap: () => setState(() => _selectedRole = 'driver'),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),

                    // Full Name
                    TextField(
                      controller: _nameController,
                      textCapitalization: TextCapitalization.words,
                      style: const TextStyle(color: Colors.white, fontSize: 15),
                      decoration: _inputDecoration(
                        label: 'Full Name',
                        hintText: 'e.g. Thabo Mbeki',
                        icon: Icons.badge_outlined,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // South African ID Number (13 digits)
                    TextField(
                      controller: _saIdController,
                      keyboardType: TextInputType.number,
                      maxLength: 13,
                      style: const TextStyle(color: Colors.white, fontSize: 15),
                      decoration: _inputDecoration(
                        label: 'South African ID Number',
                        hintText: '13 digits (e.g. 9001015009087)',
                        icon: Icons.credit_card,
                      ).copyWith(counterText: ''),
                    ),
                    const SizedBox(height: 12),

                    // Email
                    TextField(
                      controller: _emailController,
                      keyboardType: TextInputType.emailAddress,
                      style: const TextStyle(color: Colors.white, fontSize: 15),
                      decoration: _inputDecoration(
                        label: 'Email Address (Optional)',
                        hintText: 'you@example.co.za',
                        icon: Icons.email_outlined,
                      ),
                    ),
                    const SizedBox(height: 12),

                    // Driver-specific vehicle & PrDP fields
                    if (_selectedRole == 'driver') ...[
                      TextField(
                        controller: _vehicleController,
                        style: const TextStyle(color: Colors.white, fontSize: 15),
                        decoration: _inputDecoration(
                          label: 'Vehicle Make & Model',
                          hintText: 'Toyota Corolla Quest',
                          icon: Icons.directions_car_outlined,
                        ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: TextField(
                              controller: _plateController,
                              textCapitalization: TextCapitalization.characters,
                              style: const TextStyle(color: Colors.white, fontSize: 14),
                              decoration: _inputDecoration(
                                label: 'Plate',
                                hintText: 'GP 849-210',
                                icon: Icons.pin_outlined,
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: TextField(
                              controller: _prdpController,
                              textCapitalization: TextCapitalization.characters,
                              style: const TextStyle(color: Colors.white, fontSize: 14),
                              decoration: _inputDecoration(
                                label: 'PrDP No.',
                                hintText: 'PRDP-2026',
                                icon: Icons.verified_user_outlined,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                    ],
                  ],

                  // Phone Number Input
                  TextField(
                    controller: _phoneController,
                    keyboardType: TextInputType.phone,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
                    ),
                    decoration: _inputDecoration(
                      label: 'Phone Number (South Africa)',
                      hintText: '82 123 4567',
                      icon: Icons.phone_android,
                      prefixText: '+27 ',
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Primary Action Button
                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFFF59E0B),
                      foregroundColor: const Color(0xFF0F172A),
                      elevation: 4,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                      padding: const EdgeInsets.symmetric(vertical: 15),
                    ),
                    onPressed: _isLoading ? null : _submitForm,
                    child: _isLoading
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: Color(0xFF0F172A),
                            ),
                          )
                        : Text(
                            _authMode == 'login' ? 'LOGIN WITH OTP' : 'REGISTER & SEND OTP',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 1,
                            ),
                          ),
                  ),
                  const SizedBox(height: 12),

                  // Quick Registered Demo Accounts (in Login mode)
                  if (_authMode == 'login') ...[
                    const Center(
                      child: Text(
                        'Already registered demo accounts (tap to fill):',
                        style: TextStyle(color: Color(0xFF64748B), fontSize: 11),
                      ),
                    ),
                    const SizedBox(height: 8),
                    Row(
                      children: [
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () {
                              setState(() {
                                _phoneController.text = '083 123 4567';
                                _selectedRole = 'passenger';
                                _statusMessage = null;
                              });
                            },
                            style: OutlinedButton.styleFrom(
                              side: const BorderSide(color: Color(0xFF334155)),
                              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                            child: const FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                'Rider: 083 123 4567',
                                style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: OutlinedButton(
                            onPressed: () {
                              setState(() {
                                _phoneController.text = '082 111 0001';
                                _selectedRole = 'driver';
                                _statusMessage = null;
                              });
                            },
                            style: OutlinedButton.styleFrom(
                              side: const BorderSide(color: Color(0xFF334155)),
                              padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(10),
                              ),
                            ),
                            child: const FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Text(
                                'Driver: 082 111 0001',
                                style: TextStyle(color: Color(0xFF34D399), fontSize: 11),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 10),
                  ],

                  // Switch link
                  Center(
                    child: TextButton(
                      onPressed: () => _switchAuthMode(
                        _authMode == 'login' ? 'register' : 'login',
                      ),
                      child: Text(
                        _authMode == 'login'
                            ? 'Not registered yet? Create an account'
                            : 'Already registered? Sign in here',
                        style: const TextStyle(
                          color: Color(0xFFF59E0B),
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ),
                  ),
                ] else ...[
                  // OTP Verification Step
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: const Color(0xFF1E293B),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: const Color(0xFF334155)),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Text(
                          'Enter 6-Digit SMS Code',
                          style: TextStyle(
                            color: Colors.white,
                            fontWeight: FontWeight.bold,
                            fontSize: 15,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Sent to $_activeNormalizedPhone',
                          style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                        ),
                        const SizedBox(height: 14),
                        TextField(
                          controller: _otpController,
                          keyboardType: TextInputType.number,
                          maxLength: 6,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 6,
                          ),
                          decoration: _inputDecoration(
                            label: 'OTP Verification Code',
                            hintText: '123456',
                            icon: Icons.lock_outline,
                          ).copyWith(counterText: ''),
                        ),
                        const SizedBox(height: 8),
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton(
                            onPressed: () => setState(() => _otpController.text = '123456'),
                            style: TextButton.styleFrom(
                              padding: EdgeInsets.zero,
                              minimumSize: Size.zero,
                              tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                            ),
                            child: const Text(
                              'Use dev code: 123456',
                              style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),

                  ElevatedButton(
                    style: ElevatedButton.styleFrom(
                      backgroundColor: const Color(0xFF10B981),
                      foregroundColor: Colors.white,
                      elevation: 4,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                      padding: const EdgeInsets.symmetric(vertical: 15),
                    ),
                    onPressed: _isLoading ? null : _submitOtp,
                    child: _isLoading
                        ? const SizedBox(
                            width: 20,
                            height: 20,
                            child: CircularProgressIndicator(
                              strokeWidth: 2.5,
                              color: Colors.white,
                            ),
                          )
                        : Text(
                            _authMode == 'register'
                                ? 'VERIFY & COMPLETE REGISTRATION'
                                : 'VERIFY & LOGIN',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 0.8,
                            ),
                          ),
                  ),
                  const SizedBox(height: 10),
                  Center(
                    child: TextButton.icon(
                      onPressed: () => setState(() {
                        _isOtpStep = false;
                        _statusMessage = null;
                      }),
                      icon: const Icon(Icons.arrow_back, size: 15, color: Color(0xFF94A3B8)),
                      label: const Text(
                        'Back to phone details',
                        style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildSegmentTab({
    required String label,
    required IconData icon,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return Expanded(
      child: GestureDetector(
        onTap: onTap,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 6),
          decoration: BoxDecoration(
            color: isSelected ? const Color(0xFFF59E0B) : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          alignment: Alignment.center,
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 15,
                color: isSelected ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
              ),
              const SizedBox(width: 6),
              Flexible(
                child: FittedBox(
                  fit: BoxFit.scaleDown,
                  child: Text(
                    label,
                    style: TextStyle(
                      color: isSelected ? const Color(0xFF0F172A) : const Color(0xFF94A3B8),
                      fontWeight: FontWeight.bold,
                      fontSize: 13,
                    ),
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
