import 'package:flutter/material.dart';
import '../../../core/api_client.dart';

class OfficeAutomationPage extends StatefulWidget {
  final int businessId;
  const OfficeAutomationPage({super.key, required this.businessId});

  @override
  State<OfficeAutomationPage> createState() => _OfficeAutomationPageState();
}

class _OfficeAutomationPageState extends State<OfficeAutomationPage>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final ApiClient _api = ApiClient();
  bool _loading = true;
  String? _error;
  List<dynamic> _letters = [];
  List<dynamic> _departments = [];
  List<dynamic> _positions = [];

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
      final base = '/api/v1/businesses/${widget.businessId}/office-automation';
      final res = await Future.wait([
        _api.get('$base/letters'),
        _api.get('$base/departments'),
        _api.get('$base/positions'),
      ]);
      setState(() {
        _letters = (res[0].data['data'] as List?) ?? [];
        _departments = (res[1].data['data'] as List?) ?? [];
        _positions = (res[2].data['data'] as List?) ?? [];
        _loading = false;
      });
    } catch (e) {
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _showCreateLetterDialog() async {
    final subjectCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();
    String letterType = 'internal';
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('ثبت نامه جدید'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<String>(
              value: letterType,
              decoration: const InputDecoration(labelText: 'نوع نامه'),
              items: const [
                DropdownMenuItem(value: 'internal', child: Text('داخلی')),
                DropdownMenuItem(value: 'incoming', child: Text('وارده')),
                DropdownMenuItem(value: 'outgoing', child: Text('صادره')),
              ],
              onChanged: (v) => letterType = v ?? 'internal',
            ),
            TextField(
              controller: subjectCtrl,
              decoration: const InputDecoration(labelText: 'موضوع *'),
            ),
            TextField(
              controller: bodyCtrl,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'متن نامه'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && subjectCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/office-automation/letters',
        data: {
          'letter_type': letterType,
          'subject': subjectCtrl.text.trim(),
          'body': bodyCtrl.text.trim(),
        },
      );
      _loadAll();
    }
  }

  Future<void> _showCreateDepartmentDialog() async {
    final nameCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('واحد سازمانی جدید'),
        content: TextField(
          controller: nameCtrl,
          decoration: const InputDecoration(labelText: 'نام واحد *'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && nameCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/office-automation/departments',
        data: {'name': nameCtrl.text.trim()},
      );
      _loadAll();
    }
  }

  Future<void> _showCreatePositionDialog() async {
    final titleCtrl = TextEditingController();
    final holderCtrl = TextEditingController();
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('سمت سازمانی جدید'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: titleCtrl, decoration: const InputDecoration(labelText: 'عنوان سمت *')),
            TextField(controller: holderCtrl, decoration: const InputDecoration(labelText: 'نام متصدی')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          ElevatedButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('ثبت')),
        ],
      ),
    );
    if (ok == true && titleCtrl.text.trim().isNotEmpty) {
      await _api.post(
        '/api/v1/businesses/${widget.businessId}/office-automation/positions',
        data: {'title': titleCtrl.text.trim(), 'holder_name': holderCtrl.text.trim()},
      );
      _loadAll();
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('اتوماسیون اداری'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _loadAll),
        ],
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(text: 'کارتابل و نامه‌ها'),
            Tab(text: 'واحدهای سازمانی'),
            Tab(text: 'سمت‌ها'),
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
                    _buildLettersTab(),
                    _buildDepartmentsTab(),
                    _buildPositionsTab(),
                  ],
                ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () {
          if (_tabController.index == 0) {
            _showCreateLetterDialog();
          } else if (_tabController.index == 1) {
            _showCreateDepartmentDialog();
          } else {
            _showCreatePositionDialog();
          }
        },
        icon: const Icon(Icons.add),
        label: const Text('جدید'),
      ),
    );
  }

  Widget _buildLettersTab() {
    if (_letters.isEmpty) return const Center(child: Text('هنوز نامه‌ای ثبت نشده است'));
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: _letters.length,
      itemBuilder: (_, i) {
        final item = _letters[i] as Map<String, dynamic>;
        return Card(
          child: ListTile(
            leading: const Icon(Icons.mail_outline),
            title: Text(item['subject'] ?? ''),
            subtitle: Text('${item['letter_number'] ?? ''} • ${item['letter_type'] ?? ''}'),
            trailing: Chip(label: Text(item['status'] ?? '')),
          ),
        );
      },
    );
  }

  Widget _buildDepartmentsTab() {
    if (_departments.isEmpty) return const Center(child: Text('واحد سازمانی ثبت نشده است'));
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: _departments.length,
      itemBuilder: (_, i) {
        final item = _departments[i] as Map<String, dynamic>;
        return Card(
          child: ListTile(
            leading: const Icon(Icons.account_tree_outlined),
            title: Text(item['name'] ?? ''),
          ),
        );
      },
    );
  }

  Widget _buildPositionsTab() {
    if (_positions.isEmpty) return const Center(child: Text('سمت سازمانی ثبت نشده است'));
    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: _positions.length,
      itemBuilder: (_, i) {
        final item = _positions[i] as Map<String, dynamic>;
        return Card(
          child: ListTile(
            leading: const Icon(Icons.badge_outlined),
            title: Text(item['title'] ?? ''),
            subtitle: Text(item['holder_name'] ?? 'بدون متصدی'),
          ),
        );
      },
    );
  }
}
