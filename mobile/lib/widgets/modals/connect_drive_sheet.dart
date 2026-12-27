import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/cloud_account.dart';
import '../brand/provider_badge.dart';
import '../common/animated_press_scale.dart';

/// Shows a bottom sheet to connect a new cloud drive provider.
Future<CloudProvider?> showConnectDriveSheet(BuildContext context) {
  return showModalBottomSheet<CloudProvider>(
    context: context,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final c = ctx.duColors;
      return Container(
        margin: const EdgeInsets.all(12),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: c.border, width: 1),
        ),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Connect Cloud Drive',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w700,
                  color: c.textPrimary,
                  letterSpacing: -0.2,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Link an additional storage provider to your unified workspace.',
                style: TextStyle(fontSize: 13, color: c.textMuted),
              ),
              const SizedBox(height: 16),
              for (final provider in CloudProvider.values) ...[
                AnimatedPressScale(
                  onTap: () => Navigator.of(ctx).pop(provider),
                  child: Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      color: c.bgElevated,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: c.border, width: 1),
                    ),
                    child: Row(
                      children: [
                        ProviderIcon(provider: provider, size: 22),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                provider.label,
                                style: TextStyle(
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                  color: c.textPrimary,
                                ),
                              ),
                              Text(
                                'OAuth 2.0 · Read & Write',
                                style: TextStyle(
                                  fontSize: 11.5,
                                  color: c.textMuted,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Icon(
                          Icons.arrow_forward_ios_rounded,
                          size: 14,
                          color: c.textMuted,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ),
        ),
      );
    },
  );
}
