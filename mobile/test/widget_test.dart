import 'package:flutter_test/flutter_test.dart';
import 'package:hikers_mobile/main.dart';

void main() {
  testWidgets('HikersApp renders login and navigates to Rider and Driver views', (WidgetTester tester) async {
    await tester.pumpWidget(const HikersApp());

    expect(find.text('HIKERS'), findsOneWidget);
    expect(find.text('Rider'), findsOneWidget);
    expect(find.text('Driver Partner'), findsOneWidget);
    expect(find.text('CONTINUE WITH OTP'), findsOneWidget);

    await tester.ensureVisible(find.text('CONTINUE WITH OTP'));
    await tester.tap(find.text('CONTINUE WITH OTP'));
    await tester.pumpAndSettle();

    expect(find.text('Choose Ride Category'), findsOneWidget);
    expect(find.text('REQUEST HIKERS RIDE'), findsOneWidget);

    await tester.tap(find.text('Driver View'));
    await tester.pumpAndSettle();

    expect(find.text("Today's Earnings"), findsOneWidget);
    expect(find.text('R 620.00'), findsOneWidget);

    await tester.ensureVisible(find.text('SIMULATE INCOMING DISPATCH'));
    await tester.tap(find.text('SIMULATE INCOMING DISPATCH'));
    await tester.pumpAndSettle();

    expect(find.text('INCOMING DISPATCH'), findsOneWidget);
    expect(find.text('ACCEPT RIDE'), findsOneWidget);
  });
}
