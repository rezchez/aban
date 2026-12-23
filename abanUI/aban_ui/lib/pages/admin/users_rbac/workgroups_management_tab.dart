import 'package:flutter/material.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/services/admin_access_control_service.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';
import 'package:hesabix_ui/utils/date_formatters.dart' as date_formatters;
import 'package:hesabix_ui/utils/error_extractor.dart';

import 'permission_matrix_widget.dart';

/// تب مدیریت گروه‌های کاری، نقش‌های شغلی، ماتریس دسترسی‌های سیستمی/عملیاتی و عضویت اعضا.
class WorkgroupsManagementTab extends StatefulWidget {
  const WorkgroupsManagementTab({super.key});

  @override
  State<WorkgroupsManagementTab> createState() => _WorkgroupsManagementTabState();
}

class _WorkgroupsManagementTabState extends State<WorkgroupsManagementTab> {
  final _service = AdminAccessControlService(ApiClient());

  bool _loading = true;
  String? _error;
  String _search = '';

  List<Map<String, dynamic>> _workgroups = [];
  List<Map<String, dynamic>> _appCategories = [];
  List<Map<String, dynamic>> _businessCategories = [];
  List<Map<String, dynamic>> _allUsers = [];
  List<Map<String, dynamic>> _allBusinesses = [];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _service.listWorkgroups(includeMembers: true),
        _service.getFullPermissionsCatalog(),
        _service.listUsersQuick(),
        _service.listBusinessesQuick(),
      ]);
      final catalog = results[1] as Map<String, dynamic>;
      if (!mounted) return;
      setState(() {
        _workgroups = results[0] as List<Map<String, dynamic>>;
        _appCategories = (catalog['app_categories'] as List? ?? const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _businessCategories = (catalog['business_categories'] as List? ?? const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _allUsers = results[2] as List<Map<String, dynamic>>;
        _allBusinesses = results[3] as List<Map<String, dynamic>>;
        _loading = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() {
          _loading = false;
          _error = ErrorExtractor.forContext(e, context);
        });
      }
    }
  }

  void _showSnack(String text, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(text),
        backgroundColor: error
            ? SemanticColorResolver.negative(context)
            : SemanticColorResolver.positive(context),
      ),
    );
  }

  Future<void> _openWorkgroupEditor({Map<String, dynamic>? existing}) async {
    final saved = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _WorkgroupEditorDialog(
        existing: existing,
        appCategories: _appCategories,
        businessCategories: _businessCategories,
        allBusinesses: _allBusinesses,
        service: _service,
      ),
    );
    if (saved == true) {
      _loadData();
    }
  }

  Future<void> _openMembersManager(Map<String, dynamic> workgroup) async {
    final wgId = (workgroup['id'] as num).toInt();
    final changed = await showDialog<bool>(
      context: context,
      builder: (_) => _WorkgroupMembersDialog(
        workgroupId: wgId,
        workgroupName: workgroup['name']?.toString() ?? '',
        allUsers: _allUsers,
        allBusinesses: _allBusinesses,
        service: _service,
      ),
    );
    if (changed == true) {
      _loadData();
    }
  }

  Future<void> _cloneWorkgroup(Map<String, dynamic> wg) async {
    final ctrl = TextEditingController(text: 'کپی ${wg['name']}');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تکثیر گروه کاری'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(
            labelText: 'نام گروه جدید',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('تکثیر')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await _service.cloneWorkgroup((wg['id'] as num).toInt(), newName: ctrl.text.trim());
      _showSnack('گروه کاری با موفقیت تکثیر شد.');
      _loadData();
    } catch (e) {
      _showSnack(ErrorExtractor.forContext(e, context), error: true);
    }
  }

  Future<void> _deleteWorkgroup(Map<String, dynamic> wg) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('حذف گروه کاری'),
        content: Text('آیا از حذف گروه «${wg['name']}» و لغو دسترسی اعضای آن مطمئن هستید؟'),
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
    );
    if (ok != true) return;
    try {
      await _service.deleteWorkgroup((wg['id'] as num).toInt());
      _showSnack('گروه کاری حذف شد.');
      _loadData();
    } catch (e) {
      _showSnack(ErrorExtractor.forContext(e, context), error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
            const SizedBox(height: 12),
            FilledButton(onPressed: _loadData, child: const Text('تلاش مجدد')),
          ],
        ),
      );
    }

    final q = _search.trim().toLowerCase();
    final filtered = q.isEmpty
        ? _workgroups
        : _workgroups.where((w) {
            final hay = '${w['name'] ?? ''} ${w['slug'] ?? ''} ${w['description'] ?? ''}'
                .toLowerCase();
            return hay.contains(q);
          }).toList();

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Wrap(
            spacing: 12,
            runSpacing: 12,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              SizedBox(
                width: 340,
                child: TextField(
                  decoration: const InputDecoration(
                    prefixIcon: Icon(Icons.search),
                    hintText: 'جستجوی گروه کاری یا شغل...',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                  onChanged: (v) => setState(() => _search = v),
                ),
              ),
              FilledButton.icon(
                onPressed: () => _openWorkgroupEditor(),
                icon: const Icon(Icons.add),
                label: const Text('ایجاد گروه کاری جدید'),
              ),
              OutlinedButton.icon(
                onPressed: _loadData,
                icon: const Icon(Icons.refresh),
                label: const Text('به‌روزرسانی'),
              ),
            ],
          ),
        ),
        Expanded(
          child: filtered.isEmpty
              ? const Center(child: Text('هیچ گروه کاری یافت نشد.'))
              : GridView.builder(
                  padding: const EdgeInsets.all(16),
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 460,
                    mainAxisExtent: 250,
                    crossAxisSpacing: 14,
                    mainAxisSpacing: 14,
                  ),
                  itemCount: filtered.length,
                  itemBuilder: (context, index) {
                    final wg = filtered[index];
                    final color = parseHexColor(wg['color']?.toString());
                    final perms = asStringMap(wg['permissions']);
                    final appPerms = asStringMap(wg['app_permissions'] ?? perms['_app_permissions']);
                    final activeCount = wg['members_count'] ?? 0;
                    final businessSectionCount = perms.entries
                        .where((e) => !e.key.startsWith('_') && e.value is Map)
                        .length;
                    final appKeyCount =
                        appPerms.values.where((v) => v == true).length;

                    return Card(
                      elevation: 0,
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: BorderSide(color: color.withValues(alpha: 0.4)),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                CircleAvatar(
                                  backgroundColor: color.withValues(alpha: 0.14),
                                  child: Text(wg['icon']?.toString() ?? '👥'),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        wg['name']?.toString() ?? '',
                                        style: const TextStyle(
                                          fontWeight: FontWeight.bold,
                                          fontSize: 15,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      Text(
                                        wg['slug']?.toString() ?? '',
                                        style: theme.textTheme.bodySmall,
                                      ),
                                    ],
                                  ),
                                ),
                                Chip(
                                  label: Text(
                                    wg['is_active'] == false ? 'غیرفعال' : 'فعال',
                                    style: const TextStyle(fontSize: 11),
                                  ),
                                  visualDensity: VisualDensity.compact,
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Expanded(
                              child: Text(
                                wg['description']?.toString() ?? 'بدون توضیحات',
                                maxLines: 3,
                                overflow: TextOverflow.ellipsis,
                                style: theme.textTheme.bodySmall,
                              ),
                            ),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: [
                                Chip(
                                  avatar: const Icon(Icons.people, size: 15),
                                  label: Text('$activeCount عضو', style: const TextStyle(fontSize: 11)),
                                  visualDensity: VisualDensity.compact,
                                ),
                                Chip(
                                  avatar: const Icon(Icons.grid_view, size: 15),
                                  label: Text('$businessSectionCount بخش عملیاتی', style: const TextStyle(fontSize: 11)),
                                  visualDensity: VisualDensity.compact,
                                ),
                                if (appKeyCount > 0)
                                  Chip(
                                    avatar: const Icon(Icons.admin_panel_settings, size: 15),
                                    label: Text('$appKeyCount مجوز سیستمی', style: const TextStyle(fontSize: 11)),
                                    visualDensity: VisualDensity.compact,
                                  ),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.end,
                              children: [
                                TextButton.icon(
                                  onPressed: () => _openMembersManager(wg),
                                  icon: const Icon(Icons.group_add_outlined, size: 18),
                                  label: const Text('اعضا'),
                                ),
                                TextButton.icon(
                                  onPressed: () => _openWorkgroupEditor(existing: wg),
                                  icon: const Icon(Icons.edit_outlined, size: 18),
                                  label: const Text('ویرایش'),
                                ),
                                IconButton(
                                  tooltip: 'تکثیر',
                                  icon: const Icon(Icons.copy_outlined, size: 18),
                                  onPressed: () => _cloneWorkgroup(wg),
                                ),
                                IconButton(
                                  tooltip: 'حذف',
                                  icon: Icon(
                                    Icons.delete_outline,
                                    size: 18,
                                    color: SemanticColorResolver.negative(context),
                                  ),
                                  onPressed: () => _deleteWorkgroup(wg),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }
}

class _WorkgroupEditorDialog extends StatefulWidget {
  final Map<String, dynamic>? existing;
  final List<Map<String, dynamic>> appCategories;
  final List<Map<String, dynamic>> businessCategories;
  final List<Map<String, dynamic>> allBusinesses;
  final AdminAccessControlService service;

  const _WorkgroupEditorDialog({
    required this.existing,
    required this.appCategories,
    required this.businessCategories,
    required this.allBusinesses,
    required this.service,
  });

  @override
  State<_WorkgroupEditorDialog> createState() => _WorkgroupEditorDialogState();
}

class _WorkgroupEditorDialogState extends State<_WorkgroupEditorDialog> {
  final _nameCtrl = TextEditingController();
  final _slugCtrl = TextEditingController();
  final _descCtrl = TextEditingController();
  final _iconCtrl = TextEditingController();
  String _colorHex = '#0F4C81';
  int? _businessId;
  bool _isActive = true;
  bool _saving = false;

  Map<String, dynamic> _businessPerms = {};
  Map<String, bool> _appPerms = {};

  bool get _isEdit => widget.existing != null;

  static const _palette = [
    '#0F4C81',
    '#059669',
    '#D97706',
    '#4F46E5',
    '#DC2626',
    '#8B5CF6',
    '#0EA5E9',
    '#64748B',
  ];

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    if (e != null) {
      _nameCtrl.text = e['name']?.toString() ?? '';
      _slugCtrl.text = e['slug']?.toString() ?? '';
      _descCtrl.text = e['description']?.toString() ?? '';
      _iconCtrl.text = e['icon']?.toString() ?? '👥';
      _colorHex = e['color']?.toString() ?? '#0F4C81';
      _businessId = (e['business_id'] as num?)?.toInt();
      _isActive = e['is_active'] != false;
      final rawPerms = asStringMap(e['permissions']);
      _businessPerms = {
        for (final entry in rawPerms.entries)
          if (!entry.key.startsWith('_')) entry.key: entry.value,
      };
      final rawApp = asStringMap(e['app_permissions'] ?? rawPerms['_app_permissions']);
      _appPerms = {
        for (final entry in rawApp.entries)
          if (entry.value is bool) entry.key: entry.value as bool,
      };
    } else {
      _iconCtrl.text = '👥';
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _slugCtrl.dispose();
    _descCtrl.dispose();
    _iconCtrl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_nameCtrl.text.trim().isEmpty || (!_isEdit && _slugCtrl.text.trim().isEmpty)) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('نام و شناسه یکتا (slug) گروه الزامی است.')),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      final mergedPerms = Map<String, dynamic>.from(_businessPerms);
      if (_appPerms.isNotEmpty) {
        mergedPerms['_app_permissions'] = _appPerms;
      }
      if (_isEdit) {
        await widget.service.updateWorkgroup((widget.existing!['id'] as num).toInt(), {
          'name': _nameCtrl.text.trim(),
          'description': _descCtrl.text.trim(),
          'icon': _iconCtrl.text.trim().isEmpty ? '👥' : _iconCtrl.text.trim(),
          'color': _colorHex,
          'is_active': _isActive,
          'permissions': mergedPerms,
          'app_permissions': _appPerms,
        });
      } else {
        await widget.service.createWorkgroup({
          'name': _nameCtrl.text.trim(),
          'slug': _slugCtrl.text.trim(),
          'description': _descCtrl.text.trim(),
          'icon': _iconCtrl.text.trim().isEmpty ? '👥' : _iconCtrl.text.trim(),
          'color': _colorHex,
          'business_id': _businessId,
          'is_active': _isActive,
          'permissions': mergedPerms,
          'app_permissions': _appPerms,
        });
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(ErrorExtractor.forContext(e, context)),
            backgroundColor: SemanticColorResolver.negative(context),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    return Dialog(
      insetPadding: const EdgeInsets.all(16),
      child: SizedBox(
        width: size.width > 1000 ? 960 : size.width - 32,
        height: size.height > 800 ? 740 : size.height - 48,
        child: Column(
          children: [
            AppBar(
              title: Text(_isEdit ? 'ویرایش گروه کاری' : 'تعریف گروه کاری جدید'),
              automaticallyImplyLeading: false,
              actions: [
                TextButton.icon(
                  onPressed: _saving ? null : _save,
                  icon: const Icon(Icons.save, color: Colors.white),
                  label: Text(
                    _saving ? 'در حال ذخیره...' : 'ذخیره',
                    style: const TextStyle(color: Colors.white),
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(false),
                ),
              ],
            ),
            Expanded(
              child: DefaultTabController(
                length: 3,
                child: Column(
                  children: [
                    const TabBar(
                      tabs: [
                        Tab(text: 'مشخصات پایه'),
                        Tab(text: 'دسترسی‌های کسب‌وکار و عملیات'),
                        Tab(text: 'دسترسی‌های سیستمی (اپلیکیشن)'),
                      ],
                    ),
                    Expanded(
                      child: TabBarView(
                        children: [
                          SingleChildScrollView(
                            padding: const EdgeInsets.all(20),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Wrap(
                                  spacing: 12,
                                  runSpacing: 12,
                                  children: [
                                    SizedBox(
                                      width: 300,
                                      child: TextField(
                                        controller: _nameCtrl,
                                        decoration: const InputDecoration(
                                          labelText: 'نام فارسی گروه کاری',
                                          border: OutlineInputBorder(),
                                        ),
                                      ),
                                    ),
                                    SizedBox(
                                      width: 260,
                                      child: TextField(
                                        controller: _slugCtrl,
                                        enabled: !_isEdit,
                                        decoration: const InputDecoration(
                                          labelText: 'شناسه انگلیسی (slug)',
                                          border: OutlineInputBorder(),
                                        ),
                                      ),
                                    ),
                                    SizedBox(
                                      width: 120,
                                      child: TextField(
                                        controller: _iconCtrl,
                                        decoration: const InputDecoration(
                                          labelText: 'آیکون',
                                          border: OutlineInputBorder(),
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),
                                TextField(
                                  controller: _descCtrl,
                                  maxLines: 3,
                                  decoration: const InputDecoration(
                                    labelText: 'شرح وظایف و حدود اختیارات',
                                    border: OutlineInputBorder(),
                                  ),
                                ),
                                const SizedBox(height: 12),
                                if (!_isEdit && widget.allBusinesses.isNotEmpty)
                                  DropdownButtonFormField<int?>(
                                    value: _businessId,
                                    decoration: const InputDecoration(
                                      labelText: 'محدوده گروه کاری',
                                      border: OutlineInputBorder(),
                                    ),
                                    items: [
                                      const DropdownMenuItem<int?>(
                                        value: null,
                                        child: Text('سراسری (قابل اعمال برای همه کسب‌وکارها)'),
                                      ),
                                      ...widget.allBusinesses.map(
                                        (b) => DropdownMenuItem<int?>(
                                          value: (b['id'] as num).toInt(),
                                          child: Text('مختص: ${b['name']}'),
                                        ),
                                      ),
                                    ],
                                    onChanged: (v) => setState(() => _businessId = v),
                                  ),
                                const SizedBox(height: 12),
                                Wrap(
                                  spacing: 8,
                                  children: _palette.map((hex) {
                                    final c = parseHexColor(hex);
                                    return ChoiceChip(
                                      selected: _colorHex == hex,
                                      label: Container(width: 16, height: 16, color: c),
                                      onSelected: (_) => setState(() => _colorHex = hex),
                                    );
                                  }).toList(),
                                ),
                                const SizedBox(height: 12),
                                SwitchListTile(
                                  title: const Text('گروه کاری فعال باشد'),
                                  value: _isActive,
                                  onChanged: (v) => setState(() => _isActive = v),
                                ),
                              ],
                            ),
                          ),
                          SingleChildScrollView(
                            padding: const EdgeInsets.all(16),
                            child: BusinessPermissionsMatrixEditor(
                              categories: widget.businessCategories,
                              permissions: _businessPerms,
                              onChanged: (next) => setState(() => _businessPerms = next),
                            ),
                          ),
                          SingleChildScrollView(
                            padding: const EdgeInsets.all(16),
                            child: AppPermissionsMatrixEditor(
                              categories: widget.appCategories,
                              values: _appPerms,
                              allowSuperadminToggle: false,
                              onChanged: (k, v) => setState(() => _appPerms[k] = v),
                              onBulkChanged: (next) => setState(() => _appPerms = next),
                            ),
                          ),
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
}

class _WorkgroupMembersDialog extends StatefulWidget {
  final int workgroupId;
  final String workgroupName;
  final List<Map<String, dynamic>> allUsers;
  final List<Map<String, dynamic>> allBusinesses;
  final AdminAccessControlService service;

  const _WorkgroupMembersDialog({
    required this.workgroupId,
    required this.workgroupName,
    required this.allUsers,
    required this.allBusinesses,
    required this.service,
  });

  @override
  State<_WorkgroupMembersDialog> createState() => _WorkgroupMembersDialogState();
}

class _WorkgroupMembersDialogState extends State<_WorkgroupMembersDialog> {
  bool _loading = true;
  bool _changed = false;
  List<Map<String, dynamic>> _members = [];

  int? _selectedUserId;
  int? _selectedBusinessId;
  DateTime? _expiresAt;
  final _notesCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    if (widget.allUsers.isNotEmpty) {
      _selectedUserId = (widget.allUsers.first['id'] as num).toInt();
    }
    _load();
  }

  @override
  void dispose() {
    _notesCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final wg = await widget.service.getWorkgroup(widget.workgroupId);
      if (!mounted) return;
      setState(() {
        _members = (wg['members'] as List? ?? const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _loading = false;
      });
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _addMember() async {
    if (_selectedUserId == null) return;
    try {
      await widget.service.addWorkgroupMember(
        widget.workgroupId,
        userId: _selectedUserId!,
        businessId: _selectedBusinessId,
        expiresAt: _expiresAt?.toIso8601String(),
        notes: _notesCtrl.text.trim(),
      );
      _changed = true;
      _notesCtrl.clear();
      await _load();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ErrorExtractor.forContext(e, context))),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final size = MediaQuery.sizeOf(context);
    return Dialog(
      child: SizedBox(
        width: size.width > 820 ? 780 : size.width - 32,
        height: 620,
        child: Column(
          children: [
            AppBar(
              title: Text('اعضای گروه: ${widget.workgroupName}'),
              automaticallyImplyLeading: false,
              actions: [
                IconButton(
                  icon: const Icon(Icons.close),
                  onPressed: () => Navigator.of(context).pop(_changed),
                ),
              ],
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Card(
                elevation: 0,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Wrap(
                    spacing: 10,
                    runSpacing: 10,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      SizedBox(
                        width: 240,
                        child: DropdownButtonFormField<int>(
                          value: _selectedUserId,
                          decoration: const InputDecoration(
                            labelText: 'کاربر',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                          items: widget.allUsers
                              .map(
                                (u) => DropdownMenuItem<int>(
                                  value: (u['id'] as num).toInt(),
                                  child: Text(
                                    '${u['full_name'] ?? '-'} (${u['mobile'] ?? u['email'] ?? u['id']})',
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              )
                              .toList(),
                          onChanged: (v) => setState(() => _selectedUserId = v),
                        ),
                      ),
                      SizedBox(
                        width: 220,
                        child: DropdownButtonFormField<int?>(
                          value: _selectedBusinessId,
                          decoration: const InputDecoration(
                            labelText: 'محدوده',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                          items: [
                            const DropdownMenuItem<int?>(
                              value: null,
                              child: Text('سراسری / همه کسب‌وکارها'),
                            ),
                            ...widget.allBusinesses.map(
                              (b) => DropdownMenuItem<int?>(
                                value: (b['id'] as num).toInt(),
                                child: Text(b['name']?.toString() ?? ''),
                              ),
                            ),
                          ],
                          onChanged: (v) => setState(() => _selectedBusinessId = v),
                        ),
                      ),
                      OutlinedButton.icon(
                        icon: const Icon(Icons.event, size: 16),
                        label: Text(
                          _expiresAt == null
                              ? 'دائمی'
                              : date_formatters.DateFormatters.formatServerDate(
                                  _expiresAt!.toIso8601String(),
                                ),
                        ),
                        onPressed: () async {
                          final d = await showDatePicker(
                            context: context,
                            initialDate: DateTime.now().add(const Duration(days: 30)),
                            firstDate: DateTime.now(),
                            lastDate: DateTime.now().add(const Duration(days: 3650)),
                          );
                          if (d != null && mounted) setState(() => _expiresAt = d);
                        },
                      ),
                      FilledButton.icon(
                        onPressed: _addMember,
                        icon: const Icon(Icons.person_add),
                        label: const Text('افزودن'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _members.isEmpty
                      ? const Center(child: Text('هنوز هیچ کاربری عضو این گروه نیست.'))
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          itemCount: _members.length,
                          itemBuilder: (_, i) {
                            final m = _members[i];
                            final u = asStringMap(m['user']);
                            final active = m['is_active'] == true;
                            final mId = (m['id'] as num).toInt();
                            return Card(
                              child: ListTile(
                                leading: Icon(
                                  active ? Icons.check_circle : Icons.pause_circle,
                                  color: active
                                      ? SemanticColorResolver.positive(context)
                                      : SemanticColorResolver.warning(context),
                                ),
                                title: Text('${u['full_name'] ?? 'کاربر'} (${u['mobile'] ?? u['email'] ?? '-'})'),
                                subtitle: Text(
                                  '${m['business_name'] ?? ''} ${m['expires_at'] != null ? '• انقضا: ${date_formatters.DateFormatters.formatServerDate(m['expires_at'])}' : '• دائمی'}',
                                ),
                                trailing: Row(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    IconButton(
                                      tooltip: active ? 'تعلیق عضویت' : 'فعالسازی مجدد',
                                      icon: Icon(active ? Icons.pause : Icons.play_arrow),
                                      onPressed: () async {
                                        await widget.service.updateWorkgroupMember(
                                          mId,
                                          isActive: !active,
                                        );
                                        _changed = true;
                                        _load();
                                      },
                                    ),
                                    IconButton(
                                      tooltip: 'حذف عضویت',
                                      icon: Icon(
                                        Icons.delete_outline,
                                        color: SemanticColorResolver.negative(context),
                                      ),
                                      onPressed: () async {
                                        await widget.service.removeWorkgroupMember(mId);
                                        _changed = true;
                                        _load();
                                      },
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
