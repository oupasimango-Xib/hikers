import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hikers_mobile/main.dart';
import 'package:hikers_mobile/services/auth_service.dart';
import 'package:hikers_mobile/services/photo_picker.dart';
import 'package:hikers_mobile/widgets/hikers_text_input.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  testWidgets('Passenger App: photo selfie verification, registration, trips history & profile', (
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

    // Unregistered login blocks & switches to Register
    await tester.enterText(find.byType(TextField).first, '071 999 8888');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Not registered yet. Please complete registration first.'), findsOneWidget);

    await tester.enterText(find.widgetWithText(HikersTextInput, 'e.g. Thabo Mbeki'), 'Kagiso Modise');
    await tester.enterText(
      find.widgetWithText(HikersTextInput, '13 digits (e.g. 9001015009087)'),
      '9001015009087',
    );

    // Block registration if email or selfie is missing
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();
    expect(find.text('Please enter a valid email address to register.'), findsOneWidget);

    await tester.enterText(
      find.widgetWithText(HikersTextInput, 'you@example.co.za'),
      'kagiso@hikers.co.za',
    );
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();
    expect(find.text('Please take your live selfie before registering.'), findsOneWidget);

    // Take verification selfie via camera modal
    await tester.ensureVisible(find.text('Take Selfie'));
    await tester.tap(find.text('Take Selfie'));
    await tester.pumpAndSettle();

    expect(find.text('Registration Profile Selfie'), findsOneWidget);
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();

    expect(find.text('Selfie Captured'), findsOneWidget);

    // Block registration if ID picture is not uploaded yet
    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();
    expect(
      find.text('Please upload or capture your South African ID picture before registering.'),
      findsOneWidget,
    );

    await tester.ensureVisible(find.text('ID Photo'));
    await tester.tap(find.text('ID Photo'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();
    expect(find.text('ID OK'), findsOneWidget);

    await tester.ensureVisible(find.text('REGISTER & SEND OTP'));
    await tester.tap(find.text('REGISTER & SEND OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, '123456'), '123456');
    await tester.ensureVisible(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.tap(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.pumpAndSettle();

    expect(find.text('Choose Ride Category'), findsOneWidget);
    expect(find.text('Limpopo'), findsOneWidget);
    expect(find.text('Johannesburg'), findsOneWidget);
    expect(find.text('Pretoria'), findsOneWidget);
    await tester.tap(find.text('Limpopo'));
    await tester.pumpAndSettle();
    expect(find.textContaining('Polokwane CBD'), findsWidgets);

    // Requesting a ride requires taking a live pickup picture (not a selfie)
    await tester.ensureVisible(find.textContaining('REQUEST RIDE'));
    await tester.tap(find.textContaining('REQUEST RIDE'));
    await tester.pumpAndSettle();

    expect(find.text('Live Pickup Identification Photo'), findsOneWidget);
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pump(const Duration(seconds: 2));
    await tester.pumpAndSettle();

    expect(find.text('DRIVER ASSIGNED'), findsOneWidget);
    expect(find.text('Live Pickup Picture Shared'), findsOneWidget);

    // Check Trips tab
    await tester.tap(find.text('Trips'));
    await tester.pumpAndSettle();
    expect(find.text('Your Trip Receipts & History'), findsOneWidget);

    // Check Profile tab
    await tester.tap(find.text('Profile'));
    await tester.pumpAndSettle();
    expect(find.text('Identity & Photo Verification'), findsOneWidget);
    expect(find.textContaining('Selfie Verified'), findsOneWidget);
  });

  testWidgets('Driver App: locks pending driver enrolment and shows Earnings & Docs tabs', (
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

    await tester.enterText(find.byType(TextField).first, '082 111 0005');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, '123456'), '123456');
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('ENROLMENT PENDING ADMIN REVIEW'), findsOneWidget);

    await tester.tap(find.text('Earnings'));
    await tester.pumpAndSettle();
    expect(find.text('Pure Subscription Payout (100% Driver Keep)'), findsOneWidget);
    expect(find.text('Driver Subscription & Vehicle Options'), findsOneWidget);
  });

  testWidgets('Admin App: reviews driver enrolment, passenger list, and SOS desk', (
    WidgetTester tester,
  ) async {
    final seedAuth = AuthService(useBackend: false);
    await seedAuth.requestOtp(phone: '083 777 8899', role: 'passenger', mode: 'register');
    await seedAuth.verifyOtp(
      phone: '083 777 8899',
      code: '123456',
      role: 'passenger',
      mode: 'register',
      name: 'Neo Mokoena',
      email: 'neo@hikers.co.za',
      saIdNumber: '9201015009081',
      profilePhotoUrl: buildVerifiedSnapshotDataUrl(kind: 'selfie'),
    );
    final drivers = await seedAuth.listDriversForAdmin(
      const HikersAuthUser(id: 'admin', phone: '+27820000001', name: 'Admin', role: 'safety_ops'),
    );
    await seedAuth.updateProfile(
      current: drivers.first,
      idDocumentPhotoUrl: buildVerifiedSnapshotDataUrl(kind: 'id'),
    );

    await tester.pumpWidget(
      HikersApp(
        appRole: 'admin',
        authService: seedAuth,
        splashDuration: const Duration(milliseconds: 200),
      ),
    );

    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '082 000 0001');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, '123456'), '123456');
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('HIKERS ADMIN'), findsOneWidget);
    await tester.tap(find.byKey(const Key('admin-notifications-bell')));
    await tester.pumpAndSettle();
    expect(find.text('Admin Signup & Upload Alerts'), findsOneWidget);
    expect(find.text('New Passenger Signed Up'), findsOneWidget);
    expect(find.text('Driver Uploaded Required Documents'), findsOneWidget);
    expect(find.textContaining('Neo Mokoena'), findsOneWidget);
    await tester.tap(find.text('CLOSE'));
    await tester.pumpAndSettle();
    expect(find.text('Lwazi Dlamini'), findsOneWidget);
    await tester.tap(find.text('Inspect Docs').first);
    await tester.pumpAndSettle();
    expect(find.text('VERIFICATION DOCUMENTS'), findsOneWidget);
    await tester.tap(find.text('CLOSE'));
    await tester.pumpAndSettle();
    await tester.scrollUntilVisible(
      find.text('Rendani Netshivhazwaulu'),
      200,
      scrollable: find
          .descendant(
            of: find.byType(ListView),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    expect(find.text('Rendani Netshivhazwaulu'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('admin-tab-2')));
    await tester.tap(find.byKey(const Key('admin-tab-2')));
    await tester.pumpAndSettle();
    expect(find.text('Pure-Sub MRR (0% Comm)'), findsOneWidget);
    expect(find.textContaining('Sipho Ndlovu'), findsWidgets);
    await tester.scrollUntilVisible(
      find.textContaining('Kabelo Mampa'),
      200,
      scrollable: find
          .descendant(
            of: find.byKey(const ValueKey('subs-list')),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    expect(find.textContaining('Kabelo Mampa'), findsWidgets);

    await tester.ensureVisible(find.byKey(const Key('admin-tab-3')));
    await tester.tap(find.byKey(const Key('admin-tab-3')));
    await tester.pumpAndSettle();
    expect(find.text('Naledi Sithole'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('admin-tab-4')));
    await tester.tap(find.byKey(const Key('admin-tab-4')));
    await tester.pumpAndSettle();
    expect(find.text('Emergency SOS Desk'), findsOneWidget);
    expect(find.text('DISPATCH RESPONSE'), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('admin-tab-5')));
    await tester.tap(find.byKey(const Key('admin-tab-5')));
    await tester.pumpAndSettle();
    expect(find.text('South Africa ZAR Revenue & Stats'), findsOneWidget);
    expect(find.text('GROSS PLATFORM ZAR VOLUME'), findsOneWidget);
  });

  testWidgets('Passenger App: blocks ride request for unverified account until verified in Profile', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(
      HikersApp(
        appRole: 'passenger',
        authService: AuthService(useBackend: false),
        splashDuration: const Duration(milliseconds: 200),
      ),
    );

    await tester.pump(const Duration(milliseconds: 200));
    await tester.pumpAndSettle();

    await tester.enterText(find.byType(TextField).first, '083 234 5678');
    await tester.ensureVisible(find.text('LOGIN WITH OTP'));
    await tester.tap(find.text('LOGIN WITH OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, '123456'), '123456');
    await tester.ensureVisible(find.text('VERIFY & LOGIN'));
    await tester.tap(find.text('VERIFY & LOGIN'));
    await tester.pumpAndSettle();

    expect(find.text('VERIFY ACCOUNT TO REQUEST RIDE'), findsOneWidget);
    await tester.ensureVisible(find.text('VERIFY ACCOUNT TO REQUEST RIDE'));
    await tester.tap(find.text('VERIFY ACCOUNT TO REQUEST RIDE'));
    await tester.pumpAndSettle();

    expect(find.text('Identity & Photo Verification'), findsOneWidget);
    await tester.ensureVisible(find.text('TAKE VERIFICATION SELFIE'));
    await tester.tap(find.text('TAKE VERIFICATION SELFIE'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();

    // Still needs SA ID picture to finish verification
    await tester.ensureVisible(find.text('CAPTURE SA ID CARD PHOTO'));
    await tester.tap(find.text('CAPTURE SA ID CARD PHOTO'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pump(const Duration(seconds: 5));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Ride'));
    await tester.pumpAndSettle();
    expect(find.textContaining('REQUEST RIDE'), findsOneWidget);

    await tester.ensureVisible(find.textContaining('REQUEST RIDE'));
    await tester.tap(find.textContaining('REQUEST RIDE'));
    await tester.pumpAndSettle();
    expect(find.text('Live Pickup Identification Photo'), findsOneWidget);
  });

  testWidgets('Driver App: requires live picture and subscription plan selection on registration', (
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

    await tester.tap(find.text('Enrol'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, 'e.g. Thabo Mbeki'), 'Bongani Dube');
    await tester.enterText(
      find.widgetWithText(HikersTextInput, '13 digits (e.g. 9001015009087)'),
      '8901015009081',
    );
    await tester.enterText(
      find.widgetWithText(HikersTextInput, 'you@example.co.za'),
      'bongani@hikers.co.za',
    );
    await tester.enterText(find.widgetWithText(HikersTextInput, 'ZA-DL-8902'), 'ZA-DL-4455');
    await tester.enterText(find.widgetWithText(HikersTextInput, 'PRDP-2026'), 'PRDP-GP-77');
    await tester.enterText(find.widgetWithText(HikersTextInput, 'Toyota Corolla'), 'Toyota Hilux');
    await tester.enterText(find.widgetWithText(HikersTextInput, 'GP 849'), 'GP 777');
    await tester.enterText(find.widgetWithText(HikersTextInput, '82 123 4567'), '082 555 4433');

    // Selecting Fleet Unlimited subscription plan
    await tester.ensureVisible(find.text('Fleet Unlimited'));
    await tester.tap(find.text('Fleet Unlimited'));
    await tester.pumpAndSettle();

    // Blocking driver registration before taking a picture
    await tester.ensureVisible(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.tap(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.pumpAndSettle();
    expect(
      find.text('Driver enrolment requires taking a live verification picture.'),
      findsOneWidget,
    );

    // Capturing live picture, SA ID / PrDP photo, and Vehicle photo
    await tester.ensureVisible(find.text('Take Picture'));
    await tester.tap(find.text('Take Picture'));
    await tester.pumpAndSettle();
    expect(find.text('Driver Live Picture Verification'), findsOneWidget);
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();
    expect(find.text('Picture Captured'), findsOneWidget);

    // Block driver enrolment until ID & Vehicle photos are uploaded
    await tester.ensureVisible(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.tap(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.pumpAndSettle();
    expect(
      find.text('Driver enrolment requires uploading your SA ID / PrDP and Vehicle photos.'),
      findsOneWidget,
    );

    await tester.ensureVisible(find.text('ID Photo'));
    await tester.tap(find.text('ID Photo'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();
    expect(find.text('ID OK'), findsOneWidget);

    await tester.ensureVisible(find.text('Vehicle Photo'));
    await tester.tap(find.text('Vehicle Photo'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('Take Instant Verification Snapshot'));
    await tester.tap(find.text('Take Instant Verification Snapshot'));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.text('CONFIRM PHOTO'));
    await tester.tap(find.text('CONFIRM PHOTO'));
    await tester.pumpAndSettle();
    expect(find.text('Vehicle OK'), findsOneWidget);

    await tester.ensureVisible(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.tap(find.text('SUBMIT ENROLMENT & OTP'));
    await tester.pumpAndSettle();

    await tester.enterText(find.widgetWithText(HikersTextInput, '123456'), '123456');
    await tester.ensureVisible(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.tap(find.text('VERIFY & COMPLETE REGISTRATION'));
    await tester.pumpAndSettle();

    expect(find.text('ENROLMENT PENDING ADMIN REVIEW'), findsOneWidget);
    expect(find.textContaining('Fleet Unlimited (R1499/mo)'), findsOneWidget);
  });
}
