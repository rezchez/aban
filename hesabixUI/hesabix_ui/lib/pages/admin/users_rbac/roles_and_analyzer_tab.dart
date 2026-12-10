import 'package:flutter/material.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/services/admin_access_control_service.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';
import 'package:hesabix_ui/utils/error_extractor.dart';

import 'permission_matrix_widget.dart';

/// تب نقش‌های شغلی استاندارد حسابداری و آنالیزور دسترسی‌های مؤثر کاربر.
class RolesAndAnalyzerTab extends StatefulWidget {
  const RolesAndAnalyzerTab({super.key});

  @override
  State<RolesAndAnalyzerTab> createState() => _RolesAndAnalyzerTabState();
}

class _RolesAndAnalyzerTabState extends State<RolesAndAnalyzerTab> {
  final _service = AdminAccessControlService(ApiClient());

  bool _loading = true;
  bool _analyzing = false;
  String? _error;

  List<Map<String, dynamic>> _roles = [];
  List<Map<String, dynamic>> _users = [];
  List<Map<String, dynamic>> _businesses = [];

  int? _selectedUserId;
  int? _selectedBusinessId;
  Map<String, dynamic>? _appAnalysis;
  Map<String, dynamic>? _bizAnalysis;

  @override
  void initState() {
    super.initState();
    _loadInitial();
  }

  Future<void> _loadInitial() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        _service.listRoles(),
        _service.listUsersQuick(),
        _service.listBusinessesQuick(),
      ]);
      if (!mounted) return;
      setState(() {
        _roles = results[0];
        _users = results[1];
        _businesses = results[2];
        if (_users.isNotEmpty) {
          _selectedUserId = (_users.first['id'] as num).toInt();
        }
        if (_businesses.isNotEmpty) {
          _selectedBusinessId = (_businesses.first['id'] as num).toInt();
        }
        _loading = false;
      });
      if (_selectedUserId != null) {
        await _runAnalyzer();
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

  Future<void> _runAnalyzer() async {
    if (_selectedUserId == null) return;
    setState(() => _analyzing = true);
    try {
      final appRes = await _service.getUserEffectiveAppPermissions(_selectedUserId!);
      Map<String, dynamic>? bizRes;
      if (_selectedBusinessId != null) {
        bizRes = await _service.getUserBusinessEffectivePermissions(
          _selectedUserId!,
          _selectedBusinessId!,
        );
      }
      if (!mounted) return;
      setState(() {
        _appAnalysis = appRes;
        _bizAnalysis = bizRes;
        _analyzing = false;
      });
    } catch (e) {
      if (mounted) {
        setState(() => _analyzing = false);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(ErrorExtractor.forContext(e, context))),
        );
      }
    }
  }

  Future<void> _createOrEditRole({Map<String, dynamic>? role}) async {
    final isEdit = role != null;
    final keyCtrl = TextEditingController(text: role?['key']?.toString() ?? '');
    final titleCtrl = TextEditingController(text: role?['title']?.toString() ?? '');
    final descCtrl = TextEditingController(text: role?['description']?.toString() ?? '');
    final iconCtrl = TextEditingController(text: role?['icon']?.toString() ?? '💼');

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(isEdit ? 'ویرایش نقش شغلی' : 'ایجاد نقش شغلی جدید'),
        content: SizedBox(
          width: 460,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(
                controller: keyCtrl,
                enabled: !isEdit,
                decoration: const InputDecoration(
                  labelText: 'کلید یکتای انگلیسی (مثلاً branch_manager)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: titleCtrl,
                decoration: const InputDecoration(
                  labelText: 'عنوان فارسی نقش',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: iconCtrl,
                decoration: const InputDecoration(
                  labelText: 'آیکون',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: descCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'توضیحات و حدود اختیارات',
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ذخیره')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      if (isEdit) {
        await _service.updateRole((role['id'] as num).toInt(), {
          'title': titleCtrl.text.trim(),
          'description': descCtrl.text.trim(),
          'icon': iconCtrl.text.trim(),
        });
      } else {
        await _service.createRole({
          'key': keyCtrl.text.trim(),
          'title': titleCtrl.text.trim(),
          'description': descCtrl.text.trim(),
          'icon': iconCtrl.text.trim(),
          'permissions': {'join': true},
        });
      }
      _loadInitial();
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
    final theme = Theme.of(context);
    if (_loading) return const Center(child: CircularProgressIndicator());
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
            const SizedBox(height: 12),
            FilledButton(onPressed: _loadInitial, child: const Text('تلاش مجدد')),
          ],
        ),
      );
    }

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Card(
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(14),
              side: BorderSide(color: theme.colorScheme.outlineVariant),
            ),
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      const Icon(Icons.troubleshoot_outlined),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'آنالیزور لحظه‌ای دسترسی مؤثر کاربر (Effective Permissions)',
                          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 12,
                    runSpacing: 12,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      SizedBox(
                        width: 280,
                        child: DropdownButtonFormField<int>(
                          value: _selectedUserId,
                          decoration: const InputDecoration(
                            labelText: 'کاربر',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                          items: _users
                              .map(
                                (u) => DropdownMenuItem<int>(
                                  value: (u['id'] as num).toInt(),
                                  child: Text('${u['full_name'] ?? '-'} (#${u['id']})'),
                                ),
                              )
                              .toList(),
                          onChanged: (v) {
                            setState(() => _selectedUserId = v);
                            _runAnalyzer();
                          },
                        ),
                      ),
                      SizedBox(
                        width: 280,
                        child: DropdownButtonFormField<int?>(
                          value: _selectedBusinessId,
                          decoration: const InputDecoration(
                            labelText: 'کسب‌وکار (اختیاری)',
                            isDense: true,
                            border: OutlineInputBorder(),
                          ),
                          items: [
                            const DropdownMenuItem<int?>(
                              value: null,
                              child: Text('فقط سطح سیستم / اپلیکیشن'),
                            ),
                            ..._businesses.map(
                              (b) => DropdownMenuItem<int?>(
                                value: (b['id'] as num).toInt(),
                                child: Text('${b['name']} (#${b['id']})'),
                              ),
                            ),
                          ],
                          onChanged: (v) {
                            setState(() => _selectedBusinessId = v);
                            _runAnalyzer();
                          },
                        ),
                      ),
                      FilledButton.icon(
                        onPressed: _analyzing ? null : _runAnalyzer,
                        icon: const Icon(Icons.analytics_outlined),
                        label: const Text('تحلیل دسترسی'),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  if (_analyzing)
                    const LinearProgressIndicator()
                  else if (_appAnalysis != null)
                    _buildAnalysisSummary(theme),
                ],
              ),
            ),
          ),
          const SizedBox(height: 20),
          Row(
            children: [
              Expanded(
                child: Text(
                  'نقش‌های شغلی استاندارد حسابداری و سازمان (${_roles.length})',
                  style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                ),
              ),
              OutlinedButton.icon(
                onPressed: () async {
                  await _service.resetDefaultRoles();
                  _loadInitial();
                },
                icon: const Icon(Icons.restore),
                label: const Text('بازنشانی الگوهای استاندارد'),
              ),
              const SizedBox(width: 8),
              FilledButton.icon(
                onPressed: () => _createOrEditRole(),
                icon: const Icon(Icons.add),
                label: const Text('نقش شغلی جدید'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            children: _roles.map((r) {
              final color = parseHexColor(r['color']?.toString());
              final isSys = r['is_system'] == true;
              return SizedBox(
                width: 340,
                child: Card(
                  elevation: 0,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                    side: BorderSide(color: color.withValues(alpha: 0.4)),
                  ),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Text(r['icon']?.toString() ?? '💼', style: const TextStyle(fontSize: 20)),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                r['title']?.toString() ?? '',
                                style: const TextStyle(fontWeight: FontWeight.bold),
                              ),
                            ),
                            if (isSys)
                              const Chip(
                                label: Text('استاندارد', style: TextStyle(fontSize: 10)),
                                visualDensity: VisualDensity.compact,
                              ),
                          ],
                        ),
                        const SizedBox(height: 6),
                        Text(
                          r['description']?.toString() ?? '',
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall,
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.end,
                          children: [
                            TextButton.icon(
                              onPressed: () => _createOrEditRole(role: r),
                              icon: const Icon(Icons.edit_outlined, size: 16),
                              label: const Text('ویرایش'),
                            ),
                            if (!isSys)
                              IconButton(
                                icon: Icon(
                                  Icons.delete_outline,
                                  size: 18,
                                  color: SemanticColorResolver.negative(context),
                                ),
                                onPressed: () async {
                                  await _service.deleteRole((r['id'] as num).toInt());
                                  _loadInitial();
                                },
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
        ],
      ),
    );
  }

  Widget _buildAnalysisSummary(ThemeData theme) {
    final isSuper = _appAnalysis?['is_superadmin'] == true;
    final appSources = asStringMap(_appAnalysis?['permission_sources']);
    final bizSources = asStringMap(_bizAnalysis?['permission_sources']);
    final isOwner = _bizAnalysis?['is_owner'] == true;
    final activeWgs = (_bizAnalysis?['active_workgroups'] as List? ??
        _appAnalysis?['global_workgroups'] as List? ??
        const []);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            Chip(
              avatar: Icon(
                isSuper ? Icons.workspace_premium : Icons.person,
                size: 16,
              ),
              label: Text(isSuper ? 'مدیر کل / سوپرادمین (دسترسی کامل)' : 'کاربر غیر سوپرادمین'),
            ),
            if (isOwner)
              const Chip(
                avatar: Icon(Icons.verified, size: 16),
                label: Text('مالک کسب‌وکار انتخاب‌شده'),
              ),
            Chip(
              avatar: const Icon(Icons.groups, size: 16),
              label: Text('${activeWgs.length} گروه کاری فعال'),
            ),
          ],
        ),
        if (appSources.isNotEmpty) ...[
          const SizedBox(height: 10),
          const Text('منابع دسترسی‌های سیستمی:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: appSources.entries.map((e) {
              final src = (e.value is List) ? (e.value as List).join('، ') : e.value.toString();
              return Chip(
                label: Text('${e.key} ← $src', style: const TextStyle(fontSize: 11)),
                visualDensity: VisualDensity.compact,
              );
            }).toList(),
          ),
        ],
        if (bizSources.isNotEmpty) ...[
          const SizedBox(height: 10),
          const Text('نمونه دسترسی‌های تجمیع‌شده کسب‌وکار:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
          const SizedBox(height: 6),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: bizSources.entries.take(24).expand((sec) {
              final actions = asStringMap(sec.value);
              return actions.entries.map((a) {
                final src = (a.value is List) ? (a.value as List).join('، ') : a.value.toString();
                return Chip(
                  label: Text('${sec.key}.${a.key} ← $src', style: const TextStyle(fontSize: 11)),
                  visualDensity: VisualDensity.compact,
                );
              });
            }).toList(),
          ),
        ],
      ],
    );
  }
}
