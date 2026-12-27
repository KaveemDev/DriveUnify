import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../core/theme/app_colors.dart';
import '../../providers/drive_provider.dart';
import '../../services/office_tools_engine.dart';
import '../../widgets/brand/provider_badge.dart';
import '../../widgets/common/empty_state_view.dart';
import '../../widgets/explorer/file_list_tile.dart';
import '../../widgets/modals/file_preview_sheet.dart';

/// Global Command Palette / Search across files, folders, accounts, and tools.
class SearchScreen extends ConsumerStatefulWidget {
  const SearchScreen({super.key});

  @override
  ConsumerState<SearchScreen> createState() => _SearchScreenState();
}

class _SearchScreenState extends ConsumerState<SearchScreen> {
  final _controller = TextEditingController();
  String _query = '';

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final drive = ref.watch(driveProvider);
    final q = _query.trim().toLowerCase();

    final matchingFiles = q.isEmpty
        ? drive.files.where((f) => !f.isTrashed).take(6).toList()
        : drive.files
            .where((f) => !f.isTrashed && f.name.toLowerCase().contains(q))
            .toList();

    final matchingAccounts = q.isEmpty
        ? const []
        : drive.accounts
            .where(
              (a) =>
                  a.displayName.toLowerCase().contains(q) ||
                  a.email.toLowerCase().contains(q) ||
                  a.provider.label.toLowerCase().contains(q),
            )
            .toList();

    final matchingTools = q.isEmpty
        ? const []
        : OfficeToolsEngine.tools
            .where(
              (t) =>
                  t.name.toLowerCase().contains(q) ||
                  t.description.toLowerCase().contains(q),
            )
            .take(5)
            .toList();

    final hasResults = matchingFiles.isNotEmpty ||
        matchingAccounts.isNotEmpty ||
        matchingTools.isNotEmpty;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        titleSpacing: 0,
        title: TextField(
          controller: _controller,
          autofocus: true,
          decoration: const InputDecoration(
            hintText: 'Search files, folders, accounts, tools…',
            border: InputBorder.none,
            enabledBorder: InputBorder.none,
            focusedBorder: InputBorder.none,
            filled: false,
          ),
          onChanged: (value) => setState(() => _query = value),
        ),
        actions: [
          if (_query.isNotEmpty)
            IconButton(
              onPressed: () {
                _controller.clear();
                setState(() => _query = '');
              },
              icon: const Icon(Icons.close_rounded),
            ),
        ],
      ),
      body: !hasResults
          ? const EmptyStateView(
              icon: Icons.search_off_rounded,
              title: 'No matching results',
              subtitle: 'Try searching by file name, provider, or tool.',
            )
          : ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
              children: [
                if (matchingAccounts.isNotEmpty) ...[
                  _SectionHeader(title: 'ACCOUNTS'),
                  for (final account in matchingAccounts)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: ProviderIcon(provider: account.provider, size: 22),
                      title: Text(account.displayName),
                      subtitle: Text(account.email),
                      onTap: () {
                        ref
                            .read(driveProvider.notifier)
                            .setActiveAccount(account.id);
                        context.go('/files');
                      },
                    ),
                  const SizedBox(height: 12),
                ],
                if (matchingTools.isNotEmpty) ...[
                  _SectionHeader(title: 'OFFICE TOOLS'),
                  for (final tool in matchingTools)
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.build_circle_outlined, color: c.accent),
                      title: Text(tool.name),
                      subtitle: Text(
                        tool.description,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      onTap: () => context.go('/hub'),
                    ),
                  const SizedBox(height: 12),
                ],
                if (matchingFiles.isNotEmpty) ...[
                  _SectionHeader(
                    title: q.isEmpty ? 'SUGGESTED FILES' : 'FILES & FOLDERS',
                  ),
                  for (final file in matchingFiles)
                    FileListTile(
                      file: file,
                      onTap: () {
                        if (file.isFolder) {
                          ref.read(driveProvider.notifier).openFolder(file);
                          context.go('/files');
                        } else {
                          showFilePreviewSheet(context, file: file);
                        }
                      },
                    ),
                ],
              ],
            ),
    );
  }
}

class _SectionHeader extends StatelessWidget {
  const _SectionHeader({required this.title});

  final String title;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Text(
        title,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w700,
          letterSpacing: 0.9,
          color: c.textMuted,
        ),
      ),
    );
  }
}
