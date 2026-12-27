import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../core/theme/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../widgets/brand/drive_unify_logo.dart';
import '../../widgets/common/animated_press_scale.dart';

/// Editorial Swiss-utility login screen with animated DriveUnifyLogo,
/// Google Sign-In, and "Continue in Interactive Demo" button.
class LoginScreen extends ConsumerWidget {
  const LoginScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final c = context.duColors;
    final auth = ref.watch(authProvider);

    return Scaffold(
      backgroundColor: c.bgBase,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Row(
                children: [
                  DriveUnifyLogo(size: 36, animate: true),
                  SizedBox(width: 10),
                  Text(
                    'DriveUnify',
                    style: TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w700,
                      letterSpacing: -0.3,
                    ),
                  ),
                ],
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: c.accentSoft,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: c.accent.withValues(alpha: 0.25),
                    width: 1,
                  ),
                ),
                child: Text(
                  'UNIFIED CLOUD WORKSPACE',
                  style: TextStyle(
                    fontSize: 10.5,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.9,
                    color: c.accent,
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'Every cloud drive,\none crisp surface.',
                style: TextStyle(
                  fontSize: 32,
                  fontWeight: FontWeight.w700,
                  height: 1.12,
                  letterSpacing: -0.9,
                  color: c.textPrimary,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                'Connect Google Drive, Dropbox, and OneDrive. Search, transfer, stream, and pool storage across accounts.',
                style: TextStyle(
                  fontSize: 14.5,
                  height: 1.45,
                  color: c.textSecondary,
                ),
              ),
              if (auth.errorMessage != null) ...[
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: c.dangerSoft,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: c.danger.withValues(alpha: 0.3),
                      width: 1,
                    ),
                  ),
                  child: Text(
                    auth.errorMessage!,
                    style: TextStyle(fontSize: 12.5, color: c.danger),
                  ),
                ),
              ],
              const Spacer(),
              AnimatedPressScale(
                onTap: auth.isLoading
                    ? null
                    : () => ref.read(authProvider.notifier).signInWithGoogle(),
                child: SizedBox(
                  width: double.infinity,
                  height: 50,
                  child: FilledButton(
                    onPressed: auth.isLoading
                        ? null
                        : () => ref.read(authProvider.notifier).signInWithGoogle(),
                    child: auth.isLoading
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : const Text('Continue with Google'),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              AnimatedPressScale(
                onTap: auth.isLoading
                    ? null
                    : () => ref.read(authProvider.notifier).continueInDemoMode(),
                child: SizedBox(
                  width: double.infinity,
                  height: 48,
                  child: OutlinedButton(
                    onPressed: auth.isLoading
                        ? null
                        : () => ref
                            .read(authProvider.notifier)
                            .continueInDemoMode(),
                    child: const Text('Continue in Interactive Demo'),
                  ),
                ),
              ),
              const SizedBox(height: 14),
              Center(
                child: Text(
                  'End-to-end OAuth 2.0 · Zero server-side file retention',
                  style: TextStyle(fontSize: 11.5, color: c.textMuted),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
