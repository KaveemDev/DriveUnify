import 'package:flutter/foundation.dart';

import 'cloud_account.dart';

/// Lifecycle state for a queued upload.
enum UploadStatus {
  queued,
  uploading,
  paused,
  completed,
  failed,
  cancelled,
}

/// Queued file upload item.
@immutable
class UploadItem {
  const UploadItem({
    required this.id,
    required this.fileName,
    required this.totalBytes,
    required this.accountId,
    required this.provider,
    this.uploadedBytes = 0,
    this.status = UploadStatus.queued,
    this.parentId,
    this.localPath,
    this.errorMessage,
    this.speedBytesPerSec = 0,
  });

  final String id;
  final String fileName;
  final int totalBytes;
  final String accountId;
  final CloudProvider provider;
  final int uploadedBytes;
  final UploadStatus status;
  final String? parentId;
  final String? localPath;
  final String? errorMessage;
  final int speedBytesPerSec;

  double get progress =>
      totalBytes <= 0 ? 0.0 : (uploadedBytes / totalBytes).clamp(0.0, 1.0);

  int get etaSeconds {
    if (speedBytesPerSec <= 0) return 0;
    final remaining = (totalBytes - uploadedBytes).clamp(0, totalBytes);
    return (remaining / speedBytesPerSec).ceil();
  }

  UploadItem copyWith({
    String? id,
    String? fileName,
    int? totalBytes,
    String? accountId,
    CloudProvider? provider,
    int? uploadedBytes,
    UploadStatus? status,
    String? parentId,
    String? localPath,
    String? errorMessage,
    int? speedBytesPerSec,
  }) {
    return UploadItem(
      id: id ?? this.id,
      fileName: fileName ?? this.fileName,
      totalBytes: totalBytes ?? this.totalBytes,
      accountId: accountId ?? this.accountId,
      provider: provider ?? this.provider,
      uploadedBytes: uploadedBytes ?? this.uploadedBytes,
      status: status ?? this.status,
      parentId: parentId ?? this.parentId,
      localPath: localPath ?? this.localPath,
      errorMessage: errorMessage ?? this.errorMessage,
      speedBytesPerSec: speedBytesPerSec ?? this.speedBytesPerSec,
    );
  }
}
