import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_account.dart';
import '../../models/cloud_file.dart';
import '../../providers/drive_provider.dart';
import '../../widgets/brand/provider_badge.dart';
import '../../widgets/common/animated_press_scale.dart';
import '../../widgets/common/offline_banner.dart';
import '../../widgets/common/status_pill.dart';
import '../../widgets/explorer/file_context_sheet.dart';
import '../../widgets/explorer/file_type_icon.dart';
import '../../widgets/modals/connect_drive_sheet.dart';
import '../../widgets/modals/create_folder_dialog.dart';
import '../../widgets/modals/file_details_sheet.dart';
import '../../widgets/modals/file_preview_sheet.dart';
import '../../widgets/modals/rename_file_dialog.dart';
import '../../widgets/modals/share_file_sheet.dart';
import '../../widgets/modals/upload_queue_sheet.dart';
import '../../widgets/storage/storage_analytics_sheet.dart';
import '../../widgets/storage/storage_overview_card.dart';

/// Dashboard home screen with StorageOverviewCard, expired-account banner,
/// Quick Actions, Recent Files carousel, and Connected Drives cards.
class HomeScreen extends ConsumerWidget {
  const HomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.duColors;
    final drive = ref.watch(driveProvider);
    final notifier = ref.read(driveProvider.notifier);

    final expiredAccounts =
        drive.accounts.where((a) => !a.isConnected).toList();
    final recentFiles = drive.files
        .where((f) => !f.isTrashed && !f.isFolder)
        .toList()
      ..sort((a, b) => b.modifiedAt.compareTo(a.modifiedAt));

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        title: const Text('DriveUnify'),
        actions: [
          IconButton(
            onPressed: () => context.push('/search'),
            icon: const Icon(Icons.search_rounded),
            tooltip: 'Search',
          ),
          IconButton(
            onPressed: () => showUploadQueueSheet(context),
            icon: const Icon(Icons.cloud_upload_outlined),
            tooltip: 'Upload Queue',
          ),
        ],
      ),
      body: Column(
        children: [
          const OfflineBanner(),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
              children: [
                const UploadMiniBanner(),
                if (expiredAccounts.isNotEmpty) ...[
                  Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: c.warningSoft,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: c.warning.withValues(alpha: 0.3),
                        width: 1,
                      ),
                    ),
                    child: Row(
                      children: [
                        Icon(Icons.warning_amber_rounded,
                            size: 18, color: c.warning),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '${expiredAccounts.length} account token expired. Reconnect to sync.',
                            style: TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w500,
                              color: c.warning,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
                StorageOverviewCard(
                  accounts: drive.accounts,
                  onTapAnalytics: () => showStorageAnalyticsSheet(
                    context,
                    accounts: drive.accounts,
                    files: drive.files,
                  ),
                  onSelectAccount: (account) {
                    notifier.setActiveAccount(account.id);
                    context.go('/files');
                  },
                ),
                const SizedBox(height: 18),
                Text(
                  'QUICK ACTIONS',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: c.textMuted,
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _QuickActionCard(
                        icon: Icons.create_new_folder_outlined,
                        label: 'New Folder',
                        onTap: () async {
                          final name = await showCreateFolderDialog(context);
                          if (name != null) notifier.createFolder(name);
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _QuickActionCard(
                        icon: Icons.add_link_rounded,
                        label: 'Connect Drive',
                        onTap: () async {
                          final provider = await showConnectDriveSheet(context);
                          if (provider != null && context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              SnackBar(
                                content: Text(
                                  '${provider.label} connection ready in OAuth flow',
                                ),
                              ),
                            );
                          }
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _QuickActionCard(
                        icon: Icons.search_rounded,
                        label: 'Search',
                        onTap: () => context.push('/search'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 22),
                Row(
                  children: [
                    Text(
                      'RECENT FILES',
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.9,
                        color: c.textMuted,
                      ),
                    ),
                    const Spacer(),
                    GestureDetector(
                      onTap: () => context.go('/files'),
                      child: Text(
                        'View all',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w600,
                          color: c.accent,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SizedBox(
                  height: 132,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: recentFiles.take(8).length,
                    separatorBuilder: (_, _) => const SizedBox(width: 10),
                    itemBuilder: (ctx, index) {
                      final file = recentFiles[index];
                      return _RecentFileCard(
                        file: file,
                        onTap: () => showFilePreviewSheet(context, file: file),
                        onLongPress: () => _handleContextAction(
                          context,
                          ref,
                          file,
                        ),
                      );
                    },
                  ),
                ),
                const SizedBox(height: 22),
                Text(
                  'CONNECTED DRIVES',
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: c.textMuted,
                  ),
                ),
                const SizedBox(height: 10),
                for (final account in drive.accounts)
                  _ConnectedDriveCard(
                    account: account,
                    onTap: () {
                      notifier.setActiveAccount(account.id);
                      context.go('/files');
                    },
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _handleContextAction(
    BuildContext context,
    WidgetRef ref,
    CloudFile file,
  ) async {
    final notifier = ref.read(driveProvider.notifier);
    final action = await showFileContextSheet(context, file: file);
    if (action == null || !context.mounted) return;
    switch (action) {
      case FileContextAction.preview:
        await showFilePreviewSheet(context, file: file);
      case FileContextAction.details:
        await showFileDetailsSheet(context, file: file);
      case FileContextAction.rename:
        final next = await showRenameFileDialog(context, currentName: file.name);
        if (next != null) notifier.renameFile(file.id, next);
      case FileContextAction.star:
        notifier.toggleStar(file.id);
      case FileContextAction.share:
        await showShareFileSheet(context, file: file);
      case FileContextAction.delete:
        notifier.moveToTrash(file.id);
      default:
        break;
    }
  }
}

class _QuickActionCard extends StatelessWidget {
  const _QuickActionCard({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return AnimatedPressScale(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 10),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: c.border, width: 1),
        ),
        child: Column(
          children: [
            Icon(icon, size: 20, color: c.accent),
            const SizedBox(height: 6),
            Text(
              label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RecentFileCard extends StatelessWidget {
  const _RecentFileCard({
    required this.file,
    required this.onTap,
    required this.onLongPress,
  });

  final CloudFile file;
  final VoidCallback onTap;
  final VoidCallback onLongPress;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return AnimatedPressScale(
      onTap: onTap,
      onLongPress: onLongPress,
      child: Container(
        width: 156,
        padding: const EdgeInsets.all(12),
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
                FileTypeIcon(category: file.category, size: 32),
                const Spacer(),
                ProviderIcon(provider: file.provider, size: 14),
              ],
            ),
            const Spacer(),
            Text(
              file.name,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 12.5,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
                height: 1.25,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              formatRelativeDate(file.modifiedAt),
              style: TextStyle(
                fontSize: 11,
                color: c.textMuted,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ConnectedDriveCard extends StatelessWidget {
  const _ConnectedDriveCard({
    required this.account,
    required this.onTap,
  });

  final CloudAccount account;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return AnimatedPressScale(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: c.border, width: 1),
        ),
        child: Row(
          children: [
            ProviderIcon(provider: account.provider, size: 22),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    account.displayName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: c.textPrimary,
                    ),
                  ),
                  Text(
                    account.email,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 11.5, color: c.textMuted),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            StatusPill(
              label: account.isConnected ? 'Synced' : 'Expired',
              tone: account.isConnected ? StatusTone.success : StatusTone.warning,
            ),
          ],
        ),
      ),
    );
  }
}
