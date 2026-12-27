import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_file.dart';
import 'file_type_icon.dart';

enum FileContextAction {
  preview,
  details,
  rename,
  star,
  share,
  copyToDrive,
  download,
  delete,
  restore,
}

/// Shows a crisp context action sheet for a [CloudFile].
Future<FileContextAction?> showFileContextSheet(
  BuildContext context, {
  required CloudFile file,
}) {
  return showModalBottomSheet<FileContextAction>(
    context: context,
    backgroundColor: Colors.transparent,
    isScrollControlled: true,
    builder: (ctx) {
      final c = ctx.duColors;
      return Container(
        margin: const EdgeInsets.all(12),
        padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: c.border, width: 1),
        ),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  FileTypeIcon(category: file.category, size: 36),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          file.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w600,
                            color: c.textPrimary,
                          ),
                        ),
                        Text(
                          file.isFolder
                              ? 'Folder · ${formatRelativeDate(file.modifiedAt)}'
                              : '${formatFileSize(file.sizeBytes)} · ${formatRelativeDate(file.modifiedAt)}',
                          style: TextStyle(
                            fontSize: 11.5,
                            color: c.textMuted,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Divider(height: 1, color: c.borderSubtle),
              const SizedBox(height: 6),
              if (!file.isFolder)
                _ActionTile(
                  icon: Icons.visibility_outlined,
                  label: 'Preview',
                  onTap: () => Navigator.of(ctx).pop(FileContextAction.preview),
                ),
              _ActionTile(
                icon: Icons.info_outline_rounded,
                label: 'Details',
                onTap: () => Navigator.of(ctx).pop(FileContextAction.details),
              ),
              _ActionTile(
                icon: Icons.drive_file_rename_outline_rounded,
                label: 'Rename',
                onTap: () => Navigator.of(ctx).pop(FileContextAction.rename),
              ),
              _ActionTile(
                icon: file.isStarred ? Icons.star_rounded : Icons.star_outline_rounded,
                label: file.isStarred ? 'Remove from Starred' : 'Add to Starred',
                onTap: () => Navigator.of(ctx).pop(FileContextAction.star),
              ),
              _ActionTile(
                icon: Icons.share_outlined,
                label: 'Share',
                onTap: () => Navigator.of(ctx).pop(FileContextAction.share),
              ),
              _ActionTile(
                icon: Icons.swap_horiz_rounded,
                label: 'Copy to Drive',
                onTap: () => Navigator.of(ctx).pop(FileContextAction.copyToDrive),
              ),
              if (!file.isFolder)
                _ActionTile(
                  icon: Icons.download_outlined,
                  label: 'Download',
                  onTap: () => Navigator.of(ctx).pop(FileContextAction.download),
                ),
              Divider(height: 1, color: c.borderSubtle),
              if (file.isTrashed)
                _ActionTile(
                  icon: Icons.restore_from_trash_outlined,
                  label: 'Restore',
                  color: c.success,
                  onTap: () => Navigator.of(ctx).pop(FileContextAction.restore),
                ),
              _ActionTile(
                icon: Icons.delete_outline_rounded,
                label: file.isTrashed ? 'Delete Permanently' : 'Move to Trash',
                color: c.danger,
                onTap: () => Navigator.of(ctx).pop(FileContextAction.delete),
              ),
            ],
          ),
        ),
      );
    },
  );
}

class _ActionTile extends StatelessWidget {
  const _ActionTile({
    required this.icon,
    required this.label,
    required this.onTap,
    this.color,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final fg = color ?? c.textPrimary;
    return Material(
      type: MaterialType.transparency,
      child: ListTile(
        dense: true,
        visualDensity: VisualDensity.compact,
        leading: Icon(icon, size: 19, color: fg),
        title: Text(
          label,
          style: TextStyle(
            fontSize: 13.5,
            fontWeight: FontWeight.w500,
            color: fg,
          ),
        ),
        onTap: onTap,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      ),
    );
  }
}
