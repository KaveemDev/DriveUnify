import 'package:dio/dio.dart';

import '../core/constants/app_constants.dart';
import '../models/cloud_account.dart';
import '../models/cloud_file.dart';

/// Dio-based client for Microsoft Graph OneDrive API.
class OneDriveApi {
  OneDriveApi({Dio? dio})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: 'https://graph.microsoft.com/v1.0',
                connectTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 30),
              ),
            );

  final Dio _dio;

  Options _authOptions(String accessToken) => Options(
        headers: <String, String>{
          'Authorization': 'Bearer $accessToken',
        },
      );

  Future<List<CloudFile>> listChildren({
    required String accountId,
    required String accessToken,
    String? itemId,
  }) async {
    final endpoint = itemId == null
        ? '/me/drive/root/children'
        : '/me/drive/items/$itemId/children';

    final response = await _dio.get<Map<String, dynamic>>(
      endpoint,
      options: _authOptions(accessToken),
    );

    final items = (response.data?['value'] as List<dynamic>?) ?? <dynamic>[];
    return items.whereType<Map<String, dynamic>>().map((item) {
      final isFolder = item.containsKey('folder');
      final fileMap = item['file'] as Map<String, dynamic>?;
      final mimeType = isFolder
          ? AppConstants.folderMimeType
          : (fileMap?['mimeType'] as String? ?? 'application/octet-stream');

      return CloudFile(
        id: item['id'] as String? ?? '',
        accountId: accountId,
        provider: CloudProvider.onedrive,
        name: item['name'] as String? ?? 'Untitled',
        mimeType: mimeType,
        sizeBytes: (item['size'] as num?)?.toInt() ?? 0,
        modifiedAt:
            DateTime.tryParse(item['lastModifiedDateTime'] as String? ?? '') ??
                DateTime.now(),
        parentId: itemId,
        isFolder: isFolder,
        webViewUrl: item['webUrl'] as String?,
      );
    }).toList();
  }

  Future<void> deleteItem({
    required String accessToken,
    required String itemId,
  }) async {
    await _dio.delete<void>(
      '/me/drive/items/$itemId',
      options: _authOptions(accessToken),
    );
  }
}
