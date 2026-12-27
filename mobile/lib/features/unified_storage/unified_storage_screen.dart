import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_account.dart';
import '../../models/unified_file.dart';
import '../../providers/drive_provider.dart';
import '../../providers/unified_storage_provider.dart';

class UnifiedStorageScreen extends ConsumerStatefulWidget {
  const UnifiedStorageScreen({super.key});

  @override
  ConsumerState<UnifiedStorageScreen> createState() =>
      _UnifiedStorageScreenState();
}

class _UnifiedStorageScreenState extends ConsumerState<UnifiedStorageScreen> {
  bool _autoSelectAccounts = true;
  final Set<String> _manualAccountIds = <String>{};
  String? _pickedFileName;
  int _pickedFileBytes = 0;
  UploadPlan? _plan;

  Future<void> _pickFile(List<CloudAccount> accounts) async {
    final result = await FilePicker.platform.pickFiles();
    if (result == null || result.files.isEmpty) return;
    final picked = result.files.first;
    final size = picked.size > 0 ? picked.size : 64 * 1024 * 1024;
    setState(() {
      _pickedFileName = picked.name;
      _pickedFileBytes = size;
    });
    _recomputePlan(accounts);
  }

  void _recomputePlan(List<CloudAccount> accounts) {
    if (_pickedFileName == null || _pickedFileBytes <= 0) return;
    final selected = _autoSelectAccounts
        ? accounts
        : accounts.where((a) => _manualAccountIds.contains(a.id)).toList();
    if (selected.isEmpty) {
      setState(() => _plan = null);
      return;
    }
    final plan = ref.read(unifiedStorageProvider.notifier).planUpload(
          fileName: _pickedFileName!,
          totalBytes: _pickedFileBytes,
          accounts: selected,
        );
    setState(() => _plan = plan);
  }

  void _commitPlan() {
    final plan = _plan;
    if (plan == null || !plan.fitsCapacity) return;
    final newFile = UnifiedFile(
      id: plan.fileId,
      name: plan.fileName,
      mimeType: 'application/octet-stream',
      totalBytes: plan.totalBytes,
      chunkSizeBytes: plan.chunkSizeBytes,
      chunks: plan.chunks
          .map((ch) => ch.copyWith(uploaded: true))
          .toList(),
      state: UnifiedFileState.ready,
      createdAt: DateTime.now(),
      manifestHash: 'sha256_${plan.fileId}',
    );
    ref.read(unifiedStorageProvider.notifier).registerUnifiedFile(newFile);
    setState(() {
      _pickedFileName = null;
      _pickedFileBytes = 0;
      _plan = null;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Unified file "${newFile.name}" registered.')),
    );
  }

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final accounts = ref.watch(driveProvider).accounts;
    final unifiedFiles = ref.watch(unifiedStorageProvider);

    final totalBytes = accounts.fold<int>(0, (s, a) => s + a.quota.totalBytes);
    final usedBytes = accounts.fold<int>(0, (s, a) => s + a.quota.usedBytes);
    final freeBytes = (totalBytes - usedBytes).clamp(0, totalBytes);
    final usedRatio = totalBytes <= 0 ? 0.0 : (usedBytes / totalBytes).clamp(0.0, 1.0);

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: const Text('Unified Storage')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          // Combined usable capacity card
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'Combined Usable Capacity',
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              color: c.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                    ),
                    Text(
                      '${formatFileSize(freeBytes)} free',
                      style: Theme.of(context).textTheme.labelMedium?.copyWith(
                            color: c.accent,
                            fontWeight: FontWeight.w600,
                            fontFeatures: const <FontFeature>[
                              FontFeature.tabularFigures(),
                            ],
                          ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                ClipRRect(
                  borderRadius: BorderRadius.circular(4),
                  child: LinearProgressIndicator(
                    value: usedRatio,
                    minHeight: 7,
                    backgroundColor: c.bgElevated,
                    valueColor: AlwaysStoppedAnimation<Color>(c.accent),
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  '${formatFileSize(usedBytes)} used of ${formatFileSize(totalBytes)} across ${accounts.length} drives',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: c.textSecondary,
                        fontFeatures: const <FontFeature>[
                          FontFeature.tabularFigures(),
                        ],
                      ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),

          // Upload planner card
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: <Widget>[
                Row(
                  children: <Widget>[
                    Expanded(
                      child: Text(
                        'Chunk Upload Planner',
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              color: c.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                    ),
                    FilledButton.icon(
                      onPressed: accounts.isEmpty ? null : () => _pickFile(accounts),
                      icon: const Icon(Icons.upload_file_outlined, size: 16),
                      label: const Text('Pick File'),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                SegmentedButton<bool>(
                  segments: const <ButtonSegment<bool>>[
                    ButtonSegment<bool>(value: true, label: Text('Auto-Balance')),
                    ButtonSegment<bool>(value: false, label: Text('Manual Drives')),
                  ],
                  selected: <bool>{_autoSelectAccounts},
                  onSelectionChanged: (sel) {
                    setState(() => _autoSelectAccounts = sel.first);
                    _recomputePlan(accounts);
                  },
                ),
                if (!_autoSelectAccounts) ...<Widget>[
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: accounts.map((a) {
                      final selected = _manualAccountIds.contains(a.id);
                      return FilterChip(
                        label: Text(
                          '${a.email.split('@').first} (${formatFileSize(a.quota.freeBytes)})',
                          style: const TextStyle(
                            fontFeatures: <FontFeature>[
                              FontFeature.tabularFigures(),
                            ],
                          ),
                        ),
                        selected: selected,
                        onSelected: (val) {
                          setState(() {
                            if (val) {
                              _manualAccountIds.add(a.id);
                            } else {
                              _manualAccountIds.remove(a.id);
                            }
                          });
                          _recomputePlan(accounts);
                        },
                      );
                    }).toList(),
                  ),
                ],
                AnimatedSize(
                  duration: const Duration(milliseconds: 200),
                  child: _plan == null
                      ? const SizedBox.shrink()
                      : Padding(
                          padding: const EdgeInsets.only(top: 12),
                          child: Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: c.bgElevated,
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: c.borderSubtle),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: <Widget>[
                                Text(
                                  '${_plan!.fileName} • ${formatFileSize(_plan!.totalBytes)}',
                                  style: Theme.of(context)
                                      .textTheme
                                      .labelLarge
                                      ?.copyWith(
                                        color: c.textPrimary,
                                        fontFeatures: const <FontFeature>[
                                          FontFeature.tabularFigures(),
                                        ],
                                      ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  _plan!.fitsCapacity
                                      ? '${_plan!.chunks.length} chunks planned across selected drives'
                                      : 'Insufficient free capacity on selected drives.',
                                  style: Theme.of(context)
                                      .textTheme
                                      .bodySmall
                                      ?.copyWith(
                                        color: _plan!.fitsCapacity
                                            ? c.success
                                            : c.danger,
                                      ),
                                ),
                                if (_plan!.fitsCapacity) ...<Widget>[
                                  const SizedBox(height: 10),
                                  SizedBox(
                                    width: double.infinity,
                                    child: FilledButton(
                                      onPressed: _commitPlan,
                                      child: const Text('Start Unified Upload'),
                                    ),
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          Text(
            'UNIFIED FILES (${unifiedFiles.length})',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          if (unifiedFiles.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: Text(
                'No unified files yet. Pick a file above to split it across your connected drives.',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: c.textSecondary),
              ),
            )
          else
            ...unifiedFiles.map(
              (file) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _UnifiedFileTile(
                  file: file,
                  onDelete: () => ref
                      .read(unifiedStorageProvider.notifier)
                      .removeUnifiedFile(file.id),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

class _UnifiedFileTile extends StatelessWidget {
  const _UnifiedFileTile({
    required this.file,
    required this.onDelete,
  });

  final UnifiedFile file;
  final VoidCallback onDelete;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final Color badgeColor;
    final Color badgeBg;
    switch (file.state) {
      case UnifiedFileState.ready:
        badgeColor = c.success;
        badgeBg = c.successSoft;
      case UnifiedFileState.degraded:
      case UnifiedFileState.failed:
        badgeColor = c.danger;
        badgeBg = c.dangerSoft;
      case UnifiedFileState.uploading:
      case UnifiedFileState.planning:
        badgeColor = c.accent;
        badgeBg = c.accentSoft;
    }

    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: c.bgSurface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  file.name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: badgeBg,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  file.state.name.toUpperCase(),
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                        color: badgeColor,
                        fontWeight: FontWeight.w700,
                      ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '${formatFileSize(file.totalBytes)} • ${file.chunks.length} chunks • ${formatRelativeDate(file.createdAt)}',
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: c.textSecondary,
                  fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
                ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: <Widget>[
              if (file.state == UnifiedFileState.degraded)
                TextButton.icon(
                  onPressed: () {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(
                        content: Text('Repair check queued for ${file.name}.'),
                      ),
                    );
                  },
                  icon: const Icon(Icons.build_circle_outlined, size: 16),
                  label: const Text('Repair'),
                ),
              TextButton.icon(
                onPressed: onDelete,
                icon: Icon(Icons.delete_outline, size: 16, color: c.danger),
                label: Text('Delete', style: TextStyle(color: c.danger)),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
