import 'package:flutter/animation.dart';

/// Standard motion durations and easing curves for DriveUnify.
class AppMotion {
  AppMotion._();

  static const Duration fast = Duration(milliseconds: 150);
  static const Duration normal = Duration(milliseconds: 220);
  static const Duration emphasize = Duration(milliseconds: 320);

  static const Curve standardCurve = Curves.easeOutCubic;
  static const Curve emphasizeCurve = Curves.easeOutQuart;
  static const Curve exitCurve = Curves.easeInCubic;
}
