import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../providers/drive_provider.dart';

/// Horizontal scrollable breadcrumb bar for folder navigation.
class FileBreadcrumbBar extends StatelessWidget {
  const FileBreadcrumbBar({
    super.key,
    required this.breadcrumbs,
    required this.onTapIndex,
  });

  final List<FolderBreadcrumb> breadcrumbs;
  final ValueChanged<int> onTapIndex;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return SizedBox(
      height: 32,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: breadcrumbs.length,
        separatorBuilder: (_, _) => Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4),
          child: Icon(Icons.chevron_right_rounded, size: 16, color: c.textMuted),
        ),
        itemBuilder: (context, index) {
          final item = breadcrumbs[index];
          final isLast = index == breadcrumbs.length - 1;
          return GestureDetector(
            onTap: isLast ? null : () => onTapIndex(index),
            child: Container(
              alignment: Alignment.center,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              decoration: BoxDecoration(
                color: isLast ? c.accentSoft : c.bgElevated,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: isLast ? c.accent.withValues(alpha: 0.35) : c.border,
                  width: 1,
                ),
              ),
              child: Text(
                item.name,
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: isLast ? FontWeight.w600 : FontWeight.w500,
                  color: isLast ? c.accent : c.textSecondary,
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
