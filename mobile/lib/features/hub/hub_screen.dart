import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../providers/drive_provider.dart';
import '../../providers/streaming_provider.dart';
import '../../providers/transfer_provider.dart';
import '../../providers/unified_storage_provider.dart';
import '../office_tools/office_suite_screen.dart';
import '../office_tools/office_tools_screen.dart';
import '../transfer/transfer_screen.dart';
import '../unified_storage/unified_storage_screen.dart';
import '../video_streaming/video_streaming_screen.dart';

class HubScreen extends ConsumerWidget {
  const HubScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final drive = ref.watch(driveProvider);
    final unifiedFiles = ref.watch(unifiedStorageProvider);
    final transfers = ref.watch(transferProvider);
    final videos = ref.watch(streamingProvider);

    final totalFree = drive.accounts.fold<int>(
      0,
      (sum, a) => sum + a.quota.freeBytes,
    );
    final activeTransfers = transfers
        .where((j) =>
            j.status.name == 'running' || j.status.name == 'queued')
        .length;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        title: const Text('Workspace Hub'),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          _HubSummaryBanner(
            accountCount: drive.accounts.length,
            totalFreeBytes: totalFree,
            unifiedCount: unifiedFiles.length,
          ),
          const SizedBox(height: 16),
          Text(
            'CAPABILITIES',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 10),
          _CapabilityCard(
            icon: Icons.layers_outlined,
            title: 'Unified Storage',
            subtitle:
                'Split large files across ${drive.accounts.length} connected drives with SHA-256 chunk manifests.',
            metricLabel: '${unifiedFiles.length} files',
            accentColor: c.accent,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const UnifiedStorageScreen(),
              ),
            ),
          ),
          const SizedBox(height: 10),
          _CapabilityCard(
            icon: Icons.swap_horiz_rounded,
            title: 'Transfer Between Drives',
            subtitle:
                'Move or copy files directly between Google Drive, Dropbox, and OneDrive.',
            metricLabel: activeTransfers > 0
                ? '$activeTransfers active'
                : '${transfers.length} jobs',
            accentColor: c.success,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const TransferScreen(),
              ),
            ),
          ),
          const SizedBox(height: 10),
          _CapabilityCard(
            icon: Icons.play_circle_outline_rounded,
            title: 'Video Streaming',
            subtitle:
                'Generate shareable streaming links and HTML5 embed codes for cloud videos.',
            metricLabel: '${videos.length} videos',
            accentColor: c.warning,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const VideoStreamingScreen(),
              ),
            ),
          ),
          const SizedBox(height: 10),
          _CapabilityCard(
            icon: Icons.description_outlined,
            title: 'Office Suite',
            subtitle:
                'Quick-launch Docs, Sheets, Slides, and PDFs across your cloud accounts.',
            metricLabel: '4 editors',
            accentColor: c.accent,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const OfficeSuiteScreen(),
              ),
            ),
          ),
          const SizedBox(height: 10),
          _CapabilityCard(
            icon: Icons.build_outlined,
            title: 'Document Tools',
            subtitle:
                '9-category on-device & cloud utilities: JSON, CSV, Diff, Hash, PDF, and more.',
            metricLabel: '9 categories',
            accentColor: c.textPrimary,
            onTap: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const OfficeToolsScreen(),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _HubSummaryBanner extends StatelessWidget {
  const _HubSummaryBanner({
    required this.accountCount,
    required this.totalFreeBytes,
    required this.unifiedCount,
  });

  final int accountCount;
  final int totalFreeBytes;
  final int unifiedCount;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: c.bgSurface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: c.border),
      ),
      child: Row(
        children: <Widget>[
          Expanded(
            child: _StatCell(
              label: 'Connected Drives',
              value: '$accountCount',
            ),
          ),
          Container(width: 1, height: 28, color: c.borderSubtle),
          Expanded(
            child: _StatCell(
              label: 'Usable Free',
              value: formatFileSize(totalFreeBytes),
            ),
          ),
          Container(width: 1, height: 28, color: c.borderSubtle),
          Expanded(
            child: _StatCell(
              label: 'Unified Files',
              value: '$unifiedCount',
            ),
          ),
        ],
      ),
    );
  }
}

class _StatCell extends StatelessWidget {
  const _StatCell({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: <Widget>[
        Text(
          value,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                color: c.textPrimary,
                fontWeight: FontWeight.w700,
                fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
              ),
        ),
        const SizedBox(height: 2),
        Text(
          label,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: c.textMuted,
              ),
        ),
      ],
    );
  }
}

class _CapabilityCard extends StatefulWidget {
  const _CapabilityCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.metricLabel,
    required this.accentColor,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String metricLabel;
  final Color accentColor;
  final VoidCallback onTap;

  @override
  State<_CapabilityCard> createState() => _CapabilityCardState();
}

class _CapabilityCardState extends State<_CapabilityCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) => setState(() => _pressed = false),
      onTapCancel: () => setState(() => _pressed = false),
      onTap: widget.onTap,
      child: AnimatedScale(
        scale: _pressed ? 0.985 : 1.0,
        duration: const Duration(milliseconds: 110),
        child: Container(
          padding: const EdgeInsets.all(14),
          decoration: BoxDecoration(
            color: c.bgSurface,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: c.border),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: <Widget>[
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: widget.accentColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Icon(widget.icon, size: 20, color: widget.accentColor),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Row(
                      children: <Widget>[
                        Expanded(
                          child: Text(
                            widget.title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .titleSmall
                                ?.copyWith(
                                  color: c.textPrimary,
                                  fontWeight: FontWeight.w600,
                                ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 2,
                          ),
                          decoration: BoxDecoration(
                            color: c.bgElevated,
                            borderRadius: BorderRadius.circular(6),
                            border: Border.all(color: c.borderSubtle),
                          ),
                          child: Text(
                            widget.metricLabel,
                            style:
                                Theme.of(context).textTheme.labelSmall?.copyWith(
                                      color: c.textSecondary,
                                      fontFeatures: const <FontFeature>[
                                        FontFeature.tabularFigures(),
                                      ],
                                    ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(
                      widget.subtitle,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: c.textSecondary,
                            height: 1.35,
                          ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 6),
              Icon(Icons.chevron_right_rounded, size: 18, color: c.textMuted),
            ],
          ),
        ),
      ),
    );
  }
}
