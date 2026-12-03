import 'package:flutter/material.dart';
import 'dart:ui' show FontFeature;
import 'dart:math' as math;
import 'package:dio/dio.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import 'package:hesabix_ui/core/calendar_controller.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/widgets/date_input_field.dart';
import 'package:hesabix_ui/widgets/data_table/data_table_widget.dart';
import 'package:hesabix_ui/widgets/data_table/data_table_config.dart';
import 'package:hesabix_ui/services/business_dashboard_service.dart';
import 'package:hesabix_ui/widgets/data_table/helpers/data_table_utils.dart';
import 'package:hesabix_ui/services/list_filter_preferences_service.dart';
import 'package:hesabix_ui/services/bytes_export/bytes_export_service.dart';
import 'package:hesabix_ui/widgets/invoice/person_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/account_tree_combobox_widget.dart';
import 'package:hesabix_ui/models/account_model.dart';
import 'package:hesabix_ui/models/person_model.dart';
import 'package:hesabix_ui/utils/responsive_helper.dart';
import 'package:hesabix_ui/utils/snackbar_helper.dart';
import 'package:hesabix_ui/utils/error_extractor.dart';
import 'package:hesabix_ui/core/hesabix_back.dart';
import 'detailed_tafsil_report_page.dart';
import 'package:hesabix_ui/widgets/tafsil/searchable_tafsil_select_widget.dart';
import 'package:hesabix_ui/widgets/tafsil/searchable_tafsil1_multi_select_widget.dart';
import 'package:hesabix_ui/widgets/tafsil/tafsil_parameter_selection_dialog.dart';
import 'package:hesabix_ui/widgets/data_table/helpers/column_settings_service.dart';

const List<ParameterOption> _cumulativeTafsilParameters = [
  ParameterOption(key: 'account_code', label: 'کد حساب', subtitle: 'کد معین حسابداری', icon: Icons.account_balance_outlined),
  ParameterOption(key: 'account_name', label: 'نام حساب', subtitle: 'عنوان حساب معین', icon: Icons.badge_outlined),
  ParameterOption(key: 'tafsil1_code', label: 'کد تفضیل ۱', subtitle: 'کد شخص، بانک یا صندوق', icon: Icons.person_outline),
  ParameterOption(key: 'tafsil1_name', label: 'نام تفضیل ۱', subtitle: 'نام شخص، بانک یا صندوق', icon: Icons.people_outline),
  ParameterOption(key: 'tafsil2_code', label: 'کد تفضیل ۲', subtitle: 'کد مرکز هزینه یا تفضیل ۲', icon: Icons.corporate_fare_outlined),
  ParameterOption(key: 'tafsil2_name', label: 'نام تفضیل ۲', subtitle: 'نام مرکز هزینه یا تفضیل ۲', icon: Icons.domain_outlined),
  ParameterOption(key: 'tafsil3_code', label: 'کد تفضیل ۳', subtitle: 'کد پروژه یا تفضیل ۳', icon: Icons.category_outlined),
  ParameterOption(key: 'tafsil3_name', label: 'نام تفضیل ۳', subtitle: 'نام پروژه یا تفضیل ۳', icon: Icons.label_outline),
  ParameterOption(key: 'tx_count', label: 'تعداد گردش', subtitle: 'تعداد ردیف‌های سندی شامل این تفضیل', icon: Icons.format_list_numbered),
  ParameterOption(key: 'debit', label: 'جمع بدهکار', subtitle: 'مجموع گردش بدهکار دوره', icon: Icons.arrow_downward),
  ParameterOption(key: 'credit', label: 'جمع بستانکار', subtitle: 'مجموع گردش بستانکار دوره', icon: Icons.arrow_upward),
  ParameterOption(key: 'balance', label: 'مانده', subtitle: 'مانده تفضیل در پایان دوره', icon: Icons.account_balance_wallet_outlined),
  ParameterOption(key: 'balance_nature', label: 'ماهیت', subtitle: 'ماهیت مانده نهایی (بد / بس / تسویه)', icon: Icons.check_circle_outline),
  ParameterOption(key: 'actions', label: 'ریز تفصیلی', subtitle: 'دکمه انتقال به دفتر تفصیلی', icon: Icons.menu_book_outlined),
];

class CumulativeTafsilReportPage extends StatefulWidget {
  final int businessId;
  final CalendarController calendarController;
  final Account? initialAccount;

  const CumulativeTafsilReportPage({
    super.key,
    required this.businessId,
    required this.calendarController,
    this.initialAccount,
  });

  @override
  State<CumulativeTafsilReportPage> createState() => _CumulativeTafsilReportPageState();
}

class _CumulativeTafsilReportPageState extends State<CumulativeTafsilReportPage> {
  DateTime? _fromDate;
  DateTime? _toDate;
  int? _selectedFiscalYearId;
  Account? _selectedAccount;
  final TextEditingController _accountCodeCtrl = TextEditingController();
  List<Tafsil1Item> _selectedTafsil1Items = [];
  List<int> _selectedTafsil2Ids = [];
  List<int> _selectedTafsil3Ids = [];
  String _groupBy = 'all';

  List<Map<String, dynamic>> _fiscalYears = [];
  List<Map<String, dynamic>> _tafsil2List = [];
  List<Map<String, dynamic>> _tafsil3List = [];

  Map<String, dynamic>? _summary;
  bool _isExporting = false;
  bool _filtersExpanded = true;
  bool _isTreeView = false;
  bool _isLoadingTree = false;
  List<Map<String, dynamic>> _treeGroups = [];
  final Set<String> _expandedGroupKeys = {};
  String _treeSearch = '';
  int _tableRefreshKey = 0;
  late Set<String> _visibleParameters;


  @override
  void initState() {
    super.initState();
    _visibleParameters = _cumulativeTafsilParameters.map((p) => p.key).toSet();
    _loadSavedParameters();
    if (widget.initialAccount != null) {
      _selectedAccount = widget.initialAccount;
      _accountCodeCtrl.text = widget.initialAccount!.code;
    } else {
      _accountCodeCtrl.text = '0';
    }

    _loadFiscalYears();
    _loadFloatingTafsils();
    _fetchSummary();
  }

  @override
  void dispose() {
    _accountCodeCtrl.dispose();
    super.dispose();
  }

  String get _tableId => 'cumulative_tafsil_${widget.businessId}';

  Future<void> _loadSavedParameters() async {
    try {
      final settings = await ColumnSettingsService.getColumnSettings(
        _tableId,
        businessId: widget.businessId,
      );
      if (settings != null && settings.visibleColumns.isNotEmpty && mounted) {
        setState(() {
          _visibleParameters = settings.visibleColumns.toSet();
        });
      }
    } catch (e) {
      debugPrint('Error loading cumulative tafsil params: $e');
    }
  }

  Future<void> _openParameterSelectionDialog() async {
    final defaultKeys = _cumulativeTafsilParameters.map((p) => p.key).toSet();
    final currentSettings = await ColumnSettingsService.getColumnSettings(
      _tableId,
      businessId: widget.businessId,
    );
    final activeVisible = currentSettings?.visibleColumns.isNotEmpty == true
        ? currentSettings!.visibleColumns.toSet()
        : _visibleParameters;

    final result = await TafsilParameterSelectionDialog.show(
      context,
      title: 'انتخاب پارامترها و ستون‌های دفتر تجمعی',
      availableParameters: _cumulativeTafsilParameters,
      currentSelectedKeys: activeVisible,
      defaultKeys: defaultKeys,
    );

    if (result != null && mounted) {
      final allKeys = _cumulativeTafsilParameters.map((p) => p.key).toList();
      final newSettings = ColumnSettings(
        visibleColumns: result.toList(),
        columnOrder: currentSettings?.columnOrder.isNotEmpty == true
            ? currentSettings!.columnOrder
            : allKeys,
        columnWidths: currentSettings?.columnWidths ?? {},
        pinnedLeft: currentSettings?.pinnedLeft ?? [],
        pinnedRight: currentSettings?.pinnedRight ?? [],
      );

      await ColumnSettingsService.saveColumnSettings(
        _tableId,
        newSettings,
        businessId: widget.businessId,
      );

      setState(() {
        _visibleParameters = result;
        _tableRefreshKey++;
      });
    }
  }

  void _onFiscalYearChanged(int? val) {
    setState(() {
      _selectedFiscalYearId = val;
      _fromDate = null;
      _toDate = null;
    });
    _refreshData();
  }

  Future<void> _loadFiscalYears() async {
    try {
      final svc = BusinessDashboardService(ApiClient());
      final items = await svc.listFiscalYears(widget.businessId);
      if (!mounted) return;
      setState(() {
        _fiscalYears = items;
      });
      _fetchSummary();
    } catch (_) {}
  }

  Future<void> _loadFloatingTafsils() async {
    try {
      final api = ApiClient();
      final res2 = await api.get<Map<String, dynamic>>(
        '/api/v1/businesses/${widget.businessId}/floating-tafsils',
        query: {'level': 2, 'take': 500},
      );
      final body2 = res2.data;
      if (body2 != null && body2['data'] != null && body2['data']['items'] is List) {
        final list2 = (body2['data']['items'] as List).cast<Map<String, dynamic>>();
        if (mounted) {
          setState(() {
            _tafsil2List = list2;
          });
        }
      }

      final res3 = await api.get<Map<String, dynamic>>(
        '/api/v1/businesses/${widget.businessId}/floating-tafsils',
        query: {'level': 3, 'take': 500},
      );
      final body3 = res3.data;
      if (body3 != null && body3['data'] != null && body3['data']['items'] is List) {
        final list3 = (body3['data']['items'] as List).cast<Map<String, dynamic>>();
        if (mounted) {
          setState(() {
            _tafsil3List = list3;
          });
        }
      }
    } catch (_) {}
  }

  void _refreshData() {
    if (mounted) {
      setState(() {
        _tableRefreshKey++;
      });
      _fetchSummary();
    }
  }

  Future<void> _fetchSummary() async {
    if (mounted) setState(() => _isLoadingTree = true);
    try {
      final api = ApiClient();
      final requestData = <String, dynamic>{
        'take': 500,
        'skip': 0,
        ..._additionalParams(),
      };

      final res = await api.post<Map<String, dynamic>>(
        '/api/v1/businesses/${widget.businessId}/reports/cumulative-tafsil',
        data: requestData,
      );

      final body = res.data;
      if (body is Map<String, dynamic> && body['data'] is Map<String, dynamic>) {
        final data = body['data'] as Map<String, dynamic>;
        final summary = data['totals'] as Map<String, dynamic>? ?? data['summary'] as Map<String, dynamic>?;
        final rawGroups = data['groups'] as List<dynamic>?;
        if (mounted) {
          setState(() {
            _summary = summary;
            if (rawGroups != null) {
              _treeGroups = rawGroups.map((g) => Map<String, dynamic>.from(g as Map)).toList();
            } else {
              _treeGroups = [];
            }
            _isLoadingTree = false;
          });
        }
      } else {
        if (mounted) setState(() => _isLoadingTree = false);
      }
    } catch (_) {
      if (mounted) setState(() => _isLoadingTree = false);
    }
  }

  void _onAccountChanged(Account? account) {
    setState(() {
      _selectedAccount = account;
      if (account != null) {
        _accountCodeCtrl.text = account.code;
      } else {
        _accountCodeCtrl.text = '0';
      }
    });
    _refreshData();
  }

  void _clearAccountFilter() {
    setState(() {
      _selectedAccount = null;
      _accountCodeCtrl.text = '0';
    });
    _refreshData();
  }

  String _normalizeDigits(String input) {
    const fa = '۰۱۲۳۴۵۶۷۸۹';
    const ar = '٠١٢٣٤٥٦٧٨٩';
    var res = input;
    for (var i = 0; i < 10; i++) {
      res = res.replaceAll(fa[i], i.toString()).replaceAll(ar[i], i.toString());
    }
    return res;
  }

  Map<String, dynamic> _additionalParams() {
    final rawCode = _accountCodeCtrl.text.trim();
    final enCode = _normalizeDigits(rawCode);
    final bool isAllAccounts = enCode == '0' || enCode.isEmpty;

    final List<String> t1Keys = _selectedTafsil1Items.map((e) => e.key).toList();
    final List<int> pids = _selectedTafsil1Items.where((e) => e.type == 'person').map((e) => e.id).toList();
    final List<int> bids = _selectedTafsil1Items.where((e) => e.type == 'bank').map((e) => e.id).toList();
    final List<int> cids = _selectedTafsil1Items.where((e) => e.type == 'cash').map((e) => e.id).toList();
    final List<int> ptids = _selectedTafsil1Items.where((e) => e.type == 'petty_cash').map((e) => e.id).toList();

    final Map<String, dynamic> params = {
      if (_fromDate != null) 'date_from': _fromDate!.toIso8601String().split('T').first,
      if (_toDate != null) 'date_to': _toDate!.toIso8601String().split('T').first,
      if (_selectedFiscalYearId != null && _selectedFiscalYearId! > 0)
        'fiscal_year_id': _selectedFiscalYearId,
      if (t1Keys.isNotEmpty) 'tafsil1_keys': t1Keys,
      if (pids.isNotEmpty) 'person_ids': pids,
      if (bids.isNotEmpty) 'bank_account_ids': bids,
      if (cids.isNotEmpty) 'cash_register_ids': cids,
      if (ptids.isNotEmpty) 'petty_cash_ids': ptids,
      if (_selectedTafsil2Ids.isNotEmpty) 'tafsil2_ids': _selectedTafsil2Ids,
      if (_selectedTafsil3Ids.isNotEmpty) 'tafsil3_ids': _selectedTafsil3Ids,
      'group_by': _groupBy,
    };

    if (!isAllAccounts) {
      if (_selectedAccount != null) {
        params['account_ids'] = [_selectedAccount!.id];
      } else if (enCode.isNotEmpty) {
        params['account_code'] = enCode;
      }
    }

    return params;
  }

  Future<void> _exportExcel() async {
    if (_isExporting) return;
    setState(() => _isExporting = true);
    final t = AppLocalizations.of(context);

    try {
      final api = ApiClient();
      final response = await api.post<List<int>>(
        '/api/v1/businesses/${widget.businessId}/reports/cumulative-tafsil/export/excel',
        data: _additionalParams(),
        options: Options(
          responseType: ResponseType.bytes,
          headers: {
            'X-Calendar-Type': widget.calendarController.isJalali ? 'jalali' : 'gregorian',
          },
        ),
      );

      final data = response.data;
      if (data == null || data.isEmpty) {
        throw Exception('پاسخ خالی از سرور دریافت شد');
      }

      final result = await BytesExportService.exportResponse(
        response: response,
        fallbackBaseName: 'tafzili_cumulative_${DateTime.now().millisecondsSinceEpoch}',
        fallbackExt: 'xlsx',
      );

      if (!mounted) return;
      BytesExportService.showFeedback(context, result);
    } catch (e) {
      if (!mounted) return;
      SnackBarHelper.showError(
        context,
        message: '${t.exportError}: ${ErrorExtractor.forContext(e, context)}',
      );
    } finally {
      if (mounted) {
        setState(() => _isExporting = false);
      }
    }
  }

  String _formatNumber(dynamic value) {
    if (value == null) return '0';
    final n = value is num ? value.toDouble() : double.tryParse(value.toString()) ?? 0.0;
    return DataTableUtils.formatNumber(n);
  }

  void _navigateToDetailedReport(dynamic rawItem) {
    if (rawItem is! Map<String, dynamic>) return;
    final accId = rawItem['account_id'] as int?;
    final accCode = rawItem['account_code']?.toString() ?? '';
    final accName = rawItem['account_name']?.toString() ?? '';

    Account? targetAccount;
    if (accId != null && accId > 0) {
      targetAccount = Account(
        id: accId,
        code: accCode,
        name: accName,
        accountType: '',
      );
    }

    final personId = rawItem['person_id'] as int?;
    final t1Code = rawItem['tafsil1_code']?.toString() ?? '';
    final t1Name = rawItem['tafsil1_name']?.toString() ?? '';
    Person? targetPerson;
    if (personId != null && personId > 0) {
      targetPerson = Person.fromJson({
        'id': personId,
        'business_id': widget.businessId,
        'code': int.tryParse(t1Code),
        'alias_name': t1Name.isNotEmpty ? t1Name : 'طرف حساب ($personId)',
      });
    }

    final tafsil2Id = rawItem['tafsil2_id'] as int?;
    final tafsil2Name = rawItem['tafsil2_name']?.toString();
    final tafsil3Id = rawItem['tafsil3_id'] as int?;
    final tafsil3Name = rawItem['tafsil3_name']?.toString();

    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => DetailedTafsilReportPage(
          businessId: widget.businessId,
          calendarController: widget.calendarController,
          initialAccount: targetAccount,
          initialFiscalYearId: _selectedFiscalYearId,
          initialFromDate: _fromDate,
          initialToDate: _toDate,
          initialPerson: targetPerson,
          initialTafsil1Items: _selectedTafsil1Items,
          initialTafsil2Id: tafsil2Id,
          initialTafsil2Ids: tafsil2Id != null ? [tafsil2Id] : _selectedTafsil2Ids,
          initialTafsil2Name: tafsil2Name,
          initialTafsil3Id: tafsil3Id,
          initialTafsil3Ids: tafsil3Id != null ? [tafsil3Id] : _selectedTafsil3Ids,
          initialTafsil3Name: tafsil3Name,
        ),
      ),
    );
  }

  DataTableConfig<Map<String, dynamic>> _buildTableConfig(AppLocalizations t) {
    final List<DataTableColumn> cols = [
      TextColumn(
        'account_code',
        'کد حساب',
        width: ColumnWidth.small,
        formatter: (item) => (item as Map<String, dynamic>)['account_code']?.toString() ?? '',
      ),
      TextColumn(
        'account_name',
        'نام حساب',
        width: ColumnWidth.large,
        formatter: (item) => (item as Map<String, dynamic>)['account_name']?.toString() ?? '',
      ),
    ];

    if (_groupBy == 'account_t1' || _groupBy == 'all') {
      cols.addAll([
        TextColumn(
          'tafsil1_code',
          'کد تفضیل ۱',
          width: ColumnWidth.small,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil1_code']?.toString() ?? '',
        ),
        TextColumn(
          'tafsil1_name',
          'نام تفضیل ۱',
          width: ColumnWidth.medium,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil1_name']?.toString() ?? '',
        ),
      ]);
    }

    if (_groupBy == 'account_t2' || _groupBy == 'all') {
      cols.addAll([
        TextColumn(
          'tafsil2_code',
          'کد تفضیل ۲',
          width: ColumnWidth.small,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil2_code']?.toString() ?? '',
        ),
        TextColumn(
          'tafsil2_name',
          'نام تفضیل ۲',
          width: ColumnWidth.medium,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil2_name']?.toString() ?? '',
        ),
      ]);
    }

    if (_groupBy == 'account_t3' || _groupBy == 'all') {
      cols.addAll([
        TextColumn(
          'tafsil3_code',
          'کد تفضیل ۳',
          width: ColumnWidth.small,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil3_code']?.toString() ?? '',
        ),
        TextColumn(
          'tafsil3_name',
          'نام تفضیل ۳',
          width: ColumnWidth.medium,
          formatter: (item) => (item as Map<String, dynamic>)['tafsil3_name']?.toString() ?? '',
        ),
      ]);
    }

    cols.addAll([
      NumberColumn(
        'tx_count',
        'تعداد گردش',
        width: ColumnWidth.small,
        formatter: (item) => _formatNumber((item as Map<String, dynamic>)['tx_count']),
      ),
      NumberColumn(
        'debit',
        'جمع بدهکار',
        width: ColumnWidth.medium,
        formatter: (item) => _formatNumber((item as Map<String, dynamic>)['debit']),
      ),
      NumberColumn(
        'credit',
        'جمع بستانکار',
        width: ColumnWidth.medium,
        formatter: (item) => _formatNumber((item as Map<String, dynamic>)['credit']),
      ),
      NumberColumn(
        'balance',
        'مانده',
        width: ColumnWidth.medium,
        formatter: (item) => _formatNumber((item as Map<String, dynamic>)['balance']),
      ),
      TextColumn(
        'balance_nature',
        'ماهیت',
        width: ColumnWidth.small,
        formatter: (item) => (item as Map<String, dynamic>)['balance_nature']?.toString() ?? '',
      ),
      ActionColumn(
        'actions',
        'ریز تفصیلی',
        width: ColumnWidth.small,
        actions: [
          DataTableAction(
            icon: Icons.menu_book_outlined,
            label: 'دفتر تفصیلی',
            onTap: (item) => _navigateToDetailedReport(item),
          ),
        ],
      ),
    ]);

    return DataTableConfig<Map<String, dynamic>>(
      endpoint: '/api/v1/businesses/${widget.businessId}/reports/cumulative-tafsil',
      businessId: widget.businessId,
      tableId: _tableId,
      persistTableFiltersPageId: ListFilterPageIds.cumulativeTafsilReportTable,
      reportModuleKey: 'cumulative_tafsil',
      reportSubtype: 'list',
      title: 'دفتر تجمعی تفضیل',
      showRowNumbers: true,
      showColumnSearch: true,
      enableColumnSettings: true,
      onColumnSettingsChanged: (settings) {
        if (mounted) {
          setState(() {
            _visibleParameters = settings.visibleColumns.toSet();
          });
        }
      },
      initialColumnSettings: ColumnSettings(
        visibleColumns: _visibleParameters.toList(),
        columnOrder: _cumulativeTafsilParameters.map((p) => p.key).toList(),
      ),
      onRowTap: (item) => _navigateToDetailedReport(item),
      onRowDoubleTap: (item) => _navigateToDetailedReport(item),
      columns: cols,
      searchFields: const [
        'account_code',
        'account_name',
        'tafsil1_code',
        'tafsil1_name',
        'tafsil2_code',
        'tafsil2_name',
        'tafsil3_code',
        'tafsil3_name',
      ],
      defaultPageSize: 50,
      additionalParams: _additionalParams(),
      showExportButtons: true,
      customHeaderActions: [
        FilledButton.tonalIcon(
          onPressed: _openParameterSelectionDialog,
          icon: const Icon(Icons.tune_rounded),
          label: Text('انتخاب پارامترها (${_visibleParameters.length} از ${_cumulativeTafsilParameters.length})'),
        ),
        Tooltip(
          message: 'خروجی اکسل دفتر تجمعی',
          child: FilledButton.tonalIcon(
            onPressed: _isExporting ? null : _exportExcel,
            icon: _isExporting
                ? const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.file_download_outlined),
            label: const Text('خروجی اکسل'),
          ),
        ),
      ],
      excelEndpoint: '/api/v1/businesses/${widget.businessId}/reports/cumulative-tafsil/export/excel',
      getExportParams: () => _additionalParams(),
      showColumnSettingsButton: false,
    );
  }

  bool get _hasActiveFilters {
    final rawCode = _accountCodeCtrl.text.trim();
    final bool hasAccount = rawCode != '0' && rawCode != '۰' && rawCode.isNotEmpty;
    return _selectedFiscalYearId != null ||
        _fromDate != null ||
        _toDate != null ||
        _selectedTafsil1Items.isNotEmpty ||
        _selectedTafsil2Ids.isNotEmpty ||
        _selectedTafsil3Ids.isNotEmpty ||
        hasAccount ||
        _selectedAccount != null;
  }

  void _clearAllFilters() {
    setState(() {
      _selectedFiscalYearId = null;
      _fromDate = null;
      _toDate = null;
      _selectedAccount = null;
      _accountCodeCtrl.text = '0';
      _selectedTafsil1Items = [];
      _selectedTafsil2Ids = [];
      _selectedTafsil3Ids = [];
    });
    _refreshData();
  }

  Widget _buildFilterGrid(BuildContext context, ColorScheme cs, bool isMobile) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // نوار بالای فیلترها (دوره مالی و ابزارهای کنترل)
        _buildFilterHeader(cs, isMobile),
        const SizedBox(height: 12),
        // شبکه منظم و متقارن فیلدهای ورودی
        LayoutBuilder(
          builder: (context, constraints) {
            final double width = constraints.maxWidth;
            final int cols = width >= 860 ? 3 : (width >= 560 ? 2 : 1);
            final double gap = 12.0;
            final double itemWidth = (width - ((cols - 1) * gap)) / cols;

            Widget cell(Widget child) => SizedBox(width: itemWidth, child: child);

            return Wrap(
              spacing: gap,
              runSpacing: gap,
              children: [
                cell(_buildFromDateField()),
                cell(_buildToDateField()),
                cell(_buildAccountField(cs)),
                cell(_buildTafsil1Field()),
                cell(_buildTafsil2Field()),
                cell(_buildTafsil3Field()),
              ],
            );
          },
        ),
      ],
    );
  }

  Widget _buildFilterHeader(ColorScheme cs, bool isMobile) {
    return Container(
      padding: const EdgeInsets.only(bottom: 10),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.35))),
      ),
      child: Wrap(
        spacing: 12,
        runSpacing: 8,
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          // بخش سال‌های مالی (راست در RTL)
          Wrap(
            spacing: 6,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Icon(Icons.calendar_month_outlined, size: 18, color: cs.primary),
              const SizedBox(width: 2),
              Text(
                'دوره مالی:',
                style: TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 13,
                  color: cs.onSurfaceVariant,
                ),
              ),
              const SizedBox(width: 4),
              ChoiceChip(
                label: const Text('همه سال‌ها'),
                selected: _selectedFiscalYearId == null,
                visualDensity: VisualDensity.compact,
                onSelected: (selected) {
                  if (selected) _onFiscalYearChanged(null);
                },
              ),
              ..._fiscalYears
                  .where((fy) => (fy['id'] as int? ?? 0) > 0)
                  .map((fy) {
                final id = fy['id'] as int?;
                final title = (fy['title'] ?? fy['name'] ?? 'سال $id').toString();
                final isSelected = _selectedFiscalYearId == id;
                return ChoiceChip(
                  label: Text(title),
                  selected: isSelected,
                  visualDensity: VisualDensity.compact,
                  onSelected: (selected) {
                    _onFiscalYearChanged(selected ? id : null);
                  },
                );
              }),
            ],
          ),
          // بخش دکمه‌های عملیاتی (چپ در RTL)
          Wrap(
            spacing: 8,
            runSpacing: 6,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [

              if (_hasActiveFilters)
                TextButton.icon(
                  style: TextButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                    foregroundColor: cs.error,
                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  ),
                  icon: const Icon(Icons.filter_alt_off_outlined, size: 16),
                  label: const Text('حذف فیلترها', style: TextStyle(fontSize: 12)),
                  onPressed: _clearAllFilters,
                ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _buildFromDateField() {
    return DateInputField(
      value: _fromDate,
      calendarController: widget.calendarController,
      onChanged: (date) {
        setState(() => _fromDate = date);
        _refreshData();
      },
      hintText: 'از تاریخ',
      isDense: true,
    );
  }

  Widget _buildToDateField() {
    return DateInputField(
      value: _toDate,
      calendarController: widget.calendarController,
      onChanged: (date) {
        setState(() => _toDate = date);
        _refreshData();
      },
      hintText: 'تا تاریخ',
      isDense: true,
    );
  }

  Widget _buildAccountField(ColorScheme cs) {
    final bool hasAccount = _selectedAccount != null ||
        (_accountCodeCtrl.text.trim() != '0' &&
         _accountCodeCtrl.text.trim() != '۰' &&
         _accountCodeCtrl.text.trim().isNotEmpty);

    return Row(
      children: [
        SizedBox(
          width: 82,
          child: TextFormField(
            controller: _accountCodeCtrl,
            keyboardType: TextInputType.number,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 13, fontWeight: FontWeight.bold),
            decoration: const InputDecoration(
              labelText: 'کد حساب',
              hintText: '۰',
              border: OutlineInputBorder(),
              contentPadding: EdgeInsets.symmetric(horizontal: 6, vertical: 10),
              isDense: true,
            ),
            onChanged: (val) {
              final clean = val.trim();
              if (clean == '0' || clean == '۰' || clean.isEmpty) {
                setState(() => _selectedAccount = null);
              } else if (_selectedAccount != null && _selectedAccount!.code != clean) {
                setState(() => _selectedAccount = null);
              }
              _refreshData();
            },
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: AccountTreeComboboxWidget(
            businessId: widget.businessId,
            selectedAccount: _selectedAccount,
            onChanged: _onAccountChanged,
            label: 'حساب معین',
            hintText: 'همه حساب‌ها (۰)',
            dense: true,
          ),
        ),
        if (hasAccount) ...[
          const SizedBox(width: 4),
          IconButton(
            icon: const Icon(Icons.close, size: 18),
            tooltip: 'انتخاب همه حساب‌ها (۰)',
            visualDensity: VisualDensity.compact,
            onPressed: _clearAccountFilter,
          ),
        ],
      ],
    );
  }

  Widget _buildTafsil1Field() {
    return SearchableTafsil1MultiSelectWidget(
      businessId: widget.businessId,
      selectedItems: _selectedTafsil1Items,
      label: 'تفضیل ۱',
      hintText: 'تفضیل ۱ (شخص/بانک/صندوق)',
      allLabel: 'همه تفضیل‌های ۱',
      onChanged: (items) {
        setState(() => _selectedTafsil1Items = items);
        _refreshData();
      },
    );
  }

  Widget _buildTafsil2Field() {
    return SearchableTafsilSelectWidget(
      label: 'تفضیل ۲',
      hintText: 'تفضیل ۲ (مرکز هزینه/پروژه)',
      allLabel: 'همه تفضیل‌های ۲',
      selectedIds: _selectedTafsil2Ids,
      items: _tafsil2List,
      prefixIcon: Icons.account_balance_outlined,
      onChanged: (vals) {
        setState(() => _selectedTafsil2Ids = vals);
        _refreshData();
      },
    );
  }

  Widget _buildTafsil3Field() {
    return SearchableTafsilSelectWidget(
      label: 'تفضیل ۳',
      hintText: 'تفضیل ۳ (سطح شناور)',
      allLabel: 'همه تفضیل‌های ۳',
      selectedIds: _selectedTafsil3Ids,
      items: _tafsil3List,
      prefixIcon: Icons.category_outlined,
      onChanged: (vals) {
        setState(() => _selectedTafsil3Ids = vals);
        _refreshData();
      },
    );
  }

  Widget _buildFixedBottomSummaryBar(ColorScheme cs, bool isMobile) {
    final totalDebit = _summary?['total_debit'] ?? 0;
    final totalCredit = _summary?['total_credit'] ?? 0;
    final finalBalance = _summary?['final_balance'] ?? 0;
    final nature = _summary?['balance_nature']?.toString() ?? 'تسویه';
    final totalCount = _summary?['total_count'] ?? 0;

    Color natureColor = cs.primary;
    Color natureBgColor = cs.primary.withValues(alpha: 0.12);
    if (nature == 'بد') {
      natureColor = Colors.deepOrange.shade800;
      natureBgColor = Colors.deepOrange.withValues(alpha: 0.14);
    } else if (nature == 'بس') {
      natureColor = Colors.teal.shade800;
      natureBgColor = Colors.teal.withValues(alpha: 0.14);
    }

    Widget summaryItem({
      required String label,
      required String value,
      required Color color,
      IconData? icon,
      Widget? trailing,
    }) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.5)),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 16, color: color),
              const SizedBox(width: 6),
            ],
            Text(
              '$label: ',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w500,
                color: cs.onSurfaceVariant,
              ),
            ),
            Text(
              value,
              style: TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.bold,
                color: color,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
            if (trailing != null) ...[
              const SizedBox(width: 6),
              trailing,
            ],
          ],
        ),
      );
    }

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: cs.surfaceContainerHighest.withValues(alpha: 0.85),
        border: Border(
          top: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.6), width: 1.2),
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 6,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: SafeArea(
        top: false,
        child: Wrap(
          spacing: 12,
          runSpacing: 8,
          alignment: WrapAlignment.spaceBetween,
          crossAxisAlignment: WrapCrossAlignment.center,
          children: [
            // سمت راست در RTL: شمارش سطرها
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                  decoration: BoxDecoration(
                    color: cs.primaryContainer.withValues(alpha: 0.5),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(color: cs.primary.withValues(alpha: 0.2)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(Icons.format_list_numbered, size: 16, color: cs.primary),
                      const SizedBox(width: 6),
                      Text(
                        'کل: ${_formatNumber(totalCount)} ردیف تجمعی',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: cs.onPrimaryContainer,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            // سمت چپ در RTL: مجموع بدهکار، مجموع بستانکار، مانده تجمعی
            Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                summaryItem(
                  label: 'جمع گردش بدهکار',
                  value: _formatNumber(totalDebit),
                  color: Colors.blue.shade700,
                  icon: Icons.arrow_downward_rounded,
                ),
                summaryItem(
                  label: 'جمع گردش بستانکار',
                  value: _formatNumber(totalCredit),
                  color: Colors.green.shade700,
                  icon: Icons.arrow_upward_rounded,
                ),
                summaryItem(
                  label: 'مانده تجمعی',
                  value: _formatNumber(finalBalance),
                  color: natureColor,
                  icon: Icons.account_balance_wallet_outlined,
                  trailing: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                    decoration: BoxDecoration(
                      color: natureBgColor,
                      borderRadius: BorderRadius.circular(4),
                    ),
                    child: Text(
                      nature,
                      style: TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.bold,
                        color: natureColor,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMetricBadge(String label, String value, Color color) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.end,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(label, style: const TextStyle(fontSize: 11, color: Colors.grey)),
        Text(value, style: TextStyle(fontSize: 13, fontWeight: FontWeight.bold, color: color)),
      ],
    );
  }

  Widget _buildTreeView(BuildContext context, ColorScheme cs, bool isMobile) {
    if (_isLoadingTree) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(32),
          child: CircularProgressIndicator(),
        ),
      );
    }

    final query = _treeSearch.trim().toLowerCase();
    final filteredGroups = _treeGroups.where((grp) {
      if (query.isEmpty) return true;
      final title = (grp['title'] ?? '').toString().toLowerCase();
      final t1 = (grp['tafsil1_name'] ?? '').toString().toLowerCase();
      final t2 = (grp['tafsil2_name'] ?? '').toString().toLowerCase();
      final t3 = (grp['tafsil3_name'] ?? '').toString().toLowerCase();
      if (title.contains(query) || t1.contains(query) || t2.contains(query) || t3.contains(query)) {
        return true;
      }
      final accounts = grp['accounts'] as List? ?? [];
      for (final a in accounts) {
        final an = (a['account_name'] ?? '').toString().toLowerCase();
        final ac = (a['account_code'] ?? '').toString().toLowerCase();
        if (an.contains(query) || ac.contains(query)) return true;
      }
      return false;
    }).toList();

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16),
      child: Column(
        children: [
          // نوار ابزار درختی: جستجو، باز/بستن همه و خروجی اکسل
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    decoration: InputDecoration(
                      hintText: 'جستجو در نام شخص، مدرسه، سال تحصیلی یا نام حساب...',
                      prefixIcon: const Icon(Icons.search, size: 20),
                      isDense: true,
                      contentPadding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(10)),
                      suffixIcon: _treeSearch.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear, size: 18),
                              onPressed: () => setState(() => _treeSearch = ''),
                            )
                          : null,
                    ),
                    onChanged: (v) => setState(() => _treeSearch = v),
                  ),
                ),
                const SizedBox(width: 8),
                TextButton.icon(
                  onPressed: () {
                    setState(() {
                      _expandedGroupKeys.addAll(_treeGroups.map((g) => g['group_key'].toString()));
                    });
                  },
                  icon: const Icon(Icons.unfold_more, size: 18),
                  label: const Text('باز کردن همه', style: TextStyle(fontSize: 12)),
                ),
                TextButton.icon(
                  onPressed: () {
                    setState(() {
                      _expandedGroupKeys.clear();
                    });
                  },
                  icon: const Icon(Icons.unfold_less, size: 18),
                  label: const Text('بستن همه', style: TextStyle(fontSize: 12)),
                ),
                Tooltip(
                  message: 'خروجی اکسل دفتر تجمعی',
                  child: IconButton.filledTonal(
                    icon: _isExporting
                        ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2))
                        : const Icon(Icons.file_download_outlined, size: 20),
                    onPressed: _isExporting ? null : _exportExcel,
                  ),
                ),
              ],
            ),
          ),
          // فهرست کشویی تفضیل‌ها
          Expanded(
            child: filteredGroups.isEmpty
                ? Center(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Text(
                        'هیچ اطلاعاتی مطابق با فیلترهای انتخابی یافت نشد',
                        style: TextStyle(color: cs.onSurfaceVariant),
                      ),
                    ),
                  )
                : ListView.builder(
                    itemCount: filteredGroups.length,
                    itemBuilder: (context, index) {
                      final grp = filteredGroups[index];
                      final gKey = grp['group_key'].toString();
                      final isExpanded = _expandedGroupKeys.contains(gKey);
                      final accounts = (grp['accounts'] as List? ?? []).cast<Map<String, dynamic>>();

                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        clipBehavior: Clip.antiAlias,
                        elevation: 0,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                          side: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.6)),
                        ),
                        child: ExpansionTile(
                          key: PageStorageKey('grp_$gKey'),
                          initiallyExpanded: isExpanded,
                          onExpansionChanged: (exp) {
                            setState(() {
                              if (exp) {
                                _expandedGroupKeys.add(gKey);
                              } else {
                                _expandedGroupKeys.remove(gKey);
                              }
                            });
                          },
                          tilePadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
                          title: Wrap(
                            spacing: 8,
                            runSpacing: 4,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              if ((grp['tafsil1_name'] ?? '').toString().isNotEmpty)
                                Chip(
                                  avatar: const Icon(Icons.person_outline, size: 16),
                                  label: Text(
                                    '${grp['tafsil1_name']}',
                                    style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                  ),
                                  visualDensity: VisualDensity.compact,
                                  backgroundColor: cs.primaryContainer.withValues(alpha: 0.5),
                                ),
                              if ((grp['tafsil2_name'] ?? '').toString().isNotEmpty)
                                Chip(
                                  avatar: const Icon(Icons.account_balance_outlined, size: 15),
                                  label: Text(
                                    '${grp['tafsil2_name']}',
                                    style: const TextStyle(fontSize: 12),
                                  ),
                                  visualDensity: VisualDensity.compact,
                                  backgroundColor: cs.surfaceContainerHighest,
                                ),
                              if ((grp['tafsil3_name'] ?? '').toString().isNotEmpty)
                                Chip(
                                  avatar: const Icon(Icons.calendar_today_outlined, size: 14),
                                  label: Text(
                                    '${grp['tafsil3_name']}',
                                    style: const TextStyle(fontSize: 12),
                                  ),
                                  visualDensity: VisualDensity.compact,
                                  backgroundColor: cs.surfaceContainerHighest,
                                ),
                              if ((grp['tafsil1_name'] ?? '').toString().isEmpty &&
                                  (grp['tafsil2_name'] ?? '').toString().isEmpty &&
                                  (grp['tafsil3_name'] ?? '').toString().isEmpty)
                                Text(
                                  grp['title']?.toString() ?? 'سایر / عمومی',
                                  style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
                                ),
                            ],
                          ),
                          subtitle: Padding(
                            padding: const EdgeInsets.only(top: 4),
                            child: Row(
                              children: [
                                Text(
                                  '${accounts.length} حساب گردش‌دار  •  ${grp['tx_count']} سند',
                                  style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
                                ),
                              ],
                            ),
                          ),
                          trailing: isMobile
                              ? null
                              : Wrap(
                                  spacing: 16,
                                  crossAxisAlignment: WrapCrossAlignment.center,
                                  children: [
                                    _buildMetricBadge('بدهکار', _formatNumber(grp['total_debit']), Colors.blue.shade700),
                                    _buildMetricBadge('بستانکار', _formatNumber(grp['total_credit']), Colors.green.shade700),
                                    _buildMetricBadge(
                                      'مانده',
                                      '${_formatNumber(grp['balance'])} (${grp['balance_nature']})',
                                      grp['balance_nature'] == 'بد'
                                          ? Colors.orange.shade800
                                          : (grp['balance_nature'] == 'بس' ? Colors.teal.shade800 : cs.onSurface),
                                    ),
                                  ],
                                ),
                          children: [
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(
                                color: cs.surfaceContainerLowest,
                                border: Border(top: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.4))),
                              ),
                              child: SingleChildScrollView(
                                scrollDirection: Axis.horizontal,
                                child: DataTable(
                                  headingRowHeight: 36,
                                  dataRowMinHeight: 38,
                                  dataRowMaxHeight: 44,
                                  headingRowColor: WidgetStateProperty.all(cs.surfaceContainerHighest.withValues(alpha: 0.4)),
                                  columns: const [
                                    DataColumn(label: Text('کد حساب', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('نام حساب (معین)', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('تعداد گردش', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('گردش بدهکار', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('گردش بستانکار', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('مانده حساب', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('تشخیص', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                    DataColumn(label: Text('دفتر تفصیلی', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                  ],
                                  rows: accounts.map<DataRow>((acc) {
                                    final net = acc['balance'] as num? ?? 0;
                                    final nature = acc['balance_nature']?.toString() ?? 'تسویه';
                                    return DataRow(
                                      cells: [
                                        DataCell(Text(acc['account_code']?.toString() ?? '', style: const TextStyle(fontSize: 12))),
                                        DataCell(Text(acc['account_name']?.toString() ?? '', style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 12))),
                                        DataCell(Text(_formatNumber(acc['tx_count']), style: const TextStyle(fontSize: 12))),
                                        DataCell(Text(_formatNumber(acc['debit']), style: TextStyle(color: Colors.blue.shade700, fontSize: 12))),
                                        DataCell(Text(_formatNumber(acc['credit']), style: TextStyle(color: Colors.green.shade700, fontSize: 12))),
                                        DataCell(Text(_formatNumber(net.abs()), style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12))),
                                        DataCell(
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                            decoration: BoxDecoration(
                                              color: (nature == 'بد' ? Colors.orange : (nature == 'بس' ? Colors.teal : Colors.grey)).withValues(alpha: 0.15),
                                              borderRadius: BorderRadius.circular(6),
                                            ),
                                            child: Text(
                                              nature,
                                              style: TextStyle(
                                                fontSize: 11,
                                                fontWeight: FontWeight.bold,
                                                color: nature == 'بد' ? Colors.orange.shade800 : (nature == 'بس' ? Colors.teal.shade800 : Colors.grey.shade700),
                                              ),
                                            ),
                                          ),
                                        ),
                                        DataCell(
                                          IconButton(
                                            icon: const Icon(Icons.menu_book_outlined, size: 18),
                                            tooltip: 'مشاهده ریز اسناد در دفتر تفصیلی',
                                            onPressed: () {
                                              final combined = <String, dynamic>{...grp, ...acc};
                                              _navigateToDetailedReport(combined);
                                            },
                                          ),
                                        ),
                                      ],
                                    );
                                  }).toList(),
                                ),
                              ),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final cs = Theme.of(context).colorScheme;
    final isMobile = ResponsiveHelper.isMobile(context);

    return Scaffold(
      appBar: AppBar(
        title: const Text('دفتر تجمعی'),
        leading: hesabixBackAppBarLeading(context, businessId: widget.businessId),
        actions: [
          Tooltip(
            message: 'مشاهده گردش کلیه اسناد در دفتر تفضیل',
            child: FilledButton.tonalIcon(
              style: FilledButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              ),
              icon: const Icon(Icons.receipt_long, size: 18),
              label: const Text('دفتر تفضیل'),
              onPressed: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    builder: (_) => DetailedTafsilReportPage(
                      businessId: widget.businessId,
                      calendarController: widget.calendarController,
                      initialAccount: _selectedAccount,
                      initialFiscalYearId: _selectedFiscalYearId,
                    ),
                  ),
                );
              },
            ),
          ),

          IconButton(
            icon: Icon(_isTreeView ? Icons.table_chart_outlined : Icons.account_tree_outlined),
            tooltip: _isTreeView ? 'نمایش جدولی مسطح' : 'نمایش درختی و کشویی تفضیل‌ها',
            onPressed: () => setState(() => _isTreeView = !_isTreeView),
          ),
          IconButton(
            icon: Icon(_filtersExpanded ? Icons.filter_list_off : Icons.filter_list),
            tooltip: _filtersExpanded ? 'بستن فیلترها' : 'نمایش فیلترها',
            onPressed: () => setState(() => _filtersExpanded = !_filtersExpanded),
          ),
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: t.refresh,
            onPressed: _refreshData,
          ),
        ],
      ),
      body: Column(
        children: [
          if (_filtersExpanded)
            Container(
              margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.6)),
              ),
              child: _buildFilterGrid(context, cs, isMobile),
            ),
          Expanded(
            child: _isTreeView
                ? _buildTreeView(context, cs, isMobile)
                : Padding(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
                    child: DataTableWidget<Map<String, dynamic>>(
                      key: ValueKey('cumulative_tafsil_table_$_tableRefreshKey'),
                      config: _buildTableConfig(t),
                      fromJson: (json) => json,
                      calendarController: widget.calendarController,
                      onRefresh: _fetchSummary,
                    ),
                  ),
          ),
          _buildFixedBottomSummaryBar(cs, isMobile),
        ],
      ),
    );
  }
}
