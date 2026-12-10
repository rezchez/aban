import 'package:flutter/material.dart';

/// ابزار مشترک برای تبدیل امن Map به Map<String, dynamic>.
Map<String, dynamic> asStringMap(dynamic raw) {
  if (raw is Map) {
    return Map<String, dynamic>.from(raw);
  }
  return {};
}

/// ابزار رنگی ایمن از کد Hex مثل `#0F4C81`.
Color parseHexColor(String? hex, {Color fallback = const Color(0xFF0F4C81)}) {
  if (hex == null || hex.trim().isEmpty) return fallback;
  var clean = hex.trim().replaceFirst('#', '');
  if (clean.length == 6) clean = 'FF$clean';
  final parsed = int.tryParse(clean, radix: 16);
  if (parsed == null) return fallback;
  return Color(parsed);
}

/// نوار انتخاب سریع الگوهای شغلی استاندارد (Role Presets).
class RolePresetsStrip extends StatelessWidget {
  final List<Map<String, dynamic>> presets;
  final void Function(Map<String, dynamic> preset) onApplyPreset;

  const RolePresetsStrip({
    super.key,
    required this.presets,
    required this.onApplyPreset,
  });

  @override
  Widget build(BuildContext context) {
    if (presets.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'الگوهای استاندارد بر اساس شغل (اعمال با یک کلیک)',
          style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: presets.map((preset) {
            final color = parseHexColor(preset['color']?.toString());
            final iconText = preset['icon']?.toString() ?? '💼';
            final title = preset['title']?.toString() ?? '';
            final desc = preset['description']?.toString() ?? '';
            return Tooltip(
              message: desc,
              child: ActionChip(
                avatar: Text(iconText, style: const TextStyle(fontSize: 14)),
                label: Text(title, style: const TextStyle(fontSize: 12)),
                side: BorderSide(color: color.withValues(alpha: 0.45)),
                backgroundColor: color.withValues(alpha: 0.08),
                onPressed: () => onApplyPreset(preset),
              ),
            );
          }).toList(),
        ),
      ],
    );
  }
}

/// ویرایشگر دسته‌بندی‌شده ریزدسترسی‌های سطح اپلیکیشن (Flat/Dot Keys).
class AppPermissionsMatrixEditor extends StatefulWidget {
  final List<Map<String, dynamic>> categories;
  final Map<String, bool> values;
  final bool readOnly;
  final bool allowSuperadminToggle;
  final void Function(String key, bool value) onChanged;
  final void Function(Map<String, bool> nextValues)? onBulkChanged;

  const AppPermissionsMatrixEditor({
    super.key,
    required this.categories,
    required this.values,
    required this.onChanged,
    this.onBulkChanged,
    this.readOnly = false,
    this.allowSuperadminToggle = true,
  });

  @override
  State<AppPermissionsMatrixEditor> createState() =>
      _AppPermissionsMatrixEditorState();
}

class _AppPermissionsMatrixEditorState extends State<AppPermissionsMatrixEditor> {
  String _search = '';

  bool _matchesSearch(Map<String, dynamic> cat, Map<String, dynamic> act) {
    final q = _search.trim().toLowerCase();
    if (q.isEmpty) return true;
    final hay = '${cat['category_title'] ?? ''} ${act['title'] ?? ''} ${act['key'] ?? ''}'
        .toLowerCase();
    return hay.contains(q);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isRootSuperadmin = widget.values['superadmin'] == true ||
        widget.values['general_manager'] == true;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search),
            hintText: 'جستجوی ریزدسترسی سیستمی (مثلاً رمز، بکاپ، فایروال، گروه کاری...)',
            isDense: true,
            border: OutlineInputBorder(),
          ),
          onChanged: (v) => setState(() => _search = v),
        ),
        const SizedBox(height: 12),
        if (isRootSuperadmin)
          Container(
            margin: const EdgeInsets.only(bottom: 12),
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.deepPurple.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: Colors.deepPurple.withValues(alpha: 0.4)),
            ),
            child: const Row(
              children: [
                Icon(Icons.workspace_premium, color: Colors.deepPurple),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'نقش مدیر کل (سوپرادمین) فعال است: این کاربر به تمام بخش‌های سیستم، کاربران و کسب‌وکارها دسترسی کامل دارد.',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                ),
              ],
            ),
          ),
        ...widget.categories.map((cat) {
          final actions = (cat['actions'] as List? ?? const [])
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .where((a) => _matchesSearch(cat, a))
              .toList();
          if (actions.isEmpty) return const SizedBox.shrink();

          final catKey = cat['category_key']?.toString() ?? '';
          final isRootCat = catKey == 'superadmin_root';
          final enabledCount =
              actions.where((a) => widget.values[a['key']?.toString()] == true).length;

          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(
                color: isRootCat
                    ? Colors.deepPurple.withValues(alpha: 0.4)
                    : theme.colorScheme.outlineVariant,
              ),
            ),
            child: ExpansionTile(
              initiallyExpanded: isRootCat || enabledCount > 0 || _search.isNotEmpty,
              leading: Text(
                cat['icon']?.toString() ?? '🔐',
                style: const TextStyle(fontSize: 20),
              ),
              title: Row(
                children: [
                  Expanded(
                    child: Text(
                      cat['category_title']?.toString() ?? catKey,
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ),
                  Chip(
                    label: Text(
                      '$enabledCount / ${actions.length}',
                      style: const TextStyle(fontSize: 11),
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
              subtitle: cat['description'] != null
                  ? Text(
                      cat['description'].toString(),
                      style: theme.textTheme.bodySmall,
                    )
                  : null,
              children: [
                if (!isRootCat && widget.onBulkChanged != null && !widget.readOnly)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () {
                            final next = Map<String, bool>.from(widget.values);
                            for (final a in actions) {
                              final k = a['key']?.toString();
                              if (k != null) next[k] = true;
                            }
                            widget.onBulkChanged!(next);
                          },
                          child: const Text('انتخاب همه دسته'),
                        ),
                        TextButton(
                          onPressed: () {
                            final next = Map<String, bool>.from(widget.values);
                            for (final a in actions) {
                              final k = a['key']?.toString();
                              if (k != null) next[k] = false;
                            }
                            widget.onBulkChanged!(next);
                          },
                          child: const Text('لغو همه دسته'),
                        ),
                      ],
                    ),
                  ),
                ...actions.map((act) {
                  final key = act['key']?.toString() ?? '';
                  final isCritical = act['critical'] == true;
                  final isSuperKey = key == 'superadmin';
                  final disabled = widget.readOnly ||
                      (isSuperKey && !widget.allowSuperadminToggle) ||
                      (!isSuperKey && isRootSuperadmin);
                  final val = isSuperKey
                      ? isRootSuperadmin
                      : (isRootSuperadmin || widget.values[key] == true);

                  return SwitchListTile(
                    dense: true,
                    title: Row(
                      children: [
                        Flexible(
                          child: Text(
                            act['title']?.toString() ?? key,
                            style: TextStyle(
                              fontWeight: isCritical ? FontWeight.w700 : FontWeight.w500,
                              fontSize: 13,
                            ),
                          ),
                        ),
                        if (isCritical) ...[
                          const SizedBox(width: 6),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.red.withValues(alpha: 0.12),
                              borderRadius: BorderRadius.circular(6),
                            ),
                            child: const Text(
                              'حساس',
                              style: TextStyle(fontSize: 10, color: Colors.red),
                            ),
                          ),
                        ],
                      ],
                    ),
                    subtitle: Text(
                      key,
                      style: theme.textTheme.bodySmall?.copyWith(
                        fontSize: 11,
                        color: theme.colorScheme.outline,
                      ),
                    ),
                    value: val,
                    onChanged: disabled ? null : (v) => widget.onChanged(key, v),
                  );
                }),
              ],
            ),
          );
        }),
      ],
    );
  }
}

/// ویرایشگر دسته‌بندی‌شده ماتریس ریزدسترسی‌های کسب‌وکار / گروه کاری.
/// در حالت `supportDenyOverrides == true` کاربر 3 حالت دارد:
/// - مجاز (`true`)
/// - ارث‌بری از گروه (`null`)
/// - مسدودسازی صریح (`_denied[sec][act] == true`)
class BusinessPermissionsMatrixEditor extends StatefulWidget {
  final List<Map<String, dynamic>> categories;
  final Map<String, dynamic> permissions;
  final Map<String, dynamic>? effectiveSources;
  final bool supportDenyOverrides;
  final bool readOnly;
  final void Function(Map<String, dynamic> nextPermissions) onChanged;

  const BusinessPermissionsMatrixEditor({
    super.key,
    required this.categories,
    required this.permissions,
    required this.onChanged,
    this.effectiveSources,
    this.supportDenyOverrides = false,
    this.readOnly = false,
  });

  @override
  State<BusinessPermissionsMatrixEditor> createState() =>
      _BusinessPermissionsMatrixEditorState();
}

class _BusinessPermissionsMatrixEditorState
    extends State<BusinessPermissionsMatrixEditor> {
  String _search = '';

  bool _isAllowed(String catKey, String actKey) {
    final sec = asStringMap(widget.permissions[catKey]);
    return sec[actKey] == true;
  }

  bool _isDenied(String catKey, String actKey) {
    final denied = asStringMap(widget.permissions['_denied']);
    final sec = asStringMap(denied[catKey]);
    return sec[actKey] == true;
  }

  void _setTwoState(String catKey, String actKey, bool val) {
    final next = Map<String, dynamic>.from(widget.permissions);
    final sec = asStringMap(next[catKey]);
    sec[actKey] = val;
    next[catKey] = sec;
    widget.onChanged(next);
  }

  void _setThreeState(String catKey, String actKey, String mode) {
    final next = Map<String, dynamic>.from(widget.permissions);
    final sec = asStringMap(next[catKey]);
    final deniedRoot = asStringMap(next['_denied']);
    final deniedSec = asStringMap(deniedRoot[catKey]);

    if (mode == 'allow') {
      sec[actKey] = true;
      deniedSec.remove(actKey);
    } else if (mode == 'deny') {
      sec.remove(actKey);
      deniedSec[actKey] = true;
    } else {
      // inherit
      sec.remove(actKey);
      deniedSec.remove(actKey);
    }
    next[catKey] = sec;
    if (deniedSec.isEmpty) {
      deniedRoot.remove(catKey);
    } else {
      deniedRoot[catKey] = deniedSec;
    }
    if (deniedRoot.isEmpty) {
      next.remove('_denied');
    } else {
      next['_denied'] = deniedRoot;
    }
    widget.onChanged(next);
  }

  void _bulkCategory(String catKey, List<Map<String, dynamic>> actions, bool enable) {
    final next = Map<String, dynamic>.from(widget.permissions);
    final sec = asStringMap(next[catKey]);
    final deniedRoot = asStringMap(next['_denied']);
    final deniedSec = asStringMap(deniedRoot[catKey]);
    for (final a in actions) {
      final k = a['key']?.toString();
      if (k == null) continue;
      if (widget.supportDenyOverrides) {
        if (enable) {
          sec[k] = true;
          deniedSec.remove(k);
        } else {
          sec.remove(k);
          deniedSec.remove(k);
        }
      } else {
        sec[k] = enable;
      }
    }
    next[catKey] = sec;
    if (deniedSec.isEmpty) deniedRoot.remove(catKey);
    if (deniedRoot.isEmpty) {
      next.remove('_denied');
    } else {
      next['_denied'] = deniedRoot;
    }
    widget.onChanged(next);
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final q = _search.trim().toLowerCase();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          decoration: const InputDecoration(
            prefixIcon: Icon(Icons.search),
            hintText: 'جستجوی بخش یا ریزدسترسی (مثلاً صدور فاکتور، حذف سند، چک، حقوق، انبار...)',
            isDense: true,
            border: OutlineInputBorder(),
          ),
          onChanged: (v) => setState(() => _search = v),
        ),
        const SizedBox(height: 10),
        ...widget.categories.map((cat) {
          final catKey = cat['category_key']?.toString() ?? '';
          final allActions = (cat['actions'] as List? ?? const [])
              .whereType<Map>()
              .map((e) => Map<String, dynamic>.from(e))
              .toList();
          final actions = q.isEmpty
              ? allActions
              : allActions.where((a) {
                  final hay =
                      '${cat['category_title'] ?? ''} ${a['title'] ?? ''} ${a['key'] ?? ''}'
                          .toLowerCase();
                  return hay.contains(q);
                }).toList();
          if (actions.isEmpty) return const SizedBox.shrink();

          final allowedCount = actions.where((a) => _isAllowed(catKey, a['key'].toString())).length;
          final deniedCount = actions.where((a) => _isDenied(catKey, a['key'].toString())).length;

          return Card(
            margin: const EdgeInsets.only(bottom: 10),
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(12),
              side: BorderSide(color: theme.colorScheme.outlineVariant),
            ),
            child: ExpansionTile(
              initiallyExpanded: q.isNotEmpty || allowedCount > 0 || deniedCount > 0,
              leading: Text(
                cat['icon']?.toString() ?? '📂',
                style: const TextStyle(fontSize: 20),
              ),
              title: Row(
                children: [
                  Expanded(
                    child: Text(
                      cat['category_title']?.toString() ?? catKey,
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                    ),
                  ),
                  Chip(
                    label: Text(
                      deniedCount > 0
                          ? '$allowedCount مجاز • $deniedCount منع'
                          : '$allowedCount / ${actions.length}',
                      style: const TextStyle(fontSize: 11),
                    ),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
              subtitle: cat['description'] != null
                  ? Text(cat['description'].toString(), style: theme.textTheme.bodySmall)
                  : null,
              children: [
                if (!widget.readOnly)
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        TextButton(
                          onPressed: () => _bulkCategory(catKey, actions, true),
                          child: const Text('فعال‌سازی همه'),
                        ),
                        TextButton(
                          onPressed: () => _bulkCategory(catKey, actions, false),
                          child: Text(widget.supportDenyOverrides ? 'بازگشت به ارث‌بری' : 'لغو همه'),
                        ),
                      ],
                    ),
                  ),
                ...actions.map((act) {
                  final actKey = act['key']?.toString() ?? '';
                  final title = act['title']?.toString() ?? actKey;
                  final srcSec = asStringMap(widget.effectiveSources?[catKey]);
                  final srcList = (srcSec[actKey] as List?)?.map((e) => e.toString()).toList() ?? const [];

                  if (!widget.supportDenyOverrides) {
                    return CheckboxListTile(
                      dense: true,
                      value: _isAllowed(catKey, actKey),
                      title: Text(title, style: const TextStyle(fontSize: 13)),
                      subtitle: Text(
                        '$catKey.$actKey',
                        style: theme.textTheme.bodySmall?.copyWith(fontSize: 11),
                      ),
                      onChanged: widget.readOnly
                          ? null
                          : (v) => _setTwoState(catKey, actKey, v == true),
                    );
                  }

                  final mode = _isDenied(catKey, actKey)
                      ? 'deny'
                      : (_isAllowed(catKey, actKey) ? 'allow' : 'inherit');

                  return ListTile(
                    dense: true,
                    title: Text(title, style: const TextStyle(fontSize: 13)),
                    subtitle: Text(
                      srcList.isNotEmpty
                          ? '$catKey.$actKey • منبع فعلی: ${srcList.join('، ')}'
                          : '$catKey.$actKey',
                      style: theme.textTheme.bodySmall?.copyWith(fontSize: 11),
                    ),
                    trailing: SegmentedButton<String>(
                      segments: const [
                        ButtonSegment(value: 'allow', label: Text('مجاز', style: TextStyle(fontSize: 11))),
                        ButtonSegment(value: 'inherit', label: Text('گروه', style: TextStyle(fontSize: 11))),
                        ButtonSegment(value: 'deny', label: Text('منع', style: TextStyle(fontSize: 11))),
                      ],
                      selected: {mode},
                      onSelectionChanged: widget.readOnly
                          ? null
                          : (s) => _setThreeState(catKey, actKey, s.first),
                    ),
                  );
                }),
              ],
            ),
          );
        }),
      ],
    );
  }
}
