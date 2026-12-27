import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/constants/app_constants.dart';
import '../models/cloud_account.dart';
import '../models/unified_file.dart';
import '../services/demo_data_service.dart';
import '../services/unified_storage_engine.dart';

class UnifiedStorageNotifier extends StateNotifier<List<UnifiedFile>> {
  UnifiedStorageNotifier() : super(DemoDataService.demoUnifiedFiles());

  final UnifiedStorageEngine _engine = const UnifiedStorageEngine();

  UploadPlan planUpload({
    required String fileName,
    required int totalBytes,
    required List<CloudAccount> accounts,
  }) {
    final fileId = 'uni_${DateTime.now().millisecondsSinceEpoch}';
    final capacities = accounts
        .map(
          (a) => CapacityEntry(
            accountId: a.id,
            provider: a.provider,
            freeBytes: a.quota.freeBytes,
          ),
        )
        .toList();

    return _engine.planChunks(
      fileId: fileId,
      fileName: fileName,
      totalBytes: totalBytes,
      capacities: capacities,
      chunkSizeBytes: AppConstants.unifiedChunkSizeBytes,
    );
  }

  void registerUnifiedFile(UnifiedFile file) {
    state = <UnifiedFile>[file, ...state];
  }

  void removeUnifiedFile(String id) {
    state = state.where((f) => f.id != id).toList();
  }
}

final unifiedStorageProvider =
    StateNotifierProvider<UnifiedStorageNotifier, List<UnifiedFile>>(
  (ref) => UnifiedStorageNotifier(),
);
