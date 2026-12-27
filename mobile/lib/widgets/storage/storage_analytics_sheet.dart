import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_account.dart';
import '../../models/cloud_file.dart';
import '../brand/provider_badge.dart';

/// Opens the storage analytics bottom sheet with a CustomPainter donut chart
/// by file category and per-account breakdown.
Future<void> showStorageAnalyticsSheet(
  BuildContext context, {
  required List<CloudAccount> accounts,
  required List<CloudFile> files,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => _StorageAnalyticsSheet(accounts: accounts, files: files),
  );
}

class _StorageAnalyticsSheet extends StatelessWidget {
  const _StorageAnalyticsSheet({
    required this.accounts,
    required this.files,
  });

  final List<CloudAccount> accounts;
  final List<CloudFile> files;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final activeFiles = files.where((f) => !f.isTrashed && !f.isFolder).toList();
    final Map<MimeCategory, int> byCategory = {};
    for (final f in activeFiles) {
      byCategory[f.category] = (byCategory[f.category] ?? 0) + f.sizeBytes;
    }

    final totalFileBytes = byCategory.values.fold<int>(0, (s, v) => s + v);
    final entries = byCategory.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));

    return DraggableScrollableSheet(
      initialChildSize: 0.72,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (ctx, scrollController) {
        return Container(
          decoration: BoxDecoration(
            color: c.bgSurface,
            borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
            border: Border(top: BorderSide(color: c.border, width: 1)),
          ),
          child: ListView(
            controller: scrollController,
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
            children: [
              Center(
                child: Container(
                  width: 36,
                  height: 4,
                  decoration: BoxDecoration(
                    color: c.border,
                    borderRadius: BorderRadius.circular(2),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Storage Analytics',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w700,
                  color: c.textPrimary,
                  letterSpacing: -0.3,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                'Breakdown by file category and connected cloud account',
                style: TextStyle(fontSize: 13, color: c.textMuted),
              ),
              const SizedBox(height: 20),
              // Donut chart + legend
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: c.bgElevated,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: c.border, width: 1),
                ),
                child: Row(
                  children: [
                    SizedBox(
                      width: 116,
                      height: 116,
                      child: CustomPaint(
                        painter: _DonutChartPainter(
                          entries: entries,
                          totalBytes: totalFileBytes,
                          trackColor: c.border,
                        ),
                        child: Center(
                          child: Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                formatFileSize(totalFileBytes),
                                style: TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w700,
                                  color: c.textPrimary,
                                  fontFeatures: const [FontFeature.tabularFigures()],
                                ),
                              ),
                              Text(
                                'Indexed',
                                style: TextStyle(fontSize: 10, color: c.textMuted),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          for (final entry in entries.take(5))
                            Padding(
                              padding: const EdgeInsets.symmetric(vertical: 3),
                              child: Row(
                                children: [
                                  Container(
                                    width: 8,
                                    height: 8,
                                    decoration: BoxDecoration(
                                      color: _categoryColor(entry.key),
                                      shape: BoxShape.circle,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    child: Text(
                                      _categoryLabel(entry.key),
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: c.textSecondary,
                                      ),
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                  ),
                                  Text(
                                    formatFileSize(entry.value),
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: c.textPrimary,
                                      fontFeatures: const [
                                        FontFeature.tabularFigures(),
                                      ],
                                    ),
                                  ),
                                ],
                              ),
                            ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              Text(
                'ACCOUNTS',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 0.9,
                  color: c.textMuted,
                ),
              ),
              const SizedBox(height: 10),
              for (final account in accounts) ...[
                Container(
                  margin: const EdgeInsets.only(bottom: 10),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: c.bgSurface,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: c.border, width: 1),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          ProviderIcon(provider: account.provider, size: 18),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  account.displayName,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: c.textPrimary,
                                  ),
                                ),
                                Text(
                                  account.email,
                                  style: TextStyle(
                                    fontSize: 11,
                                    color: c.textMuted,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Text(
                            '${formatFileSize(account.quota.usedBytes)} / ${formatFileSize(account.quota.totalBytes)}',
                            style: TextStyle(
                              fontSize: 12,
                              fontWeight: FontWeight.w600,
                              color: c.textPrimary,
                              fontFeatures: const [FontFeature.tabularFigures()],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: account.quota.usedRatio,
                          minHeight: 6,
                          backgroundColor: c.bgElevated,
                          valueColor: AlwaysStoppedAnimation(
                            getAccountColor(account.provider.id, account.email),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  static Color _categoryColor(MimeCategory cat) {
    return switch (cat) {
      MimeCategory.image => const Color(0xFF6366F1),
      MimeCategory.video => const Color(0xFFEC4899),
      MimeCategory.audio => const Color(0xFF8B5CF6),
      MimeCategory.pdf => const Color(0xFFB3261E),
      MimeCategory.doc => const Color(0xFF2455D6),
      MimeCategory.sheet => const Color(0xFF188A52),
      MimeCategory.slide => const Color(0xFFF5A623),
      MimeCategory.code => const Color(0xFF14B8A6),
      MimeCategory.archive => const Color(0xFF6F7785),
      _ => const Color(0xFF9AA1AD),
    };
  }

  static String _categoryLabel(MimeCategory cat) {
    return switch (cat) {
      MimeCategory.image => 'Images',
      MimeCategory.video => 'Videos',
      MimeCategory.audio => 'Audio',
      MimeCategory.pdf => 'PDFs',
      MimeCategory.doc => 'Documents',
      MimeCategory.sheet => 'Spreadsheets',
      MimeCategory.slide => 'Presentations',
      MimeCategory.code => 'Code & Text',
      MimeCategory.archive => 'Archives',
      _ => 'Other',
    };
  }
}

class _DonutChartPainter extends CustomPainter {
  _DonutChartPainter({
    required this.entries,
    required this.totalBytes,
    required this.trackColor,
  });

  final List<MapEntry<MimeCategory, int>> entries;
  final int totalBytes;
  final Color trackColor;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = math.min(size.width, size.height) / 2 - 8;
    const strokeWidth = 14.0;

    final trackPaint = Paint()
      ..color = trackColor
      ..style = PaintingStyle.stroke
      ..strokeWidth = strokeWidth;
    canvas.drawCircle(center, radius, trackPaint);

    if (totalBytes <= 0) return;

    var startAngle = -math.pi / 2;
    for (final entry in entries) {
      final sweep = (entry.value / totalBytes) * 2 * math.pi;
      if (sweep <= 0) continue;
      final paint = Paint()
        ..color = _StorageAnalyticsSheet._categoryColor(entry.key)
        ..style = PaintingStyle.stroke
        ..strokeWidth = strokeWidth
        ..strokeCap = StrokeCap.butt;
      canvas.drawArc(
        Rect.fromCircle(center: center, radius: radius),
        startAngle,
        sweep,
        false,
        paint,
      );
      startAngle += sweep;
    }
  }

  @override
  bool shouldRepaint(covariant _DonutChartPainter oldDelegate) =>
      oldDelegate.totalBytes != totalBytes || oldDelegate.entries != entries;
}
