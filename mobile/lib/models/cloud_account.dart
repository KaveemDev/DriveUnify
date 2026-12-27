import 'package:flutter/foundation.dart';

/// Supported cloud storage providers.
enum CloudProvider {
  googleDrive('google_drive', 'Google Drive'),
  dropbox('dropbox', 'Dropbox'),
  onedrive('onedrive', 'OneDrive');

  const CloudProvider(this.id, this.label);

  final String id;
  final String label;

  static CloudProvider fromId(String id) {
    return CloudProvider.values.firstWhere(
      (p) => p.id == id,
      orElse: () => CloudProvider.googleDrive,
    );
  }
}

/// Storage quota metrics for a connected cloud account.
@immutable
class StorageQuota {
  const StorageQuota({
    required this.usedBytes,
    required this.totalBytes,
  });

  final int usedBytes;
  final int totalBytes;

  int get freeBytes => (totalBytes - usedBytes).clamp(0, totalBytes);

  double get usedRatio =>
      totalBytes <= 0 ? 0.0 : (usedBytes / totalBytes).clamp(0.0, 1.0);

  StorageQuota copyWith({
    int? usedBytes,
    int? totalBytes,
  }) {
    return StorageQuota(
      usedBytes: usedBytes ?? this.usedBytes,
      totalBytes: totalBytes ?? this.totalBytes,
    );
  }
}

/// Connected cloud storage account.
@immutable
class CloudAccount {
  const CloudAccount({
    required this.id,
    required this.provider,
    required this.email,
    required this.displayName,
    required this.quota,
    this.accessToken,
    this.avatarUrl,
    this.isConnected = true,
    this.isPrimary = false,
  });

  final String id;
  final CloudProvider provider;
  final String email;
  final String displayName;
  final StorageQuota quota;
  final String? accessToken;
  final String? avatarUrl;
  final bool isConnected;
  final bool isPrimary;

  CloudAccount copyWith({
    String? id,
    CloudProvider? provider,
    String? email,
    String? displayName,
    StorageQuota? quota,
    String? accessToken,
    String? avatarUrl,
    bool? isConnected,
    bool? isPrimary,
  }) {
    return CloudAccount(
      id: id ?? this.id,
      provider: provider ?? this.provider,
      email: email ?? this.email,
      displayName: displayName ?? this.displayName,
      quota: quota ?? this.quota,
      accessToken: accessToken ?? this.accessToken,
      avatarUrl: avatarUrl ?? this.avatarUrl,
      isConnected: isConnected ?? this.isConnected,
      isPrimary: isPrimary ?? this.isPrimary,
    );
  }
}
