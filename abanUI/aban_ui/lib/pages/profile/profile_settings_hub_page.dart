import 'package:flutter/material.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';

import '../../core/auth_store.dart';
import '../../core/calendar_controller.dart';
import '../system_settings_page.dart';
import 'account_settings_page.dart';

/// صفحه یکپارچه «تنظیمات» با امکان انتخاب مستقیم بین تنظیمات حساب کاربری و تنظیمات سیستم.
class ProfileSettingsHubPage extends StatefulWidget {
  final CalendarController calendarController;
  final AuthStore authStore;
  final String initialTab;

  const ProfileSettingsHubPage({
    super.key,
    required this.calendarController,
    required this.authStore,
    this.initialTab = 'account',
  });

  @override
  State<ProfileSettingsHubPage> createState() => _ProfileSettingsHubPageState();
}

class _ProfileSettingsHubPageState extends State<ProfileSettingsHubPage> {
  late String _selectedTab;

  bool get _canAccessSystemSettings =>
      widget.authStore.isSuperAdmin ||
      widget.authStore.hasAppPermission('system_settings');

  @override
  void initState() {
    super.initState();
    _selectedTab = _resolveInitialTab(widget.initialTab);
  }

  @override
  void didUpdateWidget(covariant ProfileSettingsHubPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTab != widget.initialTab) {
      _selectedTab = _resolveInitialTab(widget.initialTab);
    } else if (_selectedTab == 'system' && !_canAccessSystemSettings) {
      _selectedTab = 'account';
    }
  }

  String _resolveInitialTab(String requested) {
    if (requested == 'system' && _canAccessSystemSettings) {
      return 'system';
    }
    return 'account';
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final t = AppLocalizations.of(context);
    final canSystem = _canAccessSystemSettings;
    final effectiveTab = (canSystem && _selectedTab == 'system') ? 'system' : 'account';

    return Column(
      children: [
        if (canSystem)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
            decoration: BoxDecoration(
              color: scheme.surfaceContainerLowest,
              border: Border(
                bottom: BorderSide(color: scheme.outlineVariant.withValues(alpha: 0.45)),
              ),
            ),
            child: Wrap(
              spacing: 12,
              runSpacing: 8,
              crossAxisAlignment: WrapCrossAlignment.center,
              alignment: WrapAlignment.spaceBetween,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.settings_outlined, size: 20, color: scheme.primary),
                    const SizedBox(width: 8),
                    Text(
                      t.settings,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
                SegmentedButton<String>(
                  segments: [
                    ButtonSegment<String>(
                      value: 'account',
                      icon: const Icon(Icons.manage_accounts_outlined, size: 18),
                      label: Text(t.accountSettingsTitle),
                    ),
                    ButtonSegment<String>(
                      value: 'system',
                      icon: const Icon(Icons.admin_panel_settings_outlined, size: 18),
                      label: Text(t.systemSettings),
                    ),
                  ],
                  selected: {effectiveTab},
                  onSelectionChanged: (selection) {
                    if (selection.isEmpty) return;
                    setState(() => _selectedTab = selection.first);
                  },
                ),
              ],
            ),
          ),
        Expanded(
          child: effectiveTab == 'system'
              ? const SystemSettingsPage()
              : AccountSettingsPage(
                  calendarController: widget.calendarController,
                  authStore: widget.authStore,
                ),
        ),
      ],
    );
  }
}
