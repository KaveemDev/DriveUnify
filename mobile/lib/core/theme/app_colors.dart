import 'package:flutter/material.dart';

/// Semantic color tokens for DriveUnify, supporting both light and dark modes.
@immutable
class DriveUnifyColors extends ThemeExtension<DriveUnifyColors> {
  const DriveUnifyColors({
    required this.bgBase,
    required this.bgSurface,
    required this.bgElevated,
    required this.bgOverlay,
    required this.bgSidebar,
    required this.border,
    required this.borderSubtle,
    required this.textPrimary,
    required this.textSecondary,
    required this.textMuted,
    required this.accent,
    required this.accentHover,
    required this.accentSoft,
    required this.accentRow,
    required this.success,
    required this.successSoft,
    required this.danger,
    required this.dangerSoft,
    required this.warning,
    required this.warningSoft,
  });

  final Color bgBase;
  final Color bgSurface;
  final Color bgElevated;
  final Color bgOverlay;
  final Color bgSidebar;
  final Color border;
  final Color borderSubtle;
  final Color textPrimary;
  final Color textSecondary;
  final Color textMuted;
  final Color accent;
  final Color accentHover;
  final Color accentSoft;
  final Color accentRow;
  final Color success;
  final Color successSoft;
  final Color danger;
  final Color dangerSoft;
  final Color warning;
  final Color warningSoft;

  static const List<Color> accountPalette = <Color>[
    Color(0xFF6366F1),
    Color(0xFF8B5CF6),
    Color(0xFFEC4899),
    Color(0xFF10B981),
    Color(0xFF3B82F6),
    Color(0xFF14B8A6),
  ];

  static const DriveUnifyColors light = DriveUnifyColors(
    bgBase: Color(0xFFFFFFFF),
    bgSurface: Color(0xFFFFFFFF),
    bgElevated: Color(0xFFF0F1F4),
    bgOverlay: Color(0xFFECEEF2),
    bgSidebar: Color(0xFFF5F6F8),
    border: Color(0xFFDCDFE4),
    borderSubtle: Color(0xFFECEEF1),
    textPrimary: Color(0xFF17191C),
    textSecondary: Color(0xFF565D68),
    textMuted: Color(0xFF6F7785),
    accent: Color(0xFF2455D6),
    accentHover: Color(0xFF1D46B0),
    accentSoft: Color(0xFFE2E9FB),
    accentRow: Color(0xFFF3F6FE),
    success: Color(0xFF188A52),
    successSoft: Color(0xFFE3F4EA),
    danger: Color(0xFFB3261E),
    dangerSoft: Color(0xFFFDE8E6),
    warning: Color(0xFF8A5300),
    warningSoft: Color(0xFFFFF7E0),
  );

  static const DriveUnifyColors dark = DriveUnifyColors(
    bgBase: Color(0xFF111316),
    bgSurface: Color(0xFF16191E),
    bgElevated: Color(0xFF1E222A),
    bgOverlay: Color(0xFF252A34),
    bgSidebar: Color(0xFF16191E),
    border: Color(0xFF2A2F3A),
    borderSubtle: Color(0xFF222630),
    textPrimary: Color(0xFFF1F3F5),
    textSecondary: Color(0xFF9AA1AD),
    textMuted: Color(0xFF78808E),
    accent: Color(0xFF4C7BF4),
    accentHover: Color(0xFF618CF7),
    accentSoft: Color(0xFF1A2848),
    accentRow: Color(0xFF1B2233),
    success: Color(0xFF2EB872),
    successSoft: Color(0xFF132D20),
    danger: Color(0xFFF26B64),
    dangerSoft: Color(0xFF351817),
    warning: Color(0xFFF5A623),
    warningSoft: Color(0xFF332611),
  );

  @override
  DriveUnifyColors copyWith({
    Color? bgBase,
    Color? bgSurface,
    Color? bgElevated,
    Color? bgOverlay,
    Color? bgSidebar,
    Color? border,
    Color? borderSubtle,
    Color? textPrimary,
    Color? textSecondary,
    Color? textMuted,
    Color? accent,
    Color? accentHover,
    Color? accentSoft,
    Color? accentRow,
    Color? success,
    Color? successSoft,
    Color? danger,
    Color? dangerSoft,
    Color? warning,
    Color? warningSoft,
  }) {
    return DriveUnifyColors(
      bgBase: bgBase ?? this.bgBase,
      bgSurface: bgSurface ?? this.bgSurface,
      bgElevated: bgElevated ?? this.bgElevated,
      bgOverlay: bgOverlay ?? this.bgOverlay,
      bgSidebar: bgSidebar ?? this.bgSidebar,
      border: border ?? this.border,
      borderSubtle: borderSubtle ?? this.borderSubtle,
      textPrimary: textPrimary ?? this.textPrimary,
      textSecondary: textSecondary ?? this.textSecondary,
      textMuted: textMuted ?? this.textMuted,
      accent: accent ?? this.accent,
      accentHover: accentHover ?? this.accentHover,
      accentSoft: accentSoft ?? this.accentSoft,
      accentRow: accentRow ?? this.accentRow,
      success: success ?? this.success,
      successSoft: successSoft ?? this.successSoft,
      danger: danger ?? this.danger,
      dangerSoft: dangerSoft ?? this.dangerSoft,
      warning: warning ?? this.warning,
      warningSoft: warningSoft ?? this.warningSoft,
    );
  }

  @override
  DriveUnifyColors lerp(covariant ThemeExtension<DriveUnifyColors>? other, double t) {
    if (other is! DriveUnifyColors) return this;
    return DriveUnifyColors(
      bgBase: Color.lerp(bgBase, other.bgBase, t)!,
      bgSurface: Color.lerp(bgSurface, other.bgSurface, t)!,
      bgElevated: Color.lerp(bgElevated, other.bgElevated, t)!,
      bgOverlay: Color.lerp(bgOverlay, other.bgOverlay, t)!,
      bgSidebar: Color.lerp(bgSidebar, other.bgSidebar, t)!,
      border: Color.lerp(border, other.border, t)!,
      borderSubtle: Color.lerp(borderSubtle, other.borderSubtle, t)!,
      textPrimary: Color.lerp(textPrimary, other.textPrimary, t)!,
      textSecondary: Color.lerp(textSecondary, other.textSecondary, t)!,
      textMuted: Color.lerp(textMuted, other.textMuted, t)!,
      accent: Color.lerp(accent, other.accent, t)!,
      accentHover: Color.lerp(accentHover, other.accentHover, t)!,
      accentSoft: Color.lerp(accentSoft, other.accentSoft, t)!,
      accentRow: Color.lerp(accentRow, other.accentRow, t)!,
      success: Color.lerp(success, other.success, t)!,
      successSoft: Color.lerp(successSoft, other.successSoft, t)!,
      danger: Color.lerp(danger, other.danger, t)!,
      dangerSoft: Color.lerp(dangerSoft, other.dangerSoft, t)!,
      warning: Color.lerp(warning, other.warning, t)!,
      warningSoft: Color.lerp(warningSoft, other.warningSoft, t)!,
    );
  }
}

extension DriveUnifyColorsX on BuildContext {
  DriveUnifyColors get duColors =>
      Theme.of(this).extension<DriveUnifyColors>() ?? DriveUnifyColors.light;
}
