import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/transfer_job.dart';
import '../services/transfer_service.dart';

class TransferNotifier extends StateNotifier<List<TransferJob>> {
  TransferNotifier() : super(const <TransferJob>[]);

  final TransferService _service = const TransferService();

  Future<void> startTransfer(TransferJob job) async {
    state = <TransferJob>[job, ...state];
    await _service.executeTransfer(
      job: job,
      onProgress: (updated) {
        state = state
            .map((j) => j.id == updated.id ? updated : j)
            .toList();
      },
      isCancelled: () =>
          state.any((j) => j.id == job.id && j.status == TransferStatus.cancelled),
      isPaused: () =>
          state.any((j) => j.id == job.id && j.status == TransferStatus.paused),
    );
  }

  void pause(String id) {
    state = state
        .map((j) => j.id == id ? j.copyWith(status: TransferStatus.paused) : j)
        .toList();
  }

  void cancel(String id) {
    state = state
        .map((j) => j.id == id ? j.copyWith(status: TransferStatus.cancelled) : j)
        .toList();
  }

  void clearFinished() {
    state = state
        .where(
          (j) =>
              j.status != TransferStatus.completed &&
              j.status != TransferStatus.cancelled,
        )
        .toList();
  }
}

final transferProvider =
    StateNotifierProvider<TransferNotifier, List<TransferJob>>(
  (ref) => TransferNotifier(),
);
