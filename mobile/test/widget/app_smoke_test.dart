import 'package:driveunify_mobile/app/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  setUpAll(() {
    GoogleFonts.config.allowRuntimeFetching = false;
  });

  setUp(() {
    SharedPreferences.setMockInitialValues(<String, Object>{});
  });

  Future<void> pumpAppAtSize(WidgetTester tester, Size size) async {
    tester.view.physicalSize = size;
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(
      const ProviderScope(
        child: DriveUnifyApp(),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> enterDemoMode(WidgetTester tester) async {
    final demoBtn = find.text('Continue in Interactive Demo');
    expect(demoBtn, findsOneWidget);
    await tester.ensureVisible(demoBtn);
    await tester.tap(demoBtn);
    await tester.pumpAndSettle();

    // Lands on HomeScreen with 5-tab bottom nav.
    expect(find.text('Home'), findsWidgets);
    expect(find.text('Files'), findsWidgets);
    expect(find.text('Hub'), findsWidgets);
    expect(find.text('Search'), findsWidgets);
    expect(find.text('Settings'), findsWidgets);
  }

  testWidgets('Full smoke flow at 390x844 with zero overflow', (tester) async {
    await pumpAppAtSize(tester, const Size(390, 844));
    await enterDemoMode(tester);

    // Switch tabs: Home -> Files -> Hub -> Search -> Settings
    await tester.tap(find.text('Files').last);
    await tester.pumpAndSettle();

    // Toggle Grid/List in FilesScreen
    final listToggle = find.byIcon(Icons.view_list_rounded);
    final gridToggle = find.byIcon(Icons.grid_view_rounded);
    if (listToggle.evaluate().isNotEmpty) {
      await tester.tap(listToggle.first);
      await tester.pumpAndSettle();
    } else if (gridToggle.evaluate().isNotEmpty) {
      await tester.tap(gridToggle.first);
      await tester.pumpAndSettle();
    }

    // Hub tab
    await tester.tap(find.text('Hub').last);
    await tester.pumpAndSettle();

    // Open Hub -> Unified Storage
    final unifiedFinder = find.text('Unified Storage');
    expect(unifiedFinder, findsWidgets);
    await tester.tap(unifiedFinder.first);
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();

    // Open Hub -> Transfer
    final transferFinder = find.textContaining('Transfer');
    expect(transferFinder, findsWidgets);
    await tester.tap(transferFinder.first);
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();

    // Open Hub -> Video Streaming
    final videoFinder = find.text('Video Streaming');
    expect(videoFinder, findsWidgets);
    await tester.tap(videoFinder.first);
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();

    // Open Hub -> Document Tools
    final toolsFinder = find.text('Document Tools');
    expect(toolsFinder, findsWidgets);
    await tester.tap(toolsFinder.first);
    await tester.pumpAndSettle();
    await tester.pageBack();
    await tester.pumpAndSettle();

    // Search tab
    await tester.tap(find.text('Search').last);
    await tester.pumpAndSettle();

    // Settings tab & toggle Theme
    await tester.tap(find.text('Settings').last);
    await tester.pumpAndSettle();

    final darkThemeFinder = find.text('Dark');
    if (darkThemeFinder.evaluate().isNotEmpty) {
      await tester.ensureVisible(darkThemeFinder.first);
      await tester.tap(darkThemeFinder.first);
      await tester.pumpAndSettle();
    }
  });

  testWidgets('Zero RenderFlex overflow at 360x800 across tabs', (tester) async {
    await pumpAppAtSize(tester, const Size(360, 800));
    await enterDemoMode(tester);

    for (final tab in ['Files', 'Hub', 'Search', 'Settings', 'Home']) {
      await tester.tap(find.text(tab).last);
      await tester.pumpAndSettle();
    }
  });
}
