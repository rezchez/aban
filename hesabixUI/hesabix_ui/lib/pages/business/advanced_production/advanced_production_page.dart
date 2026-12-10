import 'package:flutter/material.dart';
import '../../../core/api_client.dart';

class AdvancedProductionPage extends StatefulWidget {
  final int businessId;
  const AdvancedProductionPage({super.key, required this.businessId});

  @override
  State<AdvancedProductionPage> createState() => _AdvancedProductionPageState();
}

class _AdvancedProductionPageState extends State<AdvancedProductionPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final ApiClient _api = ApiClient();
  bool _loading = true;
  String? _error;
  List<dynamic> _orders = [];
  List<dynamic> _boms = [];
  List<dynamic> _lines = [];

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _loadAll();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final base = '/api/v1/businesses/${widget.businessId}/advanced-production';
      final res = await Future.wait([
        _api.get('$base/orders'),
        _api.get('$base/boms'),
        _api.get('$base/lines'),
      ]);
      setState(() {
        _orders = (res[0].data['data'] as List?) ?? [];
        _boms = (res[1].data['data'] as List?) ?? [];
        _lines = (res[2].data['data'] as List?) ?? [];
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _showCreateOrderDialog() async {
    final nameCtrl = TextEditingController();
    final qtyCtrl = TextEditingController(text: '1');
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('سفارش ساخت جدید'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'نام محصول *')),
            TextField(
              controller: qtyCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'تعداد برنامه‌ریزی‌شده'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/advanced-production/orders',
        data: {
          'product_name': nameCtrl.text.trim(),
          'planned_quantity': double.tryParse(qtyCtrl.text.trim()) ?? 1,
        },
      );
      _loadAll();
    }
  }

  Future<void> _showCreateBomDialog() async {
    final nameCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('فرمول ساخت (BOM) جدید'),
        content: TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'نام محصول نهایی *')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/advanced-production/boms',
        data: {'product_name': nameCtrl.text.trim()},
      );
      _loadAll();
    }
  }

  Future<void> _showCreateLineDialog() async {
    final nameCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('خط تولید جدید'),
        content: TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'نام خط تولید *')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/advanced-production/lines',
        data: {'name': nameCtrl.text.trim()},
      );
      _loadAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('تولید پیشرفته'),
        actions: [IconButton(icon: const Icon(Icons.refresh), onPressed: _loadAll)],
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'سفارش‌های ساخت'),
            Tab(text: 'فرمول ساخت (BOM)'),
            Tab(text: 'خطوط تولید'),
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
                    _orders.isEmpty
                        ? const Center(child: Text('سفارش ساختی ثبت نشده است'))
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: _orders.length,
                            itemBuilder: (_, i) {
                              final item = _orders[i] as Map<String, dynamic>;
                              return Card(
                                child: ListTile(
                                  leading: const Icon(Icons.precision_manufacturing_outlined),
                                  title: Text('${item['product_name'] ?? ''} (${item['order_number'] ?? ''})'),
                                  subtitle: Text('تعداد: ${item['planned_quantity'] ?? 0}'),
                                  trailing: Chip(label: Text(item['status'] ?? '')),
                                ),
                              );
                            },
                          ),
                    _boms.isEmpty
                        ? const Center(child: Text('فرمول ساختی ثبت نشده است'))
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: _boms.length,
                            itemBuilder: (_, i) {
                              final item = _boms[i] as Map<String, dynamic>;
                              return Card(
                                child: ListTile(
                                  leading: const Icon(Icons.schema_outlined),
                                  title: Text('${item['product_name'] ?? ''} (${item['code'] ?? ''})'),
                                ),
                              );
                            },
                          ),
                    _lines.isEmpty
                        ? const Center(child: Text('خط تولیدی ثبت نشده است'))
                        : ListView.builder(
                            padding: const EdgeInsets.all(16),
                            itemCount: _lines.length,
                            itemBuilder: (_, i) {
                              final item = _lines[i] as Map<String, dynamic>;
                              return Card(
                                child: ListTile(
                                  leading: const Icon(Icons.factory_outlined),
                                  title: Text(item['name'] ?? ''),
                                ),
                              );
                            },
                          ),
                  ],
                ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          if (_tabController.index == 0) {
            _showCreateOrderDialog();
          } else if (_tabController.index == 1) {
            _showCreateBomDialog();
          } else {
            _showCreateLineDialog();
          }
        },
        icon: const Icon(Icons.add),
        label: const Text('جدید'),
      ),
    );
  }
}
