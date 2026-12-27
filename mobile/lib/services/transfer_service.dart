import '../core/constants/app_constants.dart';
import '../models/transfer_job.dart';

/// Coordinates chunked cross-account and cross-provider file transfers.
class TransferService {
  const TransferService();

  /// Executes a simulated or live chunked transfer, invoking [onProgress]
  /// after each [AppConstants.transferChunkSizeBytes] chunk.
  Future<TransferJob> executeTransfer({
    required TransferJob job,
    required void Function(TransferJob updated) onProgress,
    bool Function()? isCancelled,
    bool Function()? isPaused,
  }) async {
    var transferred = job.transferredBytes;
    const chunkSize = AppConstants.transferChunkSizeBytes;
    var current = job.copyWith(
      status: TransferStatus.running,
      speedBytesPerSec: 18 * 1024 * 1024,
    );
    onProgress(current);

    while (transferred < job.totalBytes) {
      if (isCancelled?.call() ?? false) {
        current = current.copyWith(status: TransferStatus.cancelled);
        onProgress(current);
        return current;
      }
      if (isPaused?.call() ?? false) {
        current = current.copyWith(
          status: TransferStatus.paused,
          speedBytesPerSec: 0,
        );
        onProgress(current);
        return current;
      }

      await Future<void>.delayed(const Duration(milliseconds: 180));
      final next = transferred + chunkSize;
      transferred = next > job.totalBytes ? job.totalBytes : next;
      current = current.copyWith(
        transferredBytes: transferred,
        status: transferred >= job.totalBytes
            ? TransferStatus.completed
            : TransferStatus.running,
        speedBytesPerSec:
            transferred >= job.totalBytes ? 0 : 18 * 1024 * 1024,
      );
      onProgress(current);
    }

    return current;
  }
}
