import 'package:flutter/foundation.dart';

import '../core/constants/app_constants.dart';
import 'cloud_account.dart';

/// Unified representation of a file or folder across cloud providers.
@immutable
class CloudFile {
  const CloudFile({
    required this.id,
    required this.accountId,
    required this.provider,
    required this.name,
    required this.mimeType,
    required this.sizeBytes,
    required this.modifiedAt,
    this.parentId,
    this.path,
    this.isFolder = false,
    this.isStarred = false,
    this.isTrashed = false,
    this.isShared = false,
    this.thumbnailUrl,
    this.webViewUrl,
    this.downloadUrl,
  });

  final String id;
  final String accountId;
  final CloudProvider provider;
  final String name;
  final String mimeType;
  final int sizeBytes;
  final DateTime modifiedAt;
  final String? parentId;
  final String? path;
  final bool isFolder;
  final bool isStarred;
  final bool isTrashed;
  final bool isShared;
  final String? thumbnailUrl;
  final String? webViewUrl;
  final String? downloadUrl;

  MimeCategory get category => isFolder
      ? MimeCategory.folder
      : AppConstants.categorizeMime(mimeType, fileName: name);

  CloudFile copyWith({
    String? id,
    String? accountId,
    CloudProvider? provider,
    String? name,
    String? mimeType,
    int? sizeBytes,
    DateTime? modifiedAt,
    String? parentId,
    String? path,
    bool? isFolder,
    bool? isStarred,
    bool? isTrashed,
    bool? isShared,
    String? thumbnailUrl,
    String? webViewUrl,
    String? downloadUrl,
  }) {
    return CloudFile(
      id: id ?? this.id,
      accountId: accountId ?? this.accountId,
      provider: provider ?? this.provider,
      name: name ?? this.name,
      mimeType: mimeType ?? this.mimeType,
      sizeBytes: sizeBytes ?? this.sizeBytes,
      modifiedAt: modifiedAt ?? this.modifiedAt,
      parentId: parentId ?? this.parentId,
      path: path ?? this.path,
      isFolder: isFolder ?? this.isFolder,
      isStarred: isStarred ?? this.isStarred,
      isTrashed: isTrashed ?? this.isTrashed,
      isShared: isShared ?? this.isShared,
      thumbnailUrl: thumbnailUrl ?? this.thumbnailUrl,
      webViewUrl: webViewUrl ?? this.webViewUrl,
      downloadUrl: downloadUrl ?? this.downloadUrl,
    );
  }
}
