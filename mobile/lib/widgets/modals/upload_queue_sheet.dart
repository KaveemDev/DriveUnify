import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/upload_item.dart';
import '../../providers/upload_provider.dart';
import '../common/status_pill.dart';

/// Compact mini banner shown when uploads are active.
class UploadMiniBanner extends ConsumerWidget {
  const UploadMiniBanner({super.key, this.onTap});

  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final uploads = ref.watch(uploadProvider);
    final active = uploads
        .where(
          (u) =>
              u.status == UploadStatus.uploading ||
              u.status == UploadStatus.queued,
        )
        .toList();
    if (active.isEmpty) return const SizedBox.shrink();

    final c = context.duColors;
    final first = active.first;
    return GestureDetector(
      onTap: onTap ?? () => showUploadQueueSheet(context),
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: c.accentSoft,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: c.accent.withValues(alpha: 0.3), width: 1),
        ),
        child: Row(
          children: [
            SizedBox(
              width: 16,
              height: 16,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                value: first.progress > 0 ? first.progress : null,
                color: c.accent,
              ),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                'Uploading ${active.length} file${active.length == 1 ? '' : 's'} · ${first.fileName}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: c.accent,
                ),
              ),
            ),
            Icon(Icons.expand_less_rounded, size: 18, color: c.accent),
          ],
        ),
      ),
    );
  }
}

/// Opens the upload queue bottom sheet.
Future<void> showUploadQueueSheet(BuildContext context) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: Colors.transparent,
    builder: (_) => const _UploadQueueSheet(),
  );
}

class _UploadQueueSheet extends ConsumerWidget {
  const _UploadQueueSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.duColors;
    final uploads = ref.watch(uploadProvider);
    final notifier = ref.read(uploadProvider.notifier);

    return Container(
      margin: const EdgeInsets.all(12),
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 12),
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
                Text(
                  'Upload Queue',
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w700,
                    color: c.textPrimary,
                  ),
                ),
                const Spacer(),
                if (uploads.isNotEmpty)
                  TextButton(
                    onPressed: notifier.clearCompleted,
                    child: const Text('Clear Done'),
                  ),
              ],
            ),
            const SizedBox(height: 8),
            if (uploads.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 24),
                child: Text(
                  'No active uploads',
                  style: TextStyle(fontSize: 13, color: c.textMuted),
                ),
              )
            else
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 320),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: uploads.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (_, index) {
                    final item = uploads[index];
                    return Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: c.bgElevated,
                        borderRadius: BorderRadius.circular(10),
                        border: Border.all(color: c.border, width: 1),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  item.fileName,
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: c.textPrimary,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              StatusPill(
                                label: item.status.name.toUpperCase(),
                                tone: switch (item.status) {
                                  UploadStatus.completed => StatusTone.success,
                                  UploadStatus.failed => StatusTone.danger,
                                  UploadStatus.uploading => StatusTone.accent,
                                  _ => StatusTone.neutral,
                                },
                              ),
                            ],
                          ),
                          const SizedBox(height: 6),
                          LinearProgressIndicator(
                            value: item.progress,
                            minHeight: 4,
                            backgroundColor: c.border,
                          ),
                          const SizedBox(height: 6),
                          Row(
                            children: [
                              Text(
                                '${formatFileSize(item.uploadedBytes)} / ${formatFileSize(item.totalBytes)}',
                                style: TextStyle(
                                  fontSize: 11,
                                  color: c.textMuted,
                                  fontFeatures: const [
                                    FontFeature.tabularFigures(),
                                  ],
                                ),
                              ),
                              const Spacer(),
                              if (item.status == UploadStatus.uploading)
                                IconButton(
                                  onPressed: () => notifier.pause(item.id),
                                  icon: const Icon(Icons.pause_rounded, size: 18),
                                  visualDensity: VisualDensity.compact,
                                )
                              else if (item.status == UploadStatus.paused)
                                IconButton(
                                  onPressed: () => notifier.resume(item.id),
                                  icon: const Icon(Icons.play_arrow_rounded, size: 18),
                                  visualDensity: VisualDensity.compact,
                                )
                              else if (item.status == UploadStatus.failed)
                                IconButton(
                                  onPressed: () => notifier.retry(item.id),
                                  icon: const Icon(Icons.refresh_rounded, size: 18),
                                  visualDensity: VisualDensity.compact,
                                ),
                            ],
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }
}
