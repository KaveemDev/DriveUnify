import 'package:flutter/foundation.dart';

/// Authenticated DriveUnify user (Firebase or interactive demo).
@immutable
class AppUser {
  const AppUser({
    required this.uid,
    required this.email,
    required this.displayName,
    this.photoUrl,
    this.isDemo = false,
  });

  final String uid;
  final String email;
  final String displayName;
  final String? photoUrl;
  final bool isDemo;

  AppUser copyWith({
    String? uid,
    String? email,
    String? displayName,
    String? photoUrl,
    bool? isDemo,
  }) {
    return AppUser(
      uid: uid ?? this.uid,
      email: email ?? this.email,
      displayName: displayName ?? this.displayName,
      photoUrl: photoUrl ?? this.photoUrl,
      isDemo: isDemo ?? this.isDemo,
    );
  }
}
