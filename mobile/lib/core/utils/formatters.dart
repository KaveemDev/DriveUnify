import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../theme/app_colors.dart';

/// Formats a byte count into a human-readable string (e.g., `12.4 MB`).
String formatFileSize(int bytes) {
  if (bytes <= 0) return '0 B';
  const units = <String>['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  var value = bytes.toDouble();
  var unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  final decimals = unitIndex == 0 ? 0 : (value >= 100 ? 0 : 1);
  return '${value.toStringAsFixed(decimals)} ${units[unitIndex]}';
}

/// Formats a [DateTime] into a concise relative string (e.g., `2h ago`, `Mar 14`).
String formatRelativeDate(DateTime? date, {DateTime? now}) {
  if (date == null) return '—';
  final ref = now ?? DateTime.now();
  final diff = ref.difference(date);

  if (diff.inSeconds < 60) return 'Just now';
  if (diff.inMinutes < 60) return '${diff.inMinutes}m ago';
  if (diff.inHours < 24) return '${diff.inHours}h ago';
  if (diff.inDays < 7) return '${diff.inDays}d ago';
  if (date.year == ref.year) {
    return DateFormat('MMM d').format(date);
  }
  return DateFormat('MMM d, y').format(date);
}

/// Formats remaining seconds into a compact ETA string (e.g., `1m 24s`).
String formatEta(int seconds) {
  if (seconds <= 0) return '0s';
  if (seconds < 60) return '${seconds}s';
  final minutes = seconds ~/ 60;
  final remSeconds = seconds % 60;
  if (minutes < 60) {
    return remSeconds == 0 ? '${minutes}m' : '${minutes}m ${remSeconds}s';
  }
  final hours = minutes ~/ 60;
  final remMinutes = minutes % 60;
  return remMinutes == 0 ? '${hours}h' : '${hours}h ${remMinutes}m';
}

/// Deterministic account identifier for a provider + email pair.
String getAccountId(String provider, String email) {
  final normalizedProvider = provider.trim().toLowerCase();
  final normalizedEmail = email.trim().toLowerCase();
  return '$normalizedProvider:$normalizedEmail';
}

/// Deterministic accent color from [DriveUnifyColors.accountPalette] for an account.
Color getAccountColor(String provider, String email) {
  final id = getAccountId(provider, email);
  var hash = 0;
  for (final codeUnit in id.codeUnits) {
    hash = (hash * 31 + codeUnit) & 0x7FFFFFFF;
  }
  return DriveUnifyColors.accountPalette[hash % DriveUnifyColors.accountPalette.length];
}
