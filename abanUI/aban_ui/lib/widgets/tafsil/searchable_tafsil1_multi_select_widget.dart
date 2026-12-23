import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/api_client.dart';
import '../../utils/responsive_helper.dart';

class Tafsil1Item {
  final String key;
  final int id;
  final String type; // person, bank, cash, petty_cash, floating
  final String typeTitle; // شخص، بانک، صندوق، تنخواه، تفضیل ۱
  final String code;
  final String name;

  const Tafsil1Item({
    required this.key,
    required this.id,
    required this.type,
    required this.typeTitle,
    required this.code,
    required this.name,
  });

  factory Tafsil1Item.fromJson(Map<String, dynamic> json) {
    return Tafsil1Item(
      key: json['key']?.toString() ?? '${json['type']}:${json['id']}',
      id: (json['id'] as num?)?.toInt() ?? 0,
      type: json['type']?.toString() ?? 'person',
      typeTitle: json['type_title']?.toString() ?? 'شخص',
      code: json['code']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
    );
  }

  String get displayName {
    if (code.isNotEmpty) return '$code - $name';
    return name;
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is Tafsil1Item && runtimeType == other.runtimeType && key == other.key;

  @override
  int get hashCode => key.hashCode;
}

class SearchableTafsil1MultiSelectWidget extends StatelessWidget {
  final int businessId;
  final String label;
  final String hintText;
  final String allLabel;
  final List<Tafsil1Item> selectedItems;
  final ValueChanged<List<Tafsil1Item>> onChanged;
  final IconData? prefixIcon;

  const SearchableTafsil1MultiSelectWidget({
    super.key,
    required this.businessId,
    this.label = 'تفضیل یک',
    this.hintText = 'جست‌وجو و انتخاب تفضیل یک',
    this.allLabel = 'همه تفضیل‌های ۱ (اشخاص/بانک‌ها/صندوق‌ها)',
    this.selectedItems = const [],
    required this.onChanged,
    this.prefixIcon = Icons.people_outline,
  });

  String _getSelectedDisplay() {
    if (selectedItems.isEmpty) return '';
    if (selectedItems.length == 1) {
      final it = selectedItems.first;
      return '${it.displayName} (${it.typeTitle})';
    }
    if (selectedItems.length <= 2) {
      return selectedItems.map((e) => e.name).join('، ');
    }
    return '${selectedItems.length} مورد تفضیل ۱ انتخاب شده';
  }

  void _openSearchDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => _Tafsil1MultiSelectDialog(
        businessId: businessId,
        label: label,
        allLabel: allLabel,
        selectedItems: selectedItems,
        onSelected: onChanged,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isSelected = selectedItems.isNotEmpty;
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

class _Tafsil1MultiSelectDialog extends StatefulWidget {
  final int businessId;
  final String label;
  final String allLabel;
  final List<Tafsil1Item> selectedItems;
  final ValueChanged<List<Tafsil1Item>> onSelected;

  const _Tafsil1MultiSelectDialog({
    required this.businessId,
    required this.label,
    required this.allLabel,
    required this.selectedItems,
    required this.onSelected,
  });

  @override
  State<_Tafsil1MultiSelectDialog> createState() => _Tafsil1MultiSelectDialogState();
}

class _Tafsil1MultiSelectDialogState extends State<_Tafsil1MultiSelectDialog> {
  final TextEditingController _ctrl = TextEditingController();
  final Map<String, Tafsil1Item> _selectedMap = {};

  List<Tafsil1Item> _allItems = [];
  bool _isLoading = true;
  String _currentQuery = '';
  String _selectedTypeFilter = 'all'; // all, person, bank, cash, petty_cash

  static String normalize(String s) {
    var res = s.trim().toLowerCase();
    const fa = '۰۱۲۳۴۵۶۷۸۹';
    const ar = '٠١٢٣٤٥٦٧٨٩';
    for (var i = 0; i < 10; i++) {
      res = res.replaceAll(fa[i], i.toString()).replaceAll(ar[i], i.toString());
    }
    return res.replaceAll('ي', 'ی').replaceAll('ك', 'ک');
  }

  @override
  void initState() {
    super.initState();
    for (final it in widget.selectedItems) {
      _selectedMap[it.key] = it;
    }
    _loadAllTafsil1Items();
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  Future<void> _loadAllTafsil1Items() async {
    setState(() => _isLoading = true);
    try {
      final api = ApiClient();
      final res = await api.get<Map<String, dynamic>>(
        '/api/v1/businesses/${widget.businessId}/reports/tafsil1-items',
      );

      final body = res.data;
      List<Tafsil1Item> items = [];
      if (body != null && body['data'] is List) {
        final rawList = body['data'] as List;
        items = rawList
            .map((e) => Tafsil1Item.fromJson(Map<String, dynamic>.from(e as Map)))
            .toList();
      }

      if (mounted) {
        setState(() {
          _allItems = items;
          _isLoading = false;
        });
      }
    } catch (e) {
      if (mounted) {
        setState(() => _isLoading = false);
      }
    }
  }

  Color _getTypeBadgeColor(String type, ColorScheme cs) {
    switch (type) {
      case 'bank':
        return Colors.teal;
      case 'cash':
        return Colors.green.shade700;
      case 'petty_cash':
        return Colors.amber.shade800;
      case 'person':
      default:
        return cs.primary;
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isMobile = ResponsiveHelper.isMobile(context);
    final normQuery = normalize(_currentQuery);

    final filtered = _allItems.where((it) {
      if (_selectedTypeFilter != 'all' && it.type != _selectedTypeFilter) {
        return false;
      }
      if (normQuery.isEmpty) return true;
      final code = normalize(it.code);
      final name = normalize(it.name);
      final typeTitle = normalize(it.typeTitle);
      return code.contains(normQuery) || name.contains(normQuery) || typeTitle.contains(normQuery);
    }).toList();

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 580,
          maxHeight: isMobile ? 580 : 660,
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
                      'انتخاب ${widget.label} (اشخاص، بانک‌ها، صندوق‌ها)',
                      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 8),

              // Search input
              TextField(
                controller: _ctrl,
                autofocus: true,
                decoration: InputDecoration(
                  hintText: 'جست‌وجوی کد، نام یا نوع تفضیل ۱...',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: _currentQuery.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear, size: 18),
                          onPressed: () {
                            _ctrl.clear();
                            setState(() => _currentQuery = '');
                          },
                        )
                      : null,
                  border: const OutlineInputBorder(),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  isDense: true,
                ),
                onChanged: (val) => setState(() => _currentQuery = val),
              ),
              const SizedBox(height: 8),

              // Category/Type Filter Chips
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _buildFilterChip('all', 'همه تفضیل‌های ۱', cs),
                    const SizedBox(width: 6),
                    _buildFilterChip('person', 'اشخاص', cs),
                    const SizedBox(width: 6),
                    _buildFilterChip('bank', 'بانک‌ها', cs),
                    const SizedBox(width: 6),
                    _buildFilterChip('cash', 'صندوق‌ها', cs),
                    const SizedBox(width: 6),
                    _buildFilterChip('petty_cash', 'تنخواه‌ها', cs),
                  ],
                ),
              ),
              const SizedBox(height: 8),

              // Quick action buttons bar
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                    decoration: BoxDecoration(
                      color: _selectedMap.isNotEmpty ? cs.primaryContainer : cs.surfaceContainerHighest,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Text(
                      _selectedMap.isEmpty ? 'همه موارد (بدون فیلتر)' : '${_selectedMap.length} مورد انتخاب شده',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: _selectedMap.isNotEmpty ? cs.onPrimaryContainer : cs.onSurfaceVariant,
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
                    label: const Text('انتخاب فیلترشده‌ها', style: TextStyle(fontSize: 12)),
                    onPressed: () {
                      setState(() {
                        for (final it in filtered) {
                          _selectedMap[it.key] = it;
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
                        _selectedMap.clear();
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
                tileColor: _selectedMap.isEmpty ? cs.primaryContainer.withValues(alpha: 0.3) : null,
                leading: Icon(
                  _selectedMap.isEmpty ? Icons.check_circle : Icons.all_inclusive,
                  color: _selectedMap.isEmpty ? cs.primary : cs.onSurfaceVariant,
                  size: 20,
                ),
                title: Text(
                  widget.allLabel,
                  style: TextStyle(
                    fontWeight: _selectedMap.isEmpty ? FontWeight.bold : FontWeight.normal,
                    color: _selectedMap.isEmpty ? cs.primary : cs.onSurface,
                  ),
                ),
                subtitle: const Text('انتخاب همه بدون اعمال محدودیت تفضیلی یک', style: TextStyle(fontSize: 11)),
                onTap: () {
                  setState(() {
                    _selectedMap.clear();
                  });
                },
              ),
              const Divider(height: 8),

              // Items list with checkboxes
              Expanded(
                child: _isLoading
                    ? const Center(child: CircularProgressIndicator())
                    : filtered.isEmpty
                        ? Center(
                            child: Text(
                              'موردی مطابق با جست‌وجوی شما یافت نشد',
                              style: TextStyle(color: cs.onSurfaceVariant),
                            ),
                          )
                        : ListView.builder(
                            itemCount: filtered.length,
                            itemBuilder: (ctx, idx) {
                              final it = filtered[idx];
                              final isChecked = _selectedMap.containsKey(it.key);
                              final badgeColor = _getTypeBadgeColor(it.type, cs);

                              return CheckboxListTile(
                                dense: true,
                                value: isChecked,
                                activeColor: cs.primary,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                tileColor: isChecked ? cs.primaryContainer.withValues(alpha: 0.25) : null,
                                title: Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        it.displayName,
                                        style: TextStyle(
                                          fontSize: 13,
                                          fontWeight: isChecked ? FontWeight.bold : FontWeight.normal,
                                          color: isChecked ? cs.primary : cs.onSurface,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                      decoration: BoxDecoration(
                                        color: badgeColor.withValues(alpha: 0.15),
                                        borderRadius: BorderRadius.circular(6),
                                        border: Border.all(color: badgeColor.withValues(alpha: 0.4), width: 0.5),
                                      ),
                                      child: Text(
                                        it.typeTitle,
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w600,
                                          color: badgeColor,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                controlAffinity: ListTileControlAffinity.leading,
                                onChanged: (val) {
                                  setState(() {
                                    if (val == true) {
                                      _selectedMap[it.key] = it;
                                    } else {
                                      _selectedMap.remove(it.key);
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
                        _selectedMap.isEmpty
                            ? 'تایید (نمایش همه)'
                            : 'تایید و اعمال (${_selectedMap.length} مورد)',
                      ),
                      onPressed: () {
                        widget.onSelected(_selectedMap.values.toList());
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

  Widget _buildFilterChip(String type, String title, ColorScheme cs) {
    final isSelected = _selectedTypeFilter == type;
    return ChoiceChip(
      label: Text(title, style: TextStyle(fontSize: 12, fontWeight: isSelected ? FontWeight.bold : FontWeight.normal)),
      selected: isSelected,
      visualDensity: VisualDensity.compact,
      padding: const EdgeInsets.symmetric(horizontal: 6),
      onSelected: (_) {
        setState(() => _selectedTypeFilter = type);
      },
    );
  }
}
