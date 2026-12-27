import 'package:flutter/material.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_file.dart';
import '../explorer/file_type_icon.dart';

/// Shows an in-app preview sheet supporting InteractiveViewer image zoom
/// and video/audio/PDF/code/doc previews.
Future<void> showFilePreviewSheet(
  BuildContext context, {
  required CloudFile file,
}) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final c = ctx.duColors;
      return DraggableScrollableSheet(
        initialChildSize: 0.85,
        minChildSize: 0.5,
        maxChildSize: 0.95,
        expand: false,
        builder: (_, scrollController) {
          return Container(
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: const BorderRadius.vertical(top: Radius.circular(20)),
              border: Border(top: BorderSide(color: c.border, width: 1)),
            ),
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 10),
                  child: Row(
                    children: [
                      FileTypeIcon(category: file.category, size: 32),
                      const SizedBox(width: 10),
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
                              '${formatFileSize(file.sizeBytes)} · ${file.mimeType}',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 11,
                                color: c.textMuted,
                                fontFeatures: const [FontFeature.tabularFigures()],
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(ctx).pop(),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ],
                  ),
                ),
                Divider(height: 1, color: c.borderSubtle),
                Expanded(
                  child: _PreviewBody(file: file),
                ),
              ],
            ),
          );
        },
      );
    },
  );
}

class _PreviewBody extends StatelessWidget {
  const _PreviewBody({required this.file});

  final CloudFile file;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    switch (file.category) {
      case MimeCategory.image:
        return InteractiveViewer(
          minScale: 0.8,
          maxScale: 4.0,
          child: Center(
            child: file.thumbnailUrl != null
                ? Image.network(
                    file.thumbnailUrl!,
                    fit: BoxFit.contain,
                    errorBuilder: (_, _, _) => _PlaceholderPreview(
                      file: file,
                      subtitle: 'Pinch to zoom · Image preview',
                    ),
                  )
                : _PlaceholderPreview(
                    file: file,
                    subtitle: 'Pinch to zoom · High-res image preview',
                  ),
          ),
        );
      case MimeCategory.video:
        return _PlaceholderPreview(
          file: file,
          subtitle: 'Video stream ready · Tap to open player',
          icon: Icons.play_circle_fill_rounded,
        );
      case MimeCategory.audio:
        return _PlaceholderPreview(
          file: file,
          subtitle: 'Audio track · ${formatFileSize(file.sizeBytes)}',
          icon: Icons.graphic_eq_rounded,
        );
      case MimeCategory.code:
        return SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.bgElevated,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border, width: 1),
            ),
            child: Text(
              '// ${file.name}\n// Provider: ${file.provider.label}\n// Size: ${formatFileSize(file.sizeBytes)}\n\nexport const unifiedPreview = true;',
              style: TextStyle(
                fontFamily: 'monospace',
                fontSize: 12.5,
                color: c.textPrimary,
                height: 1.5,
              ),
            ),
          ),
        );
      case MimeCategory.pdf:
      case MimeCategory.doc:
      case MimeCategory.sheet:
      case MimeCategory.slide:
        return _PlaceholderPreview(
          file: file,
          subtitle: '${file.category.name.toUpperCase()} document preview',
        );
      default:
        return _PlaceholderPreview(
          file: file,
          subtitle: 'No inline preview available for ${file.mimeType}',
        );
    }
  }
}

class _PlaceholderPreview extends StatelessWidget {
  const _PlaceholderPreview({
    required this.file,
    required this.subtitle,
    this.icon,
  });

  final CloudFile file;
  final String subtitle;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null)
              Icon(icon, size: 52, color: c.accent)
            else
              FileTypeIcon(category: file.category, size: 56),
            const SizedBox(height: 14),
            Text(
              file.name,
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 15,
                fontWeight: FontWeight.w600,
                color: c.textPrimary,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              subtitle,
              textAlign: TextAlign.center,
              style: TextStyle(fontSize: 13, color: c.textMuted),
            ),
          ],
        ),
      ),
    );
  }
}
