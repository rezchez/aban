import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:file_picker/file_picker.dart';
import 'package:file_saver/file_saver.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import 'package:hesabix_ui/services/business_migration_service.dart';
import 'package:hesabix_ui/utils/snackbar_helper.dart';

class BusinessMigrationPage extends StatefulWidget {
  final int businessId;
  const BusinessMigrationPage({super.key, required this.businessId});

  @override
  State<BusinessMigrationPage> createState() => _BusinessMigrationPageState();
}

class _BusinessMigrationPageState extends State<BusinessMigrationPage>
    with SingleTickerProviderStateMixin {
  final BusinessMigrationService _service = BusinessMigrationService();
  final ApiClient _apiClient = ApiClient();

  late TabController _tabController;
  int _currentStep = 0; // 0: Select Source, 1: Upload File, 2: Pre-flight Analysis, 3: Execution/Summary

  bool _loading = false;
  String? _error;

  List<Map<String, dynamic>> _profiles = [];
  String _selectedSourceId = 'universal_excel';

  // File
  String? _selectedFileName;
  Uint8List? _selectedFileBytes;
  int _selectedFileSize = 0;

  // Fiscal Years
  List<Map<String, dynamic>> _fiscalYears = [];
  int? _selectedFiscalYearId;

  // Pre-flight Analysis Result
  Map<String, dynamic>? _analysisResult;
  bool _isAnalyzing = false;

  // Migration Options
  bool _isIncremental = true;
  bool _autoCreateOpeningBalance = false;

  // Migration Execution Result
  bool _isExecuting = false;
  Map<String, dynamic>? _executionResult;

  // History
  List<Map<String, dynamic>> _history = [];
  bool _loadingHistory = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this);
    _loadInitialData();
  }

  @override
  void dispose() {
    _tabController.dispose();
    super.dispose();
  }

  Future<void> _loadInitialData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final profiles = await _service.getProfiles(widget.businessId);
      final fyRes = await _apiClient.get<Map<String, dynamic>>(
        '/api/v1/business/${widget.businessId}/fiscal-years',
      );
      final fyItems = (fyRes.data?['data']?['items'] as List?)?.cast<Map<String, dynamic>>() ?? [];

      int? defaultFyId;
      if (fyItems.isNotEmpty) {
        final lastFy = fyItems.firstWhere(
          (fy) => fy['is_last'] == true,
          orElse: () => fyItems.first,
        );
        defaultFyId = lastFy['id'] as int?;
      }

      setState(() {
        _profiles = profiles.isNotEmpty ? profiles : _fallbackProfiles();
        _fiscalYears = fyItems;
        _selectedFiscalYearId = defaultFyId;
      });
      _loadHistory();
    } catch (e) {
      setState(() {
        _profiles = _fallbackProfiles();
        _error = 'خطا در بارگذاری اولیه: $e';
      });
    } finally {
      setState(() {
        _loading = false;
      });
    }
  }

  Future<void> _loadHistory() async {
    setState(() => _loadingHistory = true);
    try {
      final list = await _service.getMigrationHistory(widget.businessId);
      setState(() => _history = list);
    } catch (e) {
      debugPrint('History load error: $e');
    } finally {
      setState(() => _loadingHistory = false);
    }
  }

  List<Map<String, dynamic>> _fallbackProfiles() {
    return [
      {
        'id': 'universal_excel',
        'name': 'پکیج جامع اکسل / CSV (استاندارد حسابداری)',
        'description': 'فایل اکسل استاندارد چندبرگه شامل اشخاص، کالاها، کدینگ، بانک، اسناد و فاکتورها.',
        'icon': 'table_chart_rounded',
        'badge': 'توصیه شده',
        'has_template': true,
      },
      {
        'id': 'sepidar',
        'name': 'سپیدار سیستم (همکاران سیستم)',
        'description': 'انتقال طرف‌حساب‌ها، کالاها، اسناد حسابداری و فاکتورهای نرم‌افزار سپیدار.',
        'icon': 'account_balance_wallet_rounded',
        'badge': 'رایج',
        'has_template': false,
      },
      {
        'id': 'holoo',
        'name': 'هلو (Holoo)',
        'description': 'پشتیبان و اکسل‌های هلو شامل اشخاص (C_Ashkhas)، کالاها (C_Kala) و اسناد.',
        'icon': 'inventory_2_rounded',
        'badge': 'رایج',
        'has_template': false,
      },
      {
        'id': 'parsian',
        'name': 'پارسیان (Parsian)',
        'description': 'پشتیبان یا خروجی اکسل پارسیان شامل سرفصل‌ها، اشخاص، کالا و اسناد.',
        'icon': 'receipt_long_rounded',
        'badge': 'پشتیبانی شده',
        'has_template': false,
      },
      {
        'id': 'shaygan',
        'name': 'شایگان سیستم / حسابگر',
        'description': 'انتقال اطلاعات سیستم مالی حسابگر با تطبیق خودکار سرفصل‌ها و آرتیکل‌ها.',
        'icon': 'domain_rounded',
        'badge': 'پشتیبانی شده',
        'has_template': false,
      },
      {
        'id': 'mahak',
        'name': 'محک (Mahak)',
        'description': 'خروجی اکسل یا JSON نرم‌افزار مالی و صندوق مکانیزه محک.',
        'icon': 'point_of_sale_rounded',
        'badge': 'پشتیبانی شده',
        'has_template': false,
      },
      {
        'id': 'hamoun',
        'name': 'نرم‌افزار مالی هامون (Hamoun)',
        'description': 'پشتیبانی مستقیم از بکاپ‌های دیتابیس هامون (.bak) و فایل‌های اکسل/اکسس شامل سرفصل‌ها، تفصیلی‌ها، بانک‌ها و اسناد.',
        'icon': 'account_balance_rounded',
        'badge': 'بکاپ BAK / دیتابیس',
        'has_template': false,
      },
      {
        'id': 'payvast',
        'name': 'پیوست (گروه نرم‌افزاری پیوست)',
        'description': 'انتقال اطلاعات سیستم جامع مالی و حسابداری پیوست شامل سرفصل‌ها، تفصیلی‌ها، اشخاص، دفاتر روزنامه و دفتر تفصیلی/تفضیل و اسناد حسابداری.',
        'icon': 'account_tree_rounded',
        'badge': 'دفتر تفصیلی / سازمانی',
        'has_template': false,
      },
      {
        'id': 'hesabix_delta',
        'name': 'آبان (بکاپ قبلی / فایل افزایشی HBX)',
        'description': 'استقرار افزایشی بکاپ‌های آبان بدون تکرار موارد موجود و تکمیل اطلاعات.',
        'icon': 'sync_alt_rounded',
        'badge': 'آبان',
        'has_template': false,
      },
    ];
  }

  void _showSnackBar(String message, {bool isError = false}) {
    if (!mounted) return;
    SnackBarHelper.show(context, message: message, isError: isError);
  }

  Future<void> _downloadTemplate() async {
    try {
      _showSnackBar('در حال تولید و آماده‌سازی فایل قالب اکسل...');
      final bytes = await _service.downloadTemplate(widget.businessId);
      await FileSaver.instance.saveFile(
        name: 'قالب_استاندارد_مهاجرت_به_آبان',
        bytes: bytes,
        ext: 'xlsx',
        mimeType: MimeType.microsoftExcel,
      );
      if (mounted) {
        _showSnackBar('قالب استاندارد اکسل با موفقیت دانلود شد');
      }
    } catch (e) {
      if (mounted) {
        _showSnackBar('خطا در دانلود قالب: $e', isError: true);
      }
    }
  }

  Future<void> _pickFile() async {
    try {
      final res = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: const ['xlsx', 'xls', 'zip', 'csv', 'json', 'hbx', 'sql', 'bak'],
        withData: true,
      );
      if (res != null && res.files.isNotEmpty) {
        final f = res.files.first;
        if (f.bytes == null) {
          _showSnackBar('محتوای فایل خوانده نشد', isError: true);
          return;
        }
        setState(() {
          _selectedFileName = f.name;
          _selectedFileBytes = f.bytes;
          _selectedFileSize = f.size;
          _analysisResult = null;
        });
      }
    } catch (e) {
      _showSnackBar('خطا در انتخاب فایل: $e', isError: true);
    }
  }

  Future<void> _runAnalysis() async {
    if (_selectedFileBytes == null || _selectedFileName == null) {
      _showSnackBar('لطفاً ابتدا فایل بکاپ یا اکسل را انتخاب کنید', isError: true);
      return;
    }
    if (_selectedFiscalYearId == null) {
      _showSnackBar('لطفاً سال مالی هدف را انتخاب کنید', isError: true);
      return;
    }

    setState(() {
      _isAnalyzing = true;
      _error = null;
    });

    try {
      final res = await _service.analyzeBackupFile(
        widget.businessId,
        fileBytes: _selectedFileBytes!,
        filename: _selectedFileName!,
        sourceSystem: _selectedSourceId,
        fiscalYearId: _selectedFiscalYearId!,
      );
      setState(() {
        _analysisResult = res;
        _currentStep = 2; // Move to pre-flight review
      });
      if (mounted) {
        _showSnackBar('تحلیل هوشمند فایل با موفقیت انجام شد');
      }
    } catch (e) {
      setState(() {
        _error = 'خطا در تحلیل پیش‌پرواز فایل: $e';
      });
      if (mounted) {
        _showSnackBar('خطا در تحلیل فایل: $e', isError: true);
      }
    } finally {
      setState(() {
        _isAnalyzing = false;
      });
    }
  }

  Future<void> _executeMigration() async {
    if (_selectedFileBytes == null || _selectedFileName == null || _selectedFiscalYearId == null) {
      return;
    }

    final confirm = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Row(
          children: [
            Icon(Icons.warning_amber_rounded, color: Colors.orange, size: 28),
            SizedBox(width: 8),
            Text('تأیید نهایی استقرار اطلاعات'),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              _isIncremental
                  ? 'عملیات در حالت «ادامه بکاپ قبل» اجرا خواهد شد. رکوردهای موجود دست‌نخورده باقی می‌مانند و فقط موارد جدید ثبت می‌گردند.'
                  : 'تمامی اطلاعات موجود در فایل به سیستم منتقل خواهند شد.',
              style: const TextStyle(height: 1.5),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.blue.withOpacity(0.08),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Text(
                'تعداد رکوردهای جدید جهت ثبت: ${_analysisResult?['total_new_records_to_import'] ?? 0}\nتعداد رکوردهای تکراری رد شونده: ${_analysisResult?['total_existing_records_to_skip'] ?? 0}',
                style: const TextStyle(fontWeight: FontWeight.bold, height: 1.4),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('انصراف'),
          ),
          FilledButton.icon(
            onPressed: () => Navigator.pop(ctx, true),
            icon: const Icon(Icons.check),
            label: const Text('تأیید و اجرای استقرار'),
          ),
        ],
      ),
    );

    if (confirm != true) return;

    setState(() {
      _isExecuting = true;
      _currentStep = 3;
      _error = null;
    });

    try {
      final res = await _service.executeMigration(
        widget.businessId,
        fileBytes: _selectedFileBytes!,
        filename: _selectedFileName!,
        sourceSystem: _selectedSourceId,
        fiscalYearId: _selectedFiscalYearId!,
        isIncremental: _isIncremental,
        autoCreateOpeningBalance: _autoCreateOpeningBalance,
      );
      setState(() {
        _executionResult = res;
      });
      _loadHistory();
      if (mounted) {
        _showSnackBar('استقرار اطلاعات با موفقیت کامل انجام شد!');
      }
    } catch (e) {
      setState(() {
        _error = 'خطا در اجرای استقرار: $e';
      });
      if (mounted) {
        _showSnackBar('خطا در استقرار: $e', isError: true);
      }
    } finally {
      setState(() {
        _isExecuting = false;
      });
    }
  }

  void _resetWizard() {
    setState(() {
      _currentStep = 0;
      _selectedFileName = null;
      _selectedFileBytes = null;
      _selectedFileSize = 0;
      _analysisResult = null;
      _executionResult = null;
      _error = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final colorScheme = theme.colorScheme;

    return Scaffold(
      appBar: AppBar(
        title: const Text('مهاجرت به آبان (استقرار از سایر نرم‌افزارها)'),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          tooltip: 'بازگشت',
          onPressed: () {
            if (Navigator.canPop(context)) {
              Navigator.pop(context);
            } else {
              context.go('/business/${widget.businessId}/settings/backup');
            }
          },
        ),
        actions: [
          OutlinedButton.icon(
            onPressed: _downloadTemplate,
            icon: const Icon(Icons.download_rounded, size: 18),
            label: const Text('دانلود قالب استاندارد اکسل'),
            style: OutlinedButton.styleFrom(
              foregroundColor: colorScheme.primary,
              side: BorderSide(color: colorScheme.primary.withOpacity(0.5)),
            ),
          ),
          const SizedBox(width: 12),
        ],
        bottom: TabBar(
          controller: _tabController,
          tabs: const [
            Tab(icon: Icon(Icons.transform_rounded), text: 'ویزارد استقرار جدید'),
            Tab(icon: Icon(Icons.history_rounded), text: 'تاریخچه مهاجرت‌ها'),
          ],
        ),
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : TabBarView(
              controller: _tabController,
              children: [
                _buildWizardView(theme),
                _buildHistoryView(theme),
              ],
            ),
    );
  }

  Widget _buildWizardView(ThemeData theme) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(20),
      child: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 1000),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildTopBanner(theme),
              const SizedBox(height: 20),
              _buildStepperHeader(theme),
              const SizedBox(height: 24),
              if (_error != null) ...[
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.errorContainer,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: theme.colorScheme.error.withOpacity(0.4)),
                  ),
                  child: Row(
                    children: [
                      Icon(Icons.error_outline, color: theme.colorScheme.error),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Text(
                          _error!,
                          style: TextStyle(color: theme.colorScheme.onErrorContainer),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
              ],
              _buildStepContent(theme),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildTopBanner(ThemeData theme) {
    return Card(
      elevation: 0,
      color: theme.colorScheme.primaryContainer.withOpacity(0.4),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: theme.colorScheme.primary.withOpacity(0.2)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: theme.colorScheme.primary,
                borderRadius: BorderRadius.circular(12),
              ),
              child: const Icon(Icons.auto_fix_high_rounded, color: Colors.white, size: 28),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'استقرار و یکپارچه‌سازی آسان سوابق مالی در آبان',
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: theme.colorScheme.onPrimaryContainer,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'با این قابلیت می‌توانید فایل‌های پشتیبان یا خروجی‌های هامون، هلو، سپیدار، پارسیان، شایگان، محک و فایل جامع اکسل را بدون نگرانی از ثبت رکوردهای تکراری، به طور افزایشی (ادامه‌ی بکاپ قبلی) به آبان منتقل نمایید.',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: theme.colorScheme.onPrimaryContainer.withOpacity(0.85),
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildStepperHeader(ThemeData theme) {
    final steps = [
      {'title': 'انتخاب سیستم', 'icon': Icons.apps_rounded},
      {'title': 'بارگذاری فایل', 'icon': Icons.upload_file_rounded},
      {'title': 'تحلیل و تطبیق', 'icon': Icons.analytics_outlined},
      {'title': 'استقرار نهایی', 'icon': Icons.task_alt_rounded},
    ];

    return Row(
      children: List.generate(steps.length * 2 - 1, (index) {
        if (index.isOdd) {
          final stepBefore = index ~/ 2;
          final isPassed = _currentStep > stepBefore;
          return Expanded(
            child: Container(
              height: 3,
              color: isPassed ? theme.colorScheme.primary : Colors.grey.withOpacity(0.3),
            ),
          );
        }

        final stepIdx = index ~/ 2;
        final isActive = _currentStep == stepIdx;
        final isCompleted = _currentStep > stepIdx;

        return InkWell(
          onTap: () {
            if (isCompleted && !_isExecuting) {
              setState(() => _currentStep = stepIdx);
            }
          },
          borderRadius: BorderRadius.circular(8),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
            child: Row(
              children: [
                CircleAvatar(
                  radius: 16,
                  backgroundColor: isActive
                      ? theme.colorScheme.primary
                      : isCompleted
                          ? theme.colorScheme.primary.withOpacity(0.8)
                          : Colors.grey.withOpacity(0.2),
                  foregroundColor: isActive || isCompleted ? Colors.white : Colors.grey,
                  child: Icon(
                    isCompleted ? Icons.check : (steps[stepIdx]['icon'] as IconData),
                    size: 16,
                  ),
                ),
                const SizedBox(width: 8),
                Text(
                  steps[stepIdx]['title'] as String,
                  style: TextStyle(
                    fontWeight: isActive ? FontWeight.bold : FontWeight.normal,
                    color: isActive
                        ? theme.colorScheme.primary
                        : isCompleted
                            ? theme.colorScheme.onSurface
                            : Colors.grey,
                  ),
                ),
              ],
            ),
          ),
        );
      }),
    );
  }

  Widget _buildStepContent(ThemeData theme) {
    switch (_currentStep) {
      case 0:
        return _buildStep1SelectSource(theme);
      case 1:
        return _buildStep2UploadFile(theme);
      case 2:
        return _buildStep3PreflightReview(theme);
      case 3:
        return _buildStep4ExecutionSummary(theme);
      default:
        return const SizedBox();
    }
  }

  // STEP 1: Select Source System
  Widget _buildStep1SelectSource(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '۱. نرم‌افزار مالی مبدأ را انتخاب کنید',
          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 12),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
            crossAxisCount: 2,
            crossAxisSpacing: 12,
            mainAxisSpacing: 12,
            childAspectRatio: 2.8,
          ),
          itemCount: _profiles.length,
          itemBuilder: (ctx, idx) {
            final p = _profiles[idx];
            final isSelected = p['id'] == _selectedSourceId;
            return InkWell(
              onTap: () => setState(() => _selectedSourceId = p['id'] as String),
              borderRadius: BorderRadius.circular(12),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: isSelected ? theme.colorScheme.primary : Colors.grey.withOpacity(0.25),
                    width: isSelected ? 2 : 1,
                  ),
                  color: isSelected ? theme.colorScheme.primary.withOpacity(0.06) : null,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    CircleAvatar(
                      backgroundColor: isSelected
                          ? theme.colorScheme.primary
                          : theme.colorScheme.surfaceContainerHighest,
                      foregroundColor: isSelected ? Colors.white : theme.colorScheme.primary,
                      radius: 20,
                      child: Icon(_getIconData(p['icon'] as String?), size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  p['name'] as String,
                                  style: TextStyle(
                                    fontWeight: isSelected ? FontWeight.bold : FontWeight.w600,
                                    fontSize: 14,
                                  ),
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                              if (p['badge'] != null)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: isSelected
                                        ? theme.colorScheme.primary
                                        : Colors.grey.withOpacity(0.2),
                                    borderRadius: BorderRadius.circular(4),
                                  ),
                                  child: Text(
                                    p['badge'] as String,
                                    style: TextStyle(
                                      fontSize: 10,
                                      color: isSelected ? Colors.white : Colors.grey[700],
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 4),
                          Text(
                            p['description'] as String,
                            style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey[600]),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 24),
        Row(
          mainAxisAlignment: MainAxisAlignment.end,
          children: [
            FilledButton.icon(
              onPressed: () => setState(() => _currentStep = 1),
              icon: const Icon(Icons.arrow_forward),
              label: const Text('مرحله بعد: بارگذاری فایل'),
            ),
          ],
        ),
      ],
    );
  }

  // STEP 2: Upload File
  Widget _buildStep2UploadFile(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '۲. فایل خروجی یا بکاپ نرم‌افزار مبدأ را انتخاب کنید',
          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(28),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(
              color: theme.colorScheme.primary.withOpacity(0.5),
              width: 1.8,
              strokeAlign: BorderSide.strokeAlignInside,
            ),
            color: theme.colorScheme.surfaceContainerHighest.withOpacity(0.3),
          ),
          child: Column(
            children: [
              Icon(Icons.cloud_upload_outlined, size: 54, color: theme.colorScheme.primary),
              const SizedBox(height: 12),
              Text(
                'فایل اکسل (.xlsx/.xls)، فشرده (.zip)، متنی (.csv) یا بکاپ (.hbx/.json) را انتخاب کنید',
                style: theme.textTheme.bodyMedium?.copyWith(fontWeight: FontWeight.w500),
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 16),
              FilledButton.tonalIcon(
                onPressed: _pickFile,
                icon: const Icon(Icons.folder_open_rounded),
                label: const Text('انتخاب فایل از حافظه دستگاه'),
              ),
              if (_selectedFileName != null) ...[
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: theme.colorScheme.surface,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: Colors.grey.withOpacity(0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.insert_drive_file_rounded, color: Colors.blue),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _selectedFileName!,
                              style: const TextStyle(fontWeight: FontWeight.bold),
                              overflow: TextOverflow.ellipsis,
                            ),
                            Text(
                              'حجم: ${(_selectedFileSize / 1024).toStringAsFixed(1)} کیلوبایت',
                              style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey[600]),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        tooltip: 'حذف و انتخاب مجدد',
                        icon: const Icon(Icons.close),
                        onPressed: () => setState(() {
                          _selectedFileName = null;
                          _selectedFileBytes = null;
                        }),
                      ),
                    ],
                  ),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(height: 20),
        // انتخاب سال مالی هدف
        Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Colors.grey.withOpacity(0.2)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                const Icon(Icons.calendar_month_rounded, color: Colors.indigo),
                const SizedBox(width: 12),
                const Text('سال مالی هدف جهت استقرار اسناد:', style: TextStyle(fontWeight: FontWeight.w600)),
                const SizedBox(width: 16),
                Expanded(
                  child: DropdownButtonFormField<int>(
                    value: _selectedFiscalYearId,
                    decoration: const InputDecoration(
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    ),
                    items: _fiscalYears.map((fy) {
                      return DropdownMenuItem<int>(
                        value: fy['id'] as int?,
                        child: Text('${fy['title']} (شناسه ${fy['id']})'),
                      );
                    }).toList(),
                    onChanged: (val) => setState(() => _selectedFiscalYearId = val),
                  ),
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 24),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            OutlinedButton.icon(
              onPressed: () => setState(() => _currentStep = 0),
              icon: const Icon(Icons.arrow_back),
              label: const Text('مرحله قبل'),
            ),
            FilledButton.icon(
              onPressed: _selectedFileBytes != null && !_isAnalyzing ? _runAnalysis : null,
              icon: _isAnalyzing
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                    )
                  : const Icon(Icons.analytics_rounded),
              label: Text(_isAnalyzing ? 'در حال تحلیل...' : 'تحلیل هوشمند فایل و پیش‌نمایش'),
            ),
          ],
        ),
      ],
    );
  }

  // STEP 3: Preflight Review & Incremental Settings
  Widget _buildStep3PreflightReview(ThemeData theme) {
    if (_analysisResult == null) {
      return const Center(child: Text('اطلاعات تحلیلی یافت نشد'));
    }

    final totalNew = _analysisResult!['total_new_records_to_import'] ?? 0;
    final totalExisting = _analysisResult!['total_existing_records_to_skip'] ?? 0;
    final totalInFile = _analysisResult!['total_records_in_file'] ?? 0;
    final entities = (_analysisResult!['entities'] as Map?)?.cast<String, dynamic>() ?? {};
    final warnings = (_analysisResult!['warnings'] as List?)?.cast<String>() ?? [];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          '۳. پیش‌نمایش تحلیل و تنظیمات الحاق افزایشی',
          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 12),

        // بخش اختصاصی تنظیم ادامه بکاپ قبل (Incremental Switch)
        Card(
          elevation: 1,
          color: Colors.green.withOpacity(0.06),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Colors.green.withOpacity(0.4)),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
            child: SwitchListTile(
              value: _isIncremental,
              onChanged: (v) => setState(() => _isIncremental = v),
              activeColor: Colors.green[700],
              title: const Row(
                children: [
                  Icon(Icons.add_task_rounded, color: Colors.green),
                  SizedBox(width: 8),
                  Text(
                    'ادامه بکاپ قبل - فقط موارد جدید (حالت افزایشی هوشمند)',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                  ),
                ],
              ),
              subtitle: const Padding(
                padding: EdgeInsets.only(top: 4),
                child: Text(
                  'با فعال ماندن این گزینه، رکوردهایی که قبلاً ثبت شده‌اند (اسناد دارای شماره مشابه، اشخاص و کالاهای هم‌نام/هم‌کد) دوباره اضافه نمی‌شوند و تنها داده‌های جدید فایل به عنوان ادامه عملیات مالی الحاق می‌گردند.',
                  style: TextStyle(height: 1.4),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 16),

        // 3 KPI Cards
        Row(
          children: [
            Expanded(
              child: _buildMetricCard(
                title: 'رکوردهای جدید جهت ثبت',
                count: '$totalNew',
                subtitle: 'الحاق و ثبت در دیتابیس',
                color: Colors.green[700]!,
                icon: Icons.fiber_new_rounded,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _buildMetricCard(
                title: 'رکوردهای موجود (تکراری)',
                count: '$totalExisting',
                subtitle: 'رد شدن در حالت افزایشی',
                color: Colors.blue[700]!,
                icon: Icons.copy_rounded,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: _buildMetricCard(
                title: 'کل رکوردهای فایل',
                count: '$totalInFile',
                subtitle: 'شناسایی شده در تمامی جداول',
                color: Colors.grey[800]!,
                icon: Icons.list_alt_rounded,
              ),
            ),
          ],
        ),
        const SizedBox(height: 20),

        // Breakdown Table
        Text('ریز تفکیک رکوردهای استخراج‌شده:', style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.bold)),
        const SizedBox(height: 8),
        Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Colors.grey.withOpacity(0.2)),
          ),
          child: ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            itemCount: entities.length,
            separatorBuilder: (_, __) => const Divider(height: 1),
            itemBuilder: (ctx, i) {
              final key = entities.keys.elementAt(i);
              final item = entities[key] as Map<String, dynamic>;
              final title = item['title'] ?? key;
              final total = item['total'] ?? 0;
              final existing = item['existing'] ?? 0;
              final newCnt = item['new'] ?? 0;

              return ListTile(
                leading: CircleAvatar(
                  backgroundColor: theme.colorScheme.primaryContainer,
                  foregroundColor: theme.colorScheme.primary,
                  radius: 16,
                  child: Text('${i + 1}'),
                ),
                title: Text(title as String, style: const TextStyle(fontWeight: FontWeight.bold)),
                subtitle: Text('کل در فایل: $total رکورد'),
                trailing: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.green.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text('جدید: $newCnt', style: TextStyle(color: Colors.green[800], fontWeight: FontWeight.bold)),
                    ),
                    const SizedBox(width: 8),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: Colors.blue.withOpacity(0.12),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Text('موجود: $existing', style: TextStyle(color: Colors.blue[800])),
                    ),
                  ],
                ),
              );
            },
          ),
        ),

        if (warnings.isNotEmpty) ...[
          const SizedBox(height: 16),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: Colors.orange.withOpacity(0.1),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: Colors.orange.withOpacity(0.3)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.warning_amber_rounded, color: Colors.orange, size: 20),
                    SizedBox(width: 6),
                    Text('هشدارهای بررسی ساختار:', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.orange)),
                  ],
                ),
                const SizedBox(height: 6),
                ...warnings.map((w) => Text('• $w', style: const TextStyle(fontSize: 12, height: 1.4))),
              ],
            ),
          ),
        ],

        const SizedBox(height: 24),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            OutlinedButton.icon(
              onPressed: () => setState(() => _currentStep = 1),
              icon: const Icon(Icons.arrow_back),
              label: const Text('مرحله قبل'),
            ),
            FilledButton.icon(
              onPressed: _executeMigration,
              icon: const Icon(Icons.play_arrow_rounded),
              style: FilledButton.styleFrom(backgroundColor: Colors.green[700]),
              label: const Text('تأیید و اجرای نهایی استقرار اطلاعات'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildMetricCard({
    required String title,
    required String count,
    required String subtitle,
    required Color color,
    required IconData icon,
  }) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: color.withOpacity(0.08),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: color.withOpacity(0.3)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: color, size: 20),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  title,
                  style: TextStyle(color: color, fontWeight: FontWeight.bold, fontSize: 13),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            count,
            style: TextStyle(fontSize: 26, fontWeight: FontWeight.bold, color: color),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            style: TextStyle(fontSize: 11, color: Colors.grey[700]),
          ),
        ],
      ),
    );
  }

  // STEP 4: Execution & Summary
  Widget _buildStep4ExecutionSummary(ThemeData theme) {
    if (_isExecuting) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 40),
          child: Column(
            children: [
              const CircularProgressIndicator(),
              const SizedBox(height: 20),
              Text(
                'در حال استقرار اطلاعات روی پایگاه داده آبان...',
                style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 8),
              const Text('لطفاً تا اتمام کامل عملیات و ذخیره سوابق منتظر بمانید.'),
            ],
          ),
        ),
      );
    }

    final stats = (_executionResult?['stats'] as Map?)?.cast<String, dynamic>() ?? {};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: Colors.green.withOpacity(0.08),
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: Colors.green.withOpacity(0.3)),
          ),
          child: Column(
            children: [
              const CircleAvatar(
                radius: 36,
                backgroundColor: Colors.green,
                child: Icon(Icons.done_all_rounded, color: Colors.white, size: 40),
              ),
              const SizedBox(height: 16),
              Text(
                'استقرار اطلاعات با موفقیت کامل انجام شد!',
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.bold,
                  color: Colors.green[800],
                ),
              ),
              const SizedBox(height: 8),
              Text(
                'داده‌های جدید با موفقیت به سیستم الحاق شدند و رکوردهای تکراری نادیده گرفته شدند.',
                style: TextStyle(color: Colors.green[900]),
              ),
              const SizedBox(height: 20),
              Wrap(
                spacing: 12,
                runSpacing: 8,
                alignment: WrapAlignment.center,
                children: [
                  _buildStatChip('اشخاص جدید', stats['persons_added']),
                  _buildStatChip('کالاهای جدید', stats['products_added']),
                  _buildStatChip('بانک و صندوق جدید', stats['banks_added']),
                  _buildStatChip('اسناد حسابداری جدید', stats['documents_added']),
                  _buildStatChip('فاکتورهای جدید', stats['invoices_added']),
                  _buildStatChip('چک‌های جدید', stats['checks_added']),
                  _buildStatChip('کل رکوردهای رد شده (تکراری)', (stats['persons_skipped'] ?? 0) + (stats['products_skipped'] ?? 0) + (stats['documents_skipped'] ?? 0) + (stats['invoices_skipped'] ?? 0), isSkipped: true),
                ],
              ),
            ],
          ),
        ),
        const SizedBox(height: 24),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            OutlinedButton.icon(
              onPressed: () => context.go('/business/${widget.businessId}/documents'),
              icon: const Icon(Icons.receipt_long),
              label: const Text('مشاهده اسناد حسابداری'),
            ),
            const SizedBox(width: 12),
            OutlinedButton.icon(
              onPressed: () => context.go('/business/${widget.businessId}/persons'),
              icon: const Icon(Icons.people_outline),
              label: const Text('مشاهده اشخاص'),
            ),
            const SizedBox(width: 12),
            FilledButton.icon(
              onPressed: _resetWizard,
              icon: const Icon(Icons.refresh),
              label: const Text('مهاجرت فایل دیگر'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildStatChip(String label, dynamic count, {bool isSkipped = false}) {
    final cnt = count ?? 0;
    return Chip(
      backgroundColor: isSkipped ? Colors.blue.withOpacity(0.12) : Colors.green.withOpacity(0.12),
      avatar: Icon(
        isSkipped ? Icons.skip_next_rounded : Icons.check_circle_outline,
        size: 18,
        color: isSkipped ? Colors.blue[800] : Colors.green[800],
      ),
      label: Text(
        '$label: $cnt',
        style: TextStyle(
          fontWeight: FontWeight.bold,
          color: isSkipped ? Colors.blue[900] : Colors.green[900],
        ),
      ),
    );
  }

  // TAB 2: Migration History
  Widget _buildHistoryView(ThemeData theme) {
    if (_loadingHistory) {
      return const Center(child: CircularProgressIndicator());
    }

    if (_history.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(Icons.history_rounded, size: 64, color: Colors.grey.withOpacity(0.4)),
              const SizedBox(height: 16),
              const Text(
                'هنوز هیچ عملیات مهاجرتی برای این کسب‌وکار ثبت نشده است.',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16),
              ),
              const SizedBox(height: 8),
              const Text('تمامی سوابق انتقال و الحاق بکاپ سایر نرم‌افزارها در این قسمت نگهداری خواهد شد.'),
            ],
          ),
        ),
      );
    }

    return ListView.separated(
      padding: const EdgeInsets.all(20),
      itemCount: _history.length,
      separatorBuilder: (_, __) => const SizedBox(height: 12),
      itemBuilder: (ctx, idx) {
        final item = _history[idx];
        final isSuccess = item['status'] == 'completed';
        final stats = (item['stats'] as Map?)?.cast<String, dynamic>() ?? {};
        final totalAdded = (stats['persons_added'] ?? 0) +
            (stats['products_added'] ?? 0) +
            (stats['documents_added'] ?? 0) +
            (stats['invoices_added'] ?? 0) +
            (stats['checks_added'] ?? 0);

        return Card(
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: Colors.grey.withOpacity(0.25)),
          ),
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                CircleAvatar(
                  backgroundColor: isSuccess ? Colors.green.withOpacity(0.12) : Colors.red.withOpacity(0.12),
                  foregroundColor: isSuccess ? Colors.green[800] : Colors.red[800],
                  radius: 22,
                  child: Icon(isSuccess ? Icons.check_circle_rounded : Icons.error_outline),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Text(
                            item['file_name'] ?? 'فایل بدون نام',
                            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                            decoration: BoxDecoration(
                              color: Colors.indigo.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(4),
                            ),
                            child: Text(
                              item['source_system'] ?? '',
                              style: const TextStyle(fontSize: 11, color: Colors.indigo),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'تاریخ استقرار: ${item['created_at'] ?? '-'} | حالت: ${item['is_incremental'] == true ? 'افزایشی (ادامه بکاپ)' : 'کامل'}',
                        style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey[600]),
                      ),
                      if (stats.isNotEmpty) ...[
                        const SizedBox(height: 6),
                        Text(
                          'مجموع رکوردهای جدید: $totalAdded (اسناد: ${stats['documents_added'] ?? 0}، فاکتورها: ${stats['invoices_added'] ?? 0}، اشخاص: ${stats['persons_added'] ?? 0}، کالاها: ${stats['products_added'] ?? 0})',
                          style: TextStyle(fontSize: 12, color: Colors.grey[800]),
                        ),
                      ],
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: isSuccess ? Colors.green.withOpacity(0.12) : Colors.red.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Text(
                    isSuccess ? 'موفق' : 'ناموفق',
                    style: TextStyle(
                      fontWeight: FontWeight.bold,
                      color: isSuccess ? Colors.green[800] : Colors.red[800],
                    ),
                  ),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  IconData _getIconData(String? iconName) {
    switch (iconName) {
      case 'table_chart_rounded':
        return Icons.table_chart_rounded;
      case 'account_balance_wallet_rounded':
        return Icons.account_balance_wallet_rounded;
      case 'inventory_2_rounded':
        return Icons.inventory_2_rounded;
      case 'receipt_long_rounded':
        return Icons.receipt_long_rounded;
      case 'domain_rounded':
        return Icons.domain_rounded;
      case 'point_of_sale_rounded':
        return Icons.point_of_sale_rounded;
      case 'sync_alt_rounded':
        return Icons.sync_alt_rounded;
      case 'account_balance_rounded':
        return Icons.account_balance_rounded;
      default:
        return Icons.insert_drive_file_outlined;
    }
  }
}
