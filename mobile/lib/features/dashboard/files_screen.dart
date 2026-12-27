import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_colors.dart';
import '../../models/cloud_file.dart';
import '../../providers/drive_provider.dart';
import '../../widgets/common/confirm_action_sheet.dart';
import '../../widgets/common/empty_state_view.dart';
import '../../widgets/common/staggered_fade_slide.dart';
import '../../widgets/explorer/file_breadcrumb_bar.dart';
import '../../widgets/explorer/file_card.dart';
import '../../widgets/explorer/file_context_sheet.dart';
import '../../widgets/explorer/file_list_tile.dart';
import '../../widgets/modals/create_folder_dialog.dart';
import '../../widgets/modals/file_details_sheet.dart';
import '../../widgets/modals/file_preview_sheet.dart';
import '../../widgets/modals/rename_file_dialog.dart';
import '../../widgets/modals/share_file_sheet.dart';

/// Unified file explorer screen with nav tabs, category chips, account filter,
/// breadcrumbs, Grid/List AnimatedSwitcher, sort, multi-select bar, and FAB.
class FilesScreen extends ConsumerWidget {
  const FilesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.duColors;
    final drive = ref.watch(driveProvider);
    final notifier = ref.read(driveProvider.notifier);
    final files = drive.visibleFiles;
    final hasSelection = drive.selectedFileIds.isNotEmpty;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        title: Text(hasSelection
            ? '${drive.selectedFileIds.length} selected'
            : 'Files'),
        leading: hasSelection
            ? IconButton(
                onPressed: notifier.clearSelection,
                icon: const Icon(Icons.close_rounded),
              )
            : null,
        actions: [
          if (hasSelection) ...[
            IconButton(
              onPressed: () {
                for (final id in drive.selectedFileIds) {
                  notifier.moveToTrash(id);
                }
                notifier.clearSelection();
              },
              icon: Icon(Icons.delete_outline_rounded, color: c.danger),
              tooltip: 'Move to Trash',
            ),
          ] else ...[
            IconButton(
              onPressed: () => context.push('/search'),
              icon: const Icon(Icons.search_rounded),
              tooltip: 'Search',
            ),
            IconButton(
              onPressed: () => notifier.setViewMode(
                drive.viewMode == DriveViewMode.list
                    ? DriveViewMode.grid
                    : DriveViewMode.list,
              ),
              icon: Icon(
                drive.viewMode == DriveViewMode.list
                    ? Icons.grid_view_rounded
                    : Icons.view_list_rounded,
              ),
              tooltip: 'Toggle View',
            ),
            PopupMenuButton<DriveSortBy>(
              icon: const Icon(Icons.sort_rounded),
              onSelected: notifier.setSort,
              itemBuilder: (_) => const [
                PopupMenuItem(
                  value: DriveSortBy.modifiedAt,
                  child: Text('Sort by Modified'),
                ),
                PopupMenuItem(
                  value: DriveSortBy.name,
                  child: Text('Sort by Name'),
                ),
                PopupMenuItem(
                  value: DriveSortBy.sizeBytes,
                  child: Text('Sort by Size'),
                ),
              ],
            ),
          ],
        ],
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () async {
          final name = await showCreateFolderDialog(context);
          if (name != null) notifier.createFolder(name);
        },
        child: const Icon(Icons.create_new_folder_outlined),
      ),
      body: Column(
        children: [
          // Nav section tabs
          SizedBox(
            height: 40,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                for (final nav in DriveNavSection.values)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(_navLabel(nav)),
                      selected: drive.activeNav == nav,
                      onSelected: (_) => notifier.setNav(nav),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          // Account & Category filter row
          SizedBox(
            height: 36,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                if (drive.activeAccountId != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: InputChip(
                      label: const Text('Account Filtered'),
                      onDeleted: () => notifier.setActiveAccount(null),
                    ),
                  ),
                for (final cat in const [
                  MimeCategory.folder,
                  MimeCategory.image,
                  MimeCategory.video,
                  MimeCategory.pdf,
                  MimeCategory.doc,
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilterChip(
                      label: Text(_categoryLabel(cat)),
                      selected: drive.activeFilter == cat,
                      onSelected: (selected) =>
                          notifier.setFilter(selected ? cat : null),
                    ),
                  ),
              ],
            ),
          ),
          if (drive.breadcrumbs.length > 1) ...[
            const SizedBox(height: 8),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: FileBreadcrumbBar(
                breadcrumbs: drive.breadcrumbs,
                onTapIndex: notifier.navigateToBreadcrumb,
              ),
            ),
          ],
          const SizedBox(height: 8),
          Expanded(
            child: files.isEmpty
                ? EmptyStateView(
                    icon: Icons.folder_open_rounded,
                    title: 'No files here',
                    subtitle: 'Try clearing filters or create a new folder.',
                    actionLabel: 'New Folder',
                    onAction: () async {
                      final name = await showCreateFolderDialog(context);
                      if (name != null) notifier.createFolder(name);
                    },
                  )
                : AnimatedSwitcher(
                    duration: const Duration(milliseconds: 200),
                    child: drive.viewMode == DriveViewMode.list
                        ? ListView.builder(
                            key: const ValueKey('list_view'),
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 88),
                            itemCount: files.length,
                            itemBuilder: (ctx, index) {
                              final file = files[index];
                              final selected =
                                  drive.selectedFileIds.contains(file.id);
                              return StaggeredFadeSlide(
                                index: index,
                                child: FileListTile(
                                  file: file,
                                  isSelected: selected,
                                  onTap: () => _onTapFile(
                                      context, ref, file, hasSelection),
                                  onLongPress: () =>
                                      notifier.toggleSelection(file.id),
                                  onMoreTap: () =>
                                      _onMoreTap(context, ref, file),
                                ),
                              );
                            },
                          )
                        : GridView.builder(
                            key: const ValueKey('grid_view'),
                            padding: const EdgeInsets.fromLTRB(16, 4, 16, 88),
                            gridDelegate:
                                const SliverGridDelegateWithFixedCrossAxisCount(
                              crossAxisCount: 2,
                              mainAxisSpacing: 10,
                              crossAxisSpacing: 10,
                              childAspectRatio: 1.05,
                            ),
                            itemCount: files.length,
                            itemBuilder: (ctx, index) {
                              final file = files[index];
                              final selected =
                                  drive.selectedFileIds.contains(file.id);
                              return StaggeredFadeSlide(
                                index: index,
                                child: FileCard(
                                  file: file,
                                  isSelected: selected,
                                  onTap: () => _onTapFile(
                                      context, ref, file, hasSelection),
                                  onLongPress: () =>
                                      notifier.toggleSelection(file.id),
                                  onMoreTap: () =>
                                      _onMoreTap(context, ref, file),
                                ),
                              );
                            },
                          ),
                  ),
          ),
        ],
      ),
    );
  }

  void _onTapFile(
    BuildContext context,
    WidgetRef ref,
    CloudFile file,
    bool hasSelection,
  ) {
    final notifier = ref.read(driveProvider.notifier);
    if (hasSelection) {
      notifier.toggleSelection(file.id);
      return;
    }
    if (file.isFolder) {
      notifier.openFolder(file);
    } else {
      showFilePreviewSheet(context, file: file);
    }
  }

  Future<void> _onMoreTap(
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
        if (file.isTrashed) {
          final ok = await showConfirmActionSheet(
            context,
            title: 'Delete Permanently?',
            message: '"${file.name}" cannot be recovered after deletion.',
            confirmLabel: 'Delete',
            isDestructive: true,
          );
          if (ok) notifier.deletePermanently(file.id);
        } else {
          notifier.moveToTrash(file.id);
        }
      default:
        break;
    }
  }

  static String _navLabel(DriveNavSection nav) {
    return switch (nav) {
      DriveNavSection.allFiles => 'All',
      DriveNavSection.recent => 'Recent',
      DriveNavSection.starred => 'Starred',
      DriveNavSection.shared => 'Shared',
      DriveNavSection.trash => 'Trash',
    };
  }

  static String _categoryLabel(MimeCategory cat) {
    return switch (cat) {
      MimeCategory.folder => 'Folders',
      MimeCategory.image => 'Images',
      MimeCategory.video => 'Videos',
      MimeCategory.pdf => 'PDFs',
      MimeCategory.doc => 'Docs',
      _ => cat.name,
    };
  }
}
