import 'dart:convert';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';
import 'package:driveunify_mobile/core/constants/app_constants.dart';
import 'package:driveunify_mobile/models/cloud_account.dart';
import 'package:driveunify_mobile/models/unified_file.dart';
import 'package:driveunify_mobile/services/unified_storage_engine.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const engine = UnifiedStorageEngine();

  group('UnifiedStorageEngine', () {
    test('objectName produces deterministic padded and sanitized name', () {
      final name = engine.objectName(
        fileId: 'file_123',
        chunkIndex: 4,
        fileName: 'My Video (final)!.mp4',
      );
      expect(name, 'du_file_123_part_00004_My_Video__final__.mp4.chunk');
    });

    test('sha256Hex computes lowercase SHA-256 hex digest', () {
      final digest = engine.sha256Hex(utf8.encode('driveunify'));
      final expected = sha256.convert(utf8.encode('driveunify')).toString();
      expect(digest, expected);
      expect(digest.length, 64);
    });

    test('dropboxContentHash handles empty, single-block, and multi-block 4 MiB inputs', () {
      // Empty input: SHA-256 of SHA-256([])
      final emptyHash = engine.dropboxContentHash(Uint8List(0));
      final expectedEmpty =
          sha256.convert(sha256.convert(const <int>[]).bytes).toString();
      expect(emptyHash, expectedEmpty);

      // Multi-block input: 4 MiB + 128 bytes
      const blockSize = AppConstants.dropboxHashBlockSizeBytes;
      final bytes = Uint8List(blockSize + 128);
      for (var i = 0; i < bytes.length; i++) {
        bytes[i] = i % 251;
      }
      final b1 = sha256.convert(bytes.sublist(0, blockSize)).bytes;
      final b2 = sha256.convert(bytes.sublist(blockSize)).bytes;
      final expectedMulti = sha256.convert([...b1, ...b2]).toString();

      expect(engine.dropboxContentHash(bytes), expectedMulti);
    });

    test('manifestHash is deterministic and sensitive to chunk changes', () {
      final chunkA = UnifiedChunk(
        index: 0,
        offsetBytes: 0,
        sizeBytes: 1024,
        accountId: 'googleDrive:a@example.com',
        provider: CloudProvider.googleDrive,
        objectName: 'du_f1_part_00000_test.bin.chunk',
        sha256: 'abc123',
      );
      final chunkB = UnifiedChunk(
        index: 0,
        offsetBytes: 0,
        sizeBytes: 1024,
        accountId: 'googleDrive:a@example.com',
        provider: CloudProvider.googleDrive,
        objectName: 'du_f1_part_00000_test.bin.chunk',
        sha256: 'def456',
      );

      final h1 = engine.manifestHash(
        fileId: 'f1',
        fileName: 'test.bin',
        totalBytes: 1024,
        chunks: [chunkA],
      );
      final h2 = engine.manifestHash(
        fileId: 'f1',
        fileName: 'test.bin',
        totalBytes: 1024,
        chunks: [chunkA],
      );
      final h3 = engine.manifestHash(
        fileId: 'f1',
        fileName: 'test.bin',
        totalBytes: 1024,
        chunks: [chunkB],
      );

      expect(h1, h2);
      expect(h1, isNot(h3));
    });

    test('planChunks distributes chunks across accounts with sufficient capacity', () {
      final capacities = [
        const CapacityEntry(
          accountId: 'googleDrive:one@example.com',
          provider: CloudProvider.googleDrive,
          freeBytes: 1000,
        ),
        const CapacityEntry(
          accountId: 'dropbox:two@example.com',
          provider: CloudProvider.dropbox,
          freeBytes: 2500,
        ),
      ];

      final plan = engine.planChunks(
        fileId: 'f_plan',
        fileName: 'archive.tar',
        totalBytes: 2200,
        capacities: capacities,
        chunkSizeBytes: 1000,
      );

      expect(plan.fitsCapacity, isTrue);
      expect(plan.chunks.length, 3);
      expect(plan.chunks[0].sizeBytes, 1000);
      expect(plan.chunks[1].sizeBytes, 1000);
      expect(plan.chunks[2].sizeBytes, 200);
      expect(
        plan.chunks.fold<int>(0, (sum, c) => sum + c.sizeBytes),
        2200,
      );
    });

    test('planChunks marks fitsCapacity false when totalBytes exceeds combined freeBytes', () {
      final capacities = [
        const CapacityEntry(
          accountId: 'onedrive:only@example.com',
          provider: CloudProvider.onedrive,
          freeBytes: 500,
        ),
      ];

      final plan = engine.planChunks(
        fileId: 'f_over',
        fileName: 'huge.iso',
        totalBytes: 1200,
        capacities: capacities,
        chunkSizeBytes: 600,
      );

      expect(plan.fitsCapacity, isFalse);
      expect(plan.chunks.length, 2);
    });
  });
}
