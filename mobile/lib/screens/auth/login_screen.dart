import 'package:flutter/material.dart';
import '../../services/auth_service.dart';
import '../../widgets/hikers_text_input.dart';
import '../../widgets/photo_verification_modal.dart';
import '../../widgets/simulator_phone_shell.dart';

class LoginScreen extends StatefulWidget {
  final String appRole; // 'passenger' | 'driver' | 'admin'
  final Function(HikersAuthUser user) onAuthSuccess;
  final AuthService? authService;

  const LoginScreen({
    super.key,
    this.appRole = 'passenger',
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
  final _licenseController = TextEditingController();
  final _vehicleController = TextEditingController();
  final _plateController = TextEditingController();
  final _prdpController = TextEditingController();
  final _otpController = TextEditingController();

  String _authMode = 'login'; // 'login' or 'register'
  String _vehicleClass = 'standard';
  String _subscriptionPlan = 'monthly_pro'; // 'weekly_starter' | 'monthly_pro' | 'fleet_unlimited'
  String _vehiclePlanType = 'own_car'; // 'own_car' | 'vehicle_finance' | 'long_term_rental'
  int _monthlyKmPackage = 5000;
  bool _isOtpStep = false;

  double get _selectedSubscriptionFee {
    switch (_subscriptionPlan) {
      case 'weekly_starter':
        return 299.0;
      case 'fleet_unlimited':
        return 1499.0;
      default:
        return 999.0;
    }
  }
  bool _isLoading = false;
  String? _statusMessage;
  bool _isError = false;
  String _activeNormalizedPhone = '';
  String? _selfiePhotoUrl;
  String? _idPhotoUrl;
  String? _vehiclePhotoUrl;

  bool get _allowRegistration => widget.appRole != 'admin';

  String get _portalBadge {
    switch (widget.appRole) {
      case 'driver':
        return 'Driver Partner Enrolment & Dispatch';
      case 'admin':
        return 'HIKERS Fleet & Safety Command Portal';
      default:
        return 'ZA • South African Passenger Portal';
    }
  }

  String get _headerLabel {
    if (_isOtpStep) return 'HIKERS 2FA Verification';
    switch (widget.appRole) {
      case 'driver':
        return _authMode == 'login' ? 'HIKERS Driver Login' : 'Driver Enrolment';
      case 'admin':
        return 'HIKERS Admin Security Gate';
      default:
        return _authMode == 'login' ? 'HIKERS Passenger Login' : 'Passenger Registration';
    }
  }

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
    _licenseController.dispose();
    _vehicleController.dispose();
    _plateController.dispose();
    _prdpController.dispose();
    _otpController.dispose();
    super.dispose();
  }

  void _switchAuthMode(String mode, {String? bannerMessage, bool isError = false}) {
    if (!_allowRegistration && mode == 'register') return;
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

    if (_authMode == 'register') {
      if (_nameController.text.trim().isEmpty) {
        setState(() {
          _statusMessage = 'Please enter your full name to register.';
          _isError = true;
        });
        return;
      }
      if (!AuthService.isValidSaId(_saIdController.text)) {
        setState(() {
          _statusMessage = 'Please enter a valid 13-digit South African ID number.';
          _isError = true;
        });
        return;
      }
      final emailText = _emailController.text.trim();
      if (emailText.isEmpty || !emailText.contains('@') || !emailText.contains('.')) {
        setState(() {
          _statusMessage = 'Please enter a valid email address to register.';
          _isError = true;
        });
        return;
      }
      if (_selfiePhotoUrl == null || _selfiePhotoUrl!.isEmpty) {
        setState(() {
          _statusMessage = widget.appRole == 'driver'
              ? 'Driver enrolment requires taking a live verification picture.'
              : 'Please take your live selfie before registering.';
          _isError = true;
        });
        return;
      }
      if (_idPhotoUrl == null || _idPhotoUrl!.isEmpty) {
        setState(() {
          _statusMessage = widget.appRole == 'driver'
              ? 'Driver enrolment requires uploading your SA ID / PrDP and Vehicle photos.'
              : 'Please upload or capture your South African ID picture before registering.';
          _isError = true;
        });
        return;
      }
      if (widget.appRole == 'driver') {
        if (_licenseController.text.trim().isEmpty ||
            _prdpController.text.trim().isEmpty ||
            _vehicleController.text.trim().isEmpty ||
            _plateController.text.trim().isEmpty) {
          setState(() {
            _statusMessage =
                'Driver enrolment requires License No., PrDP No., Vehicle, and Number Plate.';
            _isError = true;
          });
          return;
        }
        if (_vehiclePhotoUrl == null || _vehiclePhotoUrl!.isEmpty) {
          setState(() {
            _statusMessage =
                'Driver enrolment requires uploading your SA ID / PrDP and Vehicle photos.';
            _isError = true;
          });
          return;
        }
      }
    }

    setState(() {
      _isLoading = true;
      _statusMessage = null;
      _isError = false;
    });

    final result = await _authService.requestOtp(
      phone: rawPhone,
      role: widget.appRole,
      mode: _authMode,
    );

    if (!mounted) return;

    if (!result.ok) {
      if (result.errorCode == 'NOT_REGISTERED') {
        setState(() {
          _isLoading = false;
          if (_allowRegistration) {
            _authMode = 'register';
            _statusMessage = 'Not registered yet. Please complete registration first.';
          } else {
            _statusMessage = 'Admin account not found. Contact Security Ops.';
          }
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
      role: widget.appRole,
      mode: _authMode,
      name: _authMode == 'register' ? _nameController.text.trim() : null,
      email: _authMode == 'register' ? _emailController.text.trim() : null,
      saIdNumber: _authMode == 'register' ? _saIdController.text.trim() : null,
      licenseNumber: _authMode == 'register' ? _licenseController.text.trim() : null,
      vehicleMake: _authMode == 'register' ? vehicleMake : null,
      vehicleModel: _authMode == 'register' ? vehicleModel : null,
      vehiclePlate: _authMode == 'register' ? _plateController.text.trim() : null,
      vehicleClass: _authMode == 'register' ? _vehicleClass : null,
      prdpNumber: _authMode == 'register' ? _prdpController.text.trim() : null,
      profilePhotoUrl: _authMode == 'register' ? _selfiePhotoUrl : null,
      idDocumentPhotoUrl: _authMode == 'register' ? _idPhotoUrl : null,
      vehiclePhotoUrl: _authMode == 'register' ? _vehiclePhotoUrl : null,
      subscriptionPlan:
          _authMode == 'register' && widget.appRole == 'driver' ? _subscriptionPlan : null,
      subscriptionFeeZar:
          _authMode == 'register' && widget.appRole == 'driver' ? _selectedSubscriptionFee : null,
      vehiclePlanType:
          _authMode == 'register' && widget.appRole == 'driver' ? _vehiclePlanType : null,
      monthlyKmPackage: _authMode == 'register' &&
              widget.appRole == 'driver' &&
              _vehiclePlanType == 'long_term_rental'
          ? _monthlyKmPackage
          : null,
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

  Widget _buildInputField({
    required TextEditingController controller,
    required String label,
    required IconData icon,
    String? hintText,
    String? prefixText,
    TextInputType keyboardType = TextInputType.text,
    TextCapitalization textCapitalization = TextCapitalization.none,
    int? maxLength,
    TextStyle? textStyle,
  }) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Padding(
          padding: const EdgeInsets.only(left: 4, bottom: 6),
          child: Text(
            label,
            style: const TextStyle(
              color: Color(0xFF94A3B8),
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
          decoration: BoxDecoration(
            color: const Color(0xFF1E293B),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFF334155)),
          ),
          child: Row(
            children: [
              Icon(icon, color: const Color(0xFFF59E0B), size: 19),
              const SizedBox(width: 10),
              if (prefixText != null) ...[
                Text(
                  prefixText,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.bold,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(width: 6),
              ],
              Expanded(
                child: HikersTextInput(
                  controller: controller,
                  hintText: hintText ?? '',
                  keyboardType: keyboardType,
                  textCapitalization: textCapitalization,
                  maxLength: maxLength,
                  style: textStyle ?? const TextStyle(color: Colors.white, fontSize: 15),
                  hintStyle: const TextStyle(color: Color(0xFF475569), fontSize: 14),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return SimulatorPhoneShell(
      headerLabel: _headerLabel,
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
                      border: Border.all(
                        color: const Color(0xFFF59E0B).withOpacity(0.45),
                        width: 1.5,
                      ),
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
                const SizedBox(height: 12),

                // Brand Title
                Center(
                  child: Text(
                    widget.appRole == 'admin'
                        ? 'HIKERS OPS'
                        : widget.appRole == 'driver'
                            ? 'HIKERS DRIVER'
                            : 'HIKERS',
                    style: const TextStyle(
                      fontSize: 26,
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
                    child: Text(
                      _portalBadge,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Color(0xFFF59E0B),
                        fontSize: 11,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 16),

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
                  // Login / Register Switcher Tabs (Hidden on strict Admin app)
                  if (_allowRegistration) ...[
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
                            label: widget.appRole == 'driver' ? 'Enrol' : 'Register',
                            icon: Icons.person_add_alt_1,
                            isSelected: _authMode == 'register',
                            onTap: () => _switchAuthMode('register'),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                  ] else ...[
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: const Color(0xFF334155)),
                      ),
                      child: const Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Icon(Icons.lock, size: 15, color: Color(0xFFF59E0B)),
                              SizedBox(width: 8),
                              Expanded(
                                child: Text(
                                  'Admin accounts are pre-authorized. Self-registration is disabled.',
                                  style: TextStyle(color: Color(0xFFCBD5E1), fontSize: 11, fontWeight: FontWeight.w600),
                                ),
                              ),
                            ],
                          ),
                          SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            runSpacing: 6,
                            children: [
                              _AdminFeaturePill(label: 'Live Car Map'),
                              _AdminFeaturePill(label: 'Selfie + SA ID KYC'),
                              _AdminFeaturePill(label: '24/7 SOS Desk'),
                            ],
                          ),
                          SizedBox(height: 8),
                          Text(
                            'HQ Support: support@hikers.co.za • WhatsApp: 076 556 8165',
                            style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 14),
                  ],

                  // Registration / Enrolment fields
                  if (_authMode == 'register' && _allowRegistration) ...[
                    _buildInputField(
                      controller: _nameController,
                      label: 'Full Name',
                      hintText: 'e.g. Thabo Mbeki',
                      icon: Icons.badge_outlined,
                      textCapitalization: TextCapitalization.words,
                    ),
                    const SizedBox(height: 12),

                    _buildInputField(
                      controller: _saIdController,
                      label: 'South African ID Number',
                      hintText: '13 digits (e.g. 9001015009087)',
                      icon: Icons.credit_card,
                      keyboardType: TextInputType.number,
                      maxLength: 13,
                    ),
                    const SizedBox(height: 12),

                    _buildInputField(
                      controller: _emailController,
                      label: 'Email Address',
                      hintText: 'you@example.co.za',
                      icon: Icons.email_outlined,
                      keyboardType: TextInputType.emailAddress,
                    ),
                    const SizedBox(height: 12),

                    if (widget.appRole == 'driver') ...[
                      Row(
                        children: [
                          Expanded(
                            child: _buildInputField(
                              controller: _licenseController,
                              label: 'License No.',
                              hintText: 'ZA-DL-8902',
                              icon: Icons.assignment_ind_outlined,
                              textCapitalization: TextCapitalization.characters,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _buildInputField(
                              controller: _prdpController,
                              label: 'PrDP No.',
                              hintText: 'PRDP-2026',
                              icon: Icons.verified_user_outlined,
                              textCapitalization: TextCapitalization.characters,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            flex: 2,
                            child: _buildInputField(
                              controller: _vehicleController,
                              label: 'Vehicle',
                              hintText: 'Toyota Corolla',
                              icon: Icons.directions_car_outlined,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: _buildInputField(
                              controller: _plateController,
                              label: 'Plate',
                              hintText: 'GP 849',
                              icon: Icons.pin_outlined,
                              textCapitalization: TextCapitalization.characters,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1E293B),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFF334155)),
                        ),
                        child: Row(
                          children: [
                            const Text(
                              'Vehicle Class:',
                              style: TextStyle(color: Color(0xFF94A3B8), fontSize: 12),
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: DropdownButton<String>(
                                isExpanded: true,
                                isDense: true,
                                alignment: AlignmentDirectional.centerEnd,
                                value: _vehicleClass,
                                dropdownColor: const Color(0xFF1E293B),
                                style: const TextStyle(
                                  color: Color(0xFFF59E0B),
                                  fontWeight: FontWeight.bold,
                                  fontSize: 12,
                                ),
                                underline: const SizedBox(),
                                items: const [
                                  DropdownMenuItem(value: 'standard', child: Text('Standard', overflow: TextOverflow.ellipsis)),
                                  DropdownMenuItem(value: 'comfort', child: Text('Comfort', overflow: TextOverflow.ellipsis)),
                                  DropdownMenuItem(value: 'xl', child: Text('XL 7-Seater', overflow: TextOverflow.ellipsis)),
                                  DropdownMenuItem(value: 'bakkie', child: Text('HIKERS Bakkie', overflow: TextOverflow.ellipsis)),
                                ],
                                onChanged: (v) {
                                  if (v != null) setState(() => _vehicleClass = v);
                                },
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1E293B),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.45)),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            const Text(
                              'Choose Subscription Plan (0% Commission)',
                              style: TextStyle(
                                color: Colors.white,
                                fontWeight: FontWeight.bold,
                                fontSize: 12,
                              ),
                            ),
                            const SizedBox(height: 4),
                            const Text(
                              'Keep 100% of passenger fares — pick your weekly or monthly plan.',
                              style: TextStyle(color: Color(0xFF94A3B8), fontSize: 10),
                            ),
                            const SizedBox(height: 8),
                            ...[
                              {
                                'id': 'weekly_starter',
                                'title': 'Starter Weekly',
                                'price': 'R299/wk',
                                'desc': '0% Commission • Flexible Weekly',
                              },
                              {
                                'id': 'monthly_pro',
                                'title': 'Pro Monthly',
                                'price': 'R999/mo',
                                'desc': '0% Commission • Full Dispatch',
                              },
                              {
                                'id': 'fleet_unlimited',
                                'title': 'Fleet Unlimited',
                                'price': 'R1,499/mo',
                                'desc': 'Priority Dispatch & Rental Perks',
                              },
                            ].map((plan) {
                              final isSelected = _subscriptionPlan == plan['id'];
                              return GestureDetector(
                                onTap: () => setState(() => _subscriptionPlan = plan['id']!),
                                child: Container(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? const Color(0xFFF59E0B).withOpacity(0.16)
                                        : const Color(0xFF0F172A),
                                    borderRadius: BorderRadius.circular(10),
                                    border: Border.all(
                                      color: isSelected
                                          ? const Color(0xFFF59E0B)
                                          : const Color(0xFF334155),
                                    ),
                                  ),
                                  child: Row(
                                    children: [
                                      Icon(
                                        isSelected
                                            ? Icons.radio_button_checked
                                            : Icons.radio_button_off,
                                        size: 16,
                                        color: isSelected
                                            ? const Color(0xFFF59E0B)
                                            : const Color(0xFF64748B),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              plan['title']!,
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontWeight: FontWeight.bold,
                                                fontSize: 11,
                                              ),
                                            ),
                                            Text(
                                              plan['desc']!,
                                              style: const TextStyle(
                                                color: Color(0xFF94A3B8),
                                                fontSize: 10,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 6),
                                      Text(
                                        plan['price']!,
                                        style: TextStyle(
                                          color: isSelected
                                              ? const Color(0xFFF59E0B)
                                              : const Color(0xFF34D399),
                                          fontWeight: FontWeight.w900,
                                          fontFamily: 'monospace',
                                          fontSize: 11,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              );
                            }),
                            const SizedBox(height: 4),
                            Row(
                              children: [
                                const Text(
                                  'Vehicle Plan:',
                                  style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                                ),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: DropdownButton<String>(
                                    isExpanded: true,
                                    isDense: true,
                                    alignment: AlignmentDirectional.centerEnd,
                                    value: _vehiclePlanType,
                                    dropdownColor: const Color(0xFF1E293B),
                                    style: const TextStyle(
                                      color: Color(0xFFF59E0B),
                                      fontWeight: FontWeight.bold,
                                      fontSize: 11,
                                    ),
                                    underline: const SizedBox(),
                                    items: const [
                                      DropdownMenuItem(value: 'own_car', child: Text('Own Car (0% Comm)', overflow: TextOverflow.ellipsis)),
                                      DropdownMenuItem(value: 'vehicle_finance', child: Text('Vehicle Finance', overflow: TextOverflow.ellipsis)),
                                      DropdownMenuItem(value: 'long_term_rental', child: Text('Long-Term Rental', overflow: TextOverflow.ellipsis)),
                                    ],
                                    onChanged: (v) {
                                      if (v != null) setState(() => _vehiclePlanType = v);
                                    },
                                  ),
                                ),
                              ],
                            ),
                            if (_vehiclePlanType == 'long_term_rental') ...[
                              const SizedBox(height: 6),
                              Row(
                                children: [
                                  const Text(
                                    'Monthly KM:',
                                    style: TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: DropdownButton<int>(
                                      isExpanded: true,
                                      isDense: true,
                                      alignment: AlignmentDirectional.centerEnd,
                                      value: _monthlyKmPackage,
                                      dropdownColor: const Color(0xFF1E293B),
                                      style: const TextStyle(
                                        color: Color(0xFF34D399),
                                        fontWeight: FontWeight.bold,
                                        fontSize: 11,
                                      ),
                                      underline: const SizedBox(),
                                      items: const [
                                        DropdownMenuItem(value: 3000, child: Text('3,000 km/mo')),
                                        DropdownMenuItem(value: 5000, child: Text('5,000 km/mo')),
                                        DropdownMenuItem(value: 8000, child: Text('8,000 km/mo')),
                                      ],
                                      onChanged: (v) {
                                        if (v != null) setState(() => _monthlyKmPackage = v);
                                      },
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],

                    // Live Photo Verification (Selfie + Optional ID / Vehicle Photo)
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(
                          color: _selfiePhotoUrl != null
                              ? const Color(0xFF10B981)
                              : const Color(0xFF334155),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(
                            widget.appRole == 'driver'
                                ? 'Driver Picture & Doc Capture (Picture Required)'
                                : 'Camera Identity Verification',
                            style: const TextStyle(
                              color: Colors.white,
                              fontWeight: FontWeight.bold,
                              fontSize: 12,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            widget.appRole == 'driver'
                                ? 'Take a live picture of yourself (used as your driver profile photo), plus ID/PrDP.'
                                : 'Take a live selfie (saved as your profile picture) for verified ride requests.',
                            style: const TextStyle(color: Color(0xFF94A3B8), fontSize: 11),
                          ),
                          const SizedBox(height: 10),
                          Row(
                            children: [
                              VerificationPhotoThumbnail(
                                dataUrl: _selfiePhotoUrl,
                                size: 44,
                                fallbackIcon: Icons.face,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: OutlinedButton.icon(
                                  onPressed: () async {
                                    final res = await showPhotoVerificationModal(
                                      context,
                                      title: widget.appRole == 'driver'
                                          ? 'Driver Live Picture Verification'
                                          : 'Registration Profile Selfie',
                                      subtitle: widget.appRole == 'driver'
                                          ? 'Take a clear live picture of yourself for Admin approval and passenger pickup verification.'
                                          : 'Take a live selfie with your front camera. This becomes your verified HIKERS profile picture.',
                                      kind: 'selfie',
                                      existingPhoto: _selfiePhotoUrl,
                                    );
                                    if (res != null && mounted) {
                                      setState(() => _selfiePhotoUrl = res);
                                    }
                                  },
                                  icon: Icon(
                                    _selfiePhotoUrl != null ? Icons.check_circle : Icons.camera_alt,
                                    size: 15,
                                    color: _selfiePhotoUrl != null
                                        ? const Color(0xFF34D399)
                                        : const Color(0xFFF59E0B),
                                  ),
                                  label: FittedBox(
                                    fit: BoxFit.scaleDown,
                                    child: Text(
                                      widget.appRole == 'driver'
                                          ? (_selfiePhotoUrl != null
                                              ? 'Picture Captured'
                                              : 'Take Picture')
                                          : (_selfiePhotoUrl != null
                                              ? 'Selfie Captured'
                                              : 'Take Selfie'),
                                      style: TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.bold,
                                        color: _selfiePhotoUrl != null
                                            ? const Color(0xFF34D399)
                                            : const Color(0xFFF59E0B),
                                      ),
                                    ),
                                  ),
                                  style: OutlinedButton.styleFrom(
                                    side: const BorderSide(color: Color(0xFF334155)),
                                    padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 8),
                                    shape: RoundedRectangleBorder(
                                      borderRadius: BorderRadius.circular(10),
                                    ),
                                  ),
                                ),
                              ),
                              if (widget.appRole == 'driver') ...[
                                const SizedBox(width: 6),
                                Icon(
                                  (_idPhotoUrl != null && _vehiclePhotoUrl != null)
                                      ? Icons.verified
                                      : Icons.upload_file,
                                  size: 16,
                                  color: (_idPhotoUrl != null && _vehiclePhotoUrl != null)
                                      ? const Color(0xFF34D399)
                                      : const Color(0xFFF59E0B),
                                ),
                              ],
                            ],
                          ),
                          if (widget.appRole == 'driver' || widget.appRole == 'passenger') ...[
                            const SizedBox(height: 8),
                            Row(
                              children: [
                                Expanded(
                                  child: OutlinedButton.icon(
                                    onPressed: () async {
                                      final res = await showPhotoVerificationModal(
                                        context,
                                        title: 'SA ID / PrDP Document Photo',
                                        subtitle:
                                            'Capture clear photo of your SA ID or PrDP card.',
                                        kind: 'id',
                                        existingPhoto: _idPhotoUrl,
                                      );
                                      if (res != null && mounted) {
                                        setState(() => _idPhotoUrl = res);
                                      }
                                    },
                                    icon: Icon(
                                      _idPhotoUrl != null
                                          ? Icons.check_circle
                                          : Icons.credit_card,
                                      size: 14,
                                      color: _idPhotoUrl != null
                                          ? const Color(0xFF34D399)
                                          : const Color(0xFFF59E0B),
                                    ),
                                    label: FittedBox(
                                      fit: BoxFit.scaleDown,
                                      child: Text(
                                        _idPhotoUrl != null ? 'ID OK' : 'ID Photo',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.bold,
                                          color: _idPhotoUrl != null
                                              ? const Color(0xFF34D399)
                                              : const Color(0xFFF59E0B),
                                        ),
                                      ),
                                    ),
                                    style: OutlinedButton.styleFrom(
                                      side: BorderSide(
                                        color: _idPhotoUrl != null
                                            ? const Color(0xFF10B981)
                                            : const Color(0xFF334155),
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                          vertical: 8, horizontal: 8),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                    ),
                                  ),
                                ),
                                if (widget.appRole == 'driver') ...[
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: OutlinedButton.icon(
                                      onPressed: () async {
                                        final res = await showPhotoVerificationModal(
                                          context,
                                          title: 'Vehicle Exterior & Plate Photo',
                                          subtitle:
                                              'Capture clear photo of your vehicle & license plate.',
                                          kind: 'vehicle',
                                          existingPhoto: _vehiclePhotoUrl,
                                        );
                                        if (res != null && mounted) {
                                          setState(() => _vehiclePhotoUrl = res);
                                        }
                                      },
                                      icon: Icon(
                                        _vehiclePhotoUrl != null
                                            ? Icons.check_circle
                                            : Icons.directions_car,
                                        size: 14,
                                        color: _vehiclePhotoUrl != null
                                            ? const Color(0xFF34D399)
                                            : const Color(0xFFF59E0B),
                                      ),
                                      label: FittedBox(
                                        fit: BoxFit.scaleDown,
                                        child: Text(
                                          _vehiclePhotoUrl != null
                                              ? 'Vehicle OK'
                                              : 'Vehicle Photo',
                                          style: TextStyle(
                                            fontSize: 11,
                                            fontWeight: FontWeight.bold,
                                            color: _vehiclePhotoUrl != null
                                                ? const Color(0xFF34D399)
                                                : const Color(0xFFF59E0B),
                                          ),
                                        ),
                                      ),
                                      style: OutlinedButton.styleFrom(
                                        side: BorderSide(
                                          color: _vehiclePhotoUrl != null
                                              ? const Color(0xFF10B981)
                                              : const Color(0xFF334155),
                                        ),
                                        padding: const EdgeInsets.symmetric(
                                            vertical: 8, horizontal: 8),
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ],
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                  ],

                  // Phone Number Input
                  _buildInputField(
                    controller: _phoneController,
                    label: 'Phone Number (South Africa)',
                    hintText: '82 123 4567',
                    icon: Icons.phone_android,
                    prefixText: '+27',
                    keyboardType: TextInputType.phone,
                    textStyle: const TextStyle(
                      color: Colors.white,
                      fontSize: 15,
                      fontWeight: FontWeight.w600,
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
                            _authMode == 'login'
                                ? 'LOGIN WITH OTP'
                                : widget.appRole == 'driver'
                                    ? 'SUBMIT ENROLMENT & OTP'
                                    : 'REGISTER & SEND OTP',
                            style: const TextStyle(
                              fontSize: 14,
                              fontWeight: FontWeight.w900,
                              letterSpacing: 0.9,
                            ),
                          ),
                  ),
                  const SizedBox(height: 12),

                  // Portal-specific Quick Demo Account Chips
                  if (_authMode == 'login') ...[
                    const Center(
                      child: Text(
                        'Demo account for this app (tap to fill):',
                        style: TextStyle(color: Color(0xFF64748B), fontSize: 11),
                      ),
                    ),
                    const SizedBox(height: 8),
                    if (widget.appRole == 'passenger')
                      OutlinedButton(
                        onPressed: () => setState(() {
                          _phoneController.text = '083 123 4567';
                          _statusMessage = null;
                        }),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFF334155)),
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        child: const Text(
                          'Demo Passenger: 083 123 4567',
                          style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                        ),
                      )
                    else if (widget.appRole == 'driver')
                      Row(
                        children: [
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => setState(() {
                                _phoneController.text = '082 111 0001';
                                _statusMessage = null;
                              }),
                              style: OutlinedButton.styleFrom(
                                side: const BorderSide(color: Color(0xFF334155)),
                                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                              child: const FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  'Verified: 082 111 0001',
                                  style: TextStyle(color: Color(0xFF34D399), fontSize: 11),
                                ),
                              ),
                            ),
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: OutlinedButton(
                              onPressed: () => setState(() {
                                _phoneController.text = '082 111 0005';
                                _statusMessage = null;
                              }),
                              style: OutlinedButton.styleFrom(
                                side: const BorderSide(color: Color(0xFF334155)),
                                padding: const EdgeInsets.symmetric(vertical: 8, horizontal: 6),
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                              ),
                              child: const FittedBox(
                                fit: BoxFit.scaleDown,
                                child: Text(
                                  'Pending: 082 111 0005',
                                  style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                                ),
                              ),
                            ),
                          ),
                        ],
                      )
                    else
                      OutlinedButton(
                        onPressed: () => setState(() {
                          _phoneController.text = '082 000 0001';
                          _statusMessage = null;
                        }),
                        style: OutlinedButton.styleFrom(
                          side: const BorderSide(color: Color(0xFF334155)),
                          padding: const EdgeInsets.symmetric(vertical: 8),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        ),
                        child: const Text(
                          'Demo Safety Admin: 082 000 0001',
                          style: TextStyle(color: Color(0xFFF59E0B), fontSize: 11),
                        ),
                      ),
                    const SizedBox(height: 8),
                  ],

                  if (_allowRegistration)
                    Center(
                      child: TextButton(
                        onPressed: () => _switchAuthMode(
                          _authMode == 'login' ? 'register' : 'login',
                        ),
                        child: Text(
                          _authMode == 'login'
                              ? (widget.appRole == 'driver'
                                  ? 'New driver? Apply for enrolment'
                                  : 'Not registered yet? Create an account')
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
                        _buildInputField(
                          controller: _otpController,
                          label: 'OTP Verification Code',
                          hintText: '123456',
                          icon: Icons.lock_outline,
                          keyboardType: TextInputType.number,
                          maxLength: 6,
                          textStyle: const TextStyle(
                            color: Colors.white,
                            fontSize: 20,
                            fontWeight: FontWeight.bold,
                            letterSpacing: 6,
                          ),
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

class _AdminFeaturePill extends StatelessWidget {
  final String label;
  const _AdminFeaturePill({required this.label});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: const Color(0xFF0F172A),
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: const Color(0xFFF59E0B).withOpacity(0.35)),
      ),
      child: Text(
        label,
        style: const TextStyle(
          color: Color(0xFFFCD34D),
          fontSize: 10,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }
}
