import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/streaming_video.dart';
import '../services/demo_data_service.dart';
import '../services/streaming_service.dart';

class StreamingNotifier extends StateNotifier<List<StreamingVideo>> {
  StreamingNotifier() : super(DemoDataService.demoStreamingVideos());

  final StreamingService _service = StreamingService();

  Future<StreamingLink> createShareLink(
    String videoId, {
    Duration? expiresIn,
    bool allowDownload = true,
    bool passwordProtected = false,
  }) async {
    final link = await _service.createShareLink(
      videoId: videoId,
      expiresIn: expiresIn,
      allowDownload: allowDownload,
      passwordProtected: passwordProtected,
    );

    state = state
        .map(
          (v) => v.id == videoId
              ? v.copyWith(shareLinks: <StreamingLink>[link, ...v.shareLinks])
              : v,
        )
        .toList();
    return link;
  }

  String buildEmbedCode(StreamingVideo video) => _service.buildEmbedCode(video);
}

final streamingProvider =
    StateNotifierProvider<StreamingNotifier, List<StreamingVideo>>(
  (ref) => StreamingNotifier(),
);
