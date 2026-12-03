import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hikers_mobile/main.dart';
import 'package:hikers_mobile/services/auth_service.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('Shows logo splash screen first, then transitions to login/register and enforces SA ID registration', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      HikersApp(
        authService: AuthService(useBackend: false),
        splashDuration: const Duration(milliseconds: 500),
      ),
    );

    // 0. Splash screen with HIKERS logo shows first
    expect(find.text('HIKERS'), findsOneWidget);
    expect(find.text('Starting HIKERS...'), findsOneWidget);
    expect(find.text('LOGIN WITH OTP'), findsNothing);

    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();

    expect(find.text('HIKERS'), findsOneWidget);
    expect(find.text('Login'), findsOneWidget);
    expect(find.text('Register'), findsOneWidget);
    expect(find.text('LOGIN WITH OTP'), findsOneWidget);

    // 1. Try logging in with an unregistered number -> blocks login & switches to Register
    await tester.enterText(find.byType(TextField).first, '071 999 8888');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Not registered yet. Please complete registration first.'), findsOneWidget);
    expect(find.text('REGISTER & SEND OTP'), findsOneWidget);

    // 2. Try registering without South African ID -> blocks and requires 13-digit SA ID
    await tester.enterText(
      find.widgetWithText(TextField, 'Full Name'),
      'Kagiso Modise',
    );
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Please enter a valid 13-digit South African ID number.'), findsOneWidget);

    // 3. Enter valid 13-digit South African ID + send OTP
    await tester.enterText(
      find.widgetWithText(TextField, 'South African ID Number'),
      '9001015009087',
    );
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Enter 6-Digit SMS Code'), findsOneWidget);

    // 3. Enter dev OTP code 123456 and complete registration
    await tester.enterText(
      find.widgetWithText(TextField, 'OTP Verification Code'),
      '123456',
    );
    await tester.ensureVisible(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.tap(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.pumpAndSettle();

    expect(find.text('Choose Ride Category'), findsOneWidget);
    expect(find.text('REQUEST HIKERS RIDE'), findsOneWidget);

    // 4. Switch to Driver View and simulate dispatch
    await tester.tap(find.text('Driver View'));
    await tester.pumpAndSettle();

    expect(find.text("Today's Earnings"), findsOneWidget);
    await tester.ensureVisible(find.text('SIMULATE INCOMING DISPATCH'));
    await tester.tap(find.text('SIMULATE INCOMING DISPATCH'));
    await tester.pumpAndSettle();

    expect(find.text('INCOMING DISPATCH'), findsOneWidget);

    // 5. Sign out and log back in with the newly registered number
    await tester.tap(find.byIcon(Icons.logout).first);
    await tester.pumpAndSettle();

    expect(find.text('LOGIN WITH OTP'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, '071 999 8888');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Enter 6-Digit SMS Code'), findsOneWidget);
    await tester.enterText(
      find.widgetWithText(TextField, 'OTP Verification Code'),
      '123456',
    );
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('Choose Ride Category'), findsOneWidget);
  });
}
