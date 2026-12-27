import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../models/cloud_account.dart';

/// CustomPainter icon for a [CloudProvider] (Google Drive, Dropbox, OneDrive).
class ProviderIcon extends StatelessWidget {
  const ProviderIcon({
    super.key,
    required this.provider,
    this.size = 18,
  });

  final CloudProvider provider;
  final double size;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      size: Size.square(size),
      painter: _ProviderIconPainter(provider),
    );
  }
}

/// Compact pill badge with provider icon + label.
class ProviderBadge extends StatelessWidget {
  const ProviderBadge({
    super.key,
    required this.provider,
    this.compact = false,
  });

  final CloudProvider provider;
  final bool compact;

  @override
  Widget build(BuildContext context) {
    final c = context.duColors;
    return Container(
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 6 : 8,
        vertical: compact ? 3 : 4,
      ),
      decoration: BoxDecoration(
        color: c.bgElevated,
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: c.border, width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          ProviderIcon(provider: provider, size: compact ? 13 : 15),
          if (!compact) ...[
            const SizedBox(width: 6),
            Text(
              provider.label,
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w600,
                color: c.textSecondary,
                letterSpacing: 0.1,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _ProviderIconPainter extends CustomPainter {
  _ProviderIconPainter(this.provider);

  final CloudProvider provider;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    switch (provider) {
      case CloudProvider.googleDrive:
        // Stylized tri-color Drive triangle
        final green = Paint()..color = const Color(0xFF0F9D58);
        final yellow = Paint()..color = const Color(0xFFF4B400);
        final blue = Paint()..color = const Color(0xFF4285F4);

        final p1 = Path()
          ..moveTo(w * 0.50, h * 0.10)
          ..lineTo(w * 0.14, h * 0.72)
          ..lineTo(w * 0.32, h * 0.86)
          ..lineTo(w * 0.66, h * 0.26)
          ..close();
        final p2 = Path()
          ..moveTo(w * 0.50, h * 0.10)
          ..lineTo(w * 0.86, h * 0.72)
          ..lineTo(w * 0.68, h * 0.72)
          ..lineTo(w * 0.34, h * 0.26)
          ..close();
        final p3 = Path()
          ..moveTo(w * 0.24, h * 0.72)
          ..lineTo(w * 0.86, h * 0.72)
          ..lineTo(w * 0.76, h * 0.88)
          ..lineTo(w * 0.16, h * 0.88)
          ..close();

        canvas.drawPath(p1, green);
        canvas.drawPath(p2, yellow);
        canvas.drawPath(p3, blue);

      case CloudProvider.dropbox:
        final paint = Paint()..color = const Color(0xFF0061FF);
        void diamond(double cx, double cy) {
          final path = Path()
            ..moveTo(cx, cy - h * 0.16)
            ..lineTo(cx + w * 0.21, cy)
            ..lineTo(cx, cy + h * 0.16)
            ..lineTo(cx - w * 0.21, cy)
            ..close();
          canvas.drawPath(path, paint);
        }

        diamond(w * 0.29, h * 0.28);
        diamond(w * 0.71, h * 0.28);
        diamond(w * 0.29, h * 0.56);
        diamond(w * 0.71, h * 0.56);
        diamond(w * 0.50, h * 0.76);

      case CloudProvider.onedrive:
        final back = Paint()..color = const Color(0xFF0364B8);
        final front = Paint()..color = const Color(0xFF28A8EA);
        canvas.drawCircle(Offset(w * 0.38, h * 0.48), w * 0.24, back);
        canvas.drawCircle(Offset(w * 0.62, h * 0.54), w * 0.20, front);
        canvas.drawRRect(
          RRect.fromRectAndRadius(
            Rect.fromLTWH(w * 0.16, h * 0.52, w * 0.68, h * 0.24),
            Radius.circular(h * 0.12),
          ),
          front,
        );
    }
  }

  @override
  bool shouldRepaint(covariant _ProviderIconPainter oldDelegate) =>
      oldDelegate.provider != provider;
}
