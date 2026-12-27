import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/upload_item.dart';

class UploadNotifier extends StateNotifier<List<UploadItem>> {
  UploadNotifier() : super(const <UploadItem>[]);

  void add(UploadItem item) {
    state = <UploadItem>[item, ...state];
  }

  void pause(String id) {
    state = state
        .map((u) => u.id == id ? u.copyWith(status: UploadStatus.paused) : u)
        .toList();
  }

  void resume(String id) {
    state = state
        .map((u) => u.id == id ? u.copyWith(status: UploadStatus.uploading) : u)
        .toList();
  }

  void cancel(String id) {
    state = state
        .map((u) => u.id == id ? u.copyWith(status: UploadStatus.cancelled) : u)
        .toList();
  }

  void retry(String id) {
    state = state
        .map(
          (u) => u.id == id
              ? u.copyWith(
                  status: UploadStatus.queued,
                  uploadedBytes: 0,
                  errorMessage: null,
                )
              : u,
        )
        .toList();
  }

  void clearCompleted() {
    state = state
        .where(
          (u) =>
              u.status != UploadStatus.completed &&
              u.status != UploadStatus.cancelled,
        )
        .toList();
  }
}

final uploadProvider =
    StateNotifierProvider<UploadNotifier, List<UploadItem>>(
  (ref) => UploadNotifier(),
);
