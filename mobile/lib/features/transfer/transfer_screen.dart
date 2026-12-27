import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/cloud_account.dart';
import '../../models/cloud_file.dart';
import '../../models/transfer_job.dart';
import '../../providers/drive_provider.dart';
import '../../providers/transfer_provider.dart';

class TransferScreen extends ConsumerStatefulWidget {
  const TransferScreen({super.key});

  @override
  ConsumerState<TransferScreen> createState() => _TransferScreenState();
}

class _TransferScreenState extends ConsumerState<TransferScreen> {
  String? _sourceAccountId;
  String? _targetAccountId;
  final Set<String> _selectedFileIds = <String>{};

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final drive = ref.watch(driveProvider);
    final accounts = drive.accounts;
    final jobs = ref.watch(transferProvider);

    final sourceId = _sourceAccountId ??
        (accounts.isNotEmpty ? accounts.first.id : null);
    final targetId = _targetAccountId ??
        (accounts.length > 1 ? accounts[1].id : sourceId);

    final sourceFiles = drive.files
        .where((f) => !f.isTrashed && !f.isFolder && f.accountId == sourceId)
        .toList();

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        title: const Text('Transfer Between Drives'),
        actions: <Widget>[
          if (jobs.any((j) =>
              j.status == TransferStatus.completed ||
              j.status == TransferStatus.cancelled))
            TextButton(
              onPressed: () =>
                  ref.read(transferProvider.notifier).clearFinished(),
              child: const Text('Clear Done'),
            ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          Row(
            children: <Widget>[
              Expanded(
                child: _AccountSelectorCard(
                  label: 'SOURCE',
                  accounts: accounts,
                  selectedId: sourceId,
                  onChanged: (id) {
                    setState(() {
                      _sourceAccountId = id;
                      _selectedFileIds.clear();
                    });
                  },
                ),
              ),
              const SizedBox(width: 8),
              Icon(Icons.arrow_forward_rounded, size: 18, color: c.textMuted),
              const SizedBox(width: 8),
              Expanded(
                child: _AccountSelectorCard(
                  label: 'DESTINATION',
                  accounts: accounts,
                  selectedId: targetId,
                  onChanged: (id) => setState(() => _targetAccountId = id),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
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
                        'Source Files (${sourceFiles.length})',
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              color: c.textPrimary,
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                    ),
                    FilledButton(
                      onPressed: _selectedFileIds.isEmpty ||
                              sourceId == null ||
                              targetId == null ||
                              sourceId == targetId
                          ? null
                          : () => _startSelectedTransfers(
                                sourceFiles,
                                accounts,
                                sourceId,
                                targetId,
                              ),
                      child: Text('Transfer (${_selectedFileIds.length})'),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (sourceFiles.isEmpty)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(
                      'No files in this source account.',
                      style: Theme.of(context)
                          .textTheme
                          .bodySmall
                          ?.copyWith(color: c.textMuted),
                    ),
                  )
                else
                  ...sourceFiles.take(8).map((file) {
                    final checked = _selectedFileIds.contains(file.id);
                    return Material(
                      type: MaterialType.transparency,
                      child: CheckboxListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        value: checked,
                        onChanged: (v) {
                          setState(() {
                            if (v == true) {
                              _selectedFileIds.add(file.id);
                            } else {
                              _selectedFileIds.remove(file.id);
                            }
                          });
                        },
                        title: Text(
                          file.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                          formatFileSize(file.sizeBytes),
                          style: const TextStyle(
                            fontFeatures: <FontFeature>[
                              FontFeature.tabularFigures(),
                            ],
                          ),
                        ),
                      ),
                    );
                  }),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'TRANSFER QUEUE (${jobs.length})',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          if (jobs.isEmpty)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: Text(
                'No active or recent transfers.',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: c.textSecondary),
              ),
            )
          else
            ...jobs.map(
              (job) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _TransferJobTile(
                  job: job,
                  onCancel: () =>
                      ref.read(transferProvider.notifier).cancel(job.id),
                  onRetry: () =>
                      ref.read(transferProvider.notifier).startTransfer(
                            job.copyWith(
                              id: 'tr_${DateTime.now().millisecondsSinceEpoch}',
                              transferredBytes: 0,
                              status: TransferStatus.queued,
                            ),
                          ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  void _startSelectedTransfers(
    List<CloudFile> sourceFiles,
    List<CloudAccount> accounts,
    String sourceId,
    String targetId,
  ) {
    final srcAcc = accounts.firstWhere((a) => a.id == sourceId);
    final dstAcc = accounts.firstWhere((a) => a.id == targetId);
    final selected =
        sourceFiles.where((f) => _selectedFileIds.contains(f.id)).toList();
    for (final file in selected) {
      final job = TransferJob(
        id: 'tr_${file.id}_${DateTime.now().millisecondsSinceEpoch}',
        fileName: file.name,
        totalBytes: file.sizeBytes > 0 ? file.sizeBytes : 4 * 1024 * 1024,
        sourceAccountId: srcAcc.id,
        sourceProvider: srcAcc.provider,
        targetAccountId: dstAcc.id,
        targetProvider: dstAcc.provider,
        createdAt: DateTime.now(),
      );
      ref.read(transferProvider.notifier).startTransfer(job);
    }
    setState(() => _selectedFileIds.clear());
  }
}

class _AccountSelectorCard extends StatelessWidget {
  const _AccountSelectorCard({
    required this.label,
    required this.accounts,
    required this.selectedId,
    required this.onChanged,
  });

  final String label;
  final List<CloudAccount> accounts;
  final String? selectedId;
  final ValueChanged<String?> onChanged;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: c.bgSurface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Text(
            label,
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 4),
          DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: selectedId,
              items: accounts
                  .map(
                    (a) => DropdownMenuItem<String>(
                      value: a.id,
                      child: Text(
                        '${a.provider.name.toUpperCase()} • ${a.email.split('@').first}',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ),
                  )
                  .toList(),
              onChanged: onChanged,
            ),
          ),
        ],
      ),
    );
  }
}

class _TransferJobTile extends StatelessWidget {
  const _TransferJobTile({
    required this.job,
    required this.onCancel,
    required this.onRetry,
  });

  final TransferJob job;
  final VoidCallback onCancel;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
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
                  job.fileName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        color: c.textPrimary,
                        fontWeight: FontWeight.w600,
                      ),
                ),
              ),
              Text(
                job.status.name.toUpperCase(),
                style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: job.status == TransferStatus.completed
                          ? c.success
                          : job.status == TransferStatus.failed ||
                                  job.status == TransferStatus.cancelled
                              ? c.danger
                              : c.accent,
                      fontWeight: FontWeight.w700,
                    ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          LinearProgressIndicator(
            value: job.progress,
            minHeight: 5,
            backgroundColor: c.bgElevated,
            valueColor: AlwaysStoppedAnimation<Color>(c.accent),
          ),
          const SizedBox(height: 6),
          Row(
            children: <Widget>[
              Expanded(
                child: Text(
                  '${formatFileSize(job.transferredBytes)} / ${formatFileSize(job.totalBytes)} • ${formatFileSize(job.speedBytesPerSec)}/s',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: c.textSecondary,
                        fontFeatures: const <FontFeature>[
                          FontFeature.tabularFigures(),
                        ],
                      ),
                ),
              ),
              if (job.status == TransferStatus.running ||
                  job.status == TransferStatus.queued)
                TextButton(onPressed: onCancel, child: const Text('Cancel')),
              if (job.status == TransferStatus.failed ||
                  job.status == TransferStatus.cancelled)
                TextButton(onPressed: onRetry, child: const Text('Retry')),
            ],
          ),
        ],
      ),
    );
  }
}
