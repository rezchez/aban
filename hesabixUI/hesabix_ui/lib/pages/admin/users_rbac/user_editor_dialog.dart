import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/services/admin_access_control_service.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';
import 'package:hesabix_ui/utils/date_formatters.dart' as date_formatters;
import 'package:hesabix_ui/utils/error_extractor.dart';
import 'package:hesabix_ui/utils/number_normalizer.dart';

import 'permission_matrix_widget.dart';

/// دیالوگ جامع ایجاد و ویرایش کاربر، دسترسی مدیر کل (سوپرادمین)، گروه‌های کاری، مجوزهای ریز و نشست‌ها.
Future<bool?> showAdminUserEditorDialog(
  BuildContext context, {
  int? userId,
  int initialTab = 0,
}) {
  return showDialog<bool>(
    context: context,
    barrierDismissible: false,
    builder: (_) => _AdminUserEditorDialog(
      userId: userId,
      initialTab: initialTab,
    ),
  );
}

class _AdminUserEditorDialog extends StatefulWidget {
  final int? userId;
  final int initialTab;

  const _AdminUserEditorDialog({
    required this.userId,
    this.initialTab = 0,
  });

  @override
  State<_AdminUserEditorDialog> createState() => _AdminUserEditorDialogState();
}

class _AdminUserEditorDialogState extends State<_AdminUserEditorDialog> {
  final _service = AdminAccessControlService(ApiClient());

  bool _loading = true;
  bool _saving = false;
  String? _error;
  bool _dirty = false;

  // کاتالوگ و داده‌های پایه
  List<Map<String, dynamic>> _appCategories = [];
  List<Map<String, dynamic>> _businessCategories = [];
  List<Map<String, dynamic>> _rolePresets = [];
  List<Map<String, dynamic>> _allWorkgroups = [];
  List<Map<String, dynamic>> _allBusinesses = [];

  // اطلاعات هویتی کاربر
  final _firstNameCtrl = TextEditingController();
  final _lastNameCtrl = TextEditingController();
  final _mobileCtrl = TextEditingController();
  final _emailCtrl = TextEditingController();
  final _referralCtrl = TextEditingController();
  final _telegramCtrl = TextEditingController();
  final _baleCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();

  bool _isActive = true;
  bool _emailVerified = false;
  bool _mobileVerified = false;
  bool _revokeSessionsOnPwd = true;

  // دسترسی‌های سطح اپلیکیشن
  Map<String, bool> _appPermissions = {};
  Map<String, dynamic> _appPermissionSources = {};
  bool _isSuperadmin = false;

  // گروه‌های کاری سراسری کاربر: workgroupId -> metadata
  final Map<int, _WorkgroupAssignState> _globalWorkgroupAssignments = {};

  // دسترسی کسب‌وکار خاص
  int? _selectedBusinessId;
  Map<String, dynamic> _directBusinessPermissions = {};
  Map<String, dynamic> _effectiveBusinessSources = {};
  List<Map<String, dynamic>> _userBusinesses = [];
  bool _loadingBusinessPerms = false;

  // نشست‌ها و لاگ‌ها
  List<Map<String, dynamic>> _sessions = [];
  List<Map<String, dynamic>> _ownedBusinesses = [];

  bool get _isCreateMode => widget.userId == null;
  int? get _currentAdminId => ApiClient.getAuthStore()?.currentUserId;
  bool get _canTouchSuperadmin =>
      ApiClient.getAuthStore()?.isSuperAdmin == true;

  @override
  void initState() {
    super.initState();
    _loadInitial();
  }

  @override
  void dispose() {
    _firstNameCtrl.dispose();
    _lastNameCtrl.dispose();
    _mobileCtrl.dispose();
    _emailCtrl.dispose();
    _referralCtrl.dispose();
    _telegramCtrl.dispose();
    _baleCtrl.dispose();
    _passwordCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadInitial() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _service.getFullPermissionsCatalog(),
        _service.listWorkgroups(includeMembers: false),
        _service.listBusinessesQuick(),
        if (!_isCreateMode) _service.getUserDetail(widget.userId!),
      ]);

      final catalog = results[0] as Map<String, dynamic>;
      _appCategories = (catalog['app_categories'] as List? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      _businessCategories = (catalog['business_categories'] as List? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      _rolePresets = (catalog['role_presets'] as List? ?? const [])
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
      _allWorkgroups = results[1] as List<Map<String, dynamic>>;
      _allBusinesses = results[2] as List<Map<String, dynamic>>;

      if (!_isCreateMode) {
        final detail = results[3] as Map<String, dynamic>;
        _applyUserDetail(detail);
      }

      if (mounted) {
        setState(() => _loading = false);
      }
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = ErrorExtractor.forContext(e, context);
        });
      }
    }
  }

  void _applyUserDetail(Map<String, dynamic> detail) {
    _firstNameCtrl.text = detail['first_name']?.toString() ?? '';
    _lastNameCtrl.text = detail['last_name']?.toString() ?? '';
    _mobileCtrl.text = detail['mobile']?.toString() ?? '';
    _emailCtrl.text = detail['email']?.toString() ?? '';
    _referralCtrl.text = detail['referral_code']?.toString() ?? '';
    _telegramCtrl.text = detail['telegram_chat_id']?.toString() ?? '';
    _baleCtrl.text = detail['bale_chat_id']?.toString() ?? '';
    _isActive = detail['is_active'] != false;
    _emailVerified = detail['email_verified'] == true;
    _mobileVerified = detail['mobile_verified'] == true;

    final rawApp = asStringMap(detail['app_permissions']);
    _appPermissions = {
      for (final entry in rawApp.entries)
        if (entry.value is bool) entry.key: entry.value as bool,
    };
    _isSuperadmin = _appPermissions['superadmin'] == true ||
        _appPermissions['general_manager'] == true ||
        _appPermissions['مدیر کل'] == true ||
        detail['is_general_manager'] == true;
    _appPermissionSources = asStringMap(detail['app_permission_sources']);

    _globalWorkgroupAssignments.clear();
    final memberships = (detail['workgroup_memberships'] as List? ?? const []);
    for (final m in memberships) {
      if (m is! Map) continue;
      if (m['business_id'] == null && m['workgroup_id'] != null) {
        final wgId = (m['workgroup_id'] as num).toInt();
        _globalWorkgroupAssignments[wgId] = _WorkgroupAssignState(
          selected: true,
          isActive: m['is_suspended'] != true,
          expiresAt: m['expires_at']?.toString(),
          notes: m['notes']?.toString() ?? '',
        );
      }
    }

    _ownedBusinesses = (detail['owned_businesses'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    _userBusinesses = (detail['memberships'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
    _sessions = (detail['active_sessions'] as List? ?? const [])
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();

    if (_selectedBusinessId == null) {
      if (_userBusinesses.isNotEmpty) {
        _selectedBusinessId = (_userBusinesses.first['business_id'] as num?)?.toInt();
      } else if (_allBusinesses.isNotEmpty) {
        _selectedBusinessId = (_allBusinesses.first['id'] as num?)?.toInt();
      }
      if (_selectedBusinessId != null) {
        _loadBusinessPermissions(_selectedBusinessId!);
      }
    }
  }

  Future<void> _loadBusinessPermissions(int businessId) async {
    if (_isCreateMode) return;
    setState(() => _loadingBusinessPerms = true);
    try {
      final res = await _service.getUserBusinessEffectivePermissions(
        widget.userId!,
        businessId,
      );
      if (!mounted) return;
      setState(() {
        _selectedBusinessId = businessId;
        _directBusinessPermissions = asStringMap(res['direct_permissions']);
        _effectiveBusinessSources = asStringMap(res['permission_sources']);
        _loadingBusinessPerms = false;
      });
    } catch (_) {
      if (mounted) {
        setState(() => _loadingBusinessPerms = false);
      }
    }
  }

  void _showMsg(String msg, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: isError
            ? SemanticColorResolver.negative(context)
            : SemanticColorResolver.positive(context),
      ),
    );
  }

  Future<void> _saveIdentityAndCreateOrUpdate() async {
    final mobile = toEnglishDigits(_mobileCtrl.text.trim());
    final email = _emailCtrl.text.trim();
    if (mobile.isEmpty && email.isEmpty) {
      _showMsg('حداقل شماره موبایل یا ایمیل الزامی است.', isError: true);
      return;
    }
    final pwd = _passwordCtrl.text;
    if (_isCreateMode && pwd.length < 6) {
      _showMsg('برای کاربر جدید رمز عبور حداقل ۶ کاراکتر وارد کنید.', isError: true);
      return;
    }
    if (!_isCreateMode && pwd.isNotEmpty && pwd.length < 6) {
      _showMsg('رمز عبور جدید باید حداقل ۶ کاراکتر باشد.', isError: true);
      return;
    }

    setState(() => _saving = true);
    try {
      final tgText = toEnglishDigits(_telegramCtrl.text.trim());
      final baleText = toEnglishDigits(_baleCtrl.text.trim());

      if (_isCreateMode) {
        final created = await _service.createUser({
          'first_name': _firstNameCtrl.text.trim(),
          'last_name': _lastNameCtrl.text.trim(),
          'mobile': mobile.isEmpty ? null : mobile,
          'email': email.isEmpty ? null : email,
          'password': pwd,
          'is_active': _isActive,
          'email_verified': _emailVerified,
          'mobile_verified': _mobileVerified,
          if (tgText.isNotEmpty) 'telegram_chat_id': int.tryParse(tgText),
          if (baleText.isNotEmpty) 'bale_chat_id': int.tryParse(baleText),
          'is_general_manager': _isSuperadmin,
          'app_permissions': _appPermissions,
        });

        final newId = (created['id'] as num?)?.toInt();
        if (newId != null && _globalWorkgroupAssignments.isNotEmpty) {
          final assignments = _buildWorkgroupAssignmentsPayload();
          if (assignments.isNotEmpty) {
            await _service.syncUserWorkgroups(newId, assignments);
          }
        }
        _dirty = true;
        _showMsg('کاربر جدید با موفقیت ایجاد شد.');
        if (mounted) Navigator.of(context).pop(true);
      } else {
        final payload = <String, dynamic>{
          'first_name': _firstNameCtrl.text.trim(),
          'last_name': _lastNameCtrl.text.trim(),
          'mobile': mobile.isEmpty ? null : mobile,
          'email': email.isEmpty ? null : email,
          'is_active': _isActive,
          'email_verified': _emailVerified,
          'mobile_verified': _mobileVerified,
          'referral_code': _referralCtrl.text.trim(),
          'telegram_chat_id': tgText.isEmpty ? null : int.tryParse(tgText),
          'bale_chat_id': baleText.isEmpty ? null : int.tryParse(baleText),
          if (pwd.isNotEmpty) 'password': pwd,
          if (pwd.isNotEmpty) 'revoke_existing_sessions': _revokeSessionsOnPwd,
        };
        final updated = await _service.updateUser(widget.userId!, payload);
        _dirty = true;
        _passwordCtrl.clear();
        if (mounted) {
          setState(() => _applyUserDetail(updated));
          _showMsg('اطلاعات کاربر با موفقیت ذخیره شد.');
        }
      }
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveAppPermissions() async {
    if (_isCreateMode) {
      _showMsg('در حالت ایجاد کاربر، دکمه ذخیره در تب اول همه دسترسی‌ها را ثبت می‌کند.');
      return;
    }
    setState(() => _saving = true);
    try {
      await _service.updateUserAppPermissions(
        widget.userId!,
        _appPermissions,
        isGeneralManager: _canTouchSuperadmin ? _isSuperadmin : null,
      );
      _dirty = true;
      await _refreshDetailSilently();
      _showMsg('ریزدسترسی‌های سیستمی کاربر ذخیره شد.');
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  List<Map<String, dynamic>> _buildWorkgroupAssignmentsPayload() {
    return _globalWorkgroupAssignments.entries
        .where((e) => e.value.selected)
        .map((e) => {
              'workgroup_id': e.key,
              'is_active': e.value.isActive,
              if (e.value.expiresAt != null) 'expires_at': e.value.expiresAt,
              if (e.value.notes.isNotEmpty) 'notes': e.value.notes,
            })
        .toList();
  }

  Future<void> _saveGlobalWorkgroups() async {
    if (_isCreateMode) return;
    setState(() => _saving = true);
    try {
      await _service.syncUserWorkgroups(
        widget.userId!,
        _buildWorkgroupAssignmentsPayload(),
      );
      _dirty = true;
      await _refreshDetailSilently();
      if (_selectedBusinessId != null) {
        await _loadBusinessPermissions(_selectedBusinessId!);
      }
      _showMsg('گروه‌های کاری کاربر به‌روزرسانی شدند.');
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _saveBusinessDirectPermissions() async {
    if (_isCreateMode || _selectedBusinessId == null) return;
    setState(() => _saving = true);
    try {
      final next = Map<String, dynamic>.from(_directBusinessPermissions);
      next['join'] = true;
      final res = await _service.updateUserBusinessDirectPermissions(
        widget.userId!,
        _selectedBusinessId!,
        next,
      );
      _dirty = true;
      if (mounted) {
        setState(() {
          _directBusinessPermissions = asStringMap(res['direct_permissions']);
          _effectiveBusinessSources = asStringMap(res['permission_sources']);
        });
      }
      _showMsg('دسترسی‌های مستقیم کاربر در این کسب‌وکار ذخیره شد.');
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _refreshDetailSilently() async {
    if (_isCreateMode) return;
    final detail = await _service.getUserDetail(widget.userId!);
    if (mounted) setState(() => _applyUserDetail(detail));
  }

  void _applyPreset(Map<String, dynamic> preset) {
    final pMap = asStringMap(preset['app_permissions']);
    final wantsSuper = pMap['superadmin'] == true || pMap['general_manager'] == true;
    if (wantsSuper && !_canTouchSuperadmin) {
      _showMsg('فقط مدیر کل می‌تواند نقش سوپرادمین اعطا کند.', isError: true);
      return;
    }
    setState(() {
      _isSuperadmin = wantsSuper;
      _appPermissions = {
        for (final entry in pMap.entries)
          if (entry.value is bool) entry.key: entry.value as bool,
      };
      final slugs = (preset['recommended_workgroup_slugs'] as List? ?? const [])
          .map((e) => e.toString())
          .toSet();
      if (slugs.isNotEmpty) {
        for (final wg in _allWorkgroups) {
          final wgId = (wg['id'] as num?)?.toInt();
          if (wgId != null && slugs.contains(wg['slug']?.toString())) {
            _globalWorkgroupAssignments[wgId] = _WorkgroupAssignState(
              selected: true,
              isActive: true,
            );
          }
        }
      }
    });
    _showMsg('الگوی شغلی «${preset['title']}» اعمال شد؛ برای ثبت نهایی دکمه ذخیره را بزنید.');
  }

  Future<void> _impersonateUser() async {
    if (_isCreateMode) return;
    setState(() => _saving = true);
    try {
      final res = await _service.impersonateUser(widget.userId!);
      final token = res['token']?.toString() ?? '';
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          title: const Text('ورود نیابتی صادر شد'),
          content: SelectableText(
            'توکن موقت ۲۴ ساعته برای کاربر صادر شد:\n\n$token\n\nبرای ورود با این کاربر می‌توانید در آدرس مرورگر پارامتر زیر را قرار دهید:\n/login?impersonate_token=$token',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Clipboard.setData(ClipboardData(text: token));
                _showMsg('توکن در کلیپ‌بورد کپی شد.');
              },
              child: const Text('کپی توکن'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('بستن'),
            ),
          ],
        ),
      );
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _revokeSingleSession(int keyId) async {
    if (_isCreateMode) return;
    try {
      await _service.revokeSingleSession(widget.userId!, keyId);
      await _refreshDetailSilently();
      _dirty = true;
      _showMsg('نشست با موفقیت باطل شد.');
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    }
  }

  Future<void> _terminateAllSessions() async {
    if (_isCreateMode) return;
    try {
      await _service.terminateAllSessions(widget.userId!);
      await _refreshDetailSilently();
      _dirty = true;
      _showMsg('تمام نشست‌های کاربر باطل شدند.');
    } catch (e) {
      _showMsg(ErrorExtractor.forContext(e, context), isError: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final size = MediaQuery.sizeOf(context);
    final tabCount = _isCreateMode ? 3 : 4;
    final initial = widget.initialTab.clamp(0, tabCount - 1);

    return Dialog(
      insetPadding: const EdgeInsets.all(16),
      child: SizedBox(
        width: size.width > 1080 ? 1020 : size.width - 32,
        height: size.height > 820 ? 760 : size.height - 48,
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary,
                borderRadius: const BorderRadius.vertical(top: Radius.circular(12)),
              ),
              child: Row(
                children: [
                  Icon(
                    _isCreateMode ? Icons.person_add_alt_1 : Icons.manage_accounts,
                    color: theme.colorScheme.onPrimary,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          _isCreateMode
                              ? 'تعریف کاربر جدید و تخصیص نقش'
                              : 'مدیریت جامع کاربر: ${_firstNameCtrl.text} ${_lastNameCtrl.text}'.trim(),
                          style: theme.textTheme.titleMedium?.copyWith(
                            color: theme.colorScheme.onPrimary,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        if (!_isCreateMode)
                          Text(
                            'شناسه #${widget.userId} • ${_mobileCtrl.text.isNotEmpty ? _mobileCtrl.text : _emailCtrl.text}',
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: theme.colorScheme.onPrimary.withValues(alpha: 0.8),
                            ),
                          ),
                      ],
                    ),
                  ),
                  if (_isSuperadmin)
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.amber,
                        borderRadius: BorderRadius.circular(16),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.workspace_premium, size: 16, color: Colors.black87),
                          SizedBox(width: 4),
                          Text(
                            'مدیر کل (سوپرادمین)',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                              color: Colors.black87,
                            ),
                          ),
                        ],
                      ),
                    ),
                  const SizedBox(width: 8),
                  IconButton(
                    onPressed: () => Navigator.of(context).pop(_dirty),
                    icon: Icon(Icons.close, color: theme.colorScheme.onPrimary),
                  ),
                ],
              ),
            ),
            if (_loading)
              const Expanded(child: Center(child: CircularProgressIndicator()))
            else if (_error != null)
              Expanded(
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
                      const SizedBox(height: 12),
                      FilledButton(onPressed: _loadInitial, child: const Text('تلاش مجدد')),
                    ],
                  ),
                ),
              )
            else
              Expanded(
                child: DefaultTabController(
                  length: tabCount,
                  initialIndex: initial,
                  child: Column(
                    children: [
                      TabBar(
                        isScrollable: true,
                        tabs: [
                          const Tab(icon: Icon(Icons.badge_outlined), text: 'هویت و پروفایل'),
                          const Tab(icon: Icon(Icons.admin_panel_settings_outlined), text: 'سوپرادمین و دسترسی‌های سیستمی'),
                          const Tab(icon: Icon(Icons.groups_outlined), text: 'گروه‌های کاری و کسب‌وکار'),
                          if (!_isCreateMode)
                            const Tab(icon: Icon(Icons.security_outlined), text: 'نشست‌ها و امنیت'),
                        ],
                      ),
                      Expanded(
                        child: TabBarView(
                          children: [
                            _buildIdentityTab(theme),
                            _buildAppPermissionsTab(theme),
                            _buildWorkgroupsAndBusinessTab(theme),
                            if (!_isCreateMode) _buildSessionsTab(theme),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }

  Widget _buildIdentityTab(ThemeData theme) {
    final isSelf = !_isCreateMode && widget.userId == _currentAdminId;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 14,
            runSpacing: 14,
            children: [
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _firstNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'نام',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.person_outline),
                  ),
                ),
              ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _lastNameCtrl,
                  decoration: const InputDecoration(
                    labelText: 'نام خانوادگی',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.person_outline),
                  ),
                ),
              ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _mobileCtrl,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'شماره موبایل',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.phone_android_outlined),
                  ),
                ),
              ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _emailCtrl,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(
                    labelText: 'ایمیل',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.email_outlined),
                  ),
                ),
              ),
              if (!_isCreateMode)
                SizedBox(
                  width: 280,
                  child: TextField(
                    controller: _referralCtrl,
                    decoration: const InputDecoration(
                      labelText: 'کد معرف',
                      border: OutlineInputBorder(),
                      prefixIcon: Icon(Icons.qr_code_outlined),
                    ),
                  ),
                ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _telegramCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'شناسه عددی تلگرام (Chat ID)',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.send_outlined),
                  ),
                ),
              ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _baleCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'شناسه عددی بله (Chat ID)',
                    border: OutlineInputBorder(),
                    prefixIcon: Icon(Icons.chat_outlined),
                  ),
                ),
              ),
              SizedBox(
                width: 280,
                child: TextField(
                  controller: _passwordCtrl,
                  obscureText: true,
                  decoration: InputDecoration(
                    labelText: _isCreateMode
                        ? 'رمز عبور اولیه (اجباری)'
                        : 'رمز عبور جدید (در صورت نیاز به تغییر)',
                    border: const OutlineInputBorder(),
                    prefixIcon: const Icon(Icons.lock_outline),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: theme.colorScheme.outlineVariant),
            ),
            child: Column(
              children: [
                SwitchListTile(
                  title: const Text('حساب کاربری فعال باشد'),
                  subtitle: Text(
                    isSelf
                        ? 'امکان غیرفعال کردن حساب خودتان وجود ندارد'
                        : 'در صورت خاموش کردن، تمام نشست‌های کاربر فوراً باطل می‌شوند',
                  ),
                  value: _isActive,
                  onChanged: isSelf ? null : (v) => setState(() => _isActive = v),
                ),
                SwitchListTile(
                  title: const Text('شماره موبایل تایید شده'),
                  value: _mobileVerified,
                  onChanged: (v) => setState(() => _mobileVerified = v),
                ),
                SwitchListTile(
                  title: const Text('ایمیل تایید شده'),
                  value: _emailVerified,
                  onChanged: (v) => setState(() => _emailVerified = v),
                ),
                if (!_isCreateMode)
                  SwitchListTile(
                    title: const Text('ابطال خودکار نشست‌های قبلی هنگام تغییر رمز'),
                    value: _revokeSessionsOnPwd,
                    onChanged: (v) => setState(() => _revokeSessionsOnPwd = v),
                  ),
              ],
            ),
          ),
          const SizedBox(height: 20),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              FilledButton.icon(
                onPressed: _saving ? null : _saveIdentityAndCreateOrUpdate,
                icon: _saving
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.save),
                label: Text(_isCreateMode ? 'ایجاد کاربر' : 'ذخیره مشخصات کاربر'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildAppPermissionsTab(ThemeData theme) {
    final isSelf = !_isCreateMode && widget.userId == _currentAdminId;
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          RolePresetsStrip(
            presets: _rolePresets,
            onApplyPreset: _applyPreset,
          ),
          const SizedBox(height: 16),
          if (_appPermissionSources.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                children: _appPermissionSources.entries.take(12).map((e) {
                  final src = (e.value is List) ? (e.value as List).join('، ') : e.value.toString();
                  return Chip(
                    label: Text('${e.key}: $src', style: const TextStyle(fontSize: 11)),
                    visualDensity: VisualDensity.compact,
                  );
                }).toList(),
              ),
            ),
          AppPermissionsMatrixEditor(
            categories: _appCategories,
            values: {
              ..._appPermissions,
              if (_isSuperadmin) 'superadmin': true,
            },
            allowSuperadminToggle: _canTouchSuperadmin && !isSelf,
            onChanged: (key, val) {
              setState(() {
                if (key == 'superadmin') {
                  _isSuperadmin = val;
                  if (val) {
                    _appPermissions['superadmin'] = true;
                    _appPermissions['general_manager'] = true;
                    _appPermissions['مدیر کل'] = true;
                  } else {
                    _appPermissions.remove('superadmin');
                    _appPermissions.remove('general_manager');
                    _appPermissions.remove('مدیر کل');
                  }
                } else {
                  _appPermissions[key] = val;
                }
              });
            },
            onBulkChanged: (next) {
              setState(() => _appPermissions = next);
            },
          ),
          if (!_isCreateMode) ...[
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                FilledButton.icon(
                  onPressed: (_saving || isSelf) ? null : _saveAppPermissions,
                  icon: const Icon(Icons.save),
                  label: Text(
                    isSelf
                        ? 'تغییر دسترسی خودتان مجاز نیست'
                        : 'ذخیره ریزدسترسی‌های سیستمی',
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildWorkgroupsAndBusinessTab(ThemeData theme) {
    final businessChoices = <Map<String, dynamic>>[];
    final seenIds = <int>{};
    for (final b in [..._userBusinesses, ..._ownedBusinesses, ..._allBusinesses]) {
      final id = (b['business_id'] ?? b['id']) as num?;
      if (id == null || seenIds.contains(id.toInt())) continue;
      seenIds.add(id.toInt());
      businessChoices.add({
        'id': id.toInt(),
        'name': (b['business_name'] ?? b['name'] ?? 'کسب‌وکار #${id.toInt()}').toString(),
      });
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'گروه‌های کاری سراسری کاربر (بر اساس شغل یا تیم)',
                  style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                ),
              ),
              if (!_isCreateMode)
                FilledButton.icon(
                  onPressed: _saving ? null : _saveGlobalWorkgroups,
                  icon: const Icon(Icons.save),
                  label: const Text('ذخیره عضویت گروه‌ها'),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'با عضویت کاربر در هر گروه کاری، کلیه ریزدسترسی‌های آن گروه (شامل دسترسی‌های سیستمی و عملیاتی) برای او فعال می‌شود و می‌توانید تاریخ انقضای موقت تعیین کنید.',
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: 12),
          ..._allWorkgroups.map((wg) {
            final wgId = (wg['id'] as num).toInt();
            final state = _globalWorkgroupAssignments[wgId] ??
                _WorkgroupAssignState(selected: false, isActive: true);
            final color = parseHexColor(wg['color']?.toString());

            return Card(
              margin: const EdgeInsets.only(bottom: 8),
              elevation: 0,
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
                side: BorderSide(
                  color: state.selected
                      ? color
                      : theme.colorScheme.outlineVariant,
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                child: Column(
                  children: [
                    CheckboxListTile(
                      contentPadding: EdgeInsets.zero,
                      value: state.selected,
                      secondary: CircleAvatar(
                        backgroundColor: color.withValues(alpha: 0.14),
                        child: Text(wg['icon']?.toString() ?? '👥'),
                      ),
                      title: Text(
                        wg['name']?.toString() ?? '',
                        style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                      ),
                      subtitle: Text(
                        wg['description']?.toString() ?? '',
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall,
                      ),
                      onChanged: (v) {
                        setState(() {
                          _globalWorkgroupAssignments[wgId] = state.copyWith(
                            selected: v == true,
                          );
                        });
                      },
                    ),
                    if (state.selected)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 6, right: 12, left: 12),
                        child: Wrap(
                          spacing: 12,
                          runSpacing: 8,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          children: [
                            FilterChip(
                              selected: state.isActive,
                              label: Text(state.isActive ? 'عضویت فعال' : 'معلق'),
                              onSelected: (v) {
                                setState(() {
                                  _globalWorkgroupAssignments[wgId] =
                                      state.copyWith(isActive: v);
                                });
                              },
                            ),
                            OutlinedButton.icon(
                              icon: const Icon(Icons.event_outlined, size: 16),
                              label: Text(
                                state.expiresAt == null
                                    ? 'بدون انقضا (دائمی)'
                                    : 'انقضا: ${date_formatters.DateFormatters.formatServerDate(state.expiresAt)}',
                              ),
                              onPressed: () async {
                                final picked = await showDatePicker(
                                  context: context,
                                  initialDate: DateTime.now().add(const Duration(days: 30)),
                                  firstDate: DateTime.now(),
                                  lastDate: DateTime.now().add(const Duration(days: 3650)),
                                );
                                if (picked != null && mounted) {
                                  setState(() {
                                    _globalWorkgroupAssignments[wgId] =
                                        state.copyWith(expiresAt: picked.toIso8601String());
                                  });
                                }
                              },
                            ),
                            if (state.expiresAt != null)
                              TextButton(
                                onPressed: () {
                                  setState(() {
                                    _globalWorkgroupAssignments[wgId] =
                                        state.copyWith(clearExpiry: true);
                                  });
                                },
                                child: const Text('حذف انقضا'),
                              ),
                          ],
                        ),
                      ),
                  ],
                ),
              ),
            );
          }),
          if (!_isCreateMode && businessChoices.isNotEmpty) ...[
            const Divider(height: 32),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'ماتریس استثنای مستقیم (مجاز/منع) در سطح کسب‌وکار',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
                  ),
                ),
                FilledButton.icon(
                  onPressed: (_saving || _selectedBusinessId == null)
                      ? null
                      : _saveBusinessDirectPermissions,
                  icon: const Icon(Icons.save),
                  label: const Text('ذخیره دسترسی کسب‌وکار'),
                ),
              ],
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<int>(
              value: _selectedBusinessId,
              decoration: const InputDecoration(
                labelText: 'انتخاب کسب‌وکار جهت بررسی و ویرایش دسترسی مستقیم',
                border: OutlineInputBorder(),
              ),
              items: businessChoices
                  .map(
                    (b) => DropdownMenuItem<int>(
                      value: b['id'] as int,
                      child: Text('${b['name']} (#${b['id']})'),
                    ),
                  )
                  .toList(),
              onChanged: (val) {
                if (val != null) _loadBusinessPermissions(val);
              },
            ),
            const SizedBox(height: 12),
            if (_loadingBusinessPerms)
              const Padding(
                padding: EdgeInsets.all(24),
                child: Center(child: CircularProgressIndicator()),
              )
            else
              BusinessPermissionsMatrixEditor(
                categories: _businessCategories,
                permissions: _directBusinessPermissions,
                effectiveSources: _effectiveBusinessSources,
                supportDenyOverrides: true,
                onChanged: (next) =>
                    setState(() => _directBusinessPermissions = next),
              ),
          ],
        ],
      ),
    );
  }

  Widget _buildSessionsTab(ThemeData theme) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: [
              FilledButton.icon(
                onPressed: _saving ? null : _impersonateUser,
                icon: const Icon(Icons.login_rounded),
                label: const Text('ورود نیابتی به حساب کاربر (Impersonate)'),
              ),
              OutlinedButton.icon(
                onPressed: _saving ? null : _terminateAllSessions,
                style: OutlinedButton.styleFrom(
                  foregroundColor: SemanticColorResolver.negative(context),
                ),
                icon: const Icon(Icons.logout_rounded),
                label: Text('ابطال همه نشست‌ها (${_sessions.length})'),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Text(
            'نشست‌ها و دستگاه‌های فعال (${_sessions.length})',
            style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 8),
          if (_sessions.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(16),
                child: Text('هیچ نشست فعالی برای این کاربر وجود ندارد.'),
              ),
            )
          else
            ..._sessions.map((s) {
              final keyId = (s['id'] as num?)?.toInt();
              return Card(
                child: ListTile(
                  leading: const Icon(Icons.devices),
                  title: Text(s['name']?.toString() ?? s['user_agent']?.toString() ?? 'نشست'),
                  subtitle: Text(
                    'IP: ${s['ip'] ?? '-'} • آخرین استفاده: ${date_formatters.DateFormatters.formatServerDateTime(s['last_used_at'] ?? s['created_at'])}',
                  ),
                  trailing: keyId == null
                      ? null
                      : IconButton(
                          tooltip: 'ابطال این نشست',
                          icon: Icon(
                            Icons.power_settings_new,
                            color: SemanticColorResolver.negative(context),
                          ),
                          onPressed: () => _revokeSingleSession(keyId),
                        ),
                ),
              );
            }),
        ],
      ),
    );
  }
}

class _WorkgroupAssignState {
  final bool selected;
  final bool isActive;
  final String? expiresAt;
  final String notes;

  _WorkgroupAssignState({
    required this.selected,
    required this.isActive,
    this.expiresAt,
    this.notes = '',
  });

  _WorkgroupAssignState copyWith({
    bool? selected,
    bool? isActive,
    String? expiresAt,
    bool clearExpiry = false,
    String? notes,
  }) {
    return _WorkgroupAssignState(
      selected: selected ?? this.selected,
      isActive: isActive ?? this.isActive,
      expiresAt: clearExpiry ? null : (expiresAt ?? this.expiresAt),
      notes: notes ?? this.notes,
    );
  }
}
