import 'dart:convert';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:crypto/crypto.dart';

import '../core/constants/app_constants.dart';
import '../models/unified_file.dart';

/// Pure-Dart engine for planning, hashing, and distributing unified multi-cloud files.
class UnifiedStorageEngine {
  const UnifiedStorageEngine();

  /// Generates a deterministic object name for a chunk in a unified file.
  String objectName({
    required String fileId,
    required int chunkIndex,
    required String fileName,
  }) {
    final sanitized = fileName.replaceAll(RegExp(r'[^a-zA-Z0-9._-]'), '_');
    final paddedIndex = chunkIndex.toString().padLeft(5, '0');
    return 'du_${fileId}_part_${paddedIndex}_$sanitized.chunk';
  }

  /// Computes lowercase SHA-256 hex digest of [bytes].
  String sha256Hex(List<int> bytes) {
    return sha256.convert(bytes).toString();
  }

  /// Computes Dropbox's 4 MiB block-wise content hash.
  String dropboxContentHash(Uint8List bytes) {
    const blockSize = AppConstants.dropboxHashBlockSizeBytes;
    if (bytes.isEmpty) {
      return sha256.convert(sha256.convert(const <int>[]).bytes).toString();
    }

    final concatenated = BytesBuilder(copy: false);
    for (var offset = 0; offset < bytes.length; offset += blockSize) {
      final end = math.min(offset + blockSize, bytes.length);
      final blockDigest = sha256.convert(bytes.sublist(offset, end));
      concatenated.add(blockDigest.bytes);
    }
    return sha256.convert(concatenated.toBytes()).toString();
  }

  /// Computes a deterministic manifest hash for a list of [UnifiedChunk]s.
  String manifestHash({
    required String fileId,
    required String fileName,
    required int totalBytes,
    required List<UnifiedChunk> chunks,
  }) {
    final payload = jsonEncode(<String, dynamic>{
      'fileId': fileId,
      'fileName': fileName,
      'totalBytes': totalBytes,
      'chunks': chunks
          .map(
            (c) => <String, dynamic>{
              'index': c.index,
              'offset': c.offsetBytes,
              'size': c.sizeBytes,
              'accountId': c.accountId,
              'objectName': c.objectName,
              'sha256': c.sha256,
            },
          )
          .toList(),
    });
    return sha256Hex(utf8.encode(payload));
  }

  /// Plans how a file of [totalBytes] should be split and placed across [capacities].
  UploadPlan planChunks({
    required String fileId,
    required String fileName,
    required int totalBytes,
    required List<CapacityEntry> capacities,
    int chunkSizeBytes = AppConstants.unifiedChunkSizeBytes,
  }) {
    if (totalBytes <= 0 || capacities.isEmpty) {
      return UploadPlan(
        fileId: fileId,
        fileName: fileName,
        totalBytes: totalBytes,
        chunkSizeBytes: chunkSizeBytes,
        chunks: const <UnifiedChunk>[],
        fitsCapacity: totalBytes <= 0,
      );
    }

    final remainingByAccount = <String, int>{
      for (final cap in capacities) cap.accountId: cap.freeBytes,
    };
    final sortedAccounts = List<CapacityEntry>.from(capacities)
      ..sort((a, b) => b.freeBytes.compareTo(a.freeBytes));

    final chunks = <UnifiedChunk>[];
    var offset = 0;
    var index = 0;
    var fitsCapacity = true;

    while (offset < totalBytes) {
      final size = math.min(chunkSizeBytes, totalBytes - offset);
      CapacityEntry? chosen;

      for (final candidate in sortedAccounts) {
        final free = remainingByAccount[candidate.accountId] ?? 0;
        if (free >= size) {
          chosen = candidate;
          break;
        }
      }

      if (chosen == null) {
        fitsCapacity = false;
        chosen = sortedAccounts.first;
      }

      remainingByAccount[chosen.accountId] =
          ((remainingByAccount[chosen.accountId] ?? 0) - size).clamp(0, 1 << 62);

      chunks.add(
        UnifiedChunk(
          index: index,
          offsetBytes: offset,
          sizeBytes: size,
          accountId: chosen.accountId,
          provider: chosen.provider,
          objectName: objectName(
            fileId: fileId,
            chunkIndex: index,
            fileName: fileName,
          ),
        ),
      );

      offset += size;
      index++;
    }

    return UploadPlan(
      fileId: fileId,
      fileName: fileName,
      totalBytes: totalBytes,
      chunkSizeBytes: chunkSizeBytes,
      chunks: chunks,
      fitsCapacity: fitsCapacity,
    );
  }
}
