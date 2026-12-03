import 'package:flutter/material.dart';
import 'package:hesabix_ui/utils/responsive_helper.dart';

class SearchableTafsilSelectWidget extends StatelessWidget {
  final String label;
  final String hintText;
  final String allLabel;
  final List<int> selectedIds;
  final int? selectedId;
  final String? initialName;
  final List<Map<String, dynamic>> items;
  final ValueChanged<List<int>> onChanged;
  final IconData? prefixIcon;

  const SearchableTafsilSelectWidget({
    super.key,
    required this.label,
    required this.hintText,
    required this.allLabel,
    this.selectedIds = const [],
    this.selectedId,
    this.initialName,
    required this.items,
    required this.onChanged,
    this.prefixIcon,
  });

  List<int> get _effectiveSelectedIds {
    if (selectedIds.isNotEmpty) return selectedIds;
    if (selectedId != null) return [selectedId!];
    return const [];
  }

  static String normalize(String s) {
    var res = s.trim().toLowerCase();
    const fa = '۰۱۲۳۴۵۶۷۸۹';
    const ar = '٠١٢٣٤٥٦٧٨٩';
    for (var i = 0; i < 10; i++) {
      res = res.replaceAll(fa[i], i.toString()).replaceAll(ar[i], i.toString());
    }
    return res.replaceAll('ي', 'ی').replaceAll('ك', 'ک');
  }

  String _getSelectedDisplay() {
    final effective = _effectiveSelectedIds;
    if (effective.isEmpty) return '';

    if (effective.length == 1) {
      final targetId = effective.first;
      final found = items.where((e) => e['id'] == targetId).toList();
      if (found.isNotEmpty) {
        final code = (found.first['code'] ?? '').toString();
        final name = (found.first['name'] ?? '').toString();
        return code.isNotEmpty ? '$code - $name' : name;
      }
      if (initialName != null && initialName!.isNotEmpty) {
        return initialName!;
      }
      return 'شناسه $targetId';
    }

    // Multiple items selected
    final names = <String>[];
    for (final id in effective) {
      final found = items.where((e) => e['id'] == id).toList();
      if (found.isNotEmpty) {
        final name = (found.first['name'] ?? '').toString();
        names.add(name);
      }
    }

    if (names.length <= 2 && names.isNotEmpty) {
      return names.join('، ');
    }
    return '${effective.length} مورد انتخاب شده';
  }

  void _openSearchDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => _TafsilSearchDialog(
        label: label,
        allLabel: allLabel,
        selectedIds: _effectiveSelectedIds,
        items: items,
        onSelected: (ids) {
          onChanged(ids);
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isSelected = _effectiveSelectedIds.isNotEmpty;
    final displayText = _getSelectedDisplay();

    return InkWell(
      onTap: () => _openSearchDialog(context),
      borderRadius: BorderRadius.circular(4),
      child: InputDecorator(
        decoration: InputDecoration(
          labelText: isSelected ? label : null,
          hintText: isSelected ? null : (hintText.isNotEmpty ? hintText : label),
          border: const OutlineInputBorder(),
          contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          isDense: true,
          prefixIcon: prefixIcon != null ? Icon(prefixIcon, size: 20) : null,
          suffixIcon: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (isSelected)
                IconButton(
                  icon: const Icon(Icons.close, size: 18),
                  tooltip: 'پاک کردن فیلتر',
                  onPressed: () => onChanged(const []),
                ),
              const Icon(Icons.arrow_drop_down, size: 24),
              const SizedBox(width: 4),
            ],
          ),
        ),
        child: Text(
          isSelected ? displayText : allLabel,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 13,
            fontWeight: isSelected ? FontWeight.w600 : FontWeight.normal,
            color: isSelected ? cs.onSurface : cs.onSurfaceVariant,
          ),
        ),
      ),
    );
  }
}

class _TafsilSearchDialog extends StatefulWidget {
  final String label;
  final String allLabel;
  final List<int> selectedIds;
  final List<Map<String, dynamic>> items;
  final ValueChanged<List<int>> onSelected;

  const _TafsilSearchDialog({
    required this.label,
    required this.allLabel,
    required this.selectedIds,
    required this.items,
    required this.onSelected,
  });

  @override
  State<_TafsilSearchDialog> createState() => _TafsilSearchDialogState();
}

class _TafsilSearchDialogState extends State<_TafsilSearchDialog> {
  final TextEditingController _ctrl = TextEditingController();
  late Set<int> _selected;
  String _query = '';

  @override
  void initState() {
    super.initState();
    _selected = Set<int>.from(widget.selectedIds);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isMobile = ResponsiveHelper.isMobile(context);
    final normQuery = SearchableTafsilSelectWidget.normalize(_query);

    final filtered = widget.items.where((it) {
      if (normQuery.isEmpty) return true;
      final code = SearchableTafsilSelectWidget.normalize((it['code'] ?? '').toString());
      final name = SearchableTafsilSelectWidget.normalize((it['name'] ?? '').toString());
      return code.contains(normQuery) || name.contains(normQuery);
    }).toList();

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 520,
          maxHeight: isMobile ? 560 : 620,
        ),
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Row(
                children: [
                  Expanded(
                    child: Text(
                      'انتخاب ${widget.label}',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              // Search input
              TextField(
                controller: _ctrl,
                autofocus: true,
                decoration: InputDecoration(
                  hintText: 'جست‌وجوی کد یا نام تفضیلی...',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: _query.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear, size: 18),
                          onPressed: () {
                            _ctrl.clear();
                            setState(() => _query = '');
                          },
                        )
                      : null,
                  border: const OutlineInputBorder(),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  isDense: true,
                ),
                onChanged: (val) => setState(() => _query = val),
              ),
              const SizedBox(height: 8),

              // Quick action buttons bar
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: _selected.isNotEmpty ? cs.primaryContainer : cs.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _selected.isEmpty ? 'همه موارد (بدون فیلتر)' : '${_selected.length} مورد انتخاب شده',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: _selected.isNotEmpty ? cs.onPrimaryContainer : cs.onSurfaceVariant,
                      ),
                    ),
                  ),
                  const Spacer(),
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                    ),
                    icon: const Icon(Icons.select_all, size: 16),
                    label: const Text('انتخاب همه', style: TextStyle(fontSize: 12)),
                    onPressed: () {
                      setState(() {
                        for (final it in filtered) {
                          final id = it['id'] as int?;
                          if (id != null) _selected.add(id);
                        }
                      });
                    },
                  ),
                  const SizedBox(width: 4),
                  TextButton.icon(
                    style: TextButton.styleFrom(
                      visualDensity: VisualDensity.compact,
                      padding: const EdgeInsets.symmetric(horizontal: 8),
                    ),
                    icon: const Icon(Icons.deselect, size: 16),
                    label: const Text('پاک کردن', style: TextStyle(fontSize: 12)),
                    onPressed: () {
                      setState(() {
                        _selected.clear();
                      });
                    },
                  ),
                ],
              ),
              const Divider(height: 12),

              // Option "All" (no filter)
              ListTile(
                dense: true,
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                tileColor: _selected.isEmpty ? cs.primaryContainer.withValues(alpha: 0.3) : null,
                leading: Icon(
                  _selected.isEmpty ? Icons.check_circle : Icons.all_inclusive,
                  color: _selected.isEmpty ? cs.primary : cs.onSurfaceVariant,
                  size: 20,
                ),
                title: Text(
                  widget.allLabel,
                  style: TextStyle(
                    fontWeight: _selected.isEmpty ? FontWeight.bold : FontWeight.normal,
                    color: _selected.isEmpty ? cs.primary : cs.onSurface,
                  ),
                ),
                subtitle: const Text('انتخاب همه بدون اعمال محدودیت تفضیلی', style: TextStyle(fontSize: 11)),
                onTap: () {
                  setState(() {
                    _selected.clear();
                  });
                },
              ),
              const Divider(height: 8),

              // Items list with checkboxes
              Expanded(
                child: filtered.isEmpty
                    ? Center(
                        child: Text(
                          'موردی مطابق با «$_query» یافت نشد',
                          style: TextStyle(color: cs.onSurfaceVariant),
                        ),
                      )
                    : ListView.builder(
                        itemCount: filtered.length,
                        itemBuilder: (ctx, idx) {
                          final it = filtered[idx];
                          final id = it['id'] as int?;
                          if (id == null) return const SizedBox.shrink();
                          final code = (it['code'] ?? '').toString();
                          final name = (it['name'] ?? '').toString();
                          final isChecked = _selected.contains(id);

                          return CheckboxListTile(
                            dense: true,
                            value: isChecked,
                            activeColor: cs.primary,
                            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                            tileColor: isChecked ? cs.primaryContainer.withValues(alpha: 0.25) : null,
                            title: Text(
                              code.isNotEmpty ? '$code - $name' : name,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: isChecked ? FontWeight.bold : FontWeight.normal,
                                color: isChecked ? cs.primary : cs.onSurface,
                              ),
                            ),
                            controlAffinity: ListTileControlAffinity.leading,
                            onChanged: (val) {
                              setState(() {
                                if (val == true) {
                                  _selected.add(id);
                                } else {
                                  _selected.remove(id);
                                }
                              });
                            },
                          );
                        },
                      ),
              ),
              const Divider(height: 16),

              // Bottom confirmation actions
              Row(
                children: [
                  OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('انصراف'),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: FilledButton.icon(
                      icon: const Icon(Icons.check, size: 18),
                      label: Text(
                        _selected.isEmpty
                            ? 'تایید (نمایش همه)'
                            : 'تایید و اعمال (${_selected.length} مورد)',
                      ),
                      onPressed: () {
                        widget.onSelected(_selected.toList());
                        Navigator.of(context).pop();
                      },
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
