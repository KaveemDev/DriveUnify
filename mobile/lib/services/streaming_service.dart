import 'package:cloud_functions/cloud_functions.dart';

import '../models/streaming_video.dart';
import 'firebase_service.dart';

/// Wraps Cloud Functions for adaptive video streaming and embed code generation.
class StreamingService {
  StreamingService([this._functions]);

  final FirebaseFunctions? _functions;

  /// Creates a shareable streaming link via Cloud Functions or local fallback.
  Future<StreamingLink> createShareLink({
    required String videoId,
    Duration? expiresIn,
    bool allowDownload = true,
    bool passwordProtected = false,
  }) async {
    final now = DateTime.now();
    if (FirebaseService.isInitialized && !FirebaseService.isDemoMode) {
      try {
        final fn = _functions ?? FirebaseFunctions.instance;
        final result = await fn.httpsCallable('createStreamingLink').call(<String, dynamic>{
          'videoId': videoId,
          'expiresInSeconds': expiresIn?.inSeconds,
          'allowDownload': allowDownload,
          'passwordProtected': passwordProtected,
        });
        final data = Map<String, dynamic>.from(result.data as Map);
        return StreamingLink(
          id: data['id'] as String? ?? 'lnk_${now.millisecondsSinceEpoch}',
          videoId: videoId,
          url: data['url'] as String? ?? 'https://stream.driveunify.app/v/$videoId',
          createdAt: now,
          expiresAt: expiresIn != null ? now.add(expiresIn) : null,
          allowDownload: allowDownload,
          passwordProtected: passwordProtected,
        );
      } catch (_) {
        // Fall through to deterministic local link.
      }
    }

    final linkId = 'lnk_${now.millisecondsSinceEpoch}';
    return StreamingLink(
      id: linkId,
      videoId: videoId,
      url: 'https://stream.driveunify.app/watch/$videoId?token=$linkId',
      createdAt: now,
      expiresAt: expiresIn != null ? now.add(expiresIn) : null,
      allowDownload: allowDownload,
      passwordProtected: passwordProtected,
    );
  }

  /// Generates an HTML iframe embed snippet for a [StreamingVideo].
  String buildEmbedCode(
    StreamingVideo video, {
    int width = 640,
    int height = 360,
    bool autoplay = false,
  }) {
    final src = autoplay ? '${video.streamUrl}?autoplay=1' : video.streamUrl;
    return '<iframe src="$src" width="$width" height="$height" '
        'frameborder="0" allow="autoplay; fullscreen; picture-in-picture" '
        'allowfullscreen title="${video.title}"></iframe>';
  }
}
