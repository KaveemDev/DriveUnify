import 'package:firebase_auth/firebase_auth.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:google_sign_in/google_sign_in.dart';

import '../models/user_model.dart';
import '../services/demo_data_service.dart';
import '../services/firebase_service.dart';

/// Authentication state for DriveUnify.
class AuthState {
  const AuthState({
    this.user,
    this.isLoading = false,
    this.errorMessage,
  });

  final AppUser? user;
  final bool isLoading;
  final String? errorMessage;

  bool get isAuthenticated => user != null;
  bool get isDemo => user?.isDemo ?? false;

  AuthState copyWith({
    AppUser? user,
    bool clearUser = false,
    bool? isLoading,
    String? errorMessage,
    bool clearError = false,
  }) {
    return AuthState(
      user: clearUser ? null : (user ?? this.user),
      isLoading: isLoading ?? this.isLoading,
      errorMessage: clearError ? null : (errorMessage ?? this.errorMessage),
    );
  }
}

class AuthNotifier extends StateNotifier<AuthState> {
  AuthNotifier() : super(const AuthState());

  Future<void> signInWithGoogle() async {
    state = state.copyWith(isLoading: true, clearError: true);
    if (!FirebaseService.isInitialized || FirebaseService.isDemoMode) {
      state = AuthState(user: DemoDataService.demoUser());
      return;
    }

    try {
      final googleUser = await GoogleSignIn().signIn();
      if (googleUser == null) {
        state = state.copyWith(isLoading: false);
        return;
      }
      final googleAuth = await googleUser.authentication;
      final credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken,
        idToken: googleAuth.idToken,
      );
      final userCred =
          await FirebaseAuth.instance.signInWithCredential(credential);
      final fbUser = userCred.user;
      if (fbUser != null) {
        state = AuthState(
          user: AppUser(
            uid: fbUser.uid,
            email: fbUser.email ?? googleUser.email,
            displayName: fbUser.displayName ?? googleUser.displayName ?? 'User',
            photoUrl: fbUser.photoURL,
          ),
        );
      } else {
        state = state.copyWith(
          isLoading: false,
          errorMessage: 'Google sign-in did not return a user.',
        );
      }
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        errorMessage: 'Sign-in failed: $e',
      );
    }
  }

  /// Enters interactive demo mode immediately without requiring Firebase credentials.
  void continueInDemoMode() {
    state = AuthState(user: DemoDataService.demoUser());
  }

  Future<void> signOut() async {
    if (FirebaseService.isInitialized && !state.isDemo) {
      try {
        await GoogleSignIn().signOut();
        await FirebaseAuth.instance.signOut();
      } catch (_) {}
    }
    state = const AuthState();
  }
}

final authProvider = StateNotifierProvider<AuthNotifier, AuthState>(
  (ref) => AuthNotifier(),
);
