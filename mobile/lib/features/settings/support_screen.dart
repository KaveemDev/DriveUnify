import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

class SupportScreen extends StatefulWidget {
  const SupportScreen({super.key});

  @override
  State<SupportScreen> createState() => _SupportScreenState();
}

class _SupportScreenState extends State<SupportScreen> {
  static const List<({String q, String a})> _faqs = <({String q, String a})>[
    (
      q: 'How does Unified Storage split large files?',
      a: 'Files are chunked into 4 MB blocks with SHA-256 checksums and distributed across your connected cloud accounts based on available free space.',
    ),
    (
      q: 'Are Document Tools processed on-device?',
      a: 'Text, JSON, CSV, Base64, SHA-256, Diff, and Cleanup tools run 100% on-device. PDF and Image batch utilities use cloud-assisted pipelines.',
    ),
    (
      q: 'Can I transfer files between different cloud providers?',
      a: 'Yes. Open Workspace Hub -> Transfer Between Drives, pick a source and destination account, select files, and start the transfer.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: const Text('Support & FAQ')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
        children: <Widget>[
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: c.bgSurface,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: c.border),
            ),
            child: Row(
              children: <Widget>[
                Icon(Icons.support_agent_rounded, color: c.accent, size: 28),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: <Widget>[
                      Text(
                        'DriveUnify Support',
                        style: Theme.of(context).textTheme.titleSmall?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'support@driveunify.app • Response within 24h',
                        style: Theme.of(context)
                            .textTheme
                            .bodySmall
                            ?.copyWith(color: c.textSecondary),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text(
            'FREQUENTLY ASKED QUESTIONS',
            style: Theme.of(context).textTheme.labelSmall?.copyWith(
                  color: c.textMuted,
                  letterSpacing: 0.9,
                  fontWeight: FontWeight.w600,
                ),
          ),
          const SizedBox(height: 8),
          ..._faqs.map(
            (item) => Container(
              margin: const EdgeInsets.only(bottom: 8),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: ExpansionTile(
                shape: const Border(),
                collapsedShape: const Border(),
                title: Text(
                  item.q,
                  style: Theme.of(context).textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                ),
                children: <Widget>[
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
                    child: Text(
                      item.a,
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: c.textSecondary,
                            height: 1.4,
                          ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
