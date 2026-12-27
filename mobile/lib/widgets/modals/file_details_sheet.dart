import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_file.dart';
import '../brand/provider_badge.dart';
import '../explorer/file_type_icon.dart';

/// Shows a metadata details sheet for a [CloudFile].
Future<void> showFileDetailsSheet(
  BuildContext context, {
  required CloudFile file,
}) {
  return showModalBottomSheet<void>(
    context: context,
    backgroundColor: Colors.transparent,
    builder: (ctx) {
      final c = ctx.duColors;
      return Container(
        margin: const EdgeInsets.all(12),
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: c.border, width: 1),
        ),
        child: SafeArea(
          top: false,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  FileTypeIcon(category: file.category, size: 40),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      file.name,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w700,
                        color: c.textPrimary,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              Divider(height: 1, color: c.borderSubtle),
              const SizedBox(height: 12),
              _DetailRow(
                label: 'Provider',
                trailing: ProviderBadge(provider: file.provider),
              ),
              _DetailRow(
                label: 'Size',
                value: file.isFolder ? '—' : formatFileSize(file.sizeBytes),
              ),
              _DetailRow(
                label: 'Modified',
                value: formatRelativeDate(file.modifiedAt),
              ),
              _DetailRow(label: 'MIME Type', value: file.mimeType),
              _DetailRow(label: 'Account ID', value: file.accountId),
              if (file.path != null) _DetailRow(label: 'Path', value: file.path!),
            ],
          ),
        ),
      );
    },
  );
}

class _DetailRow extends StatelessWidget {
  const _DetailRow({
    required this.label,
    this.value,
    this.trailing,
  });

  final String label;
  final String? value;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          SizedBox(
            width: 96,
            child: Text(
              label,
              style: TextStyle(fontSize: 12.5, color: c.textMuted),
            ),
          ),
          Expanded(
            child: trailing ??
                Text(
                  value ?? '—',
                  textAlign: TextAlign.right,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 12.5,
                    fontWeight: FontWeight.w600,
                    color: c.textPrimary,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
          ),
        ],
      ),
    );
  }
}
