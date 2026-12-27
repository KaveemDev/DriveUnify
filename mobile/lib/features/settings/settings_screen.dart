import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../providers/auth_provider.dart';
import '../../providers/drive_provider.dart';
import '../../providers/theme_provider.dart';
import 'support_screen.dart';

class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final auth = ref.watch(authProvider);
    final drive = ref.watch(driveProvider);
    final themeMode = ref.watch(themeProvider);
    final user = auth.user;

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          // Profile card
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border),
            ),
            child: Row(
              children: <Widget>[
                CircleAvatar(
                  radius: 22,
                  backgroundColor: c.accentSoft,
                  child: Text(
                    (user?.displayName.isNotEmpty == true
                            ? user!.displayName[0]
                            : 'D')
                        .toUpperCase(),
                    style: TextStyle(
                      color: c.accent,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        user?.displayName ?? 'DriveUnify User',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        user?.email ?? 'demo@driveunify.app',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: Theme.of(context)
                            .textTheme
                            .bodySmall
                            ?.copyWith(color: c.textSecondary),
                      ),
                    ],
                  ),
                ),
                if (auth.isDemo)
                  Container(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                    decoration: BoxDecoration(
                      color: c.warningSoft,
                      borderRadius: BorderRadius.circular(6),
                    ),
                    child: Text(
                      'DEMO',
                      style: Theme.of(context).textTheme.labelSmall?.copyWith(
                            color: c.warning,
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          Text(
            'APPEARANCE',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border),
            ),
            child: SegmentedButton<ThemeMode>(
              segments: const <ButtonSegment<ThemeMode>>[
                ButtonSegment<ThemeMode>(
                  value: ThemeMode.light,
                  label: Text('Light'),
                ),
                ButtonSegment<ThemeMode>(
                  value: ThemeMode.dark,
                  label: Text('Dark'),
                ),
                ButtonSegment<ThemeMode>(
                  value: ThemeMode.system,
                  label: Text('System'),
                ),
              ],
              selected: <ThemeMode>{themeMode},
              onSelectionChanged: (sel) =>
                  ref.read(themeProvider.notifier).setThemeMode(sel.first),
            ),
          ),
          const SizedBox(height: 16),

          Text(
            'CONNECTED ACCOUNTS (${drive.accounts.length})',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          Material(
            color: c.bgSurface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: BorderSide(color: c.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              children: drive.accounts.map((acc) {
                return ListTile(
                  dense: true,
                  leading: Icon(Icons.cloud_done_outlined, color: c.accent),
                  title: Text(
                    acc.email,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  subtitle: Text(
                    '${acc.provider.name.toUpperCase()} • ${formatFileSize(acc.quota.freeBytes)} free',
                    style: const TextStyle(
                      fontFeatures: <FontFeature>[FontFeature.tabularFigures()],
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const SizedBox(height: 16),

          Material(
            color: c.bgSurface,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: BorderSide(color: c.border),
            ),
            clipBehavior: Clip.antiAlias,
            child: ListTile(
              leading: Icon(Icons.help_outline_rounded, color: c.accent),
              title: const Text('Support & FAQ'),
              trailing: Icon(Icons.chevron_right_rounded, color: c.textMuted),
              onTap: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) => const SupportScreen(),
                ),
              ),
            ),
          ),
          const SizedBox(height: 16),
          OutlinedButton.icon(
            onPressed: () => ref.read(authProvider.notifier).signOut(),
            icon: Icon(Icons.logout_rounded, color: c.danger, size: 18),
            label: Text('Sign Out', style: TextStyle(color: c.danger)),
          ),
        ],
      ),
    );
  }
}
