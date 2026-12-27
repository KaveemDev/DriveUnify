import 'package:flutter/foundation.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../core/constants/app_constants.dart';
import '../models/cloud_account.dart';
import '../models/cloud_file.dart';
import '../services/demo_data_service.dart';

enum DriveViewMode { list, grid }

enum DriveSortBy { name, modifiedAt, sizeBytes }

enum DriveSortDir { asc, desc }

enum DriveNavSection { allFiles, starred, shared, recent, trash }

@immutable
class FolderBreadcrumb {
  const FolderBreadcrumb({required this.id, required this.name});

  final String? id;
  final String name;
}

@immutable
class DriveState {
  const DriveState({
    this.accounts = const <CloudAccount>[],
    this.files = const <CloudFile>[],
    this.breadcrumbs = const <FolderBreadcrumb>[
      FolderBreadcrumb(id: null, name: 'All Drives'),
    ],
    this.viewMode = DriveViewMode.list,
    this.sortBy = DriveSortBy.modifiedAt,
    this.sortDir = DriveSortDir.desc,
    this.activeFilter,
    this.activeNav = DriveNavSection.allFiles,
    this.selectedFileIds = const <String>{},
    this.searchQuery = '',
    this.activeAccountId,
    this.isLoading = false,
  });

  final List<CloudAccount> accounts;
  final List<CloudFile> files;
  final List<FolderBreadcrumb> breadcrumbs;
  final DriveViewMode viewMode;
  final DriveSortBy sortBy;
  final DriveSortDir sortDir;
  final MimeCategory? activeFilter;
  final DriveNavSection activeNav;
  final Set<String> selectedFileIds;
  final String searchQuery;
  final String? activeAccountId;
  final bool isLoading;

  String? get currentFolderId => breadcrumbs.lastOrNull?.id;

  List<CloudFile> get visibleFiles {
    final query = searchQuery.trim().toLowerCase();
    final filtered = files.where((f) {
      if (activeNav == DriveNavSection.trash) {
        if (!f.isTrashed) return false;
      } else {
        if (f.isTrashed) return false;
      }
      if (activeNav == DriveNavSection.starred && !f.isStarred) return false;
      if (activeNav == DriveNavSection.shared && !f.isShared) return false;
      if (activeAccountId != null && f.accountId != activeAccountId) {
        return false;
      }
      if (currentFolderId != null && f.parentId != currentFolderId) {
        return false;
      }
      if (activeFilter != null && f.category != activeFilter) return false;
      if (query.isNotEmpty && !f.name.toLowerCase().contains(query)) {
        return false;
      }
      return true;
    }).toList();

    filtered.sort((a, b) {
      if (a.isFolder != b.isFolder) {
        return a.isFolder ? -1 : 1;
      }
      int cmp;
      switch (sortBy) {
        case DriveSortBy.name:
          cmp = a.name.toLowerCase().compareTo(b.name.toLowerCase());
        case DriveSortBy.sizeBytes:
          cmp = a.sizeBytes.compareTo(b.sizeBytes);
        case DriveSortBy.modifiedAt:
          cmp = a.modifiedAt.compareTo(b.modifiedAt);
      }
      return sortDir == DriveSortDir.asc ? cmp : -cmp;
    });

    return filtered;
  }

  DriveState copyWith({
    List<CloudAccount>? accounts,
    List<CloudFile>? files,
    List<FolderBreadcrumb>? breadcrumbs,
    DriveViewMode? viewMode,
    DriveSortBy? sortBy,
    DriveSortDir? sortDir,
    MimeCategory? activeFilter,
    bool clearFilter = false,
    DriveNavSection? activeNav,
    Set<String>? selectedFileIds,
    String? searchQuery,
    String? activeAccountId,
    bool clearActiveAccount = false,
    bool? isLoading,
  }) {
    return DriveState(
      accounts: accounts ?? this.accounts,
      files: files ?? this.files,
      breadcrumbs: breadcrumbs ?? this.breadcrumbs,
      viewMode: viewMode ?? this.viewMode,
      sortBy: sortBy ?? this.sortBy,
      sortDir: sortDir ?? this.sortDir,
      activeFilter: clearFilter ? null : (activeFilter ?? this.activeFilter),
      activeNav: activeNav ?? this.activeNav,
      selectedFileIds: selectedFileIds ?? this.selectedFileIds,
      searchQuery: searchQuery ?? this.searchQuery,
      activeAccountId:
          clearActiveAccount ? null : (activeAccountId ?? this.activeAccountId),
      isLoading: isLoading ?? this.isLoading,
    );
  }
}

class DriveNotifier extends StateNotifier<DriveState> {
  DriveNotifier()
      : super(
          DriveState(
            accounts: DemoDataService.demoAccounts(),
            files: DemoDataService.demoFiles(),
          ),
        );

  void setViewMode(DriveViewMode mode) =>
      state = state.copyWith(viewMode: mode);

  void setSort(DriveSortBy by, {DriveSortDir? dir}) {
    final nextDir = dir ??
        (state.sortBy == by && state.sortDir == DriveSortDir.asc
            ? DriveSortDir.desc
            : DriveSortDir.asc);
    state = state.copyWith(sortBy: by, sortDir: nextDir);
  }

  void setFilter(MimeCategory? category) => state = category == null
      ? state.copyWith(clearFilter: true)
      : state.copyWith(activeFilter: category);

  void setNav(DriveNavSection nav) =>
      state = state.copyWith(activeNav: nav, selectedFileIds: const <String>{});

  void setSearchQuery(String query) =>
      state = state.copyWith(searchQuery: query);

  void setActiveAccount(String? accountId) => state = accountId == null
      ? state.copyWith(clearActiveAccount: true)
      : state.copyWith(activeAccountId: accountId);

  void openFolder(CloudFile folder) {
    if (!folder.isFolder) return;
    state = state.copyWith(
      breadcrumbs: <FolderBreadcrumb>[
        ...state.breadcrumbs,
        FolderBreadcrumb(id: folder.id, name: folder.name),
      ],
      selectedFileIds: const <String>{},
    );
  }

  void navigateToBreadcrumb(int index) {
    if (index < 0 || index >= state.breadcrumbs.length) return;
    state = state.copyWith(
      breadcrumbs: state.breadcrumbs.sublist(0, index + 1),
      selectedFileIds: const <String>{},
    );
  }

  void toggleSelection(String fileId) {
    final next = Set<String>.from(state.selectedFileIds);
    if (!next.add(fileId)) next.remove(fileId);
    state = state.copyWith(selectedFileIds: next);
  }

  void clearSelection() =>
      state = state.copyWith(selectedFileIds: const <String>{});

  void createFolder(String name, {String? accountId}) {
    final targetAccount =
        accountId ?? state.activeAccountId ?? state.accounts.firstOrNull?.id;
    if (targetAccount == null) return;
    final account = state.accounts.firstWhere(
      (a) => a.id == targetAccount,
      orElse: () => state.accounts.first,
    );
    final folder = CloudFile(
      id: 'fld_${DateTime.now().millisecondsSinceEpoch}',
      accountId: account.id,
      provider: account.provider,
      name: name.trim(),
      mimeType: AppConstants.folderMimeType,
      sizeBytes: 0,
      modifiedAt: DateTime.now(),
      parentId: state.currentFolderId,
      isFolder: true,
    );
    state = state.copyWith(files: <CloudFile>[folder, ...state.files]);
  }

  void renameFile(String fileId, String newName) {
    state = state.copyWith(
      files: state.files
          .map((f) => f.id == fileId ? f.copyWith(name: newName.trim()) : f)
          .toList(),
    );
  }

  void toggleStar(String fileId) {
    state = state.copyWith(
      files: state.files
          .map((f) => f.id == fileId ? f.copyWith(isStarred: !f.isStarred) : f)
          .toList(),
    );
  }

  void moveToTrash(String fileId) {
    state = state.copyWith(
      files: state.files
          .map((f) => f.id == fileId ? f.copyWith(isTrashed: true) : f)
          .toList(),
    );
  }

  void deletePermanently(String fileId) {
    state = state.copyWith(
      files: state.files.where((f) => f.id != fileId).toList(),
    );
  }
}

final driveProvider = StateNotifierProvider<DriveNotifier, DriveState>(
  (ref) => DriveNotifier(),
);
