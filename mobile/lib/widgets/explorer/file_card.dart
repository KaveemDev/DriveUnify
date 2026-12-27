import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_file.dart';
import '../brand/provider_badge.dart';
import '../common/animated_press_scale.dart';
import 'file_type_icon.dart';

/// Grid card for a [CloudFile] with 1px hairline border and Hero transition.
class FileCard extends StatelessWidget {
  const FileCard({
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
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: isSelected ? c.accentRow : c.bgSurface,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: isSelected ? c.accent : c.border,
            width: 1,
          ),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Hero(
                  tag: 'file_icon_${file.id}',
                  child: FileTypeIcon(category: file.category, size: 36),
                ),
                const Spacer(),
                ProviderIcon(provider: file.provider, size: 14),
                if (onMoreTap != null) ...[
                  const SizedBox(width: 4),
                  GestureDetector(
                    onTap: onMoreTap,
                    child: Padding(
                      padding: const EdgeInsets.all(2),
                      child: Icon(
                        Icons.more_horiz_rounded,
                        size: 18,
                        color: c.textMuted,
                      ),
                    ),
                  ),
                ],
              ],
            ),
            const Spacer(),
            Text(
              file.name,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
                height: 1.25,
              ),
            ),
            const SizedBox(height: 6),
            Row(
              children: [
                Expanded(
                  child: Text(
                    file.isFolder
                        ? formatRelativeDate(file.modifiedAt)
                        : '${formatFileSize(file.sizeBytes)} · ${formatRelativeDate(file.modifiedAt)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      color: c.textMuted,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ),
                if (file.isStarred)
                  Icon(Icons.star_rounded, size: 14, color: c.warning),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
