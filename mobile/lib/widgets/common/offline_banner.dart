import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../providers/connectivity_provider.dart';

/// Displays a slim editorial banner when the device is offline.
class OfflineBanner extends ConsumerWidget {
  const OfflineBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final connectivity = ref.watch(connectivityProvider);
    final isOnline = connectivity.valueOrNull ?? true;
    if (isOnline) return const SizedBox.shrink();

    final c = context.duColors;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: c.warningSoft,
        border: Border(
          bottom: BorderSide(color: c.warning.withValues(alpha: 0.25), width: 1),
        ),
      ),
      child: Row(
        children: [
          Icon(Icons.wifi_off_rounded, size: 15, color: c.warning),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              'Offline mode — showing cached metadata only',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: c.warning,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
