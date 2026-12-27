import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_file.dart';
import '../brand/provider_badge.dart';
import '../common/animated_press_scale.dart';
import 'file_type_icon.dart';

/// Compact list row for a [CloudFile] with tabular metadata and Hero icon.
class FileListTile extends StatelessWidget {
  const FileListTile({
    super.key,
    required this.file,
    this.isSelected = false,
    this.onTap,
    this.onLongPress,
    this.onMoreTap,
  });

  final CloudFile file;
  final bool isSelected;
  final VoidCallback? onTap;
  final VoidCallback? onLongPress;
  final VoidCallback? onMoreTap;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return AnimatedPressScale(
      onTap: onTap,
      onLongPress: onLongPress,
      child: Container(
        margin: const EdgeInsets.only(bottom: 6),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? c.accentRow : c.bgSurface,
          borderRadius: BorderRadius.circular(11),
          border: Border.all(
            color: isSelected ? c.accent : c.border,
            width: 1,
          ),
        ),
        child: Row(
          children: [
            Hero(
              tag: 'file_icon_${file.id}',
              child: FileTypeIcon(category: file.category, size: 36),
            ),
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
                      fontSize: 13.5,
                      fontWeight: FontWeight.w600,
                      color: c.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Row(
                    children: [
                      ProviderIcon(provider: file.provider, size: 12),
                      const SizedBox(width: 6),
                      Flexible(
                        child: Text(
                          file.isFolder
                              ? formatRelativeDate(file.modifiedAt)
                              : '${formatFileSize(file.sizeBytes)} · ${formatRelativeDate(file.modifiedAt)}',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: TextStyle(
                            fontSize: 11.5,
                            color: c.textMuted,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            if (file.isStarred) ...[
              const SizedBox(width: 6),
              Icon(Icons.star_rounded, size: 16, color: c.warning),
            ],
            if (onMoreTap != null) ...[
              const SizedBox(width: 4),
              IconButton(
                onPressed: onMoreTap,
                icon: Icon(Icons.more_vert_rounded, size: 18, color: c.textMuted),
                visualDensity: VisualDensity.compact,
                padding: EdgeInsets.zero,
                constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
