import 'package:dio/dio.dart';

import '../core/constants/app_constants.dart';
import '../models/cloud_account.dart';
import '../models/cloud_file.dart';

/// Dio-based client for Dropbox API v2.
class DropboxApi {
  DropboxApi({Dio? dio})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: 'https://api.dropboxapi.com/2',
                connectTimeout: const Duration(seconds: 15),
                receiveTimeout: const Duration(seconds: 30),
              ),
            );

  final Dio _dio;

  Options _authOptions(String accessToken) => Options(
        headers: <String, String>{
          'Authorization': 'Bearer $accessToken',
          'Content-Type': 'application/json',
        },
      );

  Future<List<CloudFile>> listFolder({
    required String accountId,
    required String accessToken,
    String path = '',
  }) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/files/list_folder',
      data: <String, dynamic>{'path': path},
      options: _authOptions(accessToken),
    );

    final entries = (response.data?['entries'] as List<dynamic>?) ?? <dynamic>[];
    return entries.whereType<Map<String, dynamic>>().map((entry) {
      final tag = entry['.tag'] as String? ?? 'file';
      final isFolder = tag == 'folder';
      return CloudFile(
        id: entry['id'] as String? ?? entry['path_lower'] as String? ?? '',
        accountId: accountId,
        provider: CloudProvider.dropbox,
        name: entry['name'] as String? ?? 'Untitled',
        mimeType: isFolder ? AppConstants.folderMimeType : 'application/octet-stream',
        sizeBytes: (entry['size'] as num?)?.toInt() ?? 0,
        modifiedAt:
            DateTime.tryParse(entry['server_modified'] as String? ?? '') ??
                DateTime.now(),
        path: entry['path_display'] as String?,
        isFolder: isFolder,
      );
    }).toList();
  }

  Future<void> deletePath({
    required String accessToken,
    required String path,
  }) async {
    await _dio.post<void>(
      '/files/delete_v2',
      data: <String, dynamic>{'path': path},
      options: _authOptions(accessToken),
    );
  }

  Future<void> movePath({
    required String accessToken,
    required String fromPath,
    required String toPath,
  }) async {
    await _dio.post<void>(
      '/files/move_v2',
      data: <String, dynamic>{'from_path': fromPath, 'to_path': toPath},
      options: _authOptions(accessToken),
    );
  }
}
