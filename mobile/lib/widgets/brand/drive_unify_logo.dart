import 'package:flutter/material.dart';

/// CustomPainter replica of the DriveUnify LogoMark:
/// 3 layered Cobalt rects + 3 merging streams.
class DriveUnifyLogo extends StatelessWidget {
  const DriveUnifyLogo({
    super.key,
    this.size = 36,
    this.animate = false,
  });

  final double size;
  final bool animate;

  @override
  Widget build(BuildContext context) {
    if (!animate) {
      return CustomPaint(
        size: Size.square(size),
        painter: _DriveUnifyLogoPainter(),
      );
    }

    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0.0, end: 1.0),
      duration: const Duration(milliseconds: 650),
      curve: Curves.easeOutCubic,
      builder: (context, progress, _) {
        return CustomPaint(
          size: Size.square(size),
          painter: _DriveUnifyLogoPainter(progress: progress),
        );
      },
    );
  }
}

class _DriveUnifyLogoPainter extends CustomPainter {
  _DriveUnifyLogoPainter({this.progress = 1.0});

  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final h = size.height;

    // 3 layered Cobalt rects (back to front)
    final backRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(s * 0.08, h * 0.14, s * 0.56, h * 0.56),
      Radius.circular(s * 0.12),
    );
    final midRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(
        s * (0.08 + 0.10 * progress),
        h * (0.14 + 0.08 * progress),
        s * 0.56,
        h * 0.56,
      ),
      Radius.circular(s * 0.12),
    );
    final frontRect = RRect.fromRectAndRadius(
      Rect.fromLTWH(
        s * (0.08 + 0.20 * progress),
        h * (0.14 + 0.16 * progress),
        s * 0.56,
        h * 0.56,
      ),
      Radius.circular(s * 0.12),
    );

    canvas.drawRRect(
      backRect,
      Paint()..color = const Color(0xFF2455D6).withValues(alpha: 0.28),
    );
    canvas.drawRRect(
      midRect,
      Paint()..color = const Color(0xFF2455D6).withValues(alpha: 0.58),
    );
    canvas.drawRRect(
      frontRect,
      Paint()..color = const Color(0xFF2455D6),
    );

    // 3 merging streams inside the front rect
    final streamPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.92 * progress)
      ..style = PaintingStyle.stroke
      ..strokeWidth = (s * 0.065).clamp(1.5, 4.0)
      ..strokeCap = StrokeCap.round;

    final startX = s * 0.36;
    final endX = s * 0.74;
    final midX = s * 0.56;
    final centerY = h * 0.58;

    final topStream = Path()
      ..moveTo(startX, h * 0.44)
      ..cubicTo(midX, h * 0.44, midX, centerY, endX, centerY);

    final midStream = Path()
      ..moveTo(startX, centerY)
      ..lineTo(endX, centerY);

    final botStream = Path()
      ..moveTo(startX, h * 0.72)
      ..cubicTo(midX, h * 0.72, midX, centerY, endX, centerY);

    canvas.drawPath(topStream, streamPaint);
    canvas.drawPath(midStream, streamPaint);
    canvas.drawPath(botStream, streamPaint);
  }

  @override
  bool shouldRepaint(covariant _DriveUnifyLogoPainter oldDelegate) =>
      oldDelegate.progress != progress;
}
