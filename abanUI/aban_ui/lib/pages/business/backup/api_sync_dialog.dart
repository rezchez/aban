import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hesabix_ui/services/backup_service.dart';
import 'package:hesabix_ui/utils/job_status_utils.dart';
import 'package:hesabix_ui/utils/snackbar_helper.dart';

class ApiSyncDialog extends StatefulWidget {
  final int businessId;
  final VoidCallback? onSyncCompleted;

  const ApiSyncDialog({
    super.key,
    required this.businessId,
    this.onSyncCompleted,
  });

  static Future<void> show(BuildContext context, {required int businessId, VoidCallback? onSyncCompleted}) {
    return showDialog(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => ApiSyncDialog(
        businessId: businessId,
        onSyncCompleted: onSyncCompleted,
      ),
    );
  }

  @override
  State<ApiSyncDialog> createState() => _ApiSyncDialogState();
}

class _ApiSyncDialogState extends State<ApiSyncDialog> {
  static const String _defaultAbanServerUrl = 'https://aban.zarfolio.ir';
  static const FlutterSecureStorage _secureStorage = FlutterSecureStorage();
  final BackupService _service = BackupService();

  String _provider = 'hesabix';
  final TextEditingController _serverUrlController =
      TextEditingController(text: _defaultAbanServerUrl);
  final TextEditingController _apiKeyController = TextEditingController();
  bool _obscureApiKey = true;

  bool _isPreviewing = false;
  Map<String, dynamic>? _previewData;
  String? _previewError;
  int? _selectedSourceBusinessId;
  List<Map<String, dynamic>> _sourceBusinesses = [];

  // Sync scopes
  bool _importPersons = true;
  bool _importProducts = true;
  bool _importBanks = true;
  bool _importWarehouses = true;
  bool _importDocuments = true;

  // Execution state
  bool _isExecuting = false;
  String? _jobId;
  int _jobProgress = 0;
  String? _jobMessage;
  Timer? _pollTimer;
  bool _syncFinished = false;
  Map<String, dynamic>? _syncStats;

  @override
  void initState() {
    super.initState();
    _loadSavedConfig();
  }

  Future<void> _loadSavedConfig() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedUrl = prefs.getString('hesabix_api_sync_server_url');
      var savedKey = await _secureStorage.read(key: 'hesabix_api_sync_api_key_${widget.businessId}') ??
          await _secureStorage.read(key: 'hesabix_api_sync_api_key');
      // Migrate existing keys out of SharedPreferences into OS-backed secure storage.
      savedKey ??= prefs.getString('hesabix_api_sync_api_key_${widget.businessId}') ??
          prefs.getString('hesabix_api_sync_api_key');
      if (savedKey != null && savedKey.isNotEmpty) {
        await _secureStorage.write(
          key: 'hesabix_api_sync_api_key_${widget.businessId}',
          value: savedKey,
        );
        await prefs.remove('hesabix_api_sync_api_key_${widget.businessId}');
        await prefs.remove('hesabix_api_sync_api_key');
      }
      final savedProvider = prefs.getString('hesabix_api_sync_provider');

      if (mounted) {
        setState(() {
          if (savedUrl != null && savedUrl.isNotEmpty && savedUrl != 'https://hsxn.hesabix.ir') {
            _serverUrlController.text = savedUrl;
          }
          if (savedKey != null && savedKey.isNotEmpty) {
            _apiKeyController.text = savedKey;
          }
          if (savedProvider != null && savedProvider.isNotEmpty) {
            _provider = savedProvider;
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _saveConfig(String serverUrl, String apiKey, String provider) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('hesabix_api_sync_server_url', serverUrl);
      await _secureStorage.write(
        key: 'hesabix_api_sync_api_key_${widget.businessId}',
        value: apiKey,
      );
      await prefs.remove('hesabix_api_sync_api_key_${widget.businessId}');
      await prefs.remove('hesabix_api_sync_api_key');
      await prefs.setString('hesabix_api_sync_provider', provider);
    } catch (_) {}
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _serverUrlController.dispose();
    _apiKeyController.dispose();
    super.dispose();
  }

  Future<void> _fetchPreview({int? sourceBusinessId}) async {
    final apiKey = _apiKeyController.text.trim();
    if (apiKey.isEmpty) {
      SnackBarHelper.showError(context, message: 'لطفاً کلید API را وارد کنید');
      return;
    }

    final serverUrl = _serverUrlController.text.trim().isEmpty
        ? _defaultAbanServerUrl
        : _serverUrlController.text.trim();

    _saveConfig(serverUrl, apiKey, _provider);

    setState(() {
      _isPreviewing = true;
      _previewError = null;
      if (sourceBusinessId != null) {
        _selectedSourceBusinessId = sourceBusinessId;
      } else {
        _previewData = null;
      }
    });

    try {
      final res = await _service.previewApiSync(
        widget.businessId,
        serverUrl: serverUrl,
        apiKey: apiKey,
        provider: _provider,
        sourceBusinessId: sourceBusinessId ?? _selectedSourceBusinessId,
      );
      if (mounted) {
        setState(() {
          _previewData = res;
          final rawBizList = res['businesses'] as List?;
          if (rawBizList != null && rawBizList.isNotEmpty) {
            _sourceBusinesses = rawBizList
                .whereType<Map>()
                .map((e) => Map<String, dynamic>.from(e))
                .toList();
          }
          final selectedId = res['selected_business_id'] ?? res['legacy_business_id'];
          if (selectedId != null) {
            _selectedSourceBusinessId = (selectedId is num) ? selectedId.toInt() : int.tryParse('$selectedId');
          } else if (_sourceBusinesses.isNotEmpty && _selectedSourceBusinessId == null) {
            _selectedSourceBusinessId = _sourceBusinesses.first['id'] as int?;
          }
        });
      }
    } catch (e) {
      String msg = '$e';
      if (e is DioException) {
        final err = e.response?.data;
        if (err is Map && err['error'] != null) {
          final errMap = err['error'];
          msg = errMap is Map ? (errMap['message'] ?? '$e') : '$errMap';
        }
      }
      if (mounted) {
        setState(() {
          _previewError = msg;
        });
      }
    } finally {
      if (mounted) {
        setState(() {
          _isPreviewing = false;
        });
      }
    }
  }

  Future<void> _startSync() async {
    final apiKey = _apiKeyController.text.trim();
    final serverUrl = _serverUrlController.text.trim().isEmpty
        ? _defaultAbanServerUrl
        : _serverUrlController.text.trim();

    _saveConfig(serverUrl, apiKey, _provider);

    setState(() {
      _isExecuting = true;
      _jobProgress = 5;
      _jobMessage = 'در حال ارسال درخواست به سرور...';
    });

    try {
      final jobId = await _service.startApiSync(
        widget.businessId,
        serverUrl: serverUrl,
        apiKey: apiKey,
        provider: _provider,
        sourceBusinessId: _selectedSourceBusinessId,
        options: {
          'import_persons': _importPersons,
          'import_products': _importProducts,
          'import_banks': _importBanks,
          'import_warehouses': _importWarehouses,
          'import_documents': _importDocuments,
          'import_files': false,
        },
      );

      if (jobId.isEmpty) {
        throw Exception('شناسه فرایند همگام‌سازی از سرور دریافت نشد');
      }

      setState(() {
        _jobId = jobId;
      });

      _pollJob(jobId);
    } catch (e) {
      String msg = '$e';
      if (e is DioException && e.response?.data is Map) {
        final err = (e.response!.data as Map)['error'];
        if (err is Map && err['message'] != null) {
          msg = err['message'].toString();
        }
      }
      if (mounted) {
        setState(() {
          _isExecuting = false;
          _jobMessage = null;
        });
        SnackBarHelper.showError(context, message: 'خطا در شروع همگام‌سازی: $msg');
      }
    }
  }

  void _pollJob(String jobId) {
    _pollTimer?.cancel();
    _pollTimer = Timer.periodic(const Duration(seconds: 1), (timer) async {
      try {
        final st = await _service.getJobStatus(jobId);
        if (!mounted) return;

        final prog = JobStatusUtils.readProgress(st, _jobProgress);
        final rawMsg = JobStatusUtils.readRawMessage(st);
        final state = (st['state'] as String?) ?? '';

        setState(() {
          _jobProgress = prog;
          if (rawMsg != null) _jobMessage = rawMsg;
        });

        if (JobStatusUtils.isSuccessState(state)) {
          timer.cancel();
          final resultData = st['result'];
          Map<String, dynamic>? stats;
          if (resultData is Map && resultData['stats'] is Map) {
            stats = Map<String, dynamic>.from(resultData['stats'] as Map);
          }
          setState(() {
            _isExecuting = false;
            _syncFinished = true;
            _jobProgress = 100;
            _syncStats = stats;
            _jobMessage = 'همگام‌سازی و بروزرسانی اطلاعات با موفقیت انجام شد';
          });
          widget.onSyncCompleted?.call();
        } else if (JobStatusUtils.isFailedState(state)) {
          timer.cancel();
          final errStr = JobStatusUtils.stringifyError(st['error'], 'خطا در اجرای همگام‌سازی');
          setState(() {
            _isExecuting = false;
            _jobMessage = errStr;
          });
          SnackBarHelper.showError(context, message: errStr);
        }
      } catch (e) {
        // ignore network glitches during poll
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Dialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 620, maxHeight: 720),
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Header
              Row(
                children: [
                  Container(
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(
                      color: theme.colorScheme.primaryContainer,
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(
                      Icons.cloud_sync_rounded,
                      color: theme.colorScheme.primary,
                      size: 26,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'اتصال به API و دریافت اطلاعات',
                          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'همگام‌سازی و بروزرسانی داده‌های کسب‌وکار از سایر سیستم‌ها',
                          style: theme.textTheme.bodySmall?.copyWith(color: Colors.grey[600]),
                        ),
                      ],
                    ),
                  ),
                  if (!_isExecuting)
                    IconButton(
                      icon: const Icon(Icons.close),
                      onPressed: () => Navigator.of(context).pop(),
                      tooltip: 'بستن',
                    ),
                ],
              ),
              const Divider(height: 28),

              // Content
              Expanded(
                child: SingleChildScrollView(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      if (_syncFinished)
                        _buildSuccessView(theme)
                      else if (_isExecuting)
                        _buildProgressView(theme)
                      else ...[
                        _buildProviderSelector(theme),
                        const SizedBox(height: 16),
                        _buildConnectionInputs(theme),
                        if (_previewError != null) ...[
                          const SizedBox(height: 14),
                          Container(
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: Colors.red.withOpacity(0.08),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.red.withOpacity(0.3)),
                            ),
                            child: Row(
                              children: [
                                const Icon(Icons.error_outline, color: Colors.red, size: 20),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(
                                    _previewError!,
                                    style: const TextStyle(color: Colors.red, fontSize: 13),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ],
                        if (_previewData != null) ...[
                          const SizedBox(height: 18),
                          _buildPreviewCard(theme),
                          const SizedBox(height: 16),
                          _buildScopeCheckboxes(theme),
                        ],
                      ],
                    ],
                  ),
                ),
              ),

              const SizedBox(height: 16),
              // Footer Actions
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (!_isExecuting)
                    TextButton(
                      onPressed: () => Navigator.of(context).pop(),
                      child: Text(_syncFinished ? 'بستن' : 'انصراف'),
                    ),
                  const SizedBox(width: 8),
                  if (!_isExecuting && !_syncFinished) ...[
                    if (_previewData == null)
                      FilledButton.icon(
                        onPressed: _isPreviewing ? null : _fetchPreview,
                        icon: _isPreviewing
                            ? const SizedBox(
                                width: 16,
                                height: 16,
                                child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                              )
                            : const Icon(Icons.cable_rounded, size: 18),
                        label: Text(_isPreviewing ? 'در حال بررسی...' : 'تست اتصال و بررسی اطلاعات'),
                      )
                    else
                      FilledButton.icon(
                        onPressed: _startSync,
                        icon: const Icon(Icons.download_rounded, size: 18),
                        label: const Text('شروع دریافت و بروزرسانی در آبان'),
                        style: FilledButton.styleFrom(backgroundColor: const Color(0xFF0F4C81)),
                      ),
                  ],
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProviderSelector(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'انتخاب سرویس مبدأ:',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: Colors.grey.withOpacity(0.3)),
          ),
          child: DropdownButtonHideUnderline(
            child: DropdownButton<String>(
              isExpanded: true,
              value: _provider,
              items: const [
                DropdownMenuItem(
                  value: 'hesabix',
                  child: Row(
                    children: [
                      Icon(Icons.check_circle_rounded, color: Colors.teal, size: 18),
                      SizedBox(width: 8),
                      Text('حسابیکس (Aban API) - فعال', style: TextStyle(fontWeight: FontWeight.w600)),
                    ],
                  ),
                ),
                DropdownMenuItem(
                  value: 'woocommerce',
                  enabled: false,
                  child: Row(
                    children: [
                      Icon(Icons.storefront_outlined, color: Colors.grey, size: 18),
                      SizedBox(width: 8),
                      Text('فروشگاه ووکامرس (WooCommerce) - به‌زودی', style: TextStyle(color: Colors.grey)),
                    ],
                  ),
                ),
                DropdownMenuItem(
                  value: 'sepidar',
                  enabled: false,
                  child: Row(
                    children: [
                      Icon(Icons.business_outlined, color: Colors.grey, size: 18),
                      SizedBox(width: 8),
                      Text('سپیدار سیستم - به‌زودی', style: TextStyle(color: Colors.grey)),
                    ],
                  ),
                ),
              ],
              onChanged: (val) {
                if (val != null) setState(() => _provider = val);
              },
            ),
          ),
        ),

      ],
    );
  }

  Widget _buildConnectionInputs(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        TextField(
          controller: _serverUrlController,
          decoration: InputDecoration(
            labelText: 'آدرس سرور API مبدأ',
            hintText: _defaultAbanServerUrl,
            prefixIcon: const Icon(Icons.language_rounded, size: 20),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
            contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          controller: _apiKeyController,
          obscureText: _obscureApiKey,
          decoration: InputDecoration(
            labelText: 'کلید API (API Key)',
            hintText: 'کلید وب‌سرویس حسابیکس را وارد کنید',
            prefixIcon: const Icon(Icons.key_rounded, size: 20),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
            contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
            suffixIcon: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                IconButton(
                  icon: Icon(_obscureApiKey ? Icons.visibility_off : Icons.visibility, size: 20),
                  onPressed: () => setState(() => _obscureApiKey = !_obscureApiKey),
                  tooltip: _obscureApiKey ? 'نمایش کلید' : 'پنهان‌سازی',
                ),
                IconButton(
                  icon: const Icon(Icons.paste_rounded, size: 20),
                  onPressed: () async {
                    final data = await Clipboard.getData('text/plain');
                    if (data?.text != null) {
                      _apiKeyController.text = data!.text!.trim();
                    }
                  },
                  tooltip: 'جای‌گذاری از کلیپ‌بورد',
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 8),
        Row(
          children: [
            const Icon(Icons.check_circle_outline_rounded, size: 15, color: Colors.teal),
            const SizedBox(width: 6),
            Text(
              'کلید API جهت مراجعات بعدی به صورت خودکار ذخیره می‌ماند',
              style: TextStyle(fontSize: 11, color: Colors.grey[600]),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildPreviewCard(ThemeData theme) {
    final counts = (_previewData?['counts'] as Map?) ?? {};
    final bizName = (_previewData?['business_name'] != null && _previewData!['business_name'].toString().trim().isNotEmpty)
        ? _previewData!['business_name'].toString().trim()
        : 'کسب‌وکار';
    final archiveBytes = _previewData?['archive_size_bytes'] as int? ?? 0;
    final sizeMb = (archiveBytes / (1024 * 1024)).toStringAsFixed(2);
    final sizeKb = (archiveBytes / 1024).toStringAsFixed(1);
    final displaySize = archiveBytes > 1024 * 1024 ? '$sizeMb مگابایت' : '$sizeKb کیلوبایت';

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: theme.colorScheme.primary.withOpacity(0.04),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.colorScheme.primary.withOpacity(0.2)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.verified_rounded, color: Colors.teal, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'اتصال موفق: $bizName',
                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
                ),
              ),
              if (_isPreviewing)
                const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              else if (archiveBytes > 0)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: Colors.grey.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    'حجم پشتیبان: $displaySize',
                    style: TextStyle(color: Colors.grey[800], fontSize: 11, fontWeight: FontWeight.w600),
                  ),
                ),
            ],
          ),
          if (_sourceBusinesses.isNotEmpty) ...[
            const SizedBox(height: 14),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFF0F4C81).withOpacity(0.35)),
              ),
              child: Row(
                children: [
                  const Icon(Icons.storefront_outlined, size: 20, color: Color(0xFF0F4C81)),
                  const SizedBox(width: 8),
                  const Text('کسب‌وکار مبدأ:', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                  const SizedBox(width: 12),
                  Expanded(
                    child: DropdownButtonHideUnderline(
                      child: DropdownButton<int>(
                        isExpanded: true,
                        value: _selectedSourceBusinessId,
                        items: _sourceBusinesses.map((b) {
                          final id = (b['id'] is num)
                              ? (b['id'] as num).toInt()
                              : int.tryParse('${b['id']}') ?? 0;
                          final rawName = b['name']?.toString().trim();
                          final legalName = b['legal_name']?.toString().trim();
                          final name = (rawName != null && rawName.isNotEmpty)
                              ? rawName
                              : (legalName != null && legalName.isNotEmpty)
                                  ? legalName
                                  : 'کسب‌وکار $id';
                          return DropdownMenuItem<int>(
                            value: id,
                            child: Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                  decoration: BoxDecoration(
                                    color: Colors.grey.withOpacity(0.12),
                                    borderRadius: BorderRadius.circular(6),
                                  ),
                                  child: Text(
                                    '$id',
                                    style: const TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: Colors.black87),
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: Text(
                                    name,
                                    style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                              ],
                            ),
                          );
                        }).toList(),
                        onChanged: _isPreviewing
                            ? null
                            : (val) {
                                if (val != null && val != _selectedSourceBusinessId) {
                                  _fetchPreview(sourceBusinessId: val);
                                }
                              },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ],
          const Divider(height: 22),
          const Text(
            'اطلاعات آماده دریافت:',
            style: TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 12,
            runSpacing: 8,
            children: [
              _buildCountChip(Icons.people_outline, 'اشخاص و طرف‌حساب‌ها', counts['persons']),
              _buildCountChip(Icons.inventory_2_outlined, 'کالا و خدمات', counts['commodities'] ?? counts['products']),
              _buildCountChip(Icons.account_balance_outlined, 'حساب‌های بانکی', counts['bank_accounts'] ?? counts['banks']),
              _buildCountChip(Icons.warehouse_outlined, 'انبارها', counts['storerooms'] ?? counts['warehouses']),
              _buildCountChip(Icons.receipt_long_outlined, 'اسناد و فاکتورها', counts['documents']),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildCountChip(IconData icon, String label, dynamic rawCount) {
    final count = rawCount is num ? rawCount.toInt().toString() : '—';
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: Colors.grey.withOpacity(0.2)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 16, color: const Color(0xFF0F4C81)),
          const SizedBox(width: 6),
          Text(label, style: const TextStyle(fontSize: 12)),
          const SizedBox(width: 6),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
            decoration: BoxDecoration(
              color: const Color(0xFF0F4C81).withOpacity(0.1),
              borderRadius: BorderRadius.circular(6),
            ),
            child: Text(
              count,
              style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12, color: Color(0xFF0F4C81)),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildScopeCheckboxes(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Text(
          'انتخاب بخش‌های مورد نظر جهت بروزرسانی:',
          style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
        ),
        const SizedBox(height: 6),
        CheckboxListTile(
          value: _importPersons,
          onChanged: (v) => setState(() => _importPersons = v ?? true),
          title: const Text('اشخاص و مشتریان', style: TextStyle(fontSize: 13)),
          controlAffinity: ListTileControlAffinity.leading,
          dense: true,
          contentPadding: EdgeInsets.zero,
        ),
        CheckboxListTile(
          value: _importProducts,
          onChanged: (v) => setState(() => _importProducts = v ?? true),
          title: const Text('کالاها و خدمات', style: TextStyle(fontSize: 13)),
          controlAffinity: ListTileControlAffinity.leading,
          dense: true,
          contentPadding: EdgeInsets.zero,
        ),
        CheckboxListTile(
          value: _importBanks,
          onChanged: (v) => setState(() => _importBanks = v ?? true),
          title: const Text('حساب‌های بانکی، صندوق‌ها و تنخواه‌ها', style: TextStyle(fontSize: 13)),
          controlAffinity: ListTileControlAffinity.leading,
          dense: true,
          contentPadding: EdgeInsets.zero,
        ),
        CheckboxListTile(
          value: _importWarehouses,
          onChanged: (v) => setState(() => _importWarehouses = v ?? true),
          title: const Text('انبارها و حواله‌های انبار', style: TextStyle(fontSize: 13)),
          controlAffinity: ListTileControlAffinity.leading,
          dense: true,
          contentPadding: EdgeInsets.zero,
        ),
        CheckboxListTile(
          value: _importDocuments,
          onChanged: (v) => setState(() => _importDocuments = v ?? true),
          title: const Text('اسناد حسابداری، فاکتورها، دریافت و پرداخت‌ها', style: TextStyle(fontSize: 13)),
          controlAffinity: ListTileControlAffinity.leading,
          dense: true,
          contentPadding: EdgeInsets.zero,
        ),
        const SizedBox(height: 6),
        Container(
          padding: const EdgeInsets.all(10),
          decoration: BoxDecoration(
            color: Colors.amber.withOpacity(0.1),
            borderRadius: BorderRadius.circular(8),
            border: Border.all(color: Colors.amber.withOpacity(0.3)),
          ),
          child: const Row(
            children: [
              Icon(Icons.info_outline, color: Colors.orange, size: 18),
              SizedBox(width: 8),
              Expanded(
                child: Text(
                  'توجه: داده‌های فعلی کسب‌وکار حذف نمی‌شوند. سیستم رکوردهای جدید را افزوده و از ایجاد رکوردهای تکراری جلوگیری می‌کند.',
                  style: TextStyle(fontSize: 12, color: Colors.black87),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildProgressView(ThemeData theme) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 32),
      child: Column(
        children: [
          const SizedBox(
            width: 56,
            height: 56,
            child: CircularProgressIndicator(strokeWidth: 3),
          ),
          const SizedBox(height: 24),
          Text(
            '$_jobProgress٪',
            style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 22),
          ),
          const SizedBox(height: 12),
          LinearProgressIndicator(value: _jobProgress / 100),
          const SizedBox(height: 16),
          Text(
            _jobMessage ?? 'در حال پردازش و بروزرسانی اطلاعات...',
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 14, color: Colors.grey),
          ),
        ],
      ),
    );
  }

  Widget _buildSuccessView(ThemeData theme) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.green.withOpacity(0.1),
              shape: BoxShape.circle,
            ),
            child: const Icon(Icons.check_circle_rounded, color: Colors.green, size: 48),
          ),
          const SizedBox(height: 16),
          const Text(
            'همگام‌سازی و بروزرسانی اطلاعات کامل شد!',
            style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: Colors.green),
          ),
          const SizedBox(height: 8),
          Text(
            _jobMessage ?? 'اطلاعات با موفقیت دریافت و در کسب‌وکار آبان اعمال گردید.',
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, color: Colors.grey),
          ),
          if (_syncStats != null) ...[
            const SizedBox(height: 20),
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.grey.withOpacity(0.06),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Column(
                children: [
                  _buildStatRow('اشخاص واردشده / ردشده (تکراری):', '${_syncStats!['persons_imported'] ?? 0} / ${_syncStats!['persons_skipped'] ?? 0}'),
                  _buildStatRow('کالاهای واردشده / ردشده (تکراری):', '${_syncStats!['products_imported'] ?? 0} / ${_syncStats!['products_skipped'] ?? 0}'),
                  _buildStatRow('اسناد واردشده / ردشده (تکراری):', '${_syncStats!['documents_imported'] ?? 0} / ${_syncStats!['documents_skipped'] ?? 0}'),
                  _buildStatRow('حساب‌های بانکی ثبت‌شده:', '${_syncStats!['bank_accounts_imported'] ?? 0}'),
                  _buildStatRow('انبارهای ثبت‌شده:', '${_syncStats!['warehouses_imported'] ?? 0}'),
                ],
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildStatRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label, style: const TextStyle(fontSize: 12, color: Colors.black87)),
          Text(value, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold)),
        ],
      ),
    );
  }
}
