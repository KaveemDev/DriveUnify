import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../features/auth/login_screen.dart';
import '../features/dashboard/files_screen.dart';
import '../features/dashboard/home_screen.dart';
import '../features/hub/hub_screen.dart';
import '../features/office_tools/office_suite_screen.dart';
import '../features/office_tools/office_tools_screen.dart';
import '../features/office_tools/tool_workspace_screen.dart';
import '../features/search/search_screen.dart';
import '../features/settings/settings_screen.dart';
import '../features/settings/support_screen.dart';
import '../features/transfer/transfer_screen.dart';
import '../features/unified_storage/unified_storage_screen.dart';
import '../features/video_streaming/video_streaming_screen.dart';
import '../providers/auth_provider.dart';
import '../services/office_tools_engine.dart';
import 'app_shell.dart';

final _rootNavigatorKey = GlobalKey<NavigatorState>();

final appRouterProvider = Provider<GoRouter>((ref) {
  final authState = ref.watch(authProvider);

  return GoRouter(
    navigatorKey: _rootNavigatorKey,
    initialLocation: '/login',
    redirect: (context, state) {
      final isLoggedIn = authState.isAuthenticated;
      final isGoingToLogin = state.matchedLocation == '/login';

      if (!isLoggedIn && !isGoingToLogin) return '/login';
      if (isLoggedIn && isGoingToLogin) return '/home';
      return null;
    },
    routes: [
      GoRoute(
        path: '/login',
        builder: (context, state) => const LoginScreen(),
      ),
      StatefulShellRoute.indexedStack(
        builder: (context, state, navigationShell) {
          return AppShell(navigationShell: navigationShell);
        },
        branches: [
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/home',
                builder: (context, state) => const HomeScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/files',
                builder: (context, state) => const FilesScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/hub',
                builder: (context, state) => const HubScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/search',
                builder: (context, state) => const SearchScreen(),
              ),
            ],
          ),
          StatefulShellBranch(
            routes: [
              GoRoute(
                path: '/settings',
                builder: (context, state) => const SettingsScreen(),
              ),
            ],
          ),
        ],
      ),
      GoRoute(
        path: '/unified',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const UnifiedStorageScreen(),
      ),
      GoRoute(
        path: '/transfer',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const TransferScreen(),
      ),
      GoRoute(
        path: '/video-streaming',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const VideoStreamingScreen(),
      ),
      GoRoute(
        path: '/office',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const OfficeSuiteScreen(),
      ),
      GoRoute(
        path: '/office/tools',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const OfficeToolsScreen(),
      ),
      GoRoute(
        path: '/office/tools/:toolId',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) {
          final toolId = state.pathParameters['toolId'] ?? '';
          final tool = OfficeToolsEngine.tools.firstWhere(
            (t) => t.id == toolId,
            orElse: () => OfficeToolsEngine.tools.first,
          );
          return ToolWorkspaceScreen(tool: tool);
        },
      ),
      GoRoute(
        path: '/support',
        parentNavigatorKey: _rootNavigatorKey,
        builder: (context, state) => const SupportScreen(),
      ),
    ],
  );
});
