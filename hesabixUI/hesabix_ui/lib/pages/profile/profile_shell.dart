import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hesabix_ui/config/brand_config.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';

import '../../core/api_client.dart';
import '../../core/auth_store.dart';
import '../../core/calendar_controller.dart';
import '../../core/locale_controller.dart';
import '../../services/support_tickets_public_config.dart';
import '../../theme/brand_logo.dart';
import '../../theme/theme_controller.dart';
import '../../theme/tokens/extensions.dart';
import '../../utils/responsive_helper.dart';
import '../../widgets/calendar_switcher.dart';
import '../../widgets/language_switcher.dart';
import '../../widgets/logout_button.dart';
import '../../widgets/notification/notification_bell_button.dart';
import '../../widgets/theme_mode_switcher.dart';
import '../../widgets/theme_palette_switcher.dart';

class ProfileShell extends StatefulWidget {
  final Widget child;
  final AuthStore authStore;
  final LocaleController? localeController;
  final CalendarController? calendarController;
  final ThemeController? themeController;

  const ProfileShell({
    super.key,
    required this.child,
    required this.authStore,
    this.localeController,
    this.calendarController,
    this.themeController,
  });

  @override
  State<ProfileShell> createState() => _ProfileShellState();
}

class _ProfileShellState extends State<ProfileShell> with WidgetsBindingObserver {
  /// هم‌تراز با [BusinessShell] — نوار بالای پنل کاربر.
  static const double _kProfileAppBarToolbarHeight = 44;

  String? _hoverKey;
  bool _supportTicketsEnabledForUsers = true;
  final Map<String, bool> _expandedGroups = <String, bool>{};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    widget.authStore.addListener(_onAuthChanged);
    unawaited(_refreshSupportTicketsAvailability());
  }

  void _onAuthChanged() {
    if (mounted) {
      setState(() {});
    }
    unawaited(_refreshSupportTicketsAvailability());
  }

  @override
  void dispose() {
    widget.authStore.removeListener(_onAuthChanged);
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      unawaited(_refreshSupportTicketsAvailability());
    }
    super.didChangeAppLifecycleState(state);
  }

  Future<void> _refreshSupportTicketsAvailability() async {
    try {
      final cfg = await SupportTicketsPublicConfig.fetch(ApiClient());
      if (!mounted) return;
      setState(() => _supportTicketsEnabledForUsers = cfg.enabledForUsers);
    } catch (_) {
      if (mounted) {
        setState(() => _supportTicketsEnabledForUsers = true);
      }
    }
  }

  bool _matchesAnyPrefix(String location, List<String> prefixes) {
    final cleanLoc = Uri.tryParse(location)?.path ?? location;
    for (final p in prefixes) {
      if (cleanLoc == p || cleanLoc.startsWith('$p/')) return true;
    }
    return false;
  }

  void _navigateTo(BuildContext context, String path) {
    try {
      if (GoRouterState.of(context).uri.toString() != path) {
        context.go(path);
      }
    } catch (_) {
      context.go(path);
    }
  }

  void _onParentTapped(BuildContext context, _ProfileNavItem item, bool isExpanded, bool groupSelected) {
    if (item.children.isEmpty) {
      _navigateTo(context, item.path);
      return;
    }
    final nextExpanded = !isExpanded;
    setState(() => _expandedGroups[item.keyId] = nextExpanded);
    if (nextExpanded && !groupSelected) {
      _navigateTo(context, item.path);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bool useRail = ResponsiveHelper.useShellPersistentNavigation(context);
    final bool railExtended = ResponsiveHelper.shellNavigationRailExtended(context);
    final ColorScheme scheme = Theme.of(context).colorScheme;
    String location = '/user/profile/dashboard';
    try {
      location = GoRouterState.of(context).uri.toString();
    } catch (_) {}

    final t = AppLocalizations.of(context);
    final canSupportOp = widget.authStore.canAccessSupportOperator;
    final canSystemSettings =
        widget.authStore.isSuperAdmin ||
        widget.authStore.hasAppPermission('system_settings');

    final menuItems = <_ProfileNavItem>[
      const _ProfileNavItem(
        keyId: 'dashboard',
        label: 'داشبورد',
        icon: Icons.dashboard_outlined,
        selectedIcon: Icons.dashboard,
        path: '/user/profile/dashboard',
        matchPrefixes: ['/user/profile/dashboard'],
      ),
      _ProfileNavItem(
        keyId: 'businesses',
        label: t.businesses,
        icon: Icons.business_outlined,
        selectedIcon: Icons.business,
        path: '/user/profile/businesses',
        matchPrefixes: const ['/user/profile/businesses', '/user/profile/new-business'],
        children: [
          _ProfileNavItem(
            keyId: 'businesses_list',
            label: t.businesses,
            icon: Icons.list_alt_outlined,
            selectedIcon: Icons.list_alt,
            path: '/user/profile/businesses',
            matchPrefixes: const ['/user/profile/businesses'],
          ),
          _ProfileNavItem(
            keyId: 'businesses_new',
            label: t.newBusiness,
            icon: Icons.add_business_outlined,
            selectedIcon: Icons.add_business,
            path: '/user/profile/new-business',
            matchPrefixes: const ['/user/profile/new-business'],
          ),
        ],
      ),
      if (canSupportOp)
        _ProfileNavItem(
          keyId: 'support_dashboard',
          label: 'داشبورد پشتیبانی',
          icon: Icons.support_agent_outlined,
          selectedIcon: Icons.support_agent,
          path: '/user/profile/operator/dashboard',
          matchPrefixes: const ['/user/profile/operator', '/user/profile/support'],
          children: [
            const _ProfileNavItem(
              keyId: 'support_op_dashboard',
              label: 'نمای کلی داشبورد',
              icon: Icons.analytics_outlined,
              selectedIcon: Icons.analytics,
              path: '/user/profile/operator/dashboard',
              matchPrefixes: ['/user/profile/operator/dashboard'],
            ),
            const _ProfileNavItem(
              keyId: 'support_op_inbox',
              label: 'صندوق ورودی',
              icon: Icons.inbox_outlined,
              selectedIcon: Icons.inbox,
              path: '/user/profile/operator',
              matchPrefixes: ['/user/profile/operator', '/user/profile/operator/tickets'],
              exactExcept: ['/user/profile/operator/dashboard'],
            ),
            if (_supportTicketsEnabledForUsers)
              _ProfileNavItem(
                keyId: 'support_tickets',
                label: t.support,
                icon: Icons.headset_mic_outlined,
                selectedIcon: Icons.headset_mic,
                path: '/user/profile/support',
                matchPrefixes: const ['/user/profile/support'],
              ),
          ],
        )
      else if (_supportTicketsEnabledForUsers)
        _ProfileNavItem(
          keyId: 'support',
          label: t.support,
          icon: Icons.support_agent_outlined,
          selectedIcon: Icons.support_agent,
          path: '/user/profile/support',
          matchPrefixes: const ['/user/profile/support'],
        ),
      _ProfileNavItem(
        keyId: 'settings',
        label: t.settings,
        icon: Icons.settings_outlined,
        selectedIcon: Icons.settings,
        path: '/user/profile/settings',
        matchPrefixes: const [
          '/user/profile/settings',
          '/user/profile/account-settings',
          '/user/profile/system-settings',
          '/user/profile/appearance-settings',
          '/user/profile/marketing',
          '/user/profile/notifications',
          '/user/profile/signature',
          '/user/profile/change-password',
          '/user/profile/verification',
          '/user/profile/api-keys',
          '/user/profile/sessions',
          '/user/profile/biometric-lock-settings',
          '/user/profile/android-update-settings',
          '/user/profile/windows-update-settings',
        ],
        children: [
          _ProfileNavItem(
            keyId: 'settings_account',
            label: t.accountSettingsTitle,
            icon: Icons.manage_accounts_outlined,
            selectedIcon: Icons.manage_accounts,
            path: '/user/profile/account-settings',
            matchPrefixes: const [
              '/user/profile/account-settings',
              '/user/profile/appearance-settings',
              '/user/profile/marketing',
              '/user/profile/notifications',
              '/user/profile/signature',
              '/user/profile/change-password',
              '/user/profile/verification',
              '/user/profile/api-keys',
              '/user/profile/sessions',
              '/user/profile/biometric-lock-settings',
              '/user/profile/android-update-settings',
              '/user/profile/windows-update-settings',
            ],
          ),
          if (canSystemSettings)
            _ProfileNavItem(
              keyId: 'settings_system',
              label: t.systemSettings,
              icon: Icons.admin_panel_settings_outlined,
              selectedIcon: Icons.admin_panel_settings,
              path: '/user/profile/system-settings',
              matchPrefixes: const ['/user/profile/system-settings'],
            ),
        ],
      ),
    ];

    Future<void> onLogout() async {
      await widget.authStore.saveApiKey(null);
      if (!context.mounted) return;
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(SnackBar(content: Text(t.logoutDone)));
      context.go('/login');
    }

    final shellColors = context.shellColors;
    final Color appBarBg = shellColors.topBarBackground;
    final Color appBarFg = shellColors.topBarForeground;

    final appBar = AppBar(
      toolbarHeight: _kProfileAppBarToolbarHeight,
      elevation: 0,
      scrolledUnderElevation: 0,
      surfaceTintColor: Colors.transparent,
      backgroundColor: appBarBg,
      foregroundColor: appBarFg,
      iconTheme: IconThemeData(color: appBarFg, size: 21),
      actionsIconTheme: IconThemeData(color: appBarFg, size: 21),
      automaticallyImplyLeading: !useRail,
      titleSpacing: 0,
      title: Row(
        children: [
          SizedBox(width: useRail ? 12 : 8),
          const BrandLogo(height: 22),
          const SizedBox(width: 10),
          Text(
            BrandConfig.appTitle(t),
            style: Theme.of(context).textTheme.titleSmall?.copyWith(
              color: appBarFg,
              fontWeight: FontWeight.w700,
              height: 1.1,
            ),
          ),
        ],
      ),
      leading: useRail
          ? null
          : Builder(
              builder: (ctx) => IconButton(
                visualDensity: VisualDensity.compact,
                style: IconButton.styleFrom(
                  minimumSize: const Size(40, 40),
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                ),
                icon: Icon(Icons.menu_rounded, color: appBarFg, size: 21),
                onPressed: () => Scaffold.of(ctx).openDrawer(),
                tooltip: t.menu,
              ),
            ),
      actions: [
        if (widget.calendarController != null) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2.0),
            child: CalendarSwitcher(controller: widget.calendarController!, toolbarCompact: true),
          ),
        ],
        if (widget.localeController != null) ...[
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2.0),
            child: LanguageSwitcher(controller: widget.localeController!, toolbarCompact: true),
          ),
        ],
        if (widget.themeController != null) ...[
          ThemePaletteSwitcher(controller: widget.themeController!, toolbarCompact: true),
          const SizedBox(width: 4),
          ThemeModeSwitcher(controller: widget.themeController!, toolbarCompact: true),
          const SizedBox(width: 6),
        ],
        NotificationBellButton(authStore: widget.authStore, iconColor: appBarFg, denseToolbar: true),
        LogoutButton(authStore: widget.authStore, toolbarCompact: true),
        const SizedBox(width: 2),
      ],
    );

    final content = Container(
      color: scheme.surface,
      child: SafeArea(child: widget.child),
    );

    final Color sideBg = Theme.of(context).brightness == Brightness.dark
        ? scheme.surfaceContainerHighest
        : scheme.surfaceContainerLow;
    final Color sideFg = scheme.onSurfaceVariant;
    final Color activeBg = scheme.primaryContainer;
    final Color activeFg = scheme.onPrimaryContainer;

    bool isItemActive(_ProfileNavItem item) {
      if (item.exactExcept.isNotEmpty && _matchesAnyPrefix(location, item.exactExcept)) {
        return false;
      }
      return _matchesAnyPrefix(location, item.matchPrefixes);
    }

    if (useRail) {
      return Scaffold(
        appBar: appBar,
        body: Row(
          children: [
            Container(
              width: railExtended ? 240 : 72,
              height: double.infinity,
              color: sideBg,
              child: ListView(
                padding: const EdgeInsets.symmetric(vertical: 6),
                children: [
                  for (final item in menuItems) ...[
                    _buildRailItem(
                      context: context,
                      item: item,
                      railExtended: railExtended,
                      sideFg: sideFg,
                      activeBg: activeBg,
                      activeFg: activeFg,
                      scheme: scheme,
                      isItemActive: isItemActive,
                    ),
                  ],
                ],
              ),
            ),
            const VerticalDivider(width: 1),
            Expanded(child: content),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: appBar,
      drawer: Drawer(
        backgroundColor: sideBg,
        child: SafeArea(
          child: ListView(
            padding: const EdgeInsets.symmetric(vertical: 8),
            children: [
              for (final item in menuItems)
                _buildDrawerItem(
                  context: context,
                  item: item,
                  sideFg: sideFg,
                  activeBg: activeBg,
                  activeFg: activeFg,
                  scheme: scheme,
                  isItemActive: isItemActive,
                ),
              const Divider(),
              ListTile(
                leading: const Icon(Icons.logout),
                title: Text(t.logout),
                onTap: onLogout,
              ),
            ],
          ),
        ),
      ),
      body: content,
    );
  }

  Widget _buildRailItem({
    required BuildContext context,
    required _ProfileNavItem item,
    required bool railExtended,
    required Color sideFg,
    required Color activeBg,
    required Color activeFg,
    required ColorScheme scheme,
    required bool Function(_ProfileNavItem) isItemActive,
  }) {
    final hasChildren = item.children.isNotEmpty;
    final groupSelected = isItemActive(item);
    final anyChildSelected = hasChildren && item.children.any(isItemActive);
    final parentHighlighted = groupSelected && (!hasChildren || !anyChildSelected);
    final isExpanded = hasChildren && (_expandedGroups[item.keyId] ?? false);
    final isHovered = _hoverKey == item.keyId;

    if (!railExtended) {
      final bool active = groupSelected || isHovered;
      return MouseRegion(
        onEnter: (_) => setState(() => _hoverKey = item.keyId),
        onExit: (_) => setState(() => _hoverKey = null),
        child: Tooltip(
          message: item.label,
          child: InkWell(
            onTap: () => _navigateTo(context, item.path),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 10),
              color: active
                  ? (isHovered && !groupSelected ? activeBg.withValues(alpha: 0.7) : activeBg)
                  : Colors.transparent,
              child: Icon(
                groupSelected ? item.selectedIcon : item.icon,
                color: active ? activeFg : sideFg,
              ),
            ),
          ),
        ),
      );
    }

    final Color parentBg = parentHighlighted
        ? activeBg
        : (isHovered ? activeBg.withValues(alpha: 0.5) : (groupSelected ? activeBg.withValues(alpha: 0.35) : Colors.transparent));
    final Color parentFg = (parentHighlighted || groupSelected) ? activeFg : sideFg;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        MouseRegion(
          onEnter: (_) => setState(() => _hoverKey = item.keyId),
          onExit: (_) => setState(() => _hoverKey = null),
          child: InkWell(
            onTap: () => _onParentTapped(context, item, isExpanded, groupSelected),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
              color: parentBg,
              child: Row(
                children: [
                  Icon(groupSelected ? item.selectedIcon : item.icon, color: parentFg, size: 21),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      item.label,
                      style: TextStyle(
                        color: parentFg,
                        fontWeight: (parentHighlighted || groupSelected) ? FontWeight.w600 : FontWeight.w400,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                  if (hasChildren)
                    InkWell(
                      borderRadius: BorderRadius.circular(12),
                      onTap: () => setState(() => _expandedGroups[item.keyId] = !isExpanded),
                      child: Padding(
                        padding: const EdgeInsets.all(2),
                        child: Icon(
                          isExpanded ? Icons.expand_less : Icons.expand_more,
                          size: 18,
                          color: parentFg.withValues(alpha: 0.8),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
        ),
        if (hasChildren && isExpanded)
          Container(
            color: scheme.surfaceContainerLowest.withValues(alpha: 0.45),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final child in item.children)
                  _buildRailChild(
                    context: context,
                    child: child,
                    sideFg: sideFg,
                    activeBg: activeBg,
                    activeFg: activeFg,
                    isItemActive: isItemActive,
                  ),
              ],
            ),
          ),
      ],
    );
  }

  Widget _buildRailChild({
    required BuildContext context,
    required _ProfileNavItem child,
    required Color sideFg,
    required Color activeBg,
    required Color activeFg,
    required bool Function(_ProfileNavItem) isItemActive,
  }) {
    final selected = isItemActive(child);
    final hovered = _hoverKey == child.keyId;
    final active = selected || hovered;
    final bgColor = selected
        ? activeBg
        : (hovered ? activeBg.withValues(alpha: 0.55) : Colors.transparent);
    final fgColor = active ? activeFg : sideFg;

    return MouseRegion(
      onEnter: (_) => setState(() => _hoverKey = child.keyId),
      onExit: (_) => setState(() => _hoverKey = null),
      child: InkWell(
        onTap: () => _navigateTo(context, child.path),
        child: Container(
          padding: const EdgeInsetsDirectional.fromSTEB(34, 8, 12, 8),
          color: bgColor,
          child: Row(
            children: [
              Icon(selected ? child.selectedIcon : child.icon, color: fgColor, size: 17),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  child.label,
                  style: TextStyle(
                    fontSize: 13,
                    color: fgColor,
                    fontWeight: selected ? FontWeight.w600 : FontWeight.w400,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildDrawerItem({
    required BuildContext context,
    required _ProfileNavItem item,
    required Color sideFg,
    required Color activeBg,
    required Color activeFg,
    required ColorScheme scheme,
    required bool Function(_ProfileNavItem) isItemActive,
  }) {
    final hasChildren = item.children.isNotEmpty;
    final groupSelected = isItemActive(item);
    final anyChildSelected = hasChildren && item.children.any(isItemActive);
    final parentHighlighted = groupSelected && (!hasChildren || !anyChildSelected);
    final isExpanded = hasChildren && (_expandedGroups[item.keyId] ?? false);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ListTile(
          leading: Icon(
            groupSelected ? item.selectedIcon : item.icon,
            color: (parentHighlighted || groupSelected) ? activeFg : sideFg,
          ),
          title: Text(
            item.label,
            style: TextStyle(
              color: (parentHighlighted || groupSelected) ? activeFg : sideFg,
              fontWeight: (parentHighlighted || groupSelected) ? FontWeight.w600 : FontWeight.w400,
            ),
          ),
          selected: parentHighlighted,
          selectedTileColor: activeBg,
          trailing: hasChildren
              ? IconButton(
                  icon: Icon(isExpanded ? Icons.expand_less : Icons.expand_more),
                  onPressed: () => setState(() => _expandedGroups[item.keyId] = !isExpanded),
                )
              : null,
          onTap: () {
            if (hasChildren) {
              setState(() => _expandedGroups[item.keyId] = !isExpanded);
            } else {
              context.pop();
              _navigateTo(context, item.path);
            }
          },
        ),
        if (hasChildren && isExpanded)
          Container(
            color: scheme.surfaceContainerLowest.withValues(alpha: 0.45),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final child in item.children)
                  Builder(
                    builder: (_) {
                      final childActive = isItemActive(child);
                      return ListTile(
                        dense: true,
                        contentPadding: const EdgeInsetsDirectional.fromSTEB(44, 0, 16, 0),
                        leading: Icon(
                          childActive ? child.selectedIcon : child.icon,
                          size: 18,
                          color: childActive ? activeFg : sideFg,
                        ),
                        title: Text(
                          child.label,
                          style: TextStyle(
                            fontSize: 13,
                            color: childActive ? activeFg : sideFg,
                            fontWeight: childActive ? FontWeight.w600 : FontWeight.w400,
                          ),
                        ),
                        selected: childActive,
                        selectedTileColor: activeBg,
                        onTap: () {
                          context.pop();
                          _navigateTo(context, child.path);
                        },
                      );
                    },
                  ),
              ],
            ),
          ),
      ],
    );
  }
}

class _ProfileNavItem {
  final String keyId;
  final String label;
  final IconData icon;
  final IconData selectedIcon;
  final String path;
  final List<String> matchPrefixes;
  final List<String> exactExcept;
  final List<_ProfileNavItem> children;

  const _ProfileNavItem({
    required this.keyId,
    required this.label,
    required this.icon,
    required this.selectedIcon,
    required this.path,
    this.matchPrefixes = const [],
    this.exactExcept = const [],
    this.children = const [],
  });
}
