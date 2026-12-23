import 'package:flutter/material.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/services/admin_access_control_service.dart';
import 'package:hesabix_ui/utils/date_formatters.dart' as date_formatters;
import 'package:hesabix_ui/utils/error_extractor.dart';

/// تب لاگ ممیزی امنیت، تغییرات کاربران، رمز عبور و دسترسی‌ها.
class AccessAuditLogTab extends StatefulWidget {
  const AccessAuditLogTab({super.key});

  @override
  State<AccessAuditLogTab> createState() => _AccessAuditLogTabState();
}

class _AccessAuditLogTabState extends State<AccessAuditLogTab> {
  final _service = AdminAccessControlService(ApiClient());
  bool _loading = true;
  String? _error;
  String _categoryFilter = 'admin';
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final res = await _service.listAuditLogs(
        category: _categoryFilter.isEmpty ? null : _categoryFilter,
        limit: 80,
      );
      final raw = res['items'] as List? ?? const [];
      if (!mounted) return;
      setState(() {
        _items = raw.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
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

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
          child: Row(
            children: [
              SizedBox(
                width: 240,
                child: DropdownButtonFormField<String>(
                  value: _categoryFilter,
                  decoration: const InputDecoration(
                    labelText: 'دسته‌بندی رویداد',
                    isDense: true,
                    border: OutlineInputBorder(),
                  ),
                  items: const [
                    DropdownMenuItem(value: 'admin', child: Text('عملیات مدیریت و دسترسی‌ها')),
                    DropdownMenuItem(value: 'authentication', child: Text('ورود و احراز هویت')),
                    DropdownMenuItem(value: '', child: Text('همه دسته‌بندی‌ها')),
                  ],
                  onChanged: (v) {
                    setState(() => _categoryFilter = v ?? '');
                    _load();
                  },
                ),
              ),
              const SizedBox(width: 12),
              OutlinedButton.icon(
                onPressed: _load,
                icon: const Icon(Icons.refresh),
                label: const Text('به‌روزرسانی'),
              ),
            ],
          ),
        ),
        Expanded(
          child: _loading
              ? const Center(child: CircularProgressIndicator())
              : _error != null
                  ? Center(
                      child: Text(
                        _error!,
                        style: TextStyle(color: theme.colorScheme.error),
                      ),
                    )
                  : _items.isEmpty
                      ? const Center(child: Text('رویدادی یافت نشد.'))
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _items.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 6),
                          itemBuilder: (_, i) {
                            final item = _items[i];
                            return Card(
                              elevation: 0,
                              child: ListTile(
                                leading: const Icon(Icons.history_edu_outlined),
                                title: Text(
                                  '${item['action'] ?? '-'} • ${item['description'] ?? ''}',
                                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                ),
                                subtitle: Text(
                                  'کاربر مجری #${item['user_id'] ?? '-'} • نوع موجودیت: ${item['entity_type'] ?? '-'} #${item['entity_id'] ?? '-'}',
                                  style: theme.textTheme.bodySmall,
                                ),
                                trailing: Text(
                                  date_formatters.DateFormatters.formatServerDateTime(
                                    item['created_at'],
                                  ),
                                  style: theme.textTheme.bodySmall,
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
