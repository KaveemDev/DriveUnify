/// MIME categories used for filtering, icons, and badges.
enum MimeCategory {
  folder,
  image,
  video,
  audio,
  pdf,
  doc,
  sheet,
  slide,
  code,
  archive,
  other,
}

/// Application-wide constants for DriveUnify.
class AppConstants {
  AppConstants._();

  static const String appName = 'DriveUnify';

  /// Unified storage chunk size: 64 MiB.
  static const int unifiedChunkSizeBytes = 64 * 1024 * 1024;

  /// Cross-provider transfer chunk size: 8 MiB.
  static const int transferChunkSizeBytes = 8 * 1024 * 1024;

  /// Standard resumable upload chunk size: 5 MiB.
  static const int uploadChunkSizeBytes = 5 * 1024 * 1024;

  /// Dropbox content hash block size: 4 MiB.
  static const int dropboxHashBlockSizeBytes = 4 * 1024 * 1024;

  static const String folderMimeType = 'application/vnd.google-apps.folder';

  /// Infers [MimeCategory] from a MIME type string and optional file name.
  static MimeCategory categorizeMime(String mimeType, {String? fileName}) {
    final mime = mimeType.toLowerCase();
    final name = (fileName ?? '').toLowerCase();

    if (mime == folderMimeType || mime == 'folder' || mime.endsWith('.folder')) {
      return MimeCategory.folder;
    }
    if (mime.startsWith('image/')) return MimeCategory.image;
    if (mime.startsWith('video/')) return MimeCategory.video;
    if (mime.startsWith('audio/')) return MimeCategory.audio;
    if (mime == 'application/pdf' || name.endsWith('.pdf')) {
      return MimeCategory.pdf;
    }
    if (mime.contains('wordprocessingml') ||
        mime.contains('msword') ||
        mime == 'application/vnd.google-apps.document' ||
        name.endsWith('.doc') ||
        name.endsWith('.docx') ||
        name.endsWith('.md') ||
        name.endsWith('.txt')) {
      return MimeCategory.doc;
    }
    if (mime.contains('spreadsheetml') ||
        mime.contains('ms-excel') ||
        mime == 'application/vnd.google-apps.spreadsheet' ||
        mime == 'text/csv' ||
        name.endsWith('.xls') ||
        name.endsWith('.xlsx') ||
        name.endsWith('.csv')) {
      return MimeCategory.sheet;
    }
    if (mime.contains('presentationml') ||
        mime.contains('ms-powerpoint') ||
        mime == 'application/vnd.google-apps.presentation' ||
        name.endsWith('.ppt') ||
        name.endsWith('.pptx')) {
      return MimeCategory.slide;
    }
    if (mime.contains('zip') ||
        mime.contains('tar') ||
        mime.contains('gzip') ||
        mime.contains('7z') ||
        mime.contains('rar') ||
        name.endsWith('.zip') ||
        name.endsWith('.tar.gz') ||
        name.endsWith('.7z')) {
      return MimeCategory.archive;
    }
    if (mime.contains('json') ||
        mime.contains('javascript') ||
        mime.contains('typescript') ||
        mime.contains('xml') ||
        mime.contains('yaml') ||
        mime.startsWith('text/') ||
        name.endsWith('.dart') ||
        name.endsWith('.py') ||
        name.endsWith('.js') ||
        name.endsWith('.ts') ||
        name.endsWith('.json')) {
      return MimeCategory.code;
    }
    return MimeCategory.other;
  }
}
