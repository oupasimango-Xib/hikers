import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hikers_mobile/main.dart';
import 'package:hikers_mobile/services/auth_service.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('Passenger App: splash -> enforces SA ID registration & OTP -> opens Rider booking', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      HikersApp(
        appRole: 'passenger',
        authService: AuthService(useBackend: false),
        splashDuration: const Duration(milliseconds: 200),
      ),
    );

    expect(find.text('Starting HIKERS...'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();

    expect(find.text('LOGIN WITH OTP'), findsOneWidget);

    // Unregistered login blocks & switches to Register
    await tester.enterText(find.byType(TextField).first, '071 999 8888');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Not registered yet. Please complete registration first.'), findsOneWidget);

    // Missing SA ID blocks registration
    await tester.enterText(find.widgetWithText(TextField, 'Full Name'), 'Kagiso Modise');
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Please enter a valid 13-digit South African ID number.'), findsOneWidget);

    // Valid SA ID proceeds to OTP
    await tester.enterText(
      find.widgetWithText(TextField, 'South African ID Number'),
      '9001015009087',
    );
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'OTP Verification Code'), '123456');
    await tester.ensureVisible(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.tap(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.pumpAndSettle();

    expect(find.text('Choose Ride Category'), findsOneWidget);
    expect(find.text('Driver View'), findsNothing); // Strict separation: no cross-role switch
  });

  testWidgets('Driver App: locks pending driver enrolment until admin approval', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      HikersApp(
        appRole: 'driver',
        authService: AuthService(useBackend: false),
        splashDuration: const Duration(milliseconds: 200),
      ),
    );

    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();

    // Passenger account cannot log into Driver app
    await tester.enterText(find.byType(TextField).first, '083 123 4567');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.textContaining('registered as passenger, not driver'), findsOneWidget);

    // Pending driver logs in -> dispatch is locked pending admin review
    await tester.enterText(find.byType(TextField).first, '082 111 0005');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'OTP Verification Code'), '123456');
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('ENROLMENT PENDING ADMIN REVIEW'), findsOneWidget);
    expect(find.text('DISPATCH LOCKED'), findsOneWidget);
  });

  testWidgets('Admin App: login only (no register) and approves pending driver enrolment', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      HikersApp(
        appRole: 'admin',
        authService: AuthService(useBackend: false),
        splashDuration: const Duration(milliseconds: 200),
      ),
    );

    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();

    expect(find.text('Register'), findsNothing);
    expect(find.text('Admin accounts are pre-authorized. Self-registration is disabled.'), findsOneWidget);

    await tester.enterText(find.byType(TextField).first, '082 000 0001');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(TextField, 'OTP Verification Code'), '123456');
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('HIKERS ADMIN'), findsOneWidget);
    expect(find.text('Lwazi Dlamini'), findsOneWidget);

    await tester.tap(find.text('APPROVE').first);
    await tester.pumpAndSettle();

    expect(find.text('No driver enrolments match this filter.'), findsOneWidget);
  });
}
