import 'package:firebase_core/firebase_core.dart';

/// Safely initializes Firebase and tracks whether live Firebase services are available.
class FirebaseService {
  FirebaseService._();

  static bool _initialized = false;
  static bool _demoMode = false;

  static bool get isInitialized => _initialized;
  static bool get isDemoMode => _demoMode;

  /// Attempts to initialize Firebase. Falls back to demo mode if config files
  /// (e.g. `google-services.json` or `GoogleService-Info.plist`) are missing.
  static Future<bool> initializeSafely() async {
    if (_initialized) return true;
    try {
      await Firebase.initializeApp();
      _initialized = true;
      _demoMode = false;
      return true;
    } catch (_) {
      _initialized = false;
      _demoMode = true;
      return false;
    }
  }
}
