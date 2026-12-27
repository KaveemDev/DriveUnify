import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_account.dart';
import '../common/animated_press_scale.dart';
import '../brand/provider_badge.dart';

/// Editorial Swiss-utility storage overview card with animated multi-segment
/// gauge and per-account chips.
class StorageOverviewCard extends StatelessWidget {
  const StorageOverviewCard({
    super.key,
    required this.accounts,
    this.onTapAnalytics,
    this.onSelectAccount,
  });

  final List<CloudAccount> accounts;
  final VoidCallback? onTapAnalytics;
  final ValueChanged<CloudAccount>? onSelectAccount;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final totalBytes = accounts.fold<int>(0, (s, a) => s + a.quota.totalBytes);
    final usedBytes = accounts.fold<int>(0, (s, a) => s + a.quota.usedBytes);
    final ratio = totalBytes <= 0 ? 0.0 : (usedBytes / totalBytes).clamp(0.0, 1.0);
    final percentText = '${(ratio * 100).toStringAsFixed(0)}%';

    return AnimatedPressScale(
      onTap: onTapAnalytics,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: c.border, width: 1),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    'UNIFIED STORAGE',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.9,
                      color: c.textMuted,
                    ),
                  ),
                ),
                if (onTapAnalytics != null) ...[
                  const SizedBox(width: 8),
                  Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        'Analytics',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: c.accent,
                        ),
                      ),
                      const SizedBox(width: 2),
                      Icon(Icons.arrow_forward_rounded, size: 14, color: c.accent),
                    ],
                  ),
                ],
              ],
            ),
            const SizedBox(height: 10),
            Row(
              crossAxisAlignment: CrossAxisAlignment.baseline,
              textBaseline: TextBaseline.alphabetic,
              children: [
                Expanded(
                  child: FittedBox(
                    fit: BoxFit.scaleDown,
                    alignment: Alignment.centerLeft,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.baseline,
                      textBaseline: TextBaseline.alphabetic,
                      children: [
                        Text(
                          formatFileSize(usedBytes),
                          style: TextStyle(
                            fontSize: 24,
                            fontWeight: FontWeight.w700,
                            color: c.textPrimary,
                            letterSpacing: -0.6,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          'of ${formatFileSize(totalBytes)}',
                          style: TextStyle(
                            fontSize: 13,
                            color: c.textSecondary,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  percentText,
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            // Animated multi-segment storage gauge
            ClipRRect(
              borderRadius: BorderRadius.circular(5),
              child: Container(
                height: 8,
                color: c.bgElevated,
                child: TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0.0, end: 1.0),
                  duration: const Duration(milliseconds: 500),
                  curve: Curves.easeOutCubic,
                  builder: (context, anim, _) {
                    if (totalBytes <= 0) return const SizedBox.shrink();
                    return Row(
                      children: [
                        for (final account in accounts)
                          if (account.quota.usedBytes > 0)
                            Flexible(
                              flex: ((account.quota.usedBytes / totalBytes) * 1000 * anim)
                                  .round()
                                  .clamp(1, 1000),
                              child: Container(
                                color: getAccountColor(
                                  account.provider.id,
                                  account.email,
                                ),
                              ),
                            ),
                        if (totalBytes > usedBytes)
                          Flexible(
                            flex: (((totalBytes - usedBytes) / totalBytes) * 1000)
                                .round()
                                .clamp(1, 1000),
                            child: const SizedBox.shrink(),
                          ),
                      ],
                    );
                  },
                ),
              ),
            ),
            if (accounts.isNotEmpty) ...[
              const SizedBox(height: 14),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final account in accounts)
                    _AccountStorageChip(
                      account: account,
                      onTap: onSelectAccount == null
                          ? null
                          : () => onSelectAccount!(account),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _AccountStorageChip extends StatelessWidget {
  const _AccountStorageChip({required this.account, this.onTap});

  final CloudAccount account;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final dotColor = getAccountColor(account.provider.id, account.email);
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
        decoration: BoxDecoration(
          color: c.bgElevated,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: c.border, width: 1),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 7,
              height: 7,
              decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
            ),
            const SizedBox(width: 6),
            ProviderIcon(provider: account.provider, size: 13),
            const SizedBox(width: 5),
            Text(
              formatFileSize(account.quota.usedBytes),
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
