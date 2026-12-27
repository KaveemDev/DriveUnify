import 'package:driveunify_mobile/core/constants/app_constants.dart';
import 'package:driveunify_mobile/core/theme/app_colors.dart';
import 'package:driveunify_mobile/core/utils/formatters.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('formatters', () {
    test('formatFileSize formats bytes across units', () {
      expect(formatFileSize(0), '0 B');
      expect(formatFileSize(-10), '0 B');
      expect(formatFileSize(512), '512 B');
      expect(formatFileSize(1536), '1.5 KB');
      expect(formatFileSize(1024 * 1024 * 12), '12.0 MB');
      expect(formatFileSize(1024 * 1024 * 1024 * 2), '2.0 GB');
    });

    test('formatEta formats seconds, minutes, and hours', () {
      expect(formatEta(0), '0s');
      expect(formatEta(-5), '0s');
      expect(formatEta(45), '45s');
      expect(formatEta(60), '1m');
      expect(formatEta(84), '1m 24s');
      expect(formatEta(3600), '1h');
      expect(formatEta(3660), '1h 1m');
    });

    test('getAccountId normalizes provider and email', () {
      expect(
        getAccountId(' GoogleDrive ', ' User@Example.COM '),
        'googledrive:user@example.com',
      );
    });

    test('getAccountColor returns deterministic palette color', () {
      final c1 = getAccountColor('googleDrive', 'alex@example.com');
      final c2 = getAccountColor('GOOGLEDRIVE', 'ALEX@EXAMPLE.COM');
      expect(c1, c2);
      expect(DriveUnifyColors.accountPalette, contains(c1));
    });
  });

  group('AppConstants.categorizeMime', () {
    test('matches all primary MimeCategory values', () {
      expect(
        AppConstants.categorizeMime(AppConstants.folderMimeType),
        MimeCategory.folder,
      );
      expect(AppConstants.categorizeMime('image/png'), MimeCategory.image);
      expect(AppConstants.categorizeMime('video/mp4'), MimeCategory.video);
      expect(AppConstants.categorizeMime('audio/mpeg'), MimeCategory.audio);
      expect(AppConstants.categorizeMime('application/pdf'), MimeCategory.pdf);
      expect(
        AppConstants.categorizeMime(
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        ),
        MimeCategory.doc,
      );
      expect(
        AppConstants.categorizeMime('text/csv', fileName: 'budget.csv'),
        MimeCategory.sheet,
      );
      expect(
        AppConstants.categorizeMime(
          'application/vnd.google-apps.presentation',
        ),
        MimeCategory.slide,
      );
      expect(
        AppConstants.categorizeMime('application/zip'),
        MimeCategory.archive,
      );
      expect(
        AppConstants.categorizeMime('application/json', fileName: 'data.json'),
        MimeCategory.code,
      );
      expect(
        AppConstants.categorizeMime('application/octet-stream'),
        MimeCategory.other,
      );
    });
  });
}
