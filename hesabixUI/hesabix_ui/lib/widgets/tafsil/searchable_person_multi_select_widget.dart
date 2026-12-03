import 'dart:async';
import 'package:flutter/material.dart';
import '../../models/person_model.dart';
import '../../services/person_service.dart';
import '../../utils/responsive_helper.dart';

class SearchablePersonMultiSelectWidget extends StatelessWidget {
  final int businessId;
  final String label;
  final String hintText;
  final String allLabel;
  final List<Person> selectedPersons;
  final ValueChanged<List<Person>> onChanged;
  final IconData? prefixIcon;

  const SearchablePersonMultiSelectWidget({
    super.key,
    required this.businessId,
    this.label = 'طرف حساب (تفضیل یک)',
    this.hintText = 'جست‌وجو و انتخاب طرف‌حساب',
    this.allLabel = 'همه اشخاص (طرف‌حساب)',
    this.selectedPersons = const [],
    required this.onChanged,
    this.prefixIcon = Icons.people_outline,
  });

  String _getSelectedDisplay() {
    if (selectedPersons.isEmpty) return '';
    if (selectedPersons.length == 1) {
      return selectedPersons.first.displayName;
    }
    if (selectedPersons.length <= 2) {
      return selectedPersons.map((p) => p.displayName).join('، ');
    }
    return '${selectedPersons.length} شخص انتخاب شده';
  }

  void _openSearchDialog(BuildContext context) {
    showDialog(
      context: context,
      builder: (ctx) => _PersonMultiSelectDialog(
        businessId: businessId,
        label: label,
        allLabel: allLabel,
        selectedPersons: selectedPersons,
        onSelected: onChanged,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isSelected = selectedPersons.isNotEmpty;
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

class _PersonMultiSelectDialog extends StatefulWidget {
  final int businessId;
  final String label;
  final String allLabel;
  final List<Person> selectedPersons;
  final ValueChanged<List<Person>> onSelected;

  const _PersonMultiSelectDialog({
    required this.businessId,
    required this.label,
    required this.allLabel,
    required this.selectedPersons,
    required this.onSelected,
  });

  @override
  State<_PersonMultiSelectDialog> createState() => _PersonMultiSelectDialogState();
}

class _PersonMultiSelectDialogState extends State<_PersonMultiSelectDialog> {
  final PersonService _personService = PersonService();
  final TextEditingController _ctrl = TextEditingController();
  final Map<int, Person> _selectedMap = {};

  List<Person> _items = [];
  bool _isLoading = false;
  Timer? _debounceTimer;
  String _currentQuery = '';

  @override
  void initState() {
    super.initState();
    for (final p in widget.selectedPersons) {
      if (p.id != null) {
        _selectedMap[p.id!] = p;
      }
    }
    _fetchPersons('');
  }

  @override
  void dispose() {
    _debounceTimer?.cancel();
    _ctrl.dispose();
    super.dispose();
  }

  void _onQueryChanged(String query) {
    _debounceTimer?.cancel();
    _debounceTimer = Timer(const Duration(milliseconds: 300), () {
      if (mounted) {
        _fetchPersons(query.trim());
      }
    });
  }

  Future<void> _fetchPersons(String search) async {
    _currentQuery = search;
    setState(() => _isLoading = true);

    try {
      final res = await _personService.getPersons(
        businessId: widget.businessId,
        search: search.isNotEmpty ? search : null,
        limit: 50,
      );

      final dynamic rawList = res['data'] ?? res['items'] ?? res['persons'];
      List<Person> fetched = [];
      if (rawList is List) {
        fetched = rawList.map((e) {
          if (e is Person) return e;
          return Person.fromJson(Map<String, dynamic>.from(e as Map));
        }).toList();
      }

      if (mounted && _currentQuery == search) {
        setState(() {
          _items = fetched;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted && _currentQuery == search) {
        setState(() => _isLoading = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isMobile = ResponsiveHelper.isMobile(context);

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxWidth: 540,
          maxHeight: isMobile ? 580 : 640,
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
                      'انتخاب چندگانه ${widget.label}',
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
                  hintText: 'جست‌وجوی نام، کد یا شماره تماس طرف‌حساب...',
                  prefixIcon: const Icon(Icons.search, size: 20),
                  suffixIcon: _ctrl.text.isNotEmpty
                      ? IconButton(
                          icon: const Icon(Icons.clear, size: 18),
                          onPressed: () {
                            _ctrl.clear();
                            _fetchPersons('');
                          },
                        )
                      : null,
                  border: const OutlineInputBorder(),
                  contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
                  isDense: true,
                ),
                onChanged: _onQueryChanged,
              ),
              const SizedBox(height: 8),

              // Chips of selected persons (if any)
              if (_selectedMap.isNotEmpty) ...[
                Container(
                  constraints: const BoxConstraints(maxHeight: 80),
                  padding: const EdgeInsets.symmetric(vertical: 4),
                  child: SingleChildScrollView(
                    child: Wrap(
                      spacing: 6,
                      runSpacing: 4,
                      children: _selectedMap.values.map((person) {
                        return Chip(
                          visualDensity: VisualDensity.compact,
                          backgroundColor: cs.primaryContainer.withValues(alpha: 0.5),
                          label: Text(
                            person.displayName,
                            style: TextStyle(fontSize: 11, color: cs.onPrimaryContainer),
                          ),
                          deleteIcon: const Icon(Icons.close, size: 14),
                          onDeleted: () {
                            setState(() {
                              _selectedMap.remove(person.id);
                            });
                          },
                        );
                      }).toList(),
                    ),
                  ),
                ),
                const SizedBox(height: 4),
              ],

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
                      _selectedMap.isEmpty ? 'همه اشخاص (بدون فیلتر)' : '${_selectedMap.length} شخص انتخاب شده',
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.bold,
                        color: _selectedMap.isNotEmpty ? cs.onPrimaryContainer : cs.onSurfaceVariant,
                      ),
                    ),
                  ),
                  const Spacer(),
                  if (_items.isNotEmpty)
                    TextButton.icon(
                      style: TextButton.styleFrom(visualDensity: VisualDensity.compact, padding: const EdgeInsets.symmetric(horizontal: 8)),
                      icon: const Icon(Icons.select_all, size: 16),
                      label: const Text('انتخاب نتایج', style: TextStyle(fontSize: 12)),
                      onPressed: () {
                        setState(() {
                          for (final p in _items) {
                            if (p.id != null) _selectedMap[p.id!] = p;
                          }
                        });
                      },
                    ),
                  const SizedBox(width: 4),
                  TextButton.icon(
                    style: TextButton.styleFrom(visualDensity: VisualDensity.compact, padding: const EdgeInsets.symmetric(horizontal: 8)),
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
                subtitle: const Text('انتخاب همه اشخاص و طرف‌های حساب بدون محدودیت', style: TextStyle(fontSize: 11)),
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
                    : _items.isEmpty
                        ? Center(
                            child: Text(
                              _ctrl.text.isNotEmpty
                                  ? 'شخصی با مشخصات «${_ctrl.text}» یافت نشد'
                                  : 'هیچ طرف‌حسابی یافت نشد',
                              style: TextStyle(color: cs.onSurfaceVariant),
                            ),
                          )
                        : ListView.builder(
                            itemCount: _items.length,
                            itemBuilder: (ctx, idx) {
                              final p = _items[idx];
                              if (p.id == null) return const SizedBox.shrink();
                              final isChecked = _selectedMap.containsKey(p.id);

                              return CheckboxListTile(
                                dense: true,
                                value: isChecked,
                                activeColor: cs.primary,
                                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
                                tileColor: isChecked ? cs.primaryContainer.withValues(alpha: 0.25) : null,
                                title: Text(
                                  p.displayName,
                                  style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: isChecked ? FontWeight.bold : FontWeight.normal,
                                    color: isChecked ? cs.primary : cs.onSurface,
                                  ),
                                ),
                                subtitle: Text(
                                  'کد: ${p.code ?? "-"} ${p.mobile != null && p.mobile!.isNotEmpty ? " | همراه: ${p.mobile}" : ""}',
                                  style: const TextStyle(fontSize: 11),
                                ),
                                controlAffinity: ListTileControlAffinity.leading,
                                onChanged: (val) {
                                  setState(() {
                                    if (val == true) {
                                      _selectedMap[p.id!] = p;
                                    } else {
                                      _selectedMap.remove(p.id);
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
                            : 'تایید و اعمال (${_selectedMap.length} شخص)',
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
}
