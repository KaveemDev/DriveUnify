import 'package:flutter/foundation.dart';

import 'cloud_account.dart';

/// Shareable streaming link generated for a [StreamingVideo].
@immutable
class StreamingLink {
  const StreamingLink({
    required this.id,
    required this.videoId,
    required this.url,
    required this.createdAt,
    this.expiresAt,
    this.allowDownload = true,
    this.passwordProtected = false,
  });

  final String id;
  final String videoId;
  final String url;
  final DateTime createdAt;
  final DateTime? expiresAt;
  final bool allowDownload;
  final bool passwordProtected;
}

/// Video file indexed for adaptive cloud streaming.
@immutable
class StreamingVideo {
  const StreamingVideo({
    required this.id,
    required this.title,
    required this.accountId,
    required this.provider,
    required this.sizeBytes,
    required this.durationSeconds,
    required this.streamUrl,
    this.thumbnailUrl,
    this.resolution = '1080p',
    this.views = 0,
    this.shareLinks = const <StreamingLink>[],
  });

  final String id;
  final String title;
  final String accountId;
  final CloudProvider provider;
  final int sizeBytes;
  final int durationSeconds;
  final String streamUrl;
  final String? thumbnailUrl;
  final String resolution;
  final int views;
  final List<StreamingLink> shareLinks;

  StreamingVideo copyWith({
    String? id,
    String? title,
    String? accountId,
    CloudProvider? provider,
    int? sizeBytes,
    int? durationSeconds,
    String? streamUrl,
    String? thumbnailUrl,
    String? resolution,
    int? views,
    List<StreamingLink>? shareLinks,
  }) {
    return StreamingVideo(
      id: id ?? this.id,
      title: title ?? this.title,
      accountId: accountId ?? this.accountId,
      provider: provider ?? this.provider,
      sizeBytes: sizeBytes ?? this.sizeBytes,
      durationSeconds: durationSeconds ?? this.durationSeconds,
      streamUrl: streamUrl ?? this.streamUrl,
      thumbnailUrl: thumbnailUrl ?? this.thumbnailUrl,
      resolution: resolution ?? this.resolution,
      views: views ?? this.views,
      shareLinks: shareLinks ?? this.shareLinks,
    );
  }
}
