import 'package:flutter/foundation.dart';

import 'cloud_account.dart';

/// Lifecycle status of a cross-account/provider transfer job.
enum TransferStatus {
  queued,
  running,
  paused,
  completed,
  failed,
  cancelled,
}

/// Cross-account or cross-provider file transfer job.
@immutable
class TransferJob {
  const TransferJob({
    required this.id,
    required this.fileName,
    required this.totalBytes,
    required this.sourceAccountId,
    required this.sourceProvider,
    required this.targetAccountId,
    required this.targetProvider,
    required this.createdAt,
    this.transferredBytes = 0,
    this.status = TransferStatus.queued,
    this.speedBytesPerSec = 0,
    this.errorMessage,
  });

  final String id;
  final String fileName;
  final int totalBytes;
  final String sourceAccountId;
  final CloudProvider sourceProvider;
  final String targetAccountId;
  final CloudProvider targetProvider;
  final DateTime createdAt;
  final int transferredBytes;
  final TransferStatus status;
  final int speedBytesPerSec;
  final String? errorMessage;

  double get progress =>
      totalBytes <= 0 ? 0.0 : (transferredBytes / totalBytes).clamp(0.0, 1.0);

  int get etaSeconds {
    if (speedBytesPerSec <= 0) return 0;
    final remaining = (totalBytes - transferredBytes).clamp(0, totalBytes);
    return (remaining / speedBytesPerSec).ceil();
  }

  TransferJob copyWith({
    String? id,
    String? fileName,
    int? totalBytes,
    String? sourceAccountId,
    CloudProvider? sourceProvider,
    String? targetAccountId,
    CloudProvider? targetProvider,
    DateTime? createdAt,
    int? transferredBytes,
    TransferStatus? status,
    int? speedBytesPerSec,
    String? errorMessage,
  }) {
    return TransferJob(
      id: id ?? this.id,
      fileName: fileName ?? this.fileName,
      totalBytes: totalBytes ?? this.totalBytes,
      sourceAccountId: sourceAccountId ?? this.sourceAccountId,
      sourceProvider: sourceProvider ?? this.sourceProvider,
      targetAccountId: targetAccountId ?? this.targetAccountId,
      targetProvider: targetProvider ?? this.targetProvider,
      createdAt: createdAt ?? this.createdAt,
      transferredBytes: transferredBytes ?? this.transferredBytes,
      status: status ?? this.status,
      speedBytesPerSec: speedBytesPerSec ?? this.speedBytesPerSec,
      errorMessage: errorMessage ?? this.errorMessage,
    );
  }
}
