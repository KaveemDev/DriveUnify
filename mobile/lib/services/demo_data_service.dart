import '../core/constants/app_constants.dart';
import '../core/utils/formatters.dart';
import '../models/cloud_account.dart';
import '../models/cloud_file.dart';
import '../models/streaming_video.dart';
import '../models/unified_file.dart';
import '../models/user_model.dart';

/// Rich multi-account demo dataset for interactive exploration without credentials.
class DemoDataService {
  DemoDataService._();

  static AppUser demoUser() => const AppUser(
        uid: 'demo-user-01',
        email: 'alex.mercer@driveunify.app',
        displayName: 'Alex Mercer',
        isDemo: true,
      );

  static List<CloudAccount> demoAccounts() => <CloudAccount>[
        CloudAccount(
          id: getAccountId('google_drive', 'alex.mercer@gmail.com'),
          provider: CloudProvider.googleDrive,
          email: 'alex.mercer@gmail.com',
          displayName: 'Alex (Google Drive)',
          quota: const StorageQuota(
            usedBytes: 9 * 1024 * 1024 * 1024,
            totalBytes: 15 * 1024 * 1024 * 1024,
          ),
          isPrimary: true,
        ),
        CloudAccount(
          id: getAccountId('dropbox', 'alex.design@dropboxmail.com'),
          provider: CloudProvider.dropbox,
          email: 'alex.design@dropboxmail.com',
          displayName: 'Design Studio (Dropbox)',
          quota: const StorageQuota(
            usedBytes: 1400 * 1024 * 1024,
            totalBytes: 2 * 1024 * 1024 * 1024,
          ),
        ),
        CloudAccount(
          id: getAccountId('onedrive', 'alex.mercer@outlook.com'),
          provider: CloudProvider.onedrive,
          email: 'alex.mercer@outlook.com',
          displayName: 'Work (OneDrive)',
          quota: const StorageQuota(
            usedBytes: 3 * 1024 * 1024 * 1024,
            totalBytes: 5 * 1024 * 1024 * 1024,
          ),
        ),
      ];

  static List<CloudFile> demoFiles() {
    final now = DateTime.now();
    final gdId = getAccountId('google_drive', 'alex.mercer@gmail.com');
    final dbId = getAccountId('dropbox', 'alex.design@dropboxmail.com');
    final odId = getAccountId('onedrive', 'alex.mercer@outlook.com');

    return <CloudFile>[
      CloudFile(
        id: 'gd_folder_projects',
        accountId: gdId,
        provider: CloudProvider.googleDrive,
        name: 'Product Launches',
        mimeType: AppConstants.folderMimeType,
        sizeBytes: 0,
        modifiedAt: now.subtract(const Duration(hours: 3)),
        isFolder: true,
        isStarred: true,
      ),
      CloudFile(
        id: 'gd_file_roadmap',
        accountId: gdId,
        provider: CloudProvider.googleDrive,
        name: 'Q4_Roadmap_2026.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 4 * 1024 * 1024 + 320 * 1024,
        modifiedAt: now.subtract(const Duration(hours: 5)),
        isStarred: true,
        isShared: true,
      ),
      CloudFile(
        id: 'gd_file_demo_video',
        accountId: gdId,
        provider: CloudProvider.googleDrive,
        name: 'DriveUnify_Keynote_1080p.mp4',
        mimeType: 'video/mp4',
        sizeBytes: 184 * 1024 * 1024,
        modifiedAt: now.subtract(const Duration(days: 1)),
      ),
      CloudFile(
        id: 'db_folder_assets',
        accountId: dbId,
        provider: CloudProvider.dropbox,
        name: 'Brand Assets',
        mimeType: AppConstants.folderMimeType,
        sizeBytes: 0,
        modifiedAt: now.subtract(const Duration(days: 2)),
        isFolder: true,
      ),
      CloudFile(
        id: 'db_file_deck',
        accountId: dbId,
        provider: CloudProvider.dropbox,
        name: 'Investor_Pitch_Deck.pptx',
        mimeType:
            'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        sizeBytes: 22 * 1024 * 1024,
        modifiedAt: now.subtract(const Duration(days: 3)),
        isShared: true,
      ),
      CloudFile(
        id: 'od_file_budget',
        accountId: odId,
        provider: CloudProvider.onedrive,
        name: 'Cloud_Spend_Forecast.xlsx',
        mimeType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        sizeBytes: 1850 * 1024,
        modifiedAt: now.subtract(const Duration(hours: 14)),
      ),
      CloudFile(
        id: 'od_file_notes',
        accountId: odId,
        provider: CloudProvider.onedrive,
        name: 'Architecture_RFC.md',
        mimeType: 'text/markdown',
        sizeBytes: 42 * 1024,
        modifiedAt: now.subtract(const Duration(minutes: 45)),
        isStarred: true,
      ),
    ];
  }

  static List<UnifiedFile> demoUnifiedFiles() {
    final now = DateTime.now();
    final gdId = getAccountId('google_drive', 'alex.mercer@gmail.com');
    final odId = getAccountId('onedrive', 'alex.mercer@outlook.com');

    return <UnifiedFile>[
      UnifiedFile(
        id: 'uni_01',
        name: '4K_Documentary_Master.mov',
        mimeType: 'video/quicktime',
        totalBytes: 128 * 1024 * 1024,
        chunkSizeBytes: AppConstants.unifiedChunkSizeBytes,
        manifestHash: 'a94f8c21e0b74d92b6c1e908f4a21c7d3b8e9a1f',
        createdAt: now.subtract(const Duration(days: 2)),
        chunks: <UnifiedChunk>[
          UnifiedChunk(
            index: 0,
            offsetBytes: 0,
            sizeBytes: 64 * 1024 * 1024,
            accountId: gdId,
            provider: CloudProvider.googleDrive,
            objectName: 'du_uni_01_part_00000_4K_Documentary_Master.mov.chunk',
            uploaded: true,
          ),
          UnifiedChunk(
            index: 1,
            offsetBytes: 64 * 1024 * 1024,
            sizeBytes: 64 * 1024 * 1024,
            accountId: odId,
            provider: CloudProvider.onedrive,
            objectName: 'du_uni_01_part_00001_4K_Documentary_Master.mov.chunk',
            uploaded: true,
          ),
        ],
      ),
    ];
  }

  static List<StreamingVideo> demoStreamingVideos() {
    final gdId = getAccountId('google_drive', 'alex.mercer@gmail.com');
    final dbId = getAccountId('dropbox', 'alex.design@dropboxmail.com');

    return <StreamingVideo>[
      StreamingVideo(
        id: 'vid_01',
        title: 'DriveUnify Keynote 2026',
        accountId: gdId,
        provider: CloudProvider.googleDrive,
        sizeBytes: 184 * 1024 * 1024,
        durationSeconds: 745,
        streamUrl: 'https://stream.driveunify.app/watch/vid_01',
        resolution: '1080p',
        views: 42,
      ),
      StreamingVideo(
        id: 'vid_02',
        title: 'Design System Walkthrough',
        accountId: dbId,
        provider: CloudProvider.dropbox,
        sizeBytes: 96 * 1024 * 1024,
        durationSeconds: 318,
        streamUrl: 'https://stream.driveunify.app/watch/vid_02',
        resolution: '1440p',
        views: 19,
      ),
    ];
  }
}
