import 'package:flutter/material.dart';
import '../../../core/api_client.dart';

class FixedAssetsPage extends StatefulWidget {
  final int businessId;
  const FixedAssetsPage({super.key, required this.businessId});

  @override
  State<FixedAssetsPage> createState() => _FixedAssetsPageState();
}

class _FixedAssetsPageState extends State<FixedAssetsPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final ApiClient _api = ApiClient();
  final TextEditingController _searchCtrl = TextEditingController();
  bool _loading = true;
  String? _error;
  List<dynamic> _assets = [];
  List<dynamic> _categories = [];
  String _statusFilter = 'all';
  int? _categoryFilter;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _tabController.addListener(() => setState(() {}));
    _loadAll();
  }

  @override
  void dispose() {
    _tabController.dispose();
    _searchCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final base = '/api/v1/businesses/${widget.businessId}/fixed-assets';
      final res = await Future.wait([
        _api.get('$base/assets'),
        _api.get('$base/categories'),
      ]);
      setState(() {
        _assets = (res[0].data['data'] as List?) ?? [];
        _categories = (res[1].data['data'] as List?) ?? [];
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  List<Map<String, dynamic>> get _filteredAssets {
    final q = _searchCtrl.text.trim().toLowerCase();
    return _assets.whereType<Map<String, dynamic>>().where((a) {
      if (_statusFilter != 'all') {
        final st = (a['status'] ?? 'active').toString();
        if (_statusFilter == 'active' && st != 'active') return false;
        if (_statusFilter == 'draft' && st != 'draft') return false;
        if (_statusFilter == 'idle' && st != 'idle' && st != 'transferred') return false;
        if (_statusFilter == 'disposed' && st != 'sold' && st != 'scrapped') return false;
      }
      if (_categoryFilter != null && a['category_id'] != _categoryFilter) {
        return false;
      }
      if (q.isNotEmpty) {
        final name = (a['name'] ?? '').toString().toLowerCase();
        final plaque = (a['plaque_number'] ?? '').toString().toLowerCase();
        if (!name.contains(q) && !plaque.contains(q)) return false;
      }
      return true;
    }).toList();
  }

  Future<void> _showCreateAssetDialog() async {
    final nameCtrl = TextEditingController();
    final plaqueCtrl = TextEditingController();
    final costCtrl = TextEditingController();
    final salvageCtrl = TextEditingController(text: '0');
    final vatCtrl = TextEditingController(text: '0');
    final lifeCtrl = TextEditingController(text: '120');
    final locationCtrl = TextEditingController();
    final custodianCtrl = TextEditingController();
    String acquisitionType = 'independent_purchase';
    int? selectedCatId = _categories.isNotEmpty ? _categories.first['id'] as int? : null;

    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('ثبت دارایی جدید'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'نام دارایی *')),
              TextField(controller: plaqueCtrl, decoration: const InputDecoration(labelText: 'کد / پلاک (اختیاری)')),
              if (_categories.isNotEmpty)
                DropdownButtonFormField<int>(
                  initialValue: selectedCatId,
                  decoration: const InputDecoration(labelText: 'طبقه دارایی'),
                  items: _categories
                      .map((c) => DropdownMenuItem<int>(
                            value: c['id'] as int,
                            child: Text(c['name'] ?? ''),
                          ))
                      .toList(),
                  onChanged: (v) => selectedCatId = v,
                ),
              TextField(
                controller: costCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'بهای تمام‌شده *'),
              ),
              TextField(
                controller: salvageCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'ارزش اسقاط'),
              ),
              TextField(
                controller: vatCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'مالیات ورودی'),
              ),
              TextField(
                controller: lifeCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'عمر مفید (ماه)'),
              ),
              DropdownButtonFormField<String>(
                initialValue: acquisitionType,
                decoration: const InputDecoration(labelText: 'نوع تحصیل'),
                items: const [
                  DropdownMenuItem(value: 'independent_purchase', child: Text('خرید مستقل (بدون فاکتور فروشنده)')),
                  DropdownMenuItem(value: 'opening', child: Text('افتتاحیه')),
                  DropdownMenuItem(value: 'transfer', child: Text('انتقال')),
                ],
                onChanged: (v) => acquisitionType = v ?? 'independent_purchase',
              ),
              TextField(controller: locationCtrl, decoration: const InputDecoration(labelText: 'محل استقرار')),
              TextField(controller: custodianCtrl, decoration: const InputDecoration(labelText: 'تحویل‌گیرنده')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/fixed-assets/assets',
        data: {
          'name': nameCtrl.text.trim(),
          'plaque_number': plaqueCtrl.text.trim(),
          'category_id': selectedCatId,
          'purchase_cost': double.tryParse(costCtrl.text.trim()) ?? 0,
          'salvage_value': double.tryParse(salvageCtrl.text.trim()) ?? 0,
          'location': locationCtrl.text.trim(),
          'custodian_name': custodianCtrl.text.trim(),
        },
      );
      _loadAll();
    }
  }

  Future<void> _showDepreciateDialog(Map<String, dynamic> asset) async {
    final monthsCtrl = TextEditingController(text: '1');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('محاسبه استهلاک: ${asset['name']}'),
        content: TextField(
          controller: monthsCtrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(labelText: 'تعداد ماه'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('محاسبه')),
        ],
      ),
    );
    if (ok == true) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/fixed-assets/assets/${asset['id']}/depreciate',
        data: {'months': int.tryParse(monthsCtrl.text.trim()) ?? 1},
      );
      _loadAll();
    }
  }

  Future<void> _showEventDialog(Map<String, dynamic> asset) async {
    String eventType = 'transfer';
    final locationCtrl = TextEditingController(text: asset['location'] ?? '');
    final custodianCtrl = TextEditingController(text: asset['custodian_name'] ?? '');
    final descCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('تغییر وضعیت / انتقال: ${asset['name']}'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              DropdownButtonFormField<String>(
                initialValue: eventType,
                decoration: const InputDecoration(labelText: 'نوع رویداد'),
                items: const [
                  DropdownMenuItem(value: 'transfer', child: Text('انتقال / تغییر تحویل‌گیرنده')),
                  DropdownMenuItem(value: 'sold', child: Text('فروش دارایی')),
                  DropdownMenuItem(value: 'scrap', child: Text('اسقاط / خروج')),
                ],
                onChanged: (v) => eventType = v ?? 'transfer',
              ),
              TextField(controller: locationCtrl, decoration: const InputDecoration(labelText: 'محل استقرار جدید')),
              TextField(controller: custodianCtrl, decoration: const InputDecoration(labelText: 'تحویل‌گیرنده جدید')),
              TextField(controller: descCtrl, decoration: const InputDecoration(labelText: 'توضیحات')),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/fixed-assets/assets/${asset['id']}/events',
        data: {
          'event_type': eventType,
          'location': locationCtrl.text.trim(),
          'custodian_name': custodianCtrl.text.trim(),
          'description': descCtrl.text.trim(),
        },
      );
      _loadAll();
    }
  }

  Future<void> _showHistoryDialog(Map<String, dynamic> asset) async {
    final res = await _api.get(
      '/api/v1/businesses/${widget.businessId}/fixed-assets/assets/${asset['id']}/events',
    );
    final events = (res.data['data'] as List?) ?? [];
    if (!mounted) return;
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text('تاریخچه: ${asset['name']}'),
        content: SizedBox(
          width: 420,
          child: events.isEmpty
              ? const Text('رویدادی ثبت نشده است')
              : ListView.builder(
                  shrinkWrap: true,
                  itemCount: events.length,
                  itemBuilder: (_, i) {
                    final ev = events[i] as Map<String, dynamic>;
                    return ListTile(
                      dense: true,
                      title: Text('${ev['event_type']} • ${ev['amount']}'),
                      subtitle: Text(ev['description'] ?? ''),
                    );
                  },
                ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('بستن')),
        ],
      ),
    );
  }

  Future<void> _showCreateCategoryDialog() async {
    final nameCtrl = TextEditingController();
    final lifeCtrl = TextEditingController(text: '60');
    final rateCtrl = TextEditingController(text: '20');
    String method = 'straight_line';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('طبقه دارایی جدید'),
        content: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'نام طبقه *')),
              DropdownButtonFormField<String>(
                initialValue: method,
                decoration: const InputDecoration(labelText: 'روش استهلاک'),
                items: const [
                  DropdownMenuItem(value: 'straight_line', child: Text('خط مستقیم')),
                  DropdownMenuItem(value: 'declining_balance', child: Text('مانده نزولی')),
                ],
                onChanged: (v) => method = v ?? 'straight_line',
              ),
              TextField(
                controller: lifeCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'عمر مفید (ماه)'),
              ),
              TextField(
                controller: rateCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'نرخ استهلاک (درصد)'),
              ),
            ],
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/fixed-assets/categories',
        data: {
          'name': nameCtrl.text.trim(),
          'depreciation_method': method,
          'useful_life_months': int.tryParse(lifeCtrl.text.trim()) ?? 60,
          'depreciation_rate': double.tryParse(rateCtrl.text.trim()) ?? 20,
        },
      );
      _loadAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('اموال و دارایی ثابت'),
        actions: [
          IconButton(
            tooltip: 'تنظیمات اموال و دارایی ثابت',
            icon: const Icon(Icons.settings_outlined),
            onPressed: _showSettingsDialog,
          ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadAll),
        ],
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'دارایی‌ها'),
            Tab(text: 'استهلاک'),
            Tab(text: 'طبقات'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(child: Text(_error!))
              : TabBarView(
                  controller: _tabController,
                  children: [
                    _buildAssetsTab(),
                    _buildDepreciationTab(),
                    _buildCategoriesTab(),
                  ],
                ),
      floatingActionButton: _tabController.index == 1
          ? null
          : FloatingActionButton.extended(
              onPressed: () {
                if (_tabController.index == 0) {
                  _showCreateAssetDialog();
                } else {
                  _showCreateCategoryDialog();
                }
              },
              icon: const Icon(Icons.add),
              label: Text(_tabController.index == 0 ? 'دارایی جدید' : 'طبقه جدید'),
            ),
    );
  }

  Widget _buildAssetsTab() {
    double totalCost = 0;
    double totalBook = 0;
    int activeCount = 0;
    int idleCount = 0;
    for (final a in _assets.whereType<Map<String, dynamic>>()) {
      totalCost += (a['purchase_cost'] as num?)?.toDouble() ?? 0;
      totalBook += (a['book_value'] as num?)?.toDouble() ?? 0;
      if (a['status'] == 'active') activeCount++;
      if (a['status'] == 'idle' || a['status'] == 'transferred') idleCount++;
    }
    final filtered = _filteredAssets;

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Wrap(
          spacing: 12,
          runSpacing: 12,
          children: [
            _kpiCard('بهای تمام‌شده', totalCost.toStringAsFixed(0), Icons.payments_outlined, Colors.blue),
            _kpiCard('ارزش دفتری', totalBook.toStringAsFixed(0), Icons.account_balance_outlined, Colors.green),
            _kpiCard('سرمایه‌شده', '$activeCount', Icons.check_circle_outline, Colors.teal),
            _kpiCard('راکد', '$idleCount', Icons.pause_circle_outline, Colors.purple),
          ],
        ),
        const SizedBox(height: 16),
        TextField(
          controller: _searchCtrl,
          onChanged: (_) => setState(() {}),
          decoration: InputDecoration(
            hintText: 'جست‌وجوی کد، نام یا سریال',
            prefixIcon: const Icon(Icons.search),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 12),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            _statusChip('all', 'همه'),
            _statusChip('draft', 'پیش‌نویس'),
            _statusChip('active', 'سرمایه‌شده'),
            _statusChip('idle', 'راکد'),
            _statusChip('disposed', 'خارج‌شده'),
          ],
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<int?>(
          initialValue: _categoryFilter,
          decoration: InputDecoration(
            labelText: 'طبقه',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
          items: [
            const DropdownMenuItem<int?>(value: null, child: Text('همه')),
            ..._categories.map(
              (c) => DropdownMenuItem<int?>(value: c['id'] as int, child: Text(c['name'] ?? '')),
            ),
          ],
          onChanged: (v) => setState(() => _categoryFilter = v),
        ),
        const SizedBox(height: 16),
        if (filtered.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 48),
            child: Column(
              children: [
                Icon(Icons.inventory_2_outlined, size: 48, color: Colors.grey),
                SizedBox(height: 12),
                Text('هنوز دارایی ثبت نشده است.', style: TextStyle(fontWeight: FontWeight.bold)),
                SizedBox(height: 4),
                Text('دارایی را با دکمه ثبت دارایی جدید اضافه کنید.', style: TextStyle(color: Colors.grey)),
              ],
            ),
          )
        else
          ...filtered.map((item) => Card(
                child: ListTile(
                  leading: const Icon(Icons.inventory_2_outlined),
                  title: Text('${item['name'] ?? ''} (${item['plaque_number'] ?? ''})'),
                  subtitle: Text(
                    'ارزش دفتری: ${item['book_value'] ?? 0} | استهلاک انباشته: ${item['accumulated_depreciation'] ?? 0} | محل: ${item['location'] ?? '-'}',
                  ),
                  trailing: Wrap(
                    spacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Chip(label: Text(item['status'] ?? '')),
                      IconButton(
                        tooltip: 'محاسبه استهلاک',
                        icon: const Icon(Icons.trending_down),
                        onPressed: () => _showDepreciateDialog(item),
                      ),
                      IconButton(
                        tooltip: 'انتقال / فروش / اسقاط',
                        icon: const Icon(Icons.swap_horiz),
                        onPressed: () => _showEventDialog(item),
                      ),
                      IconButton(
                        tooltip: 'تاریخچه',
                        icon: const Icon(Icons.history),
                        onPressed: () => _showHistoryDialog(item),
                      ),
                    ],
                  ),
                ),
              )),
      ],
    );
  }

  Widget _buildDepreciationTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Align(
          alignment: Alignment.centerRight,
          child: ElevatedButton.icon(
            onPressed: _showDepreciateMonthDialog,
            icon: const Icon(Icons.calculate_outlined),
            label: const Text('محاسبه استهلاک ماه'),
          ),
        ),
        const SizedBox(height: 12),
        if (_assets.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 48),
            child: Center(child: Text('دارایی ثابتی برای محاسبه استهلاک وجود ندارد')),
          )
        else
          ..._assets.map((raw) {
            final item = raw as Map<String, dynamic>;
            return Card(
              child: ListTile(
                leading: const Icon(Icons.trending_down),
                title: Text('${item['name'] ?? ''} (${item['plaque_number'] ?? ''})'),
                subtitle: Text(
                  'بهای تمام‌شده: ${item['purchase_cost'] ?? 0} | استهلاک انباشته: ${item['accumulated_depreciation'] ?? 0} | ارزش دفتری: ${item['book_value'] ?? 0}',
                ),
                trailing: ElevatedButton.icon(
                  onPressed: () => _showDepreciateDialog(item),
                  icon: const Icon(Icons.calculate_outlined, size: 18),
                  label: const Text('محاسبه استهلاک'),
                ),
              ),
            );
          }),
      ],
    );
  }

  Widget _buildCategoriesTab() {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ElevatedButton.icon(
              onPressed: _showSettingsDialog,
              icon: const Icon(Icons.settings_outlined),
              label: const Text('باز کردن تنظیمات کامل افزونه'),
            ),
            OutlinedButton.icon(
              onPressed: _seedDefaultCategories,
              icon: const Icon(Icons.auto_fix_high),
              label: const Text('ایجاد طبقات پیش‌فرض (استاندارد ۱۱)'),
            ),
          ],
        ),
        const SizedBox(height: 12),
        if (_categories.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 48),
            child: Center(child: Text('طبقه‌ای ثبت نشده است')),
          )
        else
          ..._categories.map((raw) {
            final item = raw as Map<String, dynamic>;
            return Card(
              child: ListTile(
                leading: const Icon(Icons.category_outlined),
                title: Text(item['name'] ?? ''),
                subtitle: Text(
                  'روش: ${item['depreciation_method']} | عمر مفید: ${item['useful_life_months']} ماه | نرخ: ${item['depreciation_rate']}%',
                ),
              ),
            );
          }),
      ],
    );
  }

  Future<void> _showDepreciateMonthDialog() async {
    final monthCtrl = TextEditingController(text: 'ماه جاری');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('محاسبه استهلاک ماه'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Text('استهلاک یک ماه برای تمام دارایی‌های فعال محاسبه و ثبت می‌شود.'),
            const SizedBox(height: 12),
            TextField(controller: monthCtrl, decoration: const InputDecoration(labelText: 'ماه')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ذخیره')),
        ],
      ),
    );
    if (ok == true) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/fixed-assets/depreciate-month',
        data: {'month': monthCtrl.text.trim()},
      );
      _loadAll();
    }
  }

  Future<void> _seedDefaultCategories() async {
    await _api.post('/api/v1/businesses/${widget.businessId}/fixed-assets/categories/seed-defaults');
    _loadAll();
  }

  void _showSettingsDialog() {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => _FixedAssetsSettingsPage(
          businessId: widget.businessId,
          api: _api,
        ),
      ),
    );
  }

  Widget _kpiCard(String title, String value, IconData icon, Color color) {
    return SizedBox(
      width: 220,
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              CircleAvatar(
                backgroundColor: color.withValues(alpha: 0.12),
                child: Icon(icon, color: color),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(value, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                    Text(title, style: const TextStyle(fontSize: 12, color: Colors.grey)),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _statusChip(String key, String label) {
    final selected = _statusFilter == key;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => setState(() => _statusFilter = key),
    );
  }
}


class _FixedAssetsSettingsPage extends StatefulWidget {
  final int businessId;
  final ApiClient api;
  const _FixedAssetsSettingsPage({required this.businessId, required this.api});

  @override
  State<_FixedAssetsSettingsPage> createState() => _FixedAssetsSettingsPageState();
}

class _FixedAssetsSettingsPageState extends State<_FixedAssetsSettingsPage> {
  bool _loading = true;
  bool _isEnabled = true;
  String _rule = 'standard_11';
  bool _requireCustodian = false;
  final _idleMonthsCtrl = TextEditingController(text: '6');
  final _taxIdleCtrl = TextEditingController(text: '30');
  final _accIdleCtrl = TextEditingController(text: '0');
  final _prefixCtrl = TextEditingController(text: 'FA');
  final _inVatCtrl = TextEditingController(text: '10104');
  final _outVatCtrl = TextEditingController(text: '20101');
  final _openingCtrl = TextEditingController();
  final _gainCtrl = TextEditingController(text: '60206');
  final _lossCtrl = TextEditingController(text: '70804');
  final _repairCtrl = TextEditingController(text: '70404');

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final res = await widget.api.get('/api/v1/businesses/${widget.businessId}/fixed-assets/settings');
      final d = res.data['data'] as Map<String, dynamic>? ?? {};
      setState(() {
        _isEnabled = d['is_enabled'] ?? true;
        _rule = d['depreciation_start_rule'] ?? 'standard_11';
        _requireCustodian = d['require_custodian'] ?? false;
        _idleMonthsCtrl.text = '${d['idle_months_threshold'] ?? 6}';
        _taxIdleCtrl.text = '${d['tax_idle_reduction_percent'] ?? 30}';
        _accIdleCtrl.text = '${d['accounting_idle_reduction_percent'] ?? 0}';
        _prefixCtrl.text = d['code_prefix'] ?? 'FA';
        _inVatCtrl.text = d['input_vat_account'] ?? '10104';
        _outVatCtrl.text = d['output_vat_account'] ?? '20101';
        _openingCtrl.text = d['opening_equity_account'] ?? '';
        _gainCtrl.text = d['disposal_gain_account'] ?? '60206';
        _lossCtrl.text = d['disposal_loss_account'] ?? '70804';
        _repairCtrl.text = d['repair_expense_account'] ?? '70404';
        _loading = false;
      });
    } catch (_) {
      setState(() => _loading = false);
    }
  }

  Future<void> _save() async {
    await widget.api.put(
      '/api/v1/businesses/${widget.businessId}/fixed-assets/settings',
      data: {
        'is_enabled': _isEnabled,
        'depreciation_start_rule': _rule,
        'require_custodian': _requireCustodian,
        'idle_months_threshold': int.tryParse(_idleMonthsCtrl.text.trim()) ?? 6,
        'tax_idle_reduction_percent': double.tryParse(_taxIdleCtrl.text.trim()) ?? 30,
        'accounting_idle_reduction_percent': double.tryParse(_accIdleCtrl.text.trim()) ?? 0,
        'code_prefix': _prefixCtrl.text.trim(),
        'input_vat_account': _inVatCtrl.text.trim(),
        'output_vat_account': _outVatCtrl.text.trim(),
        'opening_equity_account': _openingCtrl.text.trim(),
        'disposal_gain_account': _gainCtrl.text.trim(),
        'disposal_loss_account': _lossCtrl.text.trim(),
        'repair_expense_account': _repairCtrl.text.trim(),
      },
    );
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تنظیمات با موفقیت ذخیره شد')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('تنظیمات اموال و دارایی ثابت')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                Card(
                  child: SwitchListTile(
                    title: const Text('فعال بودن ماژول اموال'),
                    subtitle: const Text('دفتر اموال این کسب‌وکار را بدون حذف اسناد ثبت‌شده خاموش می‌کند.'),
                    value: _isEnabled,
                    onChanged: (v) => setState(() => _isEnabled = v),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('قواعد قانونی و استاندارد', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                        RadioListTile<String>(
                          title: const Text('از تاریخ بهره‌برداری (استاندارد ۱۱)'),
                          value: 'standard_11',
                          groupValue: _rule,
                          onChanged: (v) => setState(() => _rule = v ?? 'standard_11'),
                        ),
                        RadioListTile<String>(
                          title: const Text('از اول ماه بعد (ماده ۱۴۹)'),
                          value: 'article_149',
                          groupValue: _rule,
                          onChanged: (v) => setState(() => _rule = v ?? 'article_149'),
                        ),
                        TextField(controller: _idleMonthsCtrl, decoration: const InputDecoration(labelText: 'تعداد ماه رکود قبل از کاهش استهلاک مالیاتی')),
                        TextField(controller: _taxIdleCtrl, decoration: const InputDecoration(labelText: 'درصد کاهش استهلاک مالیاتی پس از آستانه رکود')),
                        TextField(controller: _accIdleCtrl, decoration: const InputDecoration(labelText: 'درصد کاهش استهلاک حسابداری هنگام رکود')),
                        TextField(controller: _prefixCtrl, decoration: const InputDecoration(labelText: 'پیشوند کد دارایی')),
                        SwitchListTile(
                          title: const Text('الزام تحویل‌گیرنده قبل از سرمایه‌گذاری'),
                          value: _requireCustodian,
                          onChanged: (v) => setState(() => _requireCustodian = v),
                        ),
                        const SizedBox(height: 12),
                        ElevatedButton(onPressed: _save, child: const Text('ذخیره')),
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 12),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('ذخیره نگاشت حساب', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16)),
                        TextField(controller: _inVatCtrl, decoration: const InputDecoration(labelText: 'حساب مالیات ورودی (۱۰۱۰۴)')),
                        TextField(controller: _outVatCtrl, decoration: const InputDecoration(labelText: 'شناسه حساب مالیات خروجی (۲۰۱۰۱)')),
                        TextField(controller: _openingCtrl, decoration: const InputDecoration(labelText: 'شناسه حساب افتتاحیه / حقوق صاحبان سهام')),
                        TextField(controller: _gainCtrl, decoration: const InputDecoration(labelText: 'شناسه حساب سود واگذاری (۶۰۲۰۶)')),
                        TextField(controller: _lossCtrl, decoration: const InputDecoration(labelText: 'شناسه حساب زیان واگذاری (۷۰۸۰۴)')),
                        TextField(controller: _repairCtrl, decoration: const InputDecoration(labelText: 'شناسه حساب هزینه تعمیر (۷۰۴۰۴)')),
                        const SizedBox(height: 12),
                        ElevatedButton(onPressed: _save, child: const Text('ذخیره')),
                      ],
                    ),
                  ),
                ),
              ],
            ),
    );
  }
}
