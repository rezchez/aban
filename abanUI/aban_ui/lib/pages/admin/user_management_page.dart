import 'dart:async';

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hesabix_ui/config/brand_config.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/core/calendar_controller.dart';
import 'package:hesabix_ui/services/admin_access_control_service.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';
import 'package:hesabix_ui/utils/date_formatters.dart' as date_formatters;
import 'package:hesabix_ui/utils/error_extractor.dart';
import 'package:hesabix_ui/widgets/data_table/data_table.dart';

import 'admin_user_password_dialog.dart';
import 'users_rbac/access_audit_log_tab.dart';
import 'users_rbac/permission_matrix_widget.dart';
import 'users_rbac/roles_and_analyzer_tab.dart';
import 'users_rbac/user_editor_dialog.dart';
import 'users_rbac/workgroups_management_tab.dart';

class UserManagementPage extends StatefulWidget {
  final int initialTabIndex;

  const UserManagementPage({super.key, this.initialTabIndex = 0});

  @override
  State<UserManagementPage> createState() => _UserManagementPageState();
}

class _UserManagementPageState extends State<UserManagementPage>
    with SingleTickerProviderStateMixin {
  final GlobalKey _usersTableKey = GlobalKey();
  final _accessService = AdminAccessControlService(ApiClient());
  late final TabController _tabController;
  CalendarController? _calendarController;
  Set<int> _selectedRowIndexes = const {};
  List<Map<String, dynamic>> _tableRawItems = [];
  Timer? _onlinePolling;
  int? _recentApproxCount;

  int get _selectedCount => _selectedRowIndexes.length;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(
      length: 4,
      vsync: this,
      initialIndex: widget.initialTabIndex.clamp(0, 3),
    );
    _initCalendarController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _fetchRecentApproxCount();
      _onlinePolling?.cancel();
      _onlinePolling = Timer.periodic(
        const Duration(seconds: 55),
        (_) => _fetchRecentApproxCount(),
      );
    });
  }

  @override
  void didUpdateWidget(covariant UserManagementPage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.initialTabIndex != widget.initialTabIndex) {
      _tabController.animateTo(widget.initialTabIndex.clamp(0, 3));
    }
  }

  @override
  void dispose() {
    _onlinePolling?.cancel();
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _fetchRecentApproxCount() async {
    try {
      final res = await ApiClient().get<Map<String, dynamic>>(
        '/api/v1/users/stats/online',
        query: {'window_minutes': 5},
      );
      final data = res.data?['data'];
      if (!mounted || data is! Map<String, dynamic>) return;
      final n = data['recently_active_count'];
      final parsed = (n is int) ? n : int.tryParse('$n');
      if (parsed != null && mounted) {
        setState(() => _recentApproxCount = parsed);
      }
    } catch (_) {}
  }

  Future<void> _initCalendarController() async {
    try {
      final controller = await CalendarController.load();
      if (mounted) setState(() => _calendarController = controller);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final auth = ApiClient.getAuthStore();
    final canWorkgroups =
        auth?.hasAnyAppPermission(['superadmin', 'workgroups_view', 'workgroups_manage', 'user_management']) ??
            false;
    final canAudit =
        auth?.hasAnyAppPermission(['superadmin', 'system_settings.audit_reports', 'user_management']) ??
            false;

    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'مرکز مدیریت کاربران، گروه‌های کاری و کنترل دسترسی',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 17),
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () => context.go('/user/profile/system-settings'),
        ),
        actions: [
          if (auth?.isSuperAdmin == true)
            Padding(
              padding: const EdgeInsetsDirectional.only(end: 6),
              child: Chip(
                avatar: const Icon(Icons.workspace_premium, size: 16, color: Colors.amber),
                label: const Text('مدیر کل (سوپرادمین)', style: TextStyle(fontSize: 12)),
              ),
            ),
          Tooltip(
            message: 'تعداد کاربران فعال با ضربان اخیر در ۵ دقیقه گذشته',
            child: Padding(
              padding: const EdgeInsetsDirectional.only(start: 4, end: 8),
              child: Chip(
                avatar: Icon(Icons.sensors_rounded, size: 18, color: theme.colorScheme.primary),
                label: Text(
                  _recentApproxCount == null
                      ? 'فعالیت اخیر: …'
                      : 'آنلاین (~۵ دق): ${_recentApproxCount!} نفر',
                  style: const TextStyle(fontSize: 12),
                ),
              ),
            ),
          ),
          IconButton(
            tooltip: 'به‌روزرسانی شمارنده',
            icon: const Icon(Icons.sync),
            onPressed: _fetchRecentApproxCount,
          ),
        ],
        bottom: TabBar(
          controller: _tabController,
          isScrollable: true,
          tabs: [
            const Tab(icon: Icon(Icons.people_outline), text: 'کاربران سیستم'),
            Tab(
              icon: const Icon(Icons.groups_outlined),
              text: canWorkgroups ? 'گروه‌های کاری' : 'گروه‌ها (محدود)',
            ),
            const Tab(icon: Icon(Icons.admin_panel_settings_outlined), text: 'نقش‌ها و آنالیزور دسترسی'),
            Tab(
              icon: const Icon(Icons.history_edu_outlined),
              text: canAudit ? 'لاگ ممیزی امنیت' : 'ممیزی',
            ),
          ],
        ),
      ),
      body: TabBarView(
        controller: _tabController,
        children: [
          SingleChildScrollView(
            child: DataTableWidget<Map<String, dynamic>>(
              key: _usersTableKey,
              config: _buildTableConfig(theme),
              fromJson: (json) => Map<String, dynamic>.from(json),
              calendarController: _calendarController,
            ),
          ),
          const WorkgroupsManagementTab(),
          const RolesAndAnalyzerTab(),
          const AccessAuditLogTab(),
        ],
      ),
    );
  }

  DataTableConfig<Map<String, dynamic>> _buildTableConfig(ThemeData theme) {
    final auth = ApiClient.getAuthStore();
    final canCreate = auth?.hasAnyAppPermission(['superadmin', 'user_create']) ?? false;
    final canEdit = auth?.hasAnyAppPermission(['superadmin', 'user_edit', 'user_permissions', 'user_management']) ?? false;
    final canPassword = auth?.hasAnyAppPermission(['superadmin', 'user_password', 'user_management']) ?? false;
    final canStatus = auth?.hasAnyAppPermission(['superadmin', 'user_status', 'user_management']) ?? false;
    final canDelete = auth?.hasAnyAppPermission(['superadmin', 'user_delete']) ?? false;
    final canAssignGroup = auth?.hasAnyAppPermission(['superadmin', 'workgroups_manage', 'user_permissions']) ?? false;

    return DataTableConfig<Map<String, dynamic>>(
      endpoint: '/api/v1/users/search',
      title: 'فهرست کاربران و سطوح دسترسی',
      subtitle: BrandConfig.rebrand('مدیریت هویت، گروه‌های کاری، نقش‌های شغلی و ریزدسترسی‌ها در آبان'),
      tableId: 'admin_users',
      showSearch: true,
      showFilters: true,
      showPagination: true,
      showClearFiltersButton: true,
      showRefreshButton: true,
      enableSorting: true,
      enableGlobalSearch: true,
      enableRowSelection: true,
      enableMultiRowSelection: true,
      enableDateRangeFilter: true,
      dateRangeField: 'created_at',
      defaultSortBy: 'created_at',
      defaultSortDesc: true,
      defaultPageSize: 20,
      expandBodyHeightToFitRows: true,
      headingRowHeight: 42,
      dataRowHeight: 54,
      pageSizeOptions: const [10, 20, 50, 100],
      searchFields: const ['first_name', 'last_name', 'email', 'mobile'],
      filterFields: const ['status', 'role'],
      emptyStateMessage: 'کاربری یافت نشد',
      onRowTap: (item) => _openFullEditor(item as Map<String, dynamic>),
      onRowSelectionChanged: (indexes) {
        setState(() => _selectedRowIndexes = {...indexes});
      },
      onTableDataChanged: (raw) {
        setState(() => _tableRawItems = raw);
      },
      customHeaderActions: [
        if (canCreate) ...[
          FilledButton.icon(
            onPressed: _createNewUser,
            icon: const Icon(Icons.person_add_alt_1, size: 18),
            label: const Text('کاربر جدید'),
          ),
          const SizedBox(width: 8),
        ],
        if (canAssignGroup || canStatus || canPassword)
          PopupMenuButton<String>(
            enabled: _selectedCount > 0,
            tooltip: _selectedCount > 0
                ? 'اجرای عملیات گروهی روی $_selectedCount کاربر انتخاب‌شده'
                : 'ابتدا یک یا چند کاربر را انتخاب کنید',
            onSelected: (val) {
              switch (val) {
                case 'assign_group':
                  _bulkAssignWorkgroup();
                  break;
                case 'activate':
                  _handleBulkAction(_BulkUserAction.activate);
                  break;
                case 'deactivate':
                  _handleBulkAction(_BulkUserAction.deactivate);
                  break;
                case 'reset_password':
                  _handleBulkAction(_BulkUserAction.resetPassword);
                  break;
              }
            },
            itemBuilder: (_) => [
              if (canAssignGroup)
                const PopupMenuItem(
                  value: 'assign_group',
                  child: ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.group_add_outlined, size: 18),
                    title: Text('عضویت در گروه کاری'),
                  ),
                ),
              if (canStatus) ...[
                const PopupMenuItem(
                  value: 'activate',
                  child: ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.verified_user_outlined, size: 18),
                    title: Text('فعال‌سازی انتخاب‌شده‌ها'),
                  ),
                ),
                const PopupMenuItem(
                  value: 'deactivate',
                  child: ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.pause_circle_outline, size: 18),
                    title: Text('تعلیق انتخاب‌شده‌ها'),
                  ),
                ),
              ],
              if (canPassword)
                const PopupMenuItem(
                  value: 'reset_password',
                  child: ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.key_outlined, size: 18),
                    title: Text('بازنشانی رمز گروهی'),
                  ),
                ),
            ],
            child: IgnorePointer(
              child: OutlinedButton.icon(
                onPressed: _selectedCount > 0 ? () {} : null,
                icon: const Icon(Icons.checklist_rtl, size: 18),
                label: Text('عملیات گروهی ($_selectedCount)'),
              ),
            ),
          ),
      ],
      columns: [
        TextColumn(
          'id',
          'ID',
          width: ColumnWidth.small,
          sortable: true,
          searchable: true,
          textAlign: TextAlign.center,
        ),
        TextColumn(
          'full_name',
          'نام کاربر',
          width: ColumnWidth.medium,
          sortable: true,
          searchable: true,
          formatter: (item) {
            final map = item as Map<String, dynamic>;
            final fullName = (map['full_name'] as String?) ??
                '${map['first_name'] ?? ''} ${map['last_name'] ?? ''}'.trim();
            return fullName.isNotEmpty ? fullName : 'نام ثبت نشده';
          },
        ),
        CustomColumn(
          'mobile',
          'موبایل',
          width: ColumnWidth.medium,
          builder: (item, _) {
            final map = item as Map<String, dynamic>;
            final mobile = _cleanMobileNumber(map['mobile']?.toString());
            final verified = map['mobile_verified'] == true;
            return Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(mobile ?? '-', style: const TextStyle(fontSize: 12)),
                if (mobile != null && verified) ...[
                  const SizedBox(width: 4),
                  Icon(Icons.verified, size: 14, color: SemanticColorResolver.positive(context)),
                ],
              ],
            );
          },
          formatter: (item) =>
              _cleanMobileNumber((item as Map<String, dynamic>)['mobile']?.toString()) ?? '-',
        ),
        CustomColumn(
          'email',
          'ایمیل',
          width: ColumnWidth.medium,
          builder: (item, _) {
            final map = item as Map<String, dynamic>;
            final email = map['email']?.toString();
            final verified = map['email_verified'] == true;
            return Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Flexible(
                  child: Text(
                    email ?? '-',
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 12),
                  ),
                ),
                if (email != null && verified) ...[
                  const SizedBox(width: 4),
                  Icon(Icons.verified, size: 14, color: SemanticColorResolver.positive(context)),
                ],
              ],
            );
          },
          formatter: (item) => (item as Map<String, dynamic>)['email']?.toString() ?? '-',
        ),
        CustomColumn(
          'status',
          'وضعیت',
          width: ColumnWidth.small,
          filterType: ColumnFilterType.multiSelect,
          filterOptions: const [
            FilterOption(value: 'active', label: 'فعال'),
            FilterOption(value: 'inactive', label: 'غیرفعال'),
            FilterOption(value: 'pending', label: 'در انتظار'),
            FilterOption(value: 'suspended', label: 'معلق'),
          ],
          builder: (item, index) {
            final map = item as Map<String, dynamic>;
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: _StatusChip(value: map['status']?.toString() ?? 'unknown'),
            );
          },
          formatter: (item) => _statusLabel((item as Map<String, dynamic>)['status']),
        ),
        CustomColumn(
          'role',
          'نقش و سطح',
          width: ColumnWidth.medium,
          filterType: ColumnFilterType.multiSelect,
          filterOptions: const [
            FilterOption(value: 'admin', label: 'مدیر کل'),
            FilterOption(value: 'operator', label: 'اپراتور'),
            FilterOption(value: 'supervisor', label: 'ناظر'),
            FilterOption(value: 'user', label: 'کاربر'),
          ],
          builder: (item, index) {
            final map = item as Map<String, dynamic>;
            final isSuper = map['is_superadmin'] == true || map['is_general_manager'] == true;
            return Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
              child: _RoleChip(
                value: isSuper ? 'admin' : (map['role']?.toString() ?? 'user'),
                isAbsolute: isSuper,
              ),
            );
          },
          formatter: (item) {
            final map = item as Map<String, dynamic>;
            if (map['is_superadmin'] == true) return 'مدیر کل (سوپرادمین)';
            return _roleLabel(map['role']);
          },
        ),
        CustomColumn(
          'workgroups',
          'گروه‌های کاری',
          width: ColumnWidth.medium,
          builder: (item, _) {
            final map = item as Map<String, dynamic>;
            final groups = (map['workgroups'] as List? ?? const [])
                .whereType<Map>()
                .toList();
            if (groups.isEmpty) {
              return const Text('-', style: TextStyle(fontSize: 12));
            }
            return Wrap(
              spacing: 4,
              runSpacing: 2,
              children: groups.take(2).map((g) {
                final c = parseHexColor(g['color']?.toString());
                return Container(
                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                  decoration: BoxDecoration(
                    color: c.withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    '${g['icon'] ?? ''} ${g['name'] ?? ''}'.trim(),
                    style: TextStyle(fontSize: 10, color: c, fontWeight: FontWeight.w600),
                  ),
                );
              }).toList(),
            );
          },
          formatter: (item) {
            final groups = ((item as Map<String, dynamic>)['workgroups'] as List? ?? const [])
                .whereType<Map>()
                .map((g) => g['name']?.toString() ?? '')
                .where((s) => s.isNotEmpty)
                .toList();
            return groups.isEmpty ? '-' : groups.join('، ');
          },
        ),
        DateColumn(
          'last_login_at',
          'آخرین ورود',
          width: ColumnWidth.medium,
          sortable: true,
          showTime: false,
          filterType: ColumnFilterType.dateRange,
          formatter: (item) =>
              _formatDate((item as Map<String, dynamic>)['last_login_at'], showTime: false),
        ),
        ActionColumn(
          'actions',
          'عملیات',
          actions: [
            if (canEdit)
              DataTableAction(
                icon: Icons.manage_accounts,
                label: 'ویرایش و دسترسی',
                onTap: (item) => _openFullEditor(item as Map<String, dynamic>, initialTab: 0),
              ),
            if (canEdit)
              DataTableAction(
                icon: Icons.admin_panel_settings_outlined,
                label: 'گروه‌ها و مجوزها',
                onTap: (item) => _openFullEditor(item as Map<String, dynamic>, initialTab: 1),
              ),
            if (canPassword)
              DataTableAction(
                icon: Icons.key,
                label: 'مدیریت رمز',
                onTap: (item) => _openUserPasswordManager(item as Map<String, dynamic>),
              ),
            if (canStatus)
              DataTableAction(
                icon: Icons.swap_horiz,
                label: 'تعلیق / فعال‌سازی',
                onTap: (item) => _toggleSuspendOrActivate(item as Map<String, dynamic>),
              ),
            if (canDelete)
              DataTableAction(
                icon: Icons.delete_outline,
                label: 'حذف کاربر',
                isDestructive: true,
                onTap: (item) => _deleteUser(item as Map<String, dynamic>),
              ),
          ],
        ),
      ],
    );
  }

  Future<void> _createNewUser() async {
    final changed = await showAdminUserEditorDialog(context);
    if (changed == true) _refreshTable();
  }

  Future<void> _openFullEditor(Map<String, dynamic> user, {int initialTab = 0}) async {
    final userId = (user['id'] as num?)?.toInt();
    if (userId == null) return;
    final changed = await showAdminUserEditorDialog(
      context,
      userId: userId,
      initialTab: initialTab,
    );
    if (changed == true) _refreshTable();
  }

  Future<void> _bulkAssignWorkgroup() async {
    final ids = _selectedUserIds();
    if (ids.isEmpty) return;
    try {
      final groups = await _accessService.listWorkgroups(includeMembers: false);
      if (!mounted || groups.isEmpty) return;
      int? selectedWgId = (groups.first['id'] as num).toInt();
      final ok = await showDialog<bool>(
        context: context,
        builder: (ctx) => StatefulBuilder(
          builder: (_, setSt) => AlertDialog(
            title: Text('افزودن ${ids.length} کاربر به گروه کاری'),
            content: DropdownButtonFormField<int>(
              value: selectedWgId,
              decoration: const InputDecoration(
                labelText: 'انتخاب گروه کاری',
                border: OutlineInputBorder(),
              ),
              items: groups
                  .map(
                    (g) => DropdownMenuItem<int>(
                      value: (g['id'] as num).toInt(),
                      child: Text('${g['icon'] ?? ''} ${g['name'] ?? ''}'),
                    ),
                  )
                  .toList(),
              onChanged: (v) => setSt(() => selectedWgId = v),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
              FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('اعمال')),
            ],
          ),
        ),
      );
      if (ok != true || selectedWgId == null) return;
      for (final uid in ids) {
        await _accessService.addWorkgroupMember(selectedWgId!, userId: uid);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('${ids.length} کاربر به گروه کاری اضافه شدند.')),
        );
        setState(() => _selectedRowIndexes = const {});
        _refreshTable();
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ErrorExtractor.forContext(e, context))),
        );
      }
    }
  }

  Future<void> _toggleSuspendOrActivate(Map<String, dynamic> user) async {
    final userId = (user['id'] as num?)?.toInt();
    if (userId == null) return;
    final currentlyActive = user['is_active'] != false;
    final label = currentlyActive ? 'تعلیق' : 'فعالسازی';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('$label کاربر'),
        content: Text('آیا از $label حساب «${user['full_name'] ?? userId}» مطمئن هستید؟'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: Text(label)),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      if (currentlyActive) {
        await _accessService.suspendUser(userId);
      } else {
        await _accessService.activateUser(userId);
      }
      _refreshTable();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('وضعیت کاربر با موفقیت تغییر یافت.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ErrorExtractor.forContext(e, context)),
            backgroundColor: SemanticColorResolver.negative(context),
          ),
        );
      }
    }
  }

  Future<void> _deleteUser(Map<String, dynamic> user) async {
    final userId = (user['id'] as num?)?.toInt();
    if (userId == null) return;
    bool force = false;
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (_, setSt) => AlertDialog(
          title: const Text('حذف دائمی کاربر'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text('آیا از حذف حساب «${user['full_name'] ?? userId}» مطمئن هستید؟'),
              const SizedBox(height: 8),
              CheckboxListTile(
                contentPadding: EdgeInsets.zero,
                value: force,
                onChanged: (v) => setSt(() => force = v == true),
                title: const Text('حذف اجباری حتی در صورت مالکیت کسب‌وکار'),
              ),
            ],
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
            FilledButton(
              style: FilledButton.styleFrom(
                backgroundColor: SemanticColorResolver.negative(context),
              ),
              onPressed: () => Navigator.pop(ctx, true),
              child: const Text('حذف'),
            ),
          ],
        ),
      ),
    );
    if (ok != true) return;
    try {
      await _accessService.deleteUser(userId, force: force);
      _refreshTable();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('کاربر حذف شد.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ErrorExtractor.forContext(e, context)),
            backgroundColor: SemanticColorResolver.negative(context),
          ),
        );
      }
    }
  }

  List<int> _selectedUserIds() {
    final out = <int>[];
    for (final i in _selectedRowIndexes) {
      if (i < 0 || i >= _tableRawItems.length) continue;
      final id = _tableRawItems[i]['id'];
      if (id is int) {
        out.add(id);
      } else if (id is num) {
        out.add(id.toInt());
      }
    }
    return out;
  }

  void _refreshTable() {
    try {
      (_usersTableKey.currentState as dynamic)?.refresh();
    } catch (_) {}
  }

  Future<void> _handleBulkAction(_BulkUserAction action) async {
    if (_selectedRowIndexes.isEmpty) return;
    final ids = _selectedUserIds();
    if (ids.isEmpty) return;
    final messenger = ScaffoldMessenger.of(context);
    final api = ApiClient();

    if (action == _BulkUserAction.resetPassword) {
      var sendNotif = true;
      final go = await showDialog<bool>(
        context: context,
        builder: (c) => StatefulBuilder(
          builder: (ctx, setSt) => AlertDialog(
            title: Text('بازنشانی رمز برای ${ids.length} کاربر'),
            content: SwitchListTile(
              value: sendNotif,
              onChanged: (v) => setSt(() => sendNotif = v),
              title: const Text('ارسال اعلان بازنشانی'),
            ),
            actions: [
              TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('انصراف')),
              FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('ادامه')),
            ],
          ),
        ),
      );
      if (go != true || !mounted) return;
      try {
        final res = await api.post<Map<String, dynamic>>(
          '/api/v1/users/bulk-reset-password',
          data: {'user_ids': ids, 'send_notification': sendNotif},
        );
        if (res.statusCode == 200) {
          messenger.showSnackBar(const SnackBar(content: Text('توکن بازنشانی ساخته شد.')));
          setState(() => _selectedRowIndexes = const {});
          _refreshTable();
        }
      } catch (e) {
        if (mounted) {
          messenger.showSnackBar(SnackBar(content: Text(ErrorExtractor.forContext(e, context))));
        }
      }
      return;
    }

    final path = action == _BulkUserAction.activate
        ? '/api/v1/users/bulk-activate'
        : '/api/v1/users/bulk-suspend';
    try {
      final res = await api.post<Map<String, dynamic>>(path, data: {'user_ids': ids});
      if (res.statusCode == 200) {
        messenger.showSnackBar(const SnackBar(content: Text('عملیات گروهی انجام شد.')));
        setState(() => _selectedRowIndexes = const {});
        _refreshTable();
      }
    } catch (e) {
      if (mounted) {
        messenger.showSnackBar(SnackBar(content: Text(ErrorExtractor.forContext(e, context))));
      }
    }
  }

  Future<void> _openUserPasswordManager(Map<String, dynamic> user) async {
    await showAdminUserPasswordDialog(
      context,
      user: user,
      onSuccess: _refreshTable,
    );
  }

  static String? _cleanMobileNumber(String? mobile) {
    if (mobile == null || mobile.isEmpty) return null;
    var cleaned = mobile.replaceAll('+', '').replaceAll(' ', '');
    if (cleaned.startsWith('98') && cleaned.length >= 12) {
      cleaned = '0${cleaned.substring(2)}';
    } else if (!cleaned.startsWith('0') && cleaned.length == 10) {
      cleaned = '0$cleaned';
    }
    return cleaned;
  }

  static String _formatDate(dynamic value, {bool showTime = false}) {
    if (value == null) return '-';
    return showTime
        ? date_formatters.DateFormatters.formatServerDateTime(value)
        : date_formatters.DateFormatters.formatServerDate(value);
  }

  static String _statusLabel(dynamic status) {
    switch (status) {
      case 'active':
        return 'فعال';
      case 'inactive':
        return 'غیرفعال';
      case 'pending':
        return 'در انتظار';
      case 'suspended':
        return 'معلق';
      default:
        return 'نامشخص';
    }
  }

  static String _roleLabel(dynamic role) {
    switch (role) {
      case 'admin':
        return 'مدیر کل';
      case 'operator':
        return 'اپراتور';
      case 'supervisor':
        return 'ناظر';
      case 'user':
        return 'کاربر';
      default:
        return 'کاربر';
    }
  }
}

enum _BulkUserAction { activate, deactivate, resetPassword }

class _StatusChip extends StatelessWidget {
  final String value;
  const _StatusChip({required this.value});

  @override
  Widget build(BuildContext context) {
    final label = _UserManagementPageState._statusLabel(value);
    final Color background;
    final Color foreground;
    switch (value) {
      case 'active':
        background = SemanticColorResolver.positive(context).withValues(alpha: 0.18);
        foreground = SemanticColorResolver.positive(context);
        break;
      case 'suspended':
        background = SemanticColorResolver.negative(context).withValues(alpha: 0.18);
        foreground = SemanticColorResolver.negative(context);
        break;
      default:
        background = Colors.grey.shade200;
        foreground = Colors.grey.shade800;
        break;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(12)),
      child: Text(
        label,
        maxLines: 1,
        softWrap: false,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: foreground),
      ),
    );
  }
}

class _RoleChip extends StatelessWidget {
  final String value;
  final bool isAbsolute;
  const _RoleChip({required this.value, this.isAbsolute = false});

  @override
  Widget build(BuildContext context) {
    final label = isAbsolute ? 'مدیر کل (سوپرادمین)' : _UserManagementPageState._roleLabel(value);
    final Color background;
    final Color foreground;
    switch (value) {
      case 'admin':
        background = Colors.deepPurple.shade100;
        foreground = Colors.deepPurple.shade900;
        break;
      case 'operator':
        background = SemanticColorResolver.info(context).withValues(alpha: 0.18);
        foreground = SemanticColorResolver.info(context);
        break;
      case 'supervisor':
        background = Colors.teal.shade100;
        foreground = Colors.teal.shade800;
        break;
      default:
        background = Colors.grey.shade200;
        foreground = Colors.grey.shade800;
        break;
    }
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: background, borderRadius: BorderRadius.circular(12)),
      child: Text(
        label,
        maxLines: 1,
        softWrap: false,
        overflow: TextOverflow.ellipsis,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: foreground),
      ),
    );
  }
}
