import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

enum StatusTone { neutral, accent, success, warning, danger }

/// Compact status pill with 1px hairline border.
class StatusPill extends StatelessWidget {
  const StatusPill({
    super.key,
    required this.label,
    this.tone = StatusTone.neutral,
    this.icon,
  });

  final String label;
  final StatusTone tone;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    final (bg, fg) = switch (tone) {
      StatusTone.neutral => (c.bgElevated, c.textSecondary),
      StatusTone.accent => (c.accentSoft, c.accent),
      StatusTone.success => (c.successSoft, c.success),
      StatusTone.warning => (c.warningSoft, c.warning),
      StatusTone.danger => (c.dangerSoft, c.danger),
    };

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: fg.withValues(alpha: 0.22), width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 12, color: fg),
            const SizedBox(width: 4),
          ],
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              color: fg,
              letterSpacing: 0.1,
            ),
          ),
        ],
      ),
    );
  }
}
