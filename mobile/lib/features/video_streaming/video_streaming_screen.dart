import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../core/utils/formatters.dart';
import '../../models/streaming_video.dart';
import '../../providers/streaming_provider.dart';

class VideoStreamingScreen extends ConsumerStatefulWidget {
  const VideoStreamingScreen({super.key});

  @override
  ConsumerState<VideoStreamingScreen> createState() =>
      _VideoStreamingScreenState();
}

class _VideoStreamingScreenState extends ConsumerState<VideoStreamingScreen> {
  String _searchQuery = '';
  bool _onlyWithLinks = false;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    final videos = ref.watch(streamingProvider);

    final filtered = videos.where((v) {
      if (_onlyWithLinks && v.shareLinks.isEmpty) return false;
      if (_searchQuery.trim().isNotEmpty &&
          !v.title.toLowerCase().contains(_searchQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    }).toList();

    final totalLinks = videos.fold<int>(0, (s, v) => s + v.shareLinks.length);

    return Scaffold(
      backgroundColor: c.bgBase,
      appBar: AppBar(title: const Text('Video Streaming')),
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
                Expanded(
                  child: _VideoStat(label: 'Videos', value: '${videos.length}'),
                ),
                Container(width: 1, height: 26, color: c.borderSubtle),
                Expanded(
                  child: _VideoStat(label: 'Active Links', value: '$totalLinks'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            decoration: const InputDecoration(
              hintText: 'Search videos...',
              prefixIcon: Icon(Icons.search_rounded, size: 20),
              isDense: true,
            ),
            onChanged: (v) => setState(() => _searchQuery = v),
          ),
          const SizedBox(height: 8),
          Row(
            children: <Widget>[
              FilterChip(
                label: const Text('Has Share Link'),
                selected: _onlyWithLinks,
                onSelected: (v) => setState(() => _onlyWithLinks = v),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (filtered.isEmpty)
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: c.bgSurface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: c.border),
              ),
              child: Text(
                'No videos match your filter.',
                style: Theme.of(context)
                    .textTheme
                    .bodySmall
                    ?.copyWith(color: c.textSecondary),
              ),
            )
          else
            ...filtered.map(
              (video) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _VideoCard(
                  video: video,
                  onGenerateLink: () => _showGenerateLinkModal(context, video),
                  onCopyEmbed: () {
                    final code = ref
                        .read(streamingProvider.notifier)
                        .buildEmbedCode(video);
                    Clipboard.setData(ClipboardData(text: code));
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('HTML5 embed code copied.')),
                    );
                  },
                ),
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _showGenerateLinkModal(
    BuildContext context,
    StreamingVideo video,
  ) async {
    bool allowDownload = true;
    bool passwordProtected = false;
    await showModalBottomSheet<void>(
      context: context,
      builder: (ctx) {
        return StatefulBuilder(
          builder: (ctx, setModalState) {
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(
                      'Generate Streaming Link',
                      style: Theme.of(ctx).textTheme.titleMedium,
                    ),
                    const SizedBox(height: 8),
                    Material(
                      type: MaterialType.transparency,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: <Widget>[
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Allow Download'),
                            value: allowDownload,
                            onChanged: (v) =>
                                setModalState(() => allowDownload = v),
                          ),
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('Password Protected'),
                            value: passwordProtected,
                            onChanged: (v) =>
                                setModalState(() => passwordProtected = v),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton(
                        onPressed: () async {
                          final link = await ref
                              .read(streamingProvider.notifier)
                              .createShareLink(
                                video.id,
                                expiresIn: const Duration(days: 7),
                                allowDownload: allowDownload,
                                passwordProtected: passwordProtected,
                              );
                          if (!ctx.mounted) return;
                          Navigator.of(ctx).pop();
                          await Clipboard.setData(ClipboardData(text: link.url));
                          if (!context.mounted) return;
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text('Streaming link copied: ${link.url}'),
                            ),
                          );
                        },
                        child: const Text('Create & Copy Link'),
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }
}

class _VideoStat extends StatelessWidget {
  const _VideoStat({required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Column(
      children: <Widget>[
        Text(
          value,
          style: Theme.of(context).textTheme.titleMedium?.copyWith(
                color: c.textPrimary,
                fontWeight: FontWeight.w700,
                fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
              ),
        ),
        Text(
          label,
          style: Theme.of(context).textTheme.labelSmall?.copyWith(
                color: c.textMuted,
              ),
        ),
      ],
    );
  }
}

class _VideoCard extends StatelessWidget {
  const _VideoCard({
    required this.video,
    required this.onGenerateLink,
    required this.onCopyEmbed,
  });

  final StreamingVideo video;
  final VoidCallback onGenerateLink;
  final VoidCallback onCopyEmbed;

  @override
  Widget build(BuildContext context) {
    final c = Theme.of(context).extension<DriveUnifyColors>()!;
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: c.bgSurface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: c.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          Row(
            children: <Widget>[
              Icon(Icons.movie_outlined, size: 20, color: c.accent),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  video.title,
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
          const SizedBox(height: 4),
          Text(
            '${formatFileSize(video.sizeBytes)} • ${video.provider.name.toUpperCase()} • ${video.shareLinks.length} links',
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: c.textSecondary,
                  fontFeatures: const <FontFeature>[FontFeature.tabularFigures()],
                ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: <Widget>[
              OutlinedButton.icon(
                onPressed: onGenerateLink,
                icon: const Icon(Icons.link_rounded, size: 16),
                label: const Text('New Link'),
              ),
              OutlinedButton.icon(
                onPressed: onCopyEmbed,
                icon: const Icon(Icons.code_rounded, size: 16),
                label: const Text('HTML5 Embed'),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
