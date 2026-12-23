import 'package:flutter/material.dart';

class ParameterOption {
  final String key;
  final String label;
  final String? subtitle;
  final IconData? icon;

  const ParameterOption({
    required this.key,
    required this.label,
    this.subtitle,
    this.icon,
  });
}

class TafsilParameterSelectionDialog extends StatefulWidget {
  final String title;
  final List<ParameterOption> availableParameters;
  final Set<String> initialSelectedKeys;
  final Set<String> defaultKeys;

  const TafsilParameterSelectionDialog({
    super.key,
    required this.title,
    required this.availableParameters,
    required this.initialSelectedKeys,
    required this.defaultKeys,
  });

  static Future<Set<String>?> show(
    BuildContext context, {
    required String title,
    required List<ParameterOption> availableParameters,
    required Set<String> currentSelectedKeys,
    required Set<String> defaultKeys,
  }) {
    return showDialog<Set<String>>(
      context: context,
      builder: (ctx) => TafsilParameterSelectionDialog(
        title: title,
        availableParameters: availableParameters,
        initialSelectedKeys: currentSelectedKeys,
        defaultKeys: defaultKeys,
      ),
    );
  }

  @override
  State<TafsilParameterSelectionDialog> createState() => _TafsilParameterSelectionDialogState();
}

class _TafsilParameterSelectionDialogState extends State<TafsilParameterSelectionDialog> {
  late Set<String> _selectedKeys;
  String _searchQuery = '';
  final TextEditingController _searchCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _selectedKeys = Set<String>.from(widget.initialSelectedKeys);
  }

  @override
  void dispose() {
    _searchCtrl.dispose();
    super.dispose();
  }

  void _selectAll() {
    setState(() {
      _selectedKeys = widget.availableParameters.map((p) => p.key).toSet();
    });
  }

  void _resetToDefault() {
    setState(() {
      _selectedKeys = Set<String>.from(widget.defaultKeys);
    });
  }

  void _toggle(String key) {
    setState(() {
      if (_selectedKeys.contains(key)) {
        if (_selectedKeys.length > 1) {
          _selectedKeys.remove(key);
        }
      } else {
        _selectedKeys.add(key);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final totalCount = widget.availableParameters.length;
    final selectedCount = _selectedKeys.length;

    final filtered = widget.availableParameters.where((p) {
      if (_searchQuery.trim().isEmpty) return true;
      final q = _searchQuery.trim().toLowerCase();
      return p.label.toLowerCase().contains(q) ||
          (p.subtitle != null && p.subtitle!.toLowerCase().contains(q));
    }).toList();

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 580, maxHeight: 680),
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: cs.primaryContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(Icons.tune_rounded, color: cs.primary, size: 24),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.title,
                          style: theme.textTheme.titleMedium?.copyWith(
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'انتخاب ستون‌های مورد نظر جهت نمایش در جدول',
                          style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey[600]),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const Divider(height: 24),

              // Search & quick stats bar
              Row(
                children: [
                  Expanded(
                    child: SizedBox(
                      height: 40,
                      child: TextField(
                        controller: _searchCtrl,
                        decoration: InputDecoration(
                          hintText: 'جست‌وجوی ستون یا پارامتر...',
                          prefixIcon: const Icon(Icons.search, size: 18),
                          suffixIcon: _searchQuery.isNotEmpty
                              ? IconButton(
                                  icon: const Icon(Icons.clear, size: 16),
                                  onPressed: () {
                                    _searchCtrl.clear();
                                    setState(() => _searchQuery = '');
                                  },
                                )
                              : null,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 0),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                          isDense: true,
                        ),
                        onChanged: (val) => setState(() => _searchQuery = val),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Container(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    decoration: BoxDecoration(
                      color: cs.primary.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: cs.primary.withValues(alpha: 0.2)),
                    ),
                    child: Text(
                      '$selectedCount از $totalCount ستون',
                      style: TextStyle(
                        fontWeight: FontWeight.bold,
                        fontSize: 12,
                        color: cs.primary,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),

              // Quick action buttons
              Row(
                children: [
                  TextButton.icon(
                    onPressed: _selectAll,
                    icon: const Icon(Icons.select_all_rounded, size: 16),
                    label: const Text('انتخاب همه', style: TextStyle(fontSize: 12)),
                  ),
                  const SizedBox(width: 4),
                  TextButton.icon(
                    onPressed: _resetToDefault,
                    icon: const Icon(Icons.restore_rounded, size: 16),
                    label: const Text('بازنشانی به پیش‌فرض', style: TextStyle(fontSize: 12)),
                  ),
                ],
              ),
              const SizedBox(height: 6),

              // Parameter list
              Expanded(
                child: Container(
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest.withValues(alpha: 0.3),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.4)),
                  ),
                  child: ListView.separated(
                    padding: const EdgeInsets.symmetric(vertical: 6),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const Divider(height: 1, indent: 16, endIndent: 16),
                    itemBuilder: (context, index) {
                      final param = filtered[index];
                      final isSelected = _selectedKeys.contains(param.key);

                      return InkWell(
                        onTap: () => _toggle(param.key),
                        borderRadius: BorderRadius.circular(8),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                          child: Row(
                            children: [
                              Checkbox(
                                value: isSelected,
                                onChanged: (_) => _toggle(param.key),
                                visualDensity: VisualDensity.compact,
                              ),
                              if (param.icon != null) ...[
                                Icon(param.icon, size: 18, color: isSelected ? cs.primary : Colors.grey),
                                const SizedBox(width: 10),
                              ],
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      param.label,
                                      style: TextStyle(
                                        fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                        fontSize: 13,
                                        color: isSelected ? cs.onSurface : Colors.grey[700],
                                      ),
                                    ),
                                    if (param.subtitle != null) ...[
                                      const SizedBox(height: 1),
                                      Text(
                                        param.subtitle!,
                                        style: TextStyle(fontSize: 11, color: Colors.grey[600]),
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ),

              const SizedBox(height: 16),
              // Footer
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('انصراف'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton.icon(
                    onPressed: () => Navigator.of(context).pop(_selectedKeys),
                    icon: const Icon(Icons.check_rounded, size: 18),
                    label: const Text('اعمال ستون‌های انتخابی'),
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
