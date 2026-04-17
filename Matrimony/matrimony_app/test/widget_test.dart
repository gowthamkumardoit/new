import 'package:flutter_test/flutter_test.dart';
import 'package:matrimony_app/main.dart';

void main() {
  testWidgets('App launches smoke test', (WidgetTester tester) async {
    await tester.pumpWidget(const MatrimonyApp());
    await tester.pumpAndSettle();

    expect(find.text('Matrimony'), findsOneWidget);
  });
}
