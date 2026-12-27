import 'package:flutter/foundation.dart';

import 'cloud_account.dart';

/// State of a unified multi-cloud file.
enum UnifiedFileState {
  planning,
  uploading,
  ready,
  degraded,
  failed,
}

/// Single chunk belonging to a [UnifiedFile].
@immutable
class UnifiedChunk {
  const UnifiedChunk({
    required this.index,
    required this.offsetBytes,
    required this.sizeBytes,
    required this.accountId,
    required this.provider,
    required this.objectName,
    this.remoteFileId,
    this.sha256,
    this.uploaded = false,
  });

  final int index;
  final int offsetBytes;
  final int sizeBytes;
  final String accountId;
  final CloudProvider provider;
  final String objectName;
  final String? remoteFileId;
  final String? sha256;
  final bool uploaded;

  UnifiedChunk copyWith({
    int? index,
    int? offsetBytes,
    int? sizeBytes,
    String? accountId,
    CloudProvider? provider,
    String? objectName,
    String? remoteFileId,
    String? sha256,
    bool? uploaded,
  }) {
    return UnifiedChunk(
      index: index ?? this.index,
      offsetBytes: offsetBytes ?? this.offsetBytes,
      sizeBytes: sizeBytes ?? this.sizeBytes,
      accountId: accountId ?? this.accountId,
      provider: provider ?? this.provider,
      objectName: objectName ?? this.objectName,
      remoteFileId: remoteFileId ?? this.remoteFileId,
      sha256: sha256 ?? this.sha256,
      uploaded: uploaded ?? this.uploaded,
    );
  }
}

/// Available capacity snapshot for an account used by the capacity planner.
@immutable
class CapacityEntry {
  const CapacityEntry({
    required this.accountId,
    required this.provider,
    required this.freeBytes,
  });

  final String accountId;
  final CloudProvider provider;
  final int freeBytes;
}

/// Planned chunk distribution across accounts for a unified upload.
@immutable
class UploadPlan {
  const UploadPlan({
    required this.fileId,
    required this.fileName,
    required this.totalBytes,
    required this.chunkSizeBytes,
    required this.chunks,
    required this.fitsCapacity,
  });

  final String fileId;
  final String fileName;
  final int totalBytes;
  final int chunkSizeBytes;
  final List<UnifiedChunk> chunks;
  final bool fitsCapacity;
}

/// Virtual file assembled from chunks distributed across multiple cloud accounts.
@immutable
class UnifiedFile {
  const UnifiedFile({
    required this.id,
    required this.name,
    required this.mimeType,
    required this.totalBytes,
    required this.chunkSizeBytes,
    required this.chunks,
    required this.manifestHash,
    required this.createdAt,
    this.state = UnifiedFileState.ready,
  });

  final String id;
  final String name;
  final String mimeType;
  final int totalBytes;
  final int chunkSizeBytes;
  final List<UnifiedChunk> chunks;
  final String manifestHash;
  final DateTime createdAt;
  final UnifiedFileState state;

  int get uploadedChunksCount => chunks.where((c) => c.uploaded).length;

  double get progress =>
      chunks.isEmpty ? 0.0 : (uploadedChunksCount / chunks.length).clamp(0.0, 1.0);

  UnifiedFile copyWith({
    String? id,
    String? name,
    String? mimeType,
    int? totalBytes,
    int? chunkSizeBytes,
    List<UnifiedChunk>? chunks,
    String? manifestHash,
    DateTime? createdAt,
    UnifiedFileState? state,
  }) {
    return UnifiedFile(
      id: id ?? this.id,
      name: name ?? this.name,
      mimeType: mimeType ?? this.mimeType,
      totalBytes: totalBytes ?? this.totalBytes,
      chunkSizeBytes: chunkSizeBytes ?? this.chunkSizeBytes,
      chunks: chunks ?? this.chunks,
      manifestHash: manifestHash ?? this.manifestHash,
      createdAt: createdAt ?? this.createdAt,
      state: state ?? this.state,
    );
  }
}
