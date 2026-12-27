import 'package:dio/dio.dart';

import '../core/constants/app_constants.dart';
import '../models/cloud_account.dart';
import '../models/cloud_file.dart';

/// Dio-based client for Google Drive API v3.
class GoogleDriveApi {
  GoogleDriveApi({Dio? dio})
      : _dio = dio ??
            Dio(
              BaseOptions(
                baseUrl: 'https://www.googleapis.com/drive/v3',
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

  Future<List<CloudFile>> listFiles({
    required String accountId,
    required String accessToken,
    String? folderId,
    int pageSize = 100,
  }) async {
    final parent = folderId ?? 'root';
    final response = await _dio.get<Map<String, dynamic>>(
      '/files',
      queryParameters: <String, dynamic>{
        'q': "'$parent' in parents and trashed = false",
        'pageSize': pageSize,
        'fields':
            'files(id,name,mimeType,size,modifiedTime,parents,starred,trashed,shared,thumbnailLink,webViewLink)',
      },
      options: _authOptions(accessToken),
    );

    final files = (response.data?['files'] as List<dynamic>?) ?? <dynamic>[];
    return files.whereType<Map<String, dynamic>>().map((json) {
      final mimeType = json['mimeType'] as String? ?? 'application/octet-stream';
      final isFolder = mimeType == AppConstants.folderMimeType;
      return CloudFile(
        id: json['id'] as String? ?? '',
        accountId: accountId,
        provider: CloudProvider.googleDrive,
        name: json['name'] as String? ?? 'Untitled',
        mimeType: mimeType,
        sizeBytes: int.tryParse('${json['size'] ?? 0}') ?? 0,
        modifiedAt: DateTime.tryParse(json['modifiedTime'] as String? ?? '') ??
            DateTime.now(),
        parentId: (json['parents'] as List<dynamic>?)?.firstOrNull?.toString(),
        isFolder: isFolder,
        isStarred: json['starred'] as bool? ?? false,
        isTrashed: json['trashed'] as bool? ?? false,
        isShared: json['shared'] as bool? ?? false,
        thumbnailUrl: json['thumbnailLink'] as String?,
        webViewUrl: json['webViewLink'] as String?,
      );
    }).toList();
  }

  Future<void> renameFile({
    required String accessToken,
    required String fileId,
    required String newName,
  }) async {
    await _dio.patch<void>(
      '/files/$fileId',
      data: <String, dynamic>{'name': newName},
      options: _authOptions(accessToken),
    );
  }

  Future<void> deleteFile({
    required String accessToken,
    required String fileId,
  }) async {
    await _dio.delete<void>(
      '/files/$fileId',
      options: _authOptions(accessToken),
    );
  }

  Future<CloudFile> createFolder({
    required String accountId,
    required String accessToken,
    required String name,
    String? parentId,
  }) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/files',
      data: <String, dynamic>{
        'name': name,
        'mimeType': AppConstants.folderMimeType,
        if (parentId != null) 'parents': <String>[parentId],
      },
      options: _authOptions(accessToken),
    );
    final data = response.data ?? <String, dynamic>{};
    return CloudFile(
      id: data['id'] as String? ?? '',
      accountId: accountId,
      provider: CloudProvider.googleDrive,
      name: data['name'] as String? ?? name,
      mimeType: AppConstants.folderMimeType,
      sizeBytes: 0,
      modifiedAt: DateTime.now(),
      parentId: parentId,
      isFolder: true,
    );
  }
}
