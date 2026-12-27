import 'package:flutter/material.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_colors.dart';

/// Crisp file-type icon badge for any [MimeCategory].
class FileTypeIcon extends StatelessWidget {
  const FileTypeIcon({
    super.key,
    required this.category,
    this.size = 38,
  });

  final MimeCategory category;
  final double size;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final (icon, color) = switch (category) {
      MimeCategory.folder => (Icons.folder_rounded, c.accent),
      MimeCategory.image => (Icons.image_outlined, const Color(0xFF6366F1)),
      MimeCategory.video => (Icons.play_circle_outline_rounded, const Color(0xFFEC4899)),
      MimeCategory.audio => (Icons.audiotrack_rounded, const Color(0xFF8B5CF6)),
      MimeCategory.pdf => (Icons.picture_as_pdf_outlined, c.danger),
      MimeCategory.doc => (Icons.description_outlined, c.accent),
      MimeCategory.sheet => (Icons.table_chart_outlined, c.success),
      MimeCategory.slide => (Icons.slideshow_outlined, c.warning),
      MimeCategory.code => (Icons.code_rounded, const Color(0xFF14B8A6)),
      MimeCategory.archive => (Icons.folder_zip_outlined, c.textSecondary),
      MimeCategory.other => (Icons.insert_drive_file_outlined, c.textSecondary),
    };

    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.11),
        borderRadius: BorderRadius.circular(size * 0.24),
        border: Border.all(color: color.withValues(alpha: 0.2), width: 1),
      ),
      child: Icon(icon, size: size * 0.52, color: color),
    );
  }
}
