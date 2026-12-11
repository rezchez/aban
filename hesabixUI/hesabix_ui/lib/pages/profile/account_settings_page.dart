import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import '../../core/calendar_controller.dart';
import '../../core/auth_store.dart';
import 'android_update_settings_page.dart';
import 'windows_update_settings_page.dart';
import 'biometric_lock_settings_page.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';

class AccountSettingsPage extends StatelessWidget {
  final CalendarController calendarController;
  final AuthStore authStore;

  const AccountSettingsPage({
    super.key,
    required this.calendarController,
    required this.authStore,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;
    final t = AppLocalizations.of(context);

    return Scaffold(
      body: SingleChildScrollView(
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 20),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 1160),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header
                _buildHeader(context, theme, colorScheme, t),
                const SizedBox(height: 20),

                // Settings Sections Grid
                LayoutBuilder(
                  builder: (context, constraints) {
                    final crossAxisCount = constraints.maxWidth > 640 ? 2 : 1;
                    final spacing = constraints.maxWidth > 640 ? 14.0 : 10.0;
                    final mainAxisExtent = constraints.maxWidth > 640 ? 104.0 : 96.0;

                    final cards = <Widget>[
                      _SettingsCard(
                        title: t.accountSettingsAppearanceTitle,
                        description: t.accountSettingsAppearanceDescription,
                        icon: Icons.palette_outlined,
                        color: Colors.deepPurple,
                        onTap: () => context.go('/user/profile/appearance-settings'),
                      ),
                      _SettingsCard(
                        title: t.marketing,
                        description: t.accountSettingsMarketingDescription,
                        icon: Icons.campaign,
                        color: SemanticColorResolver.warning(context),
                        onTap: () => context.go('/user/profile/marketing'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsNotificationsTitle,
                        description: t.accountSettingsNotificationsDescription,
                        icon: Icons.notifications_active,
                        color: SemanticColorResolver.info(context),
                        onTap: () => context.go('/user/profile/notifications'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsSignatureTitle,
                        description: t.accountSettingsSignatureDescription,
                        icon: Icons.border_color,
                        color: Colors.purple,
                        onTap: () => context.go('/user/profile/signature'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsApiKeysTitle,
                        description: t.accountSettingsApiKeysDescription,
                        icon: Icons.key,
                        color: SemanticColorResolver.positive(context),
                        onTap: () => context.go('/user/profile/api-keys'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsLoginSessionsTitle,
                        description: t.accountSettingsLoginSessionsDescription,
                        icon: Icons.devices,
                        color: Colors.indigo,
                        onTap: () => context.go('/user/profile/sessions'),
                      ),
                      if (showBiometricLockSettingsEntry())
                        _SettingsCard(
                          title: t.accountSettingsBiometricLockTitle,
                          description: t.accountSettingsBiometricLockDescription,
                          icon: Icons.fingerprint,
                          color: Colors.blueGrey,
                          onTap: () => context.go('/user/profile/biometric-lock-settings'),
                        ),
                      if (showAndroidUpdateSettingsEntry())
                        _SettingsCard(
                          title: t.accountSettingsAndroidUpdateTitle,
                          description: t.accountSettingsAndroidUpdateDescription,
                          icon: Icons.system_update_alt,
                          color: Colors.cyan,
                          onTap: () => context.go('/user/profile/android-update-settings'),
                        ),
                      if (showWindowsUpdateSettingsEntry())
                        _SettingsCard(
                          title: t.accountSettingsWindowsUpdateTitle,
                          description: t.accountSettingsWindowsUpdateDescription,
                          icon: Icons.system_update_alt,
                          color: Colors.teal,
                          onTap: () => context.go('/user/profile/windows-update-settings'),
                        ),
                      _SettingsCard(
                        title: t.changePassword,
                        description: t.accountSettingsChangePasswordDescription,
                        icon: Icons.password,
                        color: SemanticColorResolver.negative(context),
                        onTap: () => context.go('/user/profile/change-password'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsVerificationTitle,
                        description: t.accountSettingsVerificationDescription,
                        icon: Icons.verified_user,
                        color: Colors.teal,
                        onTap: () => context.go('/user/profile/verification'),
                      ),
                      _SettingsCard(
                        title: t.accountSettingsNotificationHistoryTitle,
                        description: t.accountSettingsNotificationHistoryDescription,
                        icon: Icons.history,
                        color: Colors.indigo,
                        onTap: () => context.go('/user/profile/notification-history'),
                      ),
                    ];

                    return GridView.builder(
                      itemCount: cards.length,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                        crossAxisCount: crossAxisCount,
                        crossAxisSpacing: spacing,
                        mainAxisSpacing: spacing,
                        mainAxisExtent: mainAxisExtent,
                      ),
                      itemBuilder: (context, index) => cards[index],
                    );
                  },
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildHeader(
    BuildContext context,
    ThemeData theme,
    ColorScheme colorScheme,
    AppLocalizations t,
  ) {
    return Row(
      children: [
        Container(
          width: 44,
          height: 44,
          decoration: BoxDecoration(
            color: colorScheme.primaryContainer.withValues(alpha: 0.7),
            borderRadius: BorderRadius.circular(12),
          ),
          child: Icon(
            Icons.manage_accounts_outlined,
            color: colorScheme.onPrimaryContainer,
            size: 24,
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                t.accountSettingsTitle,
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 2),
              Text(
                t.accountSettingsSubtitle,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: colorScheme.onSurfaceVariant,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _SettingsCard extends StatelessWidget {
  final String title;
  final String description;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  const _SettingsCard({
    required this.title,
    required this.description,
    required this.icon,
    required this.color,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return Card(
      elevation: 0,
      color: colorScheme.surfaceContainerLow,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(
          color: colorScheme.outlineVariant.withValues(alpha: 0.55),
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
          child: Row(
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Icon(
                  icon,
                  color: color,
                  size: 22,
                ),
              ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Text(
                      title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: colorScheme.onSurface,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      description,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: colorScheme.onSurfaceVariant,
                        height: 1.35,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Icon(
                Icons.chevron_right,
                size: 20,
                color: colorScheme.onSurfaceVariant.withValues(alpha: 0.7),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

