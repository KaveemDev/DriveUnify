import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/constants/app_constants.dart';
import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../providers/drive_provider.dart';
import 'office_tools_screen.dart';

class OfficeSuiteScreen extends ConsumerWidget {
  const OfficeSuiteScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final docs = ref
        .watch(driveProvider)
        .files
        .where((f) =>
            !f.isTrashed &&
            !f.isFolder &&
            (f.category == MimeCategory.doc ||
                f.category == MimeCategory.sheet ||
                f.category == MimeCategory.slide ||
                f.category == MimeCategory.pdf))
        .toList();

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(
        title: const Text('Office Suite'),
        actions: <Widget>[
          TextButton(
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute<void>(
                builder: (_) => const OfficeToolsScreen(),
              ),
            ),
            child: const Text('All Tools'),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          Text(
            'QUICK LAUNCH',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 10),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 10,
            crossAxisSpacing: 10,
            childAspectRatio: 1.7,
            children: <Widget>[
              _QuickLaunchTile(
                icon: Icons.article_outlined,
                label: 'Docs',
                color: c.accent,
                onTap: () => _openSnack(context, 'Docs editor'),
              ),
              _QuickLaunchTile(
                icon: Icons.table_chart_outlined,
                label: 'Sheets',
                color: c.success,
                onTap: () => _openSnack(context, 'Sheets editor'),
              ),
              _QuickLaunchTile(
                icon: Icons.slideshow_outlined,
                label: 'Slides',
                color: c.warning,
                onTap: () => _openSnack(context, 'Slides editor'),
              ),
              _QuickLaunchTile(
                icon: Icons.picture_as_pdf_outlined,
                label: 'PDF Viewer',
                color: c.danger,
                onTap: () => _openSnack(context, 'PDF viewer'),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Text(
            'RECENT OFFICE DOCUMENTS (${docs.length})',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          if (docs.isEmpty)
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: Text(
                'No recent office documents found.',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: c.textSecondary),
              ),
            )
          else
            ...docs.take(12).map(
                  (doc) => Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Material(
                      color: c.bgSurface,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(10),
                        side: BorderSide(color: c.border),
                      ),
                      clipBehavior: Clip.antiAlias,
                      child: ListTile(
                        dense: true,
                        leading:
                            Icon(Icons.description_outlined, color: c.accent),
                        title: Text(
                          doc.name,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        subtitle: Text(
                          '${formatFileSize(doc.sizeBytes)} • ${formatRelativeDate(doc.modifiedAt)}',
                          style: const TextStyle(
                            fontFeatures: <FontFeature>[
                              FontFeature.tabularFigures(),
                            ],
                          ),
                        ),
                        onTap: () => _openSnack(context, doc.name),
                      ),
                    ),
                  ),
                ),
        ],
      ),
    );
  }

  void _openSnack(BuildContext context, String label) {
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('Opening $label...')),
    );
  }
}

class _QuickLaunchTile extends StatelessWidget {
  const _QuickLaunchTile({
    required this.icon,
    required this.label,
    required this.color,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return InkWell(
      borderRadius: BorderRadius.circular(10),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(12),
        decoration: BoxDecoration(
          color: c.bgSurface,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: c.border),
        ),
        child: Row(
          children: <Widget>[
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(icon, size: 18, color: color),
            ),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: Theme.of(context).textTheme.titleSmall?.copyWith(
                      color: c.textPrimary,
                      fontWeight: FontWeight.w600,
                    ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
