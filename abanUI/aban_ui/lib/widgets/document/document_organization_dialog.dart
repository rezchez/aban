import 'package:flutter/material.dart';
import 'package:hesabix_ui/core/calendar_controller.dart';
import 'package:hesabix_ui/services/document_service.dart';
import 'package:hesabix_ui/widgets/date_input_field.dart';
import 'package:hesabix_ui/utils/error_extractor.dart';
import 'package:hesabix_ui/utils/snackbar_helper.dart';

class DocumentOrganizationDialog extends StatefulWidget {
  final int businessId;
  final int fiscalYearId;
  final String fiscalYearTitle;
  final DocumentService documentService;
  final CalendarController calendarController;
  final List<int> selectedDocumentIds;
  final VoidCallback onCompleted;

  const DocumentOrganizationDialog({
    super.key,
    required this.businessId,
    required this.fiscalYearId,
    required this.fiscalYearTitle,
    required this.documentService,
    required this.calendarController,
    this.selectedDocumentIds = const [],
    required this.onCompleted,
  });

  @override
  State<DocumentOrganizationDialog> createState() =>
      _DocumentOrganizationDialogState();
}

class _DocumentOrganizationDialogState extends State<DocumentOrganizationDialog>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  bool _loading = false;

  // 1. تنظیمات شماره‌گذاری مجدد
  final _renumberStartController = TextEditingController(text: '1');
  String _renumberDocType = 'all';
  DateTime? _renumberFromDate;
  DateTime? _renumberToDate;

  // 2. تنظیمات استانداردسازی چینش
  DateTime? _stdFromDate;
  DateTime? _stdToDate;

  // 3. تنظیمات ادغام اسناد
  late String _mergeMode;
  String _mergeDocType = 'receipt';
  DateTime? _mergeFromDate;
  DateTime? _mergeToDate;

  final Map<String, String> _docTypes = {
    'all': 'همه انواع اسناد',
    'manual': 'اسناد دستی',
    'receipt': 'اسناد دریافت (بانک و صندوق)',
    'payment': 'اسناد پرداخت (بانک و صندوق)',
    'expense': 'اسناد هزینه',
    'income': 'اسناد درآمد',
    'transfer': 'اسناد انتقال',
    'invoice': 'فاکتورها',
  };

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    if (widget.selectedDocumentIds.length >= 2) {
      _mergeMode = 'selected';
      _tabController.index = 2; // رفتن مستقیم به تب ادغام اگر سندی انتخاب شده باشد
    } else {
      _mergeMode = 'by_date_and_type';
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    _renumberStartController.dispose();
    super.dispose();
  }

  // اجرای شماره‌گذاری مجدد
  Future<void> _handleRenumber() async {
    final startNum = int.tryParse(_renumberStartController.text.trim()) ?? 1;
    if (startNum < 1) {
      SnackBarHelper.showError(context, message: 'شماره شروع باید عدد مثبت باشد');
      return;
    }

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تأیید شماره‌گذاری مجدد'),
        content: Text(
          'آیا از اجرای شماره‌گذاری مجدد اسناد سال مالی «${widget.fiscalYearTitle}» از شماره $startNum اطمینان دارید؟\nاین عملیات شماره اسناد را بر اساس تاریخ وقوع مجدداً مرتب و صعودی خواهد کرد.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('انصراف'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('تأیید و اجرا'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() => _loading = true);
    try {
      final res = await widget.documentService.renumberDocuments(
        businessId: widget.businessId,
        fiscalYearId: widget.fiscalYearId,
        startNumber: startNum,
        fromDate: _renumberFromDate?.toIso8601String().split('T').first,
        toDate: _renumberToDate?.toIso8601String().split('T').first,
        documentTypes: _renumberDocType == 'all' ? null : [_renumberDocType],
      );

      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.show(
          context,
          message: res['message'] ?? 'شماره‌گذاری مجدد با موفقیت انجام شد',
        );
        widget.onCompleted();
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.showError(
          context,
          message: 'خطا در شماره‌گذاری مجدد: ${ErrorExtractor.forContext(e, context)}',
        );
      }
    }
  }

  // اجرای استانداردسازی چینش
  Future<void> _handleStandardizeOrder() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تأیید استانداردسازی چینش اسناد'),
        content: Text(
          'آیا از استانداردسازی چینش اسناد سال مالی «${widget.fiscalYearTitle}» اطمینان دارید؟\nاسناد به ترتیب تاریخ وقوع مرتب شده و توالی شماره‌ها بازتنظیم خواهد شد.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('انصراف'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            child: const Text('تأیید و اجرا'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() => _loading = true);
    try {
      final res = await widget.documentService.standardizeDocumentOrder(
        businessId: widget.businessId,
        fiscalYearId: widget.fiscalYearId,
        fromDate: _stdFromDate?.toIso8601String().split('T').first,
        toDate: _stdToDate?.toIso8601String().split('T').first,
      );

      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.show(
          context,
          message: res['message'] ?? 'استانداردسازی چینش با موفقیت انجام شد',
        );
        widget.onCompleted();
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.showError(
          context,
          message: 'خطا در استانداردسازی: ${ErrorExtractor.forContext(e, context)}',
        );
      }
    }
  }

  // اجرای ادغام اسناد
  Future<void> _handleMerge() async {
    if (_mergeMode == 'selected' && widget.selectedDocumentIds.length < 2) {
      SnackBarHelper.showError(
        context,
        message: 'برای ادغام انتخابی حداقل ۲ سند باید از جدول انتخاب شده باشد',
      );
      return;
    }

    String confirmText = '';
    if (_mergeMode == 'selected') {
      confirmText =
          'آیا از ادغام ${widget.selectedDocumentIds.length} سند انتخاب‌شده در یک سند اطمینان دارید؟';
    } else if (_mergeMode == 'by_date') {
      confirmText = 'آیا از ادغام اسناد هر روز در یک سند تجمیعی اطمینان دارید؟';
    } else if (_mergeMode == 'by_type') {
      confirmText =
          'آیا از ادغام اسناد هم‌نوع ($_mergeDocType) در یک سند تجمیعی اطمینان دارید؟';
    } else {
      confirmText =
          'آیا از ادغام اسناد هم‌نوع در هر روز مشخص (مثلاً اسناد بانک هر روز در یک سند) اطمینان دارید؟';
    }

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تأیید ادغام اسناد'),
        content: Text(
          '$confirmText\n\nتوجه: تمام سطرهای اسناد با حفظ حساب‌ها، تفضیل‌ها و مبالغ در سند تجمیعی قرار گرفته و توازن بدهکار/بستانکار حفظ خواهد شد.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('انصراف'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(ctx, true),
            style: FilledButton.styleFrom(backgroundColor: Colors.amber.shade900),
            child: const Text('تأیید و ادغام'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() => _loading = true);
    try {
      final res = await widget.documentService.mergeDocuments(
        businessId: widget.businessId,
        fiscalYearId: widget.fiscalYearId,
        mergeMode: _mergeMode,
        documentIds: _mergeMode == 'selected' ? widget.selectedDocumentIds : null,
        documentType:
            (_mergeMode == 'by_type' || _mergeMode == 'by_date_and_type')
                ? _mergeDocType
                : null,
        fromDate: _mergeFromDate?.toIso8601String().split('T').first,
        toDate: _mergeToDate?.toIso8601String().split('T').first,
      );

      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.show(
          context,
          message: res['message'] ?? 'ادغام اسناد با موفقیت انجام شد',
        );
        widget.onCompleted();
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loading = false);
        SnackBarHelper.showError(
          context,
          message: 'خطا در ادغام اسناد: ${ErrorExtractor.forContext(e, context)}',
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: Container(
        width: 720,
        height: 580,
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // هدر
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(8),
                  decoration: BoxDecoration(
                    color: cs.primary.withValues(alpha: 0.12),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: Icon(Icons.auto_fix_high, color: cs.primary, size: 24),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'مرتب‌سازی و مدیریت اسناد حسابداری',
                        style: TextStyle(
                          fontSize: 18,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'سال مالی: ${widget.fiscalYearTitle}',
                        style: TextStyle(fontSize: 13, color: cs.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // تب‌ها
            TabBar(
              controller: _tabController,
              labelColor: cs.primary,
              unselectedLabelColor: cs.onSurfaceVariant,
              indicatorColor: cs.primary,
              tabs: const [
                Tab(
                  icon: Icon(Icons.format_list_numbered, size: 20),
                  text: 'شماره‌گذاری مجدد',
                ),
                Tab(
                  icon: Icon(Icons.sort, size: 20),
                  text: 'استانداردسازی بر اساس چینش',
                ),
                Tab(
                  icon: Icon(Icons.call_merge, size: 20),
                  text: 'ادغام اسناد',
                ),
              ],
            ),
            const SizedBox(height: 16),

            // محتوای تب‌ها
            Expanded(
              child: _loading
                  ? const Center(
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          CircularProgressIndicator(),
                          SizedBox(height: 16),
                          Text('در حال پردازش عملیات اسناد...'),
                        ],
                      ),
                    )
                  : TabBarView(
                      controller: _tabController,
                      children: [
                        _buildRenumberTab(cs),
                        _buildStandardizeTab(cs),
                        _buildMergeTab(cs),
                      ],
                    ),
            ),
          ],
        ),
      ),
    );
  }

  // تب 1: شماره‌گذاری مجدد
  Widget _buildRenumberTab(ColorScheme cs) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.blue.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.blue.withValues(alpha: 0.2)),
            ),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline, color: Colors.blue, size: 20),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'این عملیات اسناد را به ترتیب تاریخ وقوع مرتب کرده و کدهای اسناد را از شماره شروع انتخابی به ترتیب و بدون فاصله بازنویسی می‌کند.',
                    style: TextStyle(fontSize: 13, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // انتخاب نوع سند
          DropdownButtonFormField<String>(
            value: _renumberDocType,
            decoration: const InputDecoration(
              labelText: 'نوع سند برای شماره‌گذاری مجدد',
              border: OutlineInputBorder(),
              isDense: true,
            ),
            items: _docTypes.entries
                .map((e) => DropdownMenuItem(value: e.key, child: Text(e.value)))
                .toList(),
            onChanged: (v) => setState(() => _renumberDocType = v ?? 'all'),
          ),
          const SizedBox(height: 14),

          // شماره شروع
          TextFormField(
            controller: _renumberStartController,
            decoration: const InputDecoration(
              labelText: 'شماره شروع',
              hintText: 'پیش‌فرض: 1',
              border: OutlineInputBorder(),
              isDense: true,
            ),
            keyboardType: TextInputType.number,
          ),
          const SizedBox(height: 14),

          // فیلتر بازه تاریخی اختیاری
          Row(
            children: [
              Expanded(
                child: DateInputField(
                  labelText: 'از تاریخ (اختیاری)',
                  value: _renumberFromDate,
                  onChanged: (d) => setState(() => _renumberFromDate = d),
                  calendarController: widget.calendarController,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: DateInputField(
                  labelText: 'تا تاریخ (اختیاری)',
                  value: _renumberToDate,
                  onChanged: (d) => setState(() => _renumberToDate = d),
                  calendarController: widget.calendarController,
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),

          FilledButton.icon(
            onPressed: _loading ? null : _handleRenumber,
            icon: const Icon(Icons.play_arrow),
            label: const Text('اجرای شماره‌گذاری مجدد اسناد'),
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ],
      ),
    );
  }

  // تب 2: استانداردسازی چینش
  Widget _buildStandardizeTab(ColorScheme cs) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.green.withValues(alpha: 0.08),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.green.withValues(alpha: 0.2)),
            ),
            child: const Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.check_circle_outline, color: Colors.green, size: 20),
                SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'استانداردسازی چینش اسناد، توالی زمانی رخدادها را با شماره اسناد هماهنگ می‌سازد. اسناد بر اساس تاریخ وقوع منظم شده و توالی عددی ۱، ۲، ۳، ... دریافت می‌کنند.',
                    style: TextStyle(fontSize: 13, height: 1.4),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          Row(
            children: [
              Expanded(
                child: DateInputField(
                  labelText: 'از تاریخ (اختیاری)',
                  value: _stdFromDate,
                  onChanged: (d) => setState(() => _stdFromDate = d),
                  calendarController: widget.calendarController,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: DateInputField(
                  labelText: 'تا تاریخ (اختیاری)',
                  value: _stdToDate,
                  onChanged: (d) => setState(() => _stdToDate = d),
                  calendarController: widget.calendarController,
                ),
              ),
            ],
          ),
          const SizedBox(height: 32),

          FilledButton.icon(
            onPressed: _loading ? null : _handleStandardizeOrder,
            icon: const Icon(Icons.auto_awesome),
            label: const Text('اجرای استانداردسازی چینش اسناد'),
            style: FilledButton.styleFrom(
              backgroundColor: Colors.teal.shade700,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ],
      ),
    );
  }

  // تب 3: ادغام اسناد
  Widget _buildMergeTab(ColorScheme cs) {
    final hasSelected = widget.selectedDocumentIds.length >= 2;

    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.amber.withValues(alpha: 0.1),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.amber.withValues(alpha: 0.3)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.warning_amber_rounded, color: Colors.amber.shade900, size: 20),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'ادغام اسناد برای کاهش تعداد اسناد حسابداری طراحی شده است. اسناد مشخص‌شده تجمیع شده و تمامی سطرهای بدهکار و بستانکار آنها در یک سند واحد ادغام می‌گردند.',
                    style: TextStyle(
                      fontSize: 13,
                      height: 1.4,
                      color: Colors.amber.shade900,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // انتخاب حالت ادغام
          DropdownButtonFormField<String>(
            value: _mergeMode,
            decoration: const InputDecoration(
              labelText: 'روش و مبنای ادغام اسناد',
              border: OutlineInputBorder(),
              isDense: true,
            ),
            items: [
              if (hasSelected)
                DropdownMenuItem(
                  value: 'selected',
                  child: Text(
                    'ادغام اسناد انتخاب‌شده در جدول (${widget.selectedDocumentIds.length} سند)',
                    style: const TextStyle(fontWeight: FontWeight.bold),
                  ),
                ),
              const DropdownMenuItem(
                value: 'by_date_and_type',
                child: Text('ترکیبی: اسناد هم‌نوع در هر روز (مثلاً اسناد بانک در یک روز)'),
              ),
              const DropdownMenuItem(
                value: 'by_date',
                child: Text('بر اساس تاریخ: اسناد هر روز در یک سند روزانه'),
              ),
              const DropdownMenuItem(
                value: 'by_type',
                child: Text('بر اساس نوع سند: اسناد هم‌نوع در دوره مشخص'),
              ),
            ],
            onChanged: (v) => setState(() => _mergeMode = v ?? 'by_date_and_type'),
          ),
          const SizedBox(height: 14),

          // نوع سند (اگر ترکیبی یا نوع سند باشد)
          if (_mergeMode == 'by_type' || _mergeMode == 'by_date_and_type') ...[
            DropdownButtonFormField<String>(
              value: _mergeDocType,
              decoration: const InputDecoration(
                labelText: 'نوع سند هدف برای ادغام',
                border: OutlineInputBorder(),
                isDense: true,
              ),
              items: const [
                DropdownMenuItem(value: 'receipt', child: Text('اسناد دریافت و بانک')),
                DropdownMenuItem(value: 'payment', child: Text('اسناد پرداخت و بانک')),
                DropdownMenuItem(value: 'expense', child: Text('اسناد هزینه')),
                DropdownMenuItem(value: 'income', child: Text('اسناد درآمد')),
                DropdownMenuItem(value: 'transfer', child: Text('اسناد انتقال')),
                DropdownMenuItem(value: 'manual', child: Text('اسناد دستی')),
              ],
              onChanged: (v) => setState(() => _mergeDocType = v ?? 'receipt'),
            ),
            const SizedBox(height: 14),
          ],

          // بازه تاریخی
          if (_mergeMode != 'selected') ...[
            Row(
              children: [
                Expanded(
                  child: DateInputField(
                    labelText: 'از تاریخ (اختیاری)',
                    value: _mergeFromDate,
                    onChanged: (d) => setState(() => _mergeFromDate = d),
                    calendarController: widget.calendarController,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: DateInputField(
                    labelText: 'تا تاریخ (اختیاری)',
                    value: _mergeToDate,
                    onChanged: (d) => setState(() => _mergeToDate = d),
                    calendarController: widget.calendarController,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 14),
          ],

          const SizedBox(height: 16),

          FilledButton.icon(
            onPressed: _loading ? null : _handleMerge,
            icon: const Icon(Icons.call_merge),
            label: Text(
              _mergeMode == 'selected'
                  ? 'ادغام ${widget.selectedDocumentIds.length} سند انتخاب‌شده'
                  : 'اجرای ادغام اسناد',
            ),
            style: FilledButton.styleFrom(
              backgroundColor: Colors.amber.shade900,
              foregroundColor: Colors.white,
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
          ),
        ],
      ),
    );
  }
}
