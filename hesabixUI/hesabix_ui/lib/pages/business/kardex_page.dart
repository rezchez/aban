import 'package:hesabix_ui/core/hesabix_back.dart';
import 'package:flutter/material.dart';
import 'package:shamsi_date/shamsi_date.dart';
import 'package:hesabix_ui/widgets/data_table/data_table_widget.dart';
import 'package:hesabix_ui/widgets/data_table/data_table_config.dart';
import 'package:hesabix_ui/widgets/data_table/helpers/data_table_utils.dart';
import 'package:hesabix_ui/services/list_filter_preferences_service.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import 'package:hesabix_ui/core/calendar_controller.dart';
import 'package:hesabix_ui/core/date_utils.dart';
import 'package:hesabix_ui/widgets/date_input_field.dart';
import 'package:hesabix_ui/models/person_model.dart';
import 'package:hesabix_ui/models/account_model.dart';
import 'package:hesabix_ui/widgets/invoice/person_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/product_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/bank_account_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/cash_register_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/petty_cash_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/account_tree_combobox_widget.dart';
import 'package:hesabix_ui/widgets/invoice/check_combobox_widget.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/core/fiscal_year_controller.dart';
import 'package:hesabix_ui/services/business_dashboard_service.dart';
import 'package:hesabix_ui/services/currency_service.dart';
import 'package:hesabix_ui/services/person_service.dart';
import 'package:hesabix_ui/services/product_service.dart';
import 'package:hesabix_ui/services/bank_account_service.dart';
import 'package:hesabix_ui/services/cash_register_service.dart';
import 'package:hesabix_ui/services/petty_cash_service.dart';
import 'package:hesabix_ui/services/account_service.dart';
import 'package:hesabix_ui/services/check_service.dart';
import 'package:hesabix_ui/services/warehouse_service.dart';
import 'package:go_router/go_router.dart';
import 'package:hesabix_ui/widgets/document/document_details_dialog.dart';
import 'dart:async';
import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../../utils/error_extractor.dart';
import '../../utils/snackbar_helper.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';

class KardexPage extends StatefulWidget {
  final int businessId;
  final CalendarController calendarController;
  final List<int>? initialPersonIds;
  const KardexPage({
    super.key,
    required this.businessId,
    required this.calendarController,
    this.initialPersonIds,
  });

  @override
  State<KardexPage> createState() => _KardexPageState();
}

enum FilterType { person, product, bank, cash, petty, account, check }

class _KardexPageState extends State<KardexPage> {
  final GlobalKey _tableKey = GlobalKey();
  final GlobalKey _addFilterBtnKey = GlobalKey();
  void _log(String msg) {
    // ignore: avoid_print
  }

  // Unified filter picker control
  FilterType? _activePicker;
  bool _manualApply = false;
  Timer? _applyDebounce;
  // Presets
  Map<String, Map<String, dynamic>> _presets = <String, Map<String, dynamic>>{};
  String? _selectedPresetName;

  // Simple filter inputs (initial version)
  DateTime? _fromDate;
  DateTime? _toDate;
  String _matchMode = 'any';
  String _resultScope = 'lines_matching';
  bool _includeRunningBalance = true;
  bool _includePreviousBalance = false;
  bool _filtersExpanded = false;
  int? _selectedFiscalYearId;
  List<Map<String, dynamic>> _fiscalYears = const [];
  int? _selectedCurrencyId;
  List<Map<String, dynamic>> _currencies = const [];

  // Multi-select state
  final List<Person> _selectedPersons = [];
  final List<Map<String, dynamic>> _selectedProducts = [];
  final List<BankAccountOption> _selectedBankAccounts = [];
  final List<CashRegisterOption> _selectedCashRegisters = [];
  final List<PettyCashOption> _selectedPettyCash = [];
  final List<Account> _selectedAccounts = [];
  final List<CheckOption> _selectedChecks = [];
  final List<Map<String, dynamic>> _selectedWarehouses = [];
  // Initial filters from URL
  List<int> _initialPersonIds = const [];
  final PersonService _personService = PersonService();
  List<int> _initialProductIds = const [];
  List<int> _initialBankAccountIds = const [];
  List<int> _initialCashRegisterIds = const [];
  List<int> _initialPettyCashIds = const [];
  List<int> _initialAccountIds = const [];
  List<int> _initialCheckIds = const [];
  List<int> _initialWarehouseIds = const [];

  final ProductService _productService = ProductService();
  final BankAccountService _bankAccountService = BankAccountService();
  final CashRegisterService _cashRegisterService = CashRegisterService();
  final PettyCashService _pettyCashService = PettyCashService();
  final AccountService _accountService = AccountService();
  final CheckService _checkService = CheckService();
  final WarehouseService _warehouseService = WarehouseService();

  // Temp selections for pickers (to clear after add)
  Person? _personToAdd;
  Map<String, dynamic>? _productToAdd;
  BankAccountOption? _bankToAdd;
  CashRegisterOption? _cashToAdd;
  PettyCashOption? _pettyToAdd;
  Account? _accountToAdd;
  CheckOption? _checkToAdd;

  @override
  void dispose() {
    super.dispose();
  }

  void _refreshData() {
    _log(
      'Manual refresh triggered. additionalParams=' +
          _additionalParams().toString(),
    );
    final state = _tableKey.currentState;
    if (state != null) {
      try {
        (state as dynamic).refresh();
        return;
      } catch (_) {}
    }
    if (mounted) setState(() {});
  }

  void _scheduleApply() {
    if (_manualApply) return;
    _applyDebounce?.cancel();
    _applyDebounce = Timer(const Duration(milliseconds: 500), () {
      if (!mounted) return;
      _refreshData();
      _updateRouteQuery();
    });
  }

  void _updateRouteQuery() {
    try {
      final qp = <String, String>{};
      Map<String, dynamic> params = _additionalParams();
      List<int> idsOf(String key) =>
          (params[key] as List<dynamic>? ?? const <dynamic>[])
              .map((e) => int.tryParse('$e'))
              .whereType<int>()
              .toList();

      void addCsv(String key, List<int> ids) {
        if (ids.isEmpty) return;
        qp[key] = ids.join(',');
      }

      addCsv('person_ids', idsOf('person_ids'));
      addCsv('product_ids', idsOf('product_ids'));
      addCsv('bank_account_ids', idsOf('bank_account_ids'));
      addCsv('cash_register_ids', idsOf('cash_register_ids'));
      addCsv('petty_cash_ids', idsOf('petty_cash_ids'));
      addCsv('account_ids', idsOf('account_ids'));
      addCsv('check_ids', idsOf('check_ids'));
      addCsv('warehouse_ids', idsOf('warehouse_ids'));
      if (params['from_date'] != null)
        qp['dateFrom'] = '${params['from_date']}';
      if (params['to_date'] != null) qp['dateTo'] = '${params['to_date']}';
      if (params['fiscal_year_id'] != null)
        qp['fiscal_year_id'] = '${params['fiscal_year_id']}';
      if (params['currency_id'] != null)
        qp['currency_id'] = '${params['currency_id']}';
      if ((params['match_mode'] ?? '').toString().isNotEmpty)
        qp['match_mode'] = '${params['match_mode']}';
      if ((params['result_scope'] ?? '').toString().isNotEmpty)
        qp['result_scope'] = '${params['result_scope']}';

      final path = '/business/${widget.businessId}/reports/kardex';
      final uri = Uri(path: path, queryParameters: qp.isEmpty ? null : qp);
      if (!mounted) return;
      context.go(uri.toString());
    } catch (_) {}
  }

  void _clearAllFilters() {
    setState(() {
      _fromDate = null;
      _toDate = null;
      _selectedFiscalYearId =
          _selectedFiscalYearId; // نگه‌داشتن سال مالی انتخاب‌شده
      _selectedCurrencyId = null;
      _matchMode = 'any';
      _resultScope = 'lines_matching';
      _includeRunningBalance = true;

      _selectedPersons.clear();
      _selectedProducts.clear();
      _selectedBankAccounts.clear();
      _selectedCashRegisters.clear();
      _selectedPettyCash.clear();
      _selectedAccounts.clear();
      _selectedChecks.clear();

      // همچنین fallback اولیه را خنثی می‌کنیم تا بعد از ریست از URL خوانده نشود
      _initialPersonIds = const [];
      _initialProductIds = const [];
      _initialBankAccountIds = const [];
      _initialCashRegisterIds = const [];
      _initialPettyCashIds = const [];
      _initialAccountIds = const [];
      _initialCheckIds = const [];
      _initialWarehouseIds = const [];
      _activePicker = null;
    });
    // اعمال فوری
    _refreshData();
    _updateRouteQuery();
  }

  String _presetsKey() => 'kardex_presets_${widget.businessId}';

  Future<void> _loadPresets() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(_presetsKey());
      if (raw != null && raw.isNotEmpty) {
        final map = Map<String, dynamic>.from(jsonDecode(raw) as Map);
        final converted = <String, Map<String, dynamic>>{};
        for (final entry in map.entries) {
          converted[entry.key] = Map<String, dynamic>.from(entry.value as Map);
        }
        if (!mounted) return;
        setState(() {
          _presets = converted;
          if (_presets.isNotEmpty && _selectedPresetName == null) {
            _selectedPresetName = _presets.keys.first;
          }
        });
      }
    } catch (_) {}
  }

  Future<void> _savePreset(String name) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final params = _additionalParams();
      final updated = Map<String, Map<String, dynamic>>.from(_presets);
      updated[name] = params;
      await prefs.setString(_presetsKey(), jsonEncode(updated));
      if (!mounted) return;
      setState(() {
        _presets = updated;
        _selectedPresetName = name;
      });
      final t = AppLocalizations.of(context);
      SnackBarHelper.show(context, message: t.presetSaved);
    } catch (e) {
      if (!mounted) return;
      final t = AppLocalizations.of(context);
      SnackBarHelper.showError(
        context,
        message: t.presetSaveError(ErrorExtractor.forContext(e, context)),
      );
    }
  }

  Future<void> _deletePreset(String name) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final updated = Map<String, Map<String, dynamic>>.from(_presets);
      updated.remove(name);
      await prefs.setString(_presetsKey(), jsonEncode(updated));
      if (!mounted) return;
      setState(() {
        _presets = updated;
        if (_selectedPresetName == name) {
          _selectedPresetName = _presets.isNotEmpty
              ? _presets.keys.first
              : null;
        }
      });
    } catch (e) {
      if (!mounted) return;
      final t = AppLocalizations.of(context);
      SnackBarHelper.showError(
        context,
        message: t.presetDeleteError(ErrorExtractor.forContext(e, context)),
      );
    }
  }

  Future<void> _applyPreset(Map<String, dynamic> p) async {
    try {
      DateTime? parseDate(String? s) =>
          (s == null || s.isEmpty) ? null : DateTime.tryParse(s);
      final from = parseDate(p['from_date']?.toString());
      final to = parseDate(p['to_date']?.toString());
      List<int> ids(String key) {
        final raw = (p[key] as List<dynamic>? ?? const <dynamic>[]);
        return raw.map((e) => int.tryParse('$e')).whereType<int>().toList();
      }

      setState(() {
        _fromDate = from;
        _toDate = to;
        _selectedFiscalYearId = (p['fiscal_year_id'] is int)
            ? p['fiscal_year_id'] as int
            : int.tryParse('${p['fiscal_year_id'] ?? ''}');
        _selectedCurrencyId = (p['currency_id'] is int)
            ? p['currency_id'] as int
            : int.tryParse('${p['currency_id'] ?? ''}');
        _matchMode = (p['match_mode'] ?? 'any').toString();
        _resultScope = (p['result_scope'] ?? 'lines_matching').toString();
        _includeRunningBalance = (p['include_running_balance'] ?? true) == true;

        _selectedPersons.clear();
        _selectedProducts.clear();
        _selectedBankAccounts.clear();
        _selectedCashRegisters.clear();
        _selectedPettyCash.clear();
        _selectedAccounts.clear();
        _selectedChecks.clear();

        _initialPersonIds = ids('person_ids');
        _initialProductIds = ids('product_ids');
        _initialBankAccountIds = ids('bank_account_ids');
        _initialCashRegisterIds = ids('cash_register_ids');
        _initialPettyCashIds = ids('petty_cash_ids');
        _initialAccountIds = ids('account_ids');
        _initialCheckIds = ids('check_ids');
        _initialWarehouseIds = ids('warehouse_ids');
      });

      if (_initialPersonIds.isNotEmpty)
        await _hydrateInitialPersons(_initialPersonIds);
      if (_initialProductIds.isNotEmpty)
        await _hydrateInitialProducts(_initialProductIds);
      if (_initialBankAccountIds.isNotEmpty)
        await _hydrateInitialBankAccounts(_initialBankAccountIds);
      if (_initialCashRegisterIds.isNotEmpty)
        await _hydrateInitialCashRegisters(_initialCashRegisterIds);
      if (_initialPettyCashIds.isNotEmpty)
        await _hydrateInitialPettyCash(_initialPettyCashIds);
      if (_initialAccountIds.isNotEmpty)
        await _hydrateInitialAccounts(_initialAccountIds);
      if (_initialCheckIds.isNotEmpty)
        await _hydrateInitialChecks(_initialCheckIds);
      if (_initialWarehouseIds.isNotEmpty)
        await _hydrateInitialWarehouses(_initialWarehouseIds);

      _updateRouteQuery();
    } catch (e) {
      if (!context.mounted) return;
      final ctx = context;
      final t = AppLocalizations.of(ctx);
      SnackBarHelper.showError(
        ctx,
        message: t.presetApplyError(ErrorExtractor.forContext(e, ctx)),
      );
    }
  }

  void _applyQuickDatePreset(String presetKey) {
    final now = DateTime.now();
    final isJalali = widget.calendarController.isJalali;

    DateTime? from;
    DateTime? to;

    switch (presetKey) {
      case 'today':
        from = DateTime(now.year, now.month, now.day);
        to = DateTime(now.year, now.month, now.day);
        break;
      case 'yesterday':
        final y = now.subtract(const Duration(days: 1));
        from = DateTime(y.year, y.month, y.day);
        to = DateTime(y.year, y.month, y.day);
        break;
      case 'this_week':
        if (isJalali) {
          final j = Jalali.fromDateTime(now);
          final diff = j.weekDay - 1;
          final startJ = j.addDays(-diff);
          from = startJ.toDateTime();
          to = DateTime(now.year, now.month, now.day);
        } else {
          final diff = now.weekday - 1;
          from = DateTime(now.year, now.month, now.day).subtract(Duration(days: diff));
          to = DateTime(now.year, now.month, now.day);
        }
        break;
      case 'this_month':
        if (isJalali) {
          final j = Jalali.fromDateTime(now);
          final startJ = Jalali(j.year, j.month, 1);
          final endJ = Jalali(j.year, j.month, j.monthLength);
          from = startJ.toDateTime();
          to = endJ.toDateTime();
        } else {
          from = DateTime(now.year, now.month, 1);
          final lastDay = DateTime(now.year, now.month + 1, 0).day;
          to = DateTime(now.year, now.month, lastDay);
        }
        break;
      case 'last_month':
        if (isJalali) {
          final j = Jalali.fromDateTime(now);
          final prevYear = j.month == 1 ? j.year - 1 : j.year;
          final prevMonth = j.month == 1 ? 12 : j.month - 1;
          final startJ = Jalali(prevYear, prevMonth, 1);
          final endJ = Jalali(prevYear, prevMonth, startJ.monthLength);
          from = startJ.toDateTime();
          to = endJ.toDateTime();
        } else {
          from = DateTime(now.year, now.month - 1, 1);
          final lastDay = DateTime(now.year, now.month, 0).day;
          to = DateTime(now.year, now.month - 1, lastDay);
        }
        break;
      case 'last_3_months':
        from = now.subtract(const Duration(days: 90));
        to = DateTime(now.year, now.month, now.day);
        break;
      case 'last_6_months':
        from = now.subtract(const Duration(days: 180));
        to = DateTime(now.year, now.month, now.day);
        break;
      case 'fiscal_year_to_date':
        Map<String, dynamic>? selectedFy;
        if (_selectedFiscalYearId != null && _selectedFiscalYearId != -1) {
          selectedFy = _fiscalYears.cast<Map<String, dynamic>?>().firstWhere(
            (fy) => fy?['id'] == _selectedFiscalYearId,
            orElse: () => null,
          );
        } else {
          selectedFy = _fiscalYears.cast<Map<String, dynamic>?>().firstWhere(
            (fy) => fy?['is_current'] == true,
            orElse: () => null,
          );
        }
        if (selectedFy != null && selectedFy['start_date'] != null) {
          from = HesabixDateUtils.parseApiDate(selectedFy['start_date']);
        } else {
          if (isJalali) {
            final j = Jalali.fromDateTime(now);
            from = Jalali(j.year, 1, 1).toDateTime();
          } else {
            from = DateTime(now.year, 1, 1);
          }
        }
        to = DateTime(now.year, now.month, now.day);
        break;
      case 'full_fiscal_year':
        Map<String, dynamic>? selectedFy;
        if (_selectedFiscalYearId != null && _selectedFiscalYearId != -1) {
          selectedFy = _fiscalYears.cast<Map<String, dynamic>?>().firstWhere(
            (fy) => fy?['id'] == _selectedFiscalYearId,
            orElse: () => null,
          );
        } else {
          selectedFy = _fiscalYears.cast<Map<String, dynamic>?>().firstWhere(
            (fy) => fy?['is_current'] == true,
            orElse: () => null,
          );
        }
        if (selectedFy != null) {
          if (selectedFy['start_date'] != null) {
            from = HesabixDateUtils.parseApiDate(selectedFy['start_date']);
          }
          if (selectedFy['end_date'] != null) {
            to = HesabixDateUtils.parseApiDate(selectedFy['end_date']);
          }
        }
        break;
      case 'clear':
        from = null;
        to = null;
        break;
    }

    setState(() {
      _fromDate = from;
      _toDate = to;
    });
    _scheduleApply();
  }

  Map<String, dynamic> _additionalParams() {
    String? fmt(DateTime? d) =>
        d == null ? null : HesabixDateUtils.formatForApiDate(d);
    var personIds = _selectedPersons.map((p) => p.id).whereType<int>().toList();
    if (personIds.isEmpty && _initialPersonIds.isNotEmpty) {
      personIds = List<int>.from(_initialPersonIds);
    }
    var productIds = _selectedProducts
        .map((m) => m['id'])
        .map((e) => int.tryParse('$e'))
        .whereType<int>()
        .toList();
    if (productIds.isEmpty && _initialProductIds.isNotEmpty) {
      productIds = List<int>.from(_initialProductIds);
    }
    var bankIds = _selectedBankAccounts
        .map((b) => int.tryParse(b.id))
        .whereType<int>()
        .toList();
    if (bankIds.isEmpty && _initialBankAccountIds.isNotEmpty) {
      bankIds = List<int>.from(_initialBankAccountIds);
    }
    var cashIds = _selectedCashRegisters
        .map((c) => int.tryParse(c.id))
        .whereType<int>()
        .toList();
    if (cashIds.isEmpty && _initialCashRegisterIds.isNotEmpty) {
      cashIds = List<int>.from(_initialCashRegisterIds);
    }
    var pettyIds = _selectedPettyCash
        .map((p) => int.tryParse(p.id))
        .whereType<int>()
        .toList();
    if (pettyIds.isEmpty && _initialPettyCashIds.isNotEmpty) {
      pettyIds = List<int>.from(_initialPettyCashIds);
    }
    var accountIds = _selectedAccounts
        .map((a) => a.id)
        .whereType<int>()
        .toList();
    if (accountIds.isEmpty && _initialAccountIds.isNotEmpty) {
      accountIds = List<int>.from(_initialAccountIds);
    }
    var checkIds = _selectedChecks
        .map((c) => int.tryParse(c.id))
        .whereType<int>()
        .toList();
    if (checkIds.isEmpty && _initialCheckIds.isNotEmpty) {
      checkIds = List<int>.from(_initialCheckIds);
    }
    var warehouseIds = _selectedWarehouses
        .map((w) => int.tryParse('${w['id']}'))
        .whereType<int>()
        .toList();
    if (warehouseIds.isEmpty && _initialWarehouseIds.isNotEmpty) {
      warehouseIds = List<int>.from(_initialWarehouseIds);
    }

    final params = {
      if (_fromDate != null) 'from_date': fmt(_fromDate),
      if (_toDate != null) 'to_date': fmt(_toDate),
      'person_ids': personIds,
      'product_ids': productIds,
      'bank_account_ids': bankIds,
      'cash_register_ids': cashIds,
      'petty_cash_ids': pettyIds,
      'account_ids': accountIds,
      'check_ids': checkIds,
      'warehouse_ids': warehouseIds,
      'match_mode': _matchMode,
      'result_scope': _resultScope,
      'include_running_balance': _includeRunningBalance,
      'include_previous_balance': _includePreviousBalance,
      if (_selectedFiscalYearId != null)
        'fiscal_year_id': _selectedFiscalYearId,
      'currency_id': _selectedCurrencyId,
      'amounts_in_base': _selectedCurrencyId == null,
    };
    _log('Built additionalParams=' + params.toString());
    return params;
  }

  void _openDocumentDetails(dynamic item) {
    int? docId;
    if (item is Map) {
      final raw = item['document_id'];
      if (raw is num) {
        docId = raw.toInt();
      } else if (raw != null) {
        docId = int.tryParse(raw.toString().trim());
      }
    }
    if (docId == null || docId <= 0) {
      SnackBarHelper.show(
        context,
        message: 'شناسه سند برای این سطر یافت نشد',
      );
      return;
    }
    showDialog(
      context: context,
      builder: (_) => DocumentDetailsDialog(
        documentId: docId!,
        calendarController: widget.calendarController,
      ),
    );
  }

  DataTableConfig<Map<String, dynamic>> _buildTableConfig(AppLocalizations t) {
    return DataTableConfig<Map<String, dynamic>>(
      endpoint: '/api/v1/kardex/businesses/${widget.businessId}/lines',
      excelEndpoint:
          '/api/v1/kardex/businesses/${widget.businessId}/lines/export/excel',
      pdfEndpoint:
          '/api/v1/kardex/businesses/${widget.businessId}/lines/export/pdf',
      businessId: widget.businessId,
      persistTableFiltersPageId: ListFilterPageIds.kardexLinesTable,
      reportModuleKey: 'kardex',
      reportSubtype: 'list',
      title: t.kardexDocuments,
      showRowNumbers: true,
      headingRowHeight: 48,
      dataRowHeight: 52,
      expandBodyHeightToFitRows: false,
      onRowDoubleTap: _openDocumentDetails,
      columns: [
        DateColumn(
          'document_date',
          t.documentDate,
          width: ColumnWidth.medium,
          formatter: (item) {
            final m = item as Map<String, dynamic>;
            return HesabixDateUtils.formatApiDateForDisplay(
              m['document_date'] ?? m['document_date_formatted'],
              widget.calendarController.isJalali,
              rawValue: m['document_date_raw'],
              fallback: '',
            );
          },
          filterType: ColumnFilterType.dateRange,
        ),
        CustomColumn(
          'document_code',
          t.documentCode,
          width: ColumnWidth.medium,
          formatter: (item) =>
              (item as Map<String, dynamic>)['document_code']?.toString(),
          builder: (item, _) {
            final m = item as Map<String, dynamic>;
            final code = m['document_code']?.toString() ?? '-';
            final scheme = Theme.of(context).colorScheme;
            return InkWell(
              onTap: () => _openDocumentDetails(item),
              borderRadius: BorderRadius.circular(6),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: scheme.primaryContainer.withValues(alpha: 0.35),
                  borderRadius: BorderRadius.circular(6),
                  border: Border.all(
                    color: scheme.primary.withValues(alpha: 0.25),
                  ),
                ),
                child: Text(
                  code,
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                    fontSize: 12.5,
                    color: scheme.primary,
                    fontWeight: FontWeight.w700,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
            );
          },
        ),
        TextColumn(
          'document_type',
          t.documentType,
          width: ColumnWidth.medium,
          formatter: (item) {
            final map = item as Map<String, dynamic>;
            // اول document_type_name را بررسی کن
            final typeName = map['document_type_name']?.toString();
            if (typeName != null &&
                typeName.isNotEmpty &&
                typeName != map['document_type']?.toString()) {
              return typeName;
            }
            // در غیر این صورت از document_type استفاده کن
            return map['document_type']?.toString() ?? '';
          },
          filterType: ColumnFilterType.multiSelect,
          filterOptions: [
            FilterOption(value: 'invoice_sales', label: t.invoiceTypeSales),
            FilterOption(
              value: 'invoice_purchase',
              label: t.invoiceTypePurchase,
            ),
            FilterOption(
              value: 'invoice_sales_return',
              label: t.invoiceTypeSalesReturn,
            ),
            FilterOption(
              value: 'invoice_purchase_return',
              label: t.invoiceTypePurchaseReturn,
            ),
            FilterOption(
              value: 'invoice_direct_consumption',
              label: t.invoiceTypeDirectConsumption,
            ),
            FilterOption(value: 'invoice_waste', label: t.invoiceTypeWaste),
            FilterOption(value: 'production', label: t.invoiceTypeProduction),
            FilterOption(value: 'opening_balance', label: t.openingBalance),
          ],
        ),
        TextColumn(
          'warehouse_name',
          t.warehouse,
          width: ColumnWidth.medium,
          formatter: (item) {
            final m = (item as Map<String, dynamic>);
            return (m['warehouse_name'] ?? m['warehouse_id'])?.toString();
          },
        ),
        CustomColumn(
          'movement',
          t.movementDirection,
          width: ColumnWidth.small,
          formatter: (item) =>
              (item as Map<String, dynamic>)['movement']?.toString(),
          filterType: ColumnFilterType.multiSelect,
          filterOptions: [
            FilterOption(value: 'in', label: t.movementIn),
            FilterOption(value: 'out', label: t.movementOut),
          ],
          builder: (item, _) {
            final m = item as Map<String, dynamic>;
            final raw = (m['movement'] ?? '').toString().trim().toLowerCase();
            if (raw.isEmpty) {
              return Text(
                '-',
                style: TextStyle(color: Theme.of(context).colorScheme.onSurfaceVariant),
              );
            }
            final isIn = raw == 'in';
            final isOut = raw == 'out';
            final Color color = isIn
                ? SemanticColorResolver.positive(context)
                : (isOut
                    ? SemanticColorResolver.negative(context)
                    : Theme.of(context).colorScheme.onSurfaceVariant);
            final String label = isIn
                ? t.movementIn
                : (isOut ? t.movementOut : m['movement'].toString());
            return Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: color.withValues(alpha: 0.28)),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (isIn || isOut) ...[
                    Icon(
                      isIn ? Icons.south_west_rounded : Icons.north_east_rounded,
                      size: 13,
                      color: color,
                    ),
                    const SizedBox(width: 4),
                  ],
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: color,
                    ),
                  ),
                ],
              ),
            );
          },
        ),
        TextColumn(
          'description',
          t.description,
          width: ColumnWidth.large,
          textAlign: TextAlign.start,
          formatter: (item) =>
              (item as Map<String, dynamic>)['description']?.toString(),
        ),
        NumberColumn(
          'debit',
          t.debit,
          width: ColumnWidth.large,
          formatter: (item) {
            final raw = (item as Map<String, dynamic>)['debit'];
            if (raw == null) return '-';
            final d = raw is num ? raw.toDouble() : double.tryParse('$raw');
            if (d == null || d == 0) return '-';
            return DataTableUtils.formatNumber(d, decimalPlaces: 2);
          },
        ),
        NumberColumn(
          'credit',
          t.credit,
          width: ColumnWidth.large,
          formatter: (item) {
            final raw = (item as Map<String, dynamic>)['credit'];
            if (raw == null) return '-';
            final d = raw is num ? raw.toDouble() : double.tryParse('$raw');
            if (d == null || d == 0) return '-';
            return DataTableUtils.formatNumber(d, decimalPlaces: 2);
          },
        ),
        NumberColumn(
          'quantity',
          t.quantity,
          width: ColumnWidth.small,
          formatter: (item) {
            final raw = (item as Map<String, dynamic>)['quantity'];
            if (raw == null) return '-';
            final d = raw is num ? raw.toDouble() : double.tryParse('$raw');
            if (d == null) return '$raw';
            if (d == 0) return '-';
            return DataTableUtils.formatNumber(d, decimalPlaces: 2);
          },
        ),
        // Custom colored running amount with balance nature
        CustomColumn(
          'running_amount',
          '${t.runningAmount} (تشخیص)',
          width: ColumnWidth.large,
          builder: (item, _) {
            final m = (item as Map<String, dynamic>);
            final v = m['running_amount'];
            final d = (v is num)
                ? v.toDouble()
                : double.tryParse('${v ?? ''}') ?? 0.0;
            final nature = m['balance_nature']?.toString() ??
                (d > 0 ? 'بد' : (d < 0 ? 'بس' : '-'));
            final absVal = d.abs();
            final color = d > 0
                ? SemanticColorResolver.positive(context)
                : (d < 0 ? SemanticColorResolver.negative(context) : null);

            final formatted = DataTableUtils.formatNumber(absVal, decimalPlaces: 2);

            return Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  formatted,
                  textDirection: TextDirection.ltr,
                  style: TextStyle(
                    fontSize: 13.5,
                    color: color,
                    fontWeight: FontWeight.w600,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
                const SizedBox(width: 5),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 5, vertical: 2),
                  decoration: BoxDecoration(
                    color: (color ?? Colors.grey).withValues(alpha: 0.14),
                    borderRadius: BorderRadius.circular(5),
                  ),
                  child: Text(
                    nature,
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.bold,
                      color: color ?? Theme.of(context).colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
              ],
            );
          },
        ),
        CustomColumn(
          'running_quantity',
          t.runningQuantity,
          width: ColumnWidth.medium,
          builder: (item, _) {
            final m = (item as Map<String, dynamic>);
            final v = (m['running_quantity']);
            final d = (v is num)
                ? v.toDouble()
                : double.tryParse('${v ?? ''}') ?? 0.0;
            final color = d > 0
                ? SemanticColorResolver.positive(context)
                : (d < 0 ? SemanticColorResolver.negative(context) : null);
            return Text(
              DataTableUtils.formatNumber(d, decimalPlaces: 2),
              textDirection: TextDirection.ltr,
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: color,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            );
          },
        ),
        // Action column to open document details
        ActionColumn(
          'actions',
          t.actions,
          actions: [
            DataTableAction(
              icon: Icons.open_in_new,
              label: t.viewDocument,
              onTap: _openDocumentDetails,
            ),
          ],
        ),
      ],
      searchFields: const [
        'document_code',
        'document_type',
        'warehouse_name',
        'description',
      ],
      defaultPageSize: 20,
      additionalParams: _additionalParams(),
      showExportButtons: true,
      getExportParams: () => _additionalParams(),
      // Row highlight based on movement
      rowColorBuilder: (item, index) {
        try {
          final m = item as Map<String, dynamic>;
          final mv = (m['movement'] ?? '').toString().toLowerCase();
          if (mv == 'in') {
            return SemanticColorResolver.positive(context).withValues(alpha: 0.06);
          }
          if (mv == 'out') {
            return SemanticColorResolver.negative(context).withValues(alpha: 0.06);
          }
        } catch (_) {}
        return null;
      },
      // Footer totals on current page
      footerTotals: {
        'debit': t.totalsDebit,
        'credit': t.totalsCredit,
        'quantity': t.totalsQuantity,
        'running_amount': t.totalsRunningAmount,
        'running_quantity': t.totalsRunningQuantity,
      },
    );
  }

  @override
  void initState() {
    super.initState();
    _loadFiscalYears();
    _loadCurrencies();
    _parseInitialQueryParams();
    _loadPresets();
    if (widget.initialPersonIds != null &&
        widget.initialPersonIds!.isNotEmpty) {
      _initialPersonIds = List<int>.from(widget.initialPersonIds!);
    }
    _log('initState: initialPersonIds=' + _initialPersonIds.toString());
    if (_initialPersonIds.isNotEmpty) {
      _hydrateInitialPersons(_initialPersonIds);
    }
    if (_initialProductIds.isNotEmpty) {
      _hydrateInitialProducts(_initialProductIds);
    }
    if (_initialBankAccountIds.isNotEmpty) {
      _hydrateInitialBankAccounts(_initialBankAccountIds);
    }
    if (_initialCashRegisterIds.isNotEmpty) {
      _hydrateInitialCashRegisters(_initialCashRegisterIds);
    }
    if (_initialPettyCashIds.isNotEmpty) {
      _hydrateInitialPettyCash(_initialPettyCashIds);
    }
    if (_initialAccountIds.isNotEmpty) {
      _hydrateInitialAccounts(_initialAccountIds);
    }
    if (_initialCheckIds.isNotEmpty) {
      _hydrateInitialChecks(_initialCheckIds);
    }
  }

  Future<void> _hydrateInitialPersons(List<int> ids) async {
    try {
      final added = <int>{
        for (final p in _selectedPersons)
          if (p.id != null) p.id!,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        final person = await _personService.getPerson(id);
        if (!mounted) return;
        setState(() {
          _selectedPersons.add(person);
        });
      }
      _log('Hydrated selected persons from ids=' + ids.toString());
      // بعد از نمایش چیپ‌ها، رفرش کن تا پارامترهای انتخابی همواره ارسال شوند
      _refreshData();
    } catch (e) {
      _log('Failed to hydrate persons: ' + e.toString());
    }
  }

  Future<void> _hydrateInitialProducts(List<int> ids) async {
    try {
      final added = <int>{
        for (final m in _selectedProducts) int.tryParse('${m['id']}') ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final m = await _productService.getProduct(
            businessId: widget.businessId,
            productId: id,
          );
          if (!mounted) return;
          setState(() {
            _selectedProducts.add(<String, dynamic>{
              'id': m['id'],
              'code': m['code'],
              'name': m['name'],
            });
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialBankAccounts(List<int> ids) async {
    try {
      final added = <int>{
        for (final it in _selectedBankAccounts) int.tryParse(it.id) ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final acc = await _bankAccountService.getById(id);
          if (!mounted) return;
          setState(() {
            _selectedBankAccounts.add(
              BankAccountOption(
                '${acc.id}',
                acc.name,
                currencyId: acc.currencyId,
              ),
            );
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialCashRegisters(List<int> ids) async {
    try {
      final added = <int>{
        for (final it in _selectedCashRegisters) int.tryParse(it.id) ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final cr = await _cashRegisterService.getById(id);
          if (!mounted) return;
          setState(() {
            _selectedCashRegisters.add(
              CashRegisterOption(
                '${cr.id}',
                cr.name,
                currencyId: cr.currencyId,
              ),
            );
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialPettyCash(List<int> ids) async {
    try {
      final added = <int>{
        for (final it in _selectedPettyCash) int.tryParse(it.id) ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final pc = await _pettyCashService.getById(id);
          if (!mounted) return;
          setState(() {
            _selectedPettyCash.add(
              PettyCashOption('${pc.id}', pc.name, currencyId: pc.currencyId),
            );
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialAccounts(List<int> ids) async {
    try {
      final added = <int>{for (final it in _selectedAccounts) it.id ?? -1};
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final m = await _accountService.getAccount(
            businessId: widget.businessId,
            accountId: id,
          );
          if (!mounted) return;
          setState(() {
            _selectedAccounts.add(Account.fromJson(m));
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialChecks(List<int> ids) async {
    try {
      final added = <int>{
        for (final it in _selectedChecks) int.tryParse(it.id) ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final m = await _checkService.getById(id);
          if (!mounted) return;
          final checkNumber = (m['check_number'] ?? '').toString();
          final personName = (m['person_name'] ?? m['holder_name'])?.toString();
          final bankName = (m['bank_name'] ?? '').toString();
          final sayad = (m['sayad_code'] ?? '').toString();
          setState(() {
            _selectedChecks.add(
              CheckOption(
                id: '$id',
                number: checkNumber,
                personName: personName,
                bankName: bankName,
                sayadCode: sayad,
              ),
            );
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  Future<void> _hydrateInitialWarehouses(List<int> ids) async {
    try {
      final added = <int>{
        for (final it in _selectedWarehouses) int.tryParse('${it['id']}') ?? -1,
      };
      for (final id in ids) {
        if (added.contains(id)) continue;
        try {
          final w = await _warehouseService.getWarehouse(
            businessId: widget.businessId,
            warehouseId: id,
          );
          if (!mounted) return;
          setState(() {
            _selectedWarehouses.add(<String, dynamic>{
              'id': w.id,
              'name': w.name,
              'code': w.code,
            });
          });
        } catch (_) {}
      }
      _refreshData();
    } catch (_) {}
  }

  void _parseInitialQueryParams() {
    try {
      final routeState = GoRouterState.of(context);
      final uri = routeState.uri;
      _log('Parsing query params: ' + uri.toString());
      List<int> _parseIds(String singularKey, String pluralKey) {
        final out = <int>{};
        final repeated =
            uri.queryParametersAll[singularKey] ?? const <String>[];
        for (final v in repeated) {
          final p = int.tryParse(v);
          if (p != null) out.add(p);
        }
        final csv = uri.queryParameters[pluralKey];
        if (csv != null && csv.trim().isNotEmpty) {
          for (final part in csv.split(',')) {
            final p = int.tryParse(part.trim());
            if (p != null) out.add(p);
          }
        }
        return out.toList();
      }

      _initialPersonIds = _parseIds('person_id', 'person_ids');
      _initialProductIds = _parseIds('product_id', 'product_ids');
      _initialBankAccountIds = _parseIds('bank_account_id', 'bank_account_ids');
      _initialCashRegisterIds = _parseIds(
        'cash_register_id',
        'cash_register_ids',
      );
      _initialPettyCashIds = _parseIds('petty_cash_id', 'petty_cash_ids');
      _initialAccountIds = _parseIds('account_id', 'account_ids');
      _initialCheckIds = _parseIds('check_id', 'check_ids');
      _initialWarehouseIds = _parseIds('warehouse_id', 'warehouse_ids');
      _selectedCurrencyId = int.tryParse(
        uri.queryParameters['currency_id'] ?? '',
      );

      _log(
        'Parsed initial ids | person=' +
            _initialPersonIds.toString() +
            ' product=' +
            _initialProductIds.toString() +
            ' bank=' +
            _initialBankAccountIds.toString() +
            ' cash=' +
            _initialCashRegisterIds.toString() +
            ' petty=' +
            _initialPettyCashIds.toString() +
            ' account=' +
            _initialAccountIds.toString() +
            ' check=' +
            _initialCheckIds.toString() +
            ' warehouse=' +
            _initialWarehouseIds.toString(),
      );
    } catch (_) {}
  }

  Future<void> _loadFiscalYears() async {
    try {
      final svc = BusinessDashboardService(ApiClient());
      final items = await svc.listFiscalYears(widget.businessId);
      final defaultFyId = await FiscalYearController.resolveDefaultId(widget.businessId, items);
      if (!mounted) return;
      setState(() {
        _fiscalYears = items;
        _selectedFiscalYearId = defaultFyId;
      });
    } catch (_) {
      // ignore errors; dropdown remains empty
    }
  }

  Future<void> _loadCurrencies() async {
    try {
      final items = await CurrencyService(
        ApiClient(),
      ).listBusinessCurrencies(businessId: widget.businessId);
      if (!mounted) return;
      setState(() => _currencies = items);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Scaffold(
      backgroundColor: Theme.of(context).colorScheme.surface,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.all(8.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              _buildFilters(t),
              const SizedBox(height: 8),
              Expanded(
                child: _buildTableArea(t),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCompactChip(String label) {
    return Container(
      margin: const EdgeInsetsDirectional.only(end: 6),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.primaryContainer.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(
          color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.3),
        ),
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 12,
          color: Theme.of(context).colorScheme.onPrimaryContainer,
          fontWeight: FontWeight.w500,
        ),
      ),
    );
  }

  Widget _buildFilters(AppLocalizations t) {
    final theme = Theme.of(context);
    final activeChips = <Widget>[
      ..._selectedBankAccounts.map((b) => _buildCompactChip('${t.accountTypeBank}: ${b.name}')),
      ..._selectedPersons.map((p) => _buildCompactChip('${t.accountTypePerson}: ${p.displayName}')),
      ..._selectedProducts.map((m) => _buildCompactChip('${t.accountTypeProduct}: ${m['name'] ?? m['code']}')),
      ..._selectedCashRegisters.map((c) => _buildCompactChip('${t.accountTypeCashRegister}: ${c.name}')),
      ..._selectedPettyCash.map((p) => _buildCompactChip('${t.accountTypePettyCash}: ${p.name}')),
      ..._selectedAccounts.map((a) => _buildCompactChip('${t.ledgerAccount}: ${a.name}')),
      ..._selectedChecks.map((c) => _buildCompactChip('${t.accountTypeCheck}: ${c.number.isNotEmpty ? c.number : '#${c.id}'}')),
      if (_fromDate != null || _toDate != null)
        _buildCompactChip(
          'تاریخ: ${_fromDate != null ? HesabixDateUtils.formatForDisplay(_fromDate!, widget.calendarController.isJalali) : '...'} تا ${_toDate != null ? HesabixDateUtils.formatForDisplay(_toDate!, widget.calendarController.isJalali) : '...'}',
        ),
      if (_selectedFiscalYearId != null)
        _buildCompactChip(
          'سال مالی: ${_fiscalYears.firstWhere((f) => f['id'] == _selectedFiscalYearId, orElse: () => <String, dynamic>{})['title'] ?? _selectedFiscalYearId}',
        ),
    ];

    if (!_filtersExpanded) {
      return Container(
        decoration: BoxDecoration(
          color: theme.colorScheme.surfaceContainerLow,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
            color: theme.colorScheme.outlineVariant.withValues(alpha: 0.65),
          ),
        ),
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final isCompact = constraints.maxWidth < 760;

            final filterToggleBtn = InkWell(
              onTap: () => setState(() => _filtersExpanded = true),
              borderRadius: BorderRadius.circular(8),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                decoration: BoxDecoration(
                  color: theme.colorScheme.surface,
                  borderRadius: BorderRadius.circular(8),
                  border: Border.all(
                    color: theme.colorScheme.outlineVariant.withValues(alpha: 0.65),
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.filter_alt_outlined, size: 18, color: theme.colorScheme.primary),
                    const SizedBox(width: 6),
                    Text(
                      t.filters,
                      style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
                    ),
                    if (activeChips.isNotEmpty) ...[
                      const SizedBox(width: 6),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 1),
                        decoration: BoxDecoration(
                          color: theme.colorScheme.primary,
                          borderRadius: BorderRadius.circular(10),
                        ),
                        child: Text(
                          '${activeChips.length}',
                          style: TextStyle(
                            fontSize: 11,
                            fontWeight: FontWeight.w700,
                            color: theme.colorScheme.onPrimary,
                            fontFeatures: const [FontFeature.tabularFigures()],
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(width: 4),
                    const Icon(Icons.keyboard_arrow_down_rounded, size: 18),
                  ],
                ),
              ),
            );

            final runningBalanceSwitch = Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: theme.colorScheme.outlineVariant.withValues(alpha: 0.55),
                ),
              ),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Transform.scale(
                    scale: 0.85,
                    child: Switch(
                      value: _includeRunningBalance,
                      materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                      onChanged: (v) {
                        setState(() => _includeRunningBalance = v);
                        _scheduleApply();
                      },
                    ),
                  ),
                  const SizedBox(width: 4),
                  Text(t.includeRunningBalance, style: theme.textTheme.bodySmall),
                ],
              ),
            );

            final actionsGroup = Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                runningBalanceSwitch,
                OutlinedButton.icon(
                  onPressed: () => setState(() => _filtersExpanded = true),
                  icon: const Icon(Icons.tune_rounded, size: 16),
                  label: const Text('تنظیم فیلترها'),
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                    visualDensity: VisualDensity.compact,
                  ),
                ),
                ElevatedButton.icon(
                  onPressed: () {
                    _refreshData();
                    _updateRouteQuery();
                  },
                  icon: const Icon(Icons.refresh_rounded, size: 16),
                  label: const Text('بروزرسانی'),
                  style: ElevatedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                    visualDensity: VisualDensity.compact,
                  ),
                ),
              ],
            );

            if (isCompact) {
              return Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      if (shouldShowHesabixBackButton())
                        HesabixBackButton(businessId: widget.businessId),
                      filterToggleBtn,
                      actionsGroup,
                    ],
                  ),
                  if (activeChips.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: activeChips,
                    ),
                  ],
                ],
              );
            }

            return Row(
              children: [
                if (shouldShowHesabixBackButton()) ...[
                  HesabixBackButton(businessId: widget.businessId),
                  const SizedBox(width: 8),
                ],
                filterToggleBtn,
                const SizedBox(width: 10),
                Expanded(
                  child: SingleChildScrollView(
                    scrollDirection: Axis.horizontal,
                    child: Row(children: activeChips),
                  ),
                ),
                const SizedBox(width: 10),
                actionsGroup,
              ],
            );
          },
        ),
      );
    }

    return Card(
      margin: const EdgeInsets.all(0),
      elevation: 0,
      child: Padding(
        padding: const EdgeInsets.all(8.0),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                if (shouldShowHesabixBackButton()) ...[
                  HesabixBackButton(businessId: widget.businessId),
                  const SizedBox(width: 8),
                ],
                const Icon(Icons.filter_alt, size: 20),
                const SizedBox(width: 6),
                Text(t.filters, style: Theme.of(context).textTheme.titleSmall),
                const Spacer(),
                OutlinedButton.icon(
                  onPressed: () => setState(() => _filtersExpanded = false),
                  icon: const Icon(Icons.keyboard_arrow_up, size: 18),
                  label: const Text('بستن فیلترها'),
                  style: OutlinedButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                  ),
                ),
                const SizedBox(width: 8),
                ElevatedButton.icon(
                  onPressed: () {
                    setState(() => _filtersExpanded = false);
                    _refreshData();
                    _updateRouteQuery();
                  },
                  icon: const Icon(Icons.search, size: 18),
                  label: Text(t.applyFilter),
                  style: ElevatedButton.styleFrom(
                    visualDensity: VisualDensity.compact,
                  ),
                ),
              ],
            ),
            const Divider(height: 12),
            ConstrainedBox(
              constraints: const BoxConstraints(maxHeight: 250),
              child: SingleChildScrollView(
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    // Add filter button
                    ElevatedButton.icon(
                      key: _addFilterBtnKey,
                      onPressed: () async {
                        RelativeRect position = const RelativeRect.fromLTRB(
                          100,
                          100,
                          0,
                          0,
                        );
                        try {
                          final RenderBox button =
                              _addFilterBtnKey.currentContext!.findRenderObject()
                                  as RenderBox;
                          final RenderBox overlay =
                              Overlay.of(context).context.findRenderObject()
                                  as RenderBox;
                          position = RelativeRect.fromRect(
                            Rect.fromPoints(
                              button.localToGlobal(Offset.zero, ancestor: overlay),
                              button.localToGlobal(
                                button.size.bottomRight(Offset.zero),
                                ancestor: overlay,
                              ),
                            ),
                            Offset.zero & overlay.size,
                          );
                        } catch (_) {}
                        final picked = await showMenu<FilterType>(
                          context: context,
                          position: position,
                          items: [
                    PopupMenuItem(
                      value: FilterType.person,
                      child: Text(t.addFilterPersons),
                    ),
                    PopupMenuItem(
                      value: FilterType.product,
                      child: Text(t.addFilterProduct),
                    ),
                    PopupMenuItem(
                      value: FilterType.bank,
                      child: Text(t.addFilterBank),
                    ),
                    PopupMenuItem(
                      value: FilterType.cash,
                      child: Text(t.addFilterCash),
                    ),
                    PopupMenuItem(
                      value: FilterType.petty,
                      child: Text(t.addFilterPetty),
                    ),
                    PopupMenuItem(
                      value: FilterType.account,
                      child: Text(t.addFilterAccount),
                    ),
                    PopupMenuItem(
                      value: FilterType.check,
                      child: Text(t.addFilterCheck),
                    ),
                  ],
                );
                if (picked != null && mounted)
                  setState(() => _activePicker = picked);
              },
              icon: const Icon(Icons.add),
              label: Text(t.addFilter),
            ),
            TextButton.icon(
              onPressed: _clearAllFilters,
              icon: const Icon(Icons.refresh),
              label: Text(t.reset),
            ),

            // Presets controls
            if (_presets.isNotEmpty)
              SizedBox(
                width: 220,
                child: DropdownButtonFormField<String>(
                  value: _selectedPresetName,
                  items: _presets.keys
                      .map(
                        (name) => DropdownMenuItem<String>(
                          value: name,
                          child: Text(name),
                        ),
                      )
                      .toList(),
                  onChanged: (v) => setState(() => _selectedPresetName = v),
                  decoration: InputDecoration(
                    labelText: t.presetsTitle,
                    border: const OutlineInputBorder(),
                    isDense: true,
                  ),
                ),
              ),
            if (_presets.isNotEmpty)
              ElevatedButton.icon(
                onPressed: (_selectedPresetName != null)
                    ? () => _applyPreset(
                        _presets[_selectedPresetName] ??
                            const <String, dynamic>{},
                      )
                    : null,
                icon: const Icon(Icons.playlist_add_check),
                label: Text(t.applyPreset),
              ),
            if (_presets.isNotEmpty)
              IconButton(
                onPressed: (_selectedPresetName != null)
                    ? () => _deletePreset(_selectedPresetName!)
                    : null,
                tooltip: t.deleteSelectedPreset,
                icon: const Icon(Icons.delete_outline),
              ),
            TextButton.icon(
              onPressed: () async {
                final controller = TextEditingController();
                final name = await showDialog<String>(
                  context: context,
                  builder: (ctx) => AlertDialog(
                    title: Text(t.savePresetTitle),
                    content: TextField(
                      controller: controller,
                      decoration: InputDecoration(hintText: t.presetNameHint),
                    ),
                    actions: [
                      TextButton(
                        onPressed: () => Navigator.pop(ctx),
                        child: Text(t.cancel),
                      ),
                      ElevatedButton(
                        onPressed: () =>
                            Navigator.pop(ctx, controller.text.trim()),
                        child: Text(t.save),
                      ),
                    ],
                  ),
                );
                if (name != null && name.isNotEmpty) {
                  await _savePreset(name);
                }
              },
              icon: const Icon(Icons.save_alt),
              label: Text(t.savePreset),
            ),

            SizedBox(
              width: 200,
              child: DateInputField(
                labelText: t.dateFrom,
                value: _fromDate,
                onChanged: (d) {
                  setState(() => _fromDate = d);
                  _scheduleApply();
                },
                calendarController: widget.calendarController,
              ),
            ),
            SizedBox(
              width: 200,
              child: DateInputField(
                labelText: t.dateTo,
                value: _toDate,
                onChanged: (d) {
                  setState(() => _toDate = d);
                  _scheduleApply();
                },
                calendarController: widget.calendarController,
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'بازه زمانی پیشرفته',
              icon: const Icon(Icons.calendar_month_outlined),
              onSelected: _applyQuickDatePreset,
              itemBuilder: (ctx) => [
                const PopupMenuItem(
                  value: 'today',
                  child: Row(
                    children: [
                      Icon(Icons.today, size: 18),
                      SizedBox(width: 8),
                      Text('امروز'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'yesterday',
                  child: Row(
                    children: [
                      Icon(Icons.history, size: 18),
                      SizedBox(width: 8),
                      Text('دیروز'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'this_week',
                  child: Row(
                    children: [
                      Icon(Icons.view_week_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('هفته جاری'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'this_month',
                  child: Row(
                    children: [
                      Icon(Icons.calendar_today_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('ماه جاری'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'last_month',
                  child: Row(
                    children: [
                      Icon(Icons.calendar_view_month_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('ماه قبل'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'last_3_months',
                  child: Row(
                    children: [
                      Icon(Icons.timelapse_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('۳ ماه اخیر'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'last_6_months',
                  child: Row(
                    children: [
                      Icon(Icons.timeline_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('۶ ماه اخیر'),
                    ],
                  ),
                ),
                const PopupMenuDivider(),
                const PopupMenuItem(
                  value: 'fiscal_year_to_date',
                  child: Row(
                    children: [
                      Icon(Icons.calendar_month_outlined, size: 18),
                      SizedBox(width: 8),
                      Text('از اول سال مالی تا کنون'),
                    ],
                  ),
                ),
                const PopupMenuItem(
                  value: 'full_fiscal_year',
                  child: Row(
                    children: [
                      Icon(Icons.all_inclusive, size: 18),
                      SizedBox(width: 8),
                      Text('کل سال مالی'),
                    ],
                  ),
                ),
                const PopupMenuDivider(),
                const PopupMenuItem(
                  value: 'clear',
                  child: Row(
                    children: [
                      Icon(Icons.clear, size: 18, color: Colors.red),
                      SizedBox(width: 8),
                      Text('حذف فیلتر تاریخ (همه تاریخ‌ها)', style: TextStyle(color: Colors.red)),
                    ],
                  ),
                ),
              ],
            ),
            SizedBox(
              width: 220,
              child: DropdownButtonFormField<int>(
                isExpanded: true,
                value: _selectedFiscalYearId,
                decoration: InputDecoration(
                  labelText: t.fiscalYear,
                  border: const OutlineInputBorder(),
                  isDense: true,
                ),
                selectedItemBuilder: (ctx) {
                  return _fiscalYears.map<Widget>((fy) {
                    final id = fy['id'] as int?;
                    final title = (fy['title'] ?? '').toString();
                    final label = title.isNotEmpty ? title : 'FY ${id ?? ''}';
                    return Align(
                      alignment: Alignment.centerLeft,
                      child: Text(
                        label,
                        overflow: TextOverflow.ellipsis,
                        maxLines: 1,
                        softWrap: false,
                      ),
                    );
                  }).toList();
                },
                items: _fiscalYears.map<DropdownMenuItem<int>>((fy) {
                  final id = fy['id'] as int?;
                  final title = (fy['title'] ?? '').toString();
                  return DropdownMenuItem<int>(
                    value: id,
                    child: Text(
                      title.isNotEmpty ? title : 'FY ${id ?? ''}',
                      overflow: TextOverflow.ellipsis,
                      maxLines: 1,
                      softWrap: false,
                    ),
                  );
                }).toList(),
                onChanged: (val) {
                  setState(() => _selectedFiscalYearId = val);
                  _scheduleApply();
                },
              ),
            ),
            SizedBox(
              width: 240,
              child: DropdownButtonFormField<int?>(
                value: _selectedCurrencyId,
                isExpanded: true,
                decoration: const InputDecoration(
                  labelText: 'ارز',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                items: [
                  const DropdownMenuItem<int?>(
                    value: null,
                    child: Text('همه ارزها (معادل پایه)'),
                  ),
                  ..._currencies.map(
                    (currency) => DropdownMenuItem<int?>(
                      value: currency['id'] as int?,
                      child: Text(
                        '${currency['title'] ?? currency['code'] ?? ''}',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ),
                ],
                onChanged: (value) {
                  setState(() => _selectedCurrencyId = value);
                  _scheduleApply();
                },
              ),
            ),
            // Unified filter chips bar
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 1200),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  // Persons
                  ..._selectedPersons.map(
                    (p) => InputChip(
                      label: Text('${t.accountTypePerson}: ${p.displayName}'),
                      onDeleted: () {
                        setState(
                          () => _selectedPersons.removeWhere(
                            (it) => it.id == p.id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.person),
                    ),
                  ),
                  // Products
                  ..._selectedProducts.map((m) {
                    final id = int.tryParse('${m['id']}') ?? 0;
                    final code = (m['code'] ?? '').toString();
                    final name = (m['name'] ?? '').toString();
                    final label = code.isNotEmpty ? '$code - $name' : name;
                    return InputChip(
                      label: Text('${t.accountTypeProduct}: $label'),
                      onDeleted: () {
                        setState(
                          () => _selectedProducts.removeWhere(
                            (x) => int.tryParse('${x['id']}') == id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.product),
                    );
                  }),
                  // Bank accounts
                  ..._selectedBankAccounts.map(
                    (b) => InputChip(
                      label: Text('${t.accountTypeBank}: ${b.name}'),
                      onDeleted: () {
                        setState(
                          () => _selectedBankAccounts.removeWhere(
                            (x) => x.id == b.id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.bank),
                    ),
                  ),
                  // Cash registers
                  ..._selectedCashRegisters.map(
                    (c) => InputChip(
                      label: Text('${t.accountTypeCashRegister}: ${c.name}'),
                      onDeleted: () {
                        setState(
                          () => _selectedCashRegisters.removeWhere(
                            (x) => x.id == c.id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.cash),
                    ),
                  ),
                  // Petty cash
                  ..._selectedPettyCash.map(
                    (p) => InputChip(
                      label: Text('${t.accountTypePettyCash}: ${p.name}'),
                      onDeleted: () {
                        setState(
                          () => _selectedPettyCash.removeWhere(
                            (x) => x.id == p.id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.petty),
                    ),
                  ),
                  // Accounts
                  ..._selectedAccounts.map(
                    (a) => InputChip(
                      label: Text('${t.ledgerAccount}: ${a.code} - ${a.name}'),
                      onDeleted: () {
                        setState(
                          () => _selectedAccounts.removeWhere(
                            (x) => x.id == a.id,
                          ),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.account),
                    ),
                  ),
                  // Checks
                  ..._selectedChecks.map(
                    (c) => InputChip(
                      label: Text(
                        '${t.accountTypeCheck}: ${c.number.isNotEmpty ? c.number : '#${c.id}'}',
                      ),
                      onDeleted: () {
                        setState(
                          () =>
                              _selectedChecks.removeWhere((x) => x.id == c.id),
                        );
                        _scheduleApply();
                      },
                      onPressed: () =>
                          setState(() => _activePicker = FilterType.check),
                    ),
                  ),
                  // Warehouses (no picker yet)
                  ..._selectedWarehouses.map((w) {
                    final id = int.tryParse('${w['id']}') ?? 0;
                    final code = (w['code'] ?? '').toString();
                    final name = (w['name'] ?? '').toString();
                    final label = code.isNotEmpty ? '$code - $name' : name;
                    return InputChip(
                      label: Text('${t.warehouse}: $label'),
                      onDeleted: () {
                        setState(
                          () => _selectedWarehouses.removeWhere(
                            (x) => int.tryParse('${x['id']}') == id,
                          ),
                        );
                        _scheduleApply();
                      },
                    );
                  }),
                  // Active picker inline
                  if (_activePicker == FilterType.person)
                    SizedBox(
                      width: 260,
                      child: PersonComboboxWidget(
                        businessId: widget.businessId,
                        selectedPerson: _personToAdd,
                        onChanged: (person) {
                          if (person == null) return;
                          final exists = _selectedPersons.any(
                            (p) => p.id == person.id,
                          );
                          setState(() {
                            if (!exists) _selectedPersons.add(person);
                            _personToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                        hintText: t.addPerson,
                      ),
                    ),
                  if (_activePicker == FilterType.product)
                    SizedBox(
                      width: 260,
                      child: ProductComboboxWidget(
                        businessId: widget.businessId,
                        selectedProduct: _productToAdd,
                        onChanged: (prod) {
                          if (prod == null) return;
                          final pid = int.tryParse('${prod['id']}');
                          final exists = _selectedProducts.any(
                            (m) => int.tryParse('${m['id']}') == pid,
                          );
                          setState(() {
                            if (!exists) _selectedProducts.add(prod);
                            _productToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                      ),
                    ),
                  if (_activePicker == FilterType.bank)
                    SizedBox(
                      width: 260,
                      child: BankAccountComboboxWidget(
                        businessId: widget.businessId,
                        selectedAccountId: _bankToAdd?.id,
                        onChanged: (opt) {
                          if (opt == null) return;
                          final exists = _selectedBankAccounts.any(
                            (b) => b.id == opt.id,
                          );
                          setState(() {
                            if (!exists) _selectedBankAccounts.add(opt);
                            _bankToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                        hintText: t.addBankAccount,
                      ),
                    ),
                  if (_activePicker == FilterType.cash)
                    SizedBox(
                      width: 260,
                      child: CashRegisterComboboxWidget(
                        businessId: widget.businessId,
                        selectedRegisterId: _cashToAdd?.id,
                        onChanged: (opt) {
                          if (opt == null) return;
                          final exists = _selectedCashRegisters.any(
                            (c) => c.id == opt.id,
                          );
                          setState(() {
                            if (!exists) _selectedCashRegisters.add(opt);
                            _cashToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                        hintText: t.addCash,
                      ),
                    ),
                  if (_activePicker == FilterType.petty)
                    SizedBox(
                      width: 260,
                      child: PettyCashComboboxWidget(
                        businessId: widget.businessId,
                        selectedPettyCashId: _pettyToAdd?.id,
                        onChanged: (opt) {
                          if (opt == null) return;
                          final exists = _selectedPettyCash.any(
                            (p) => p.id == opt.id,
                          );
                          setState(() {
                            if (!exists) _selectedPettyCash.add(opt);
                            _pettyToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                        hintText: t.addPettyCash,
                      ),
                    ),
                  if (_activePicker == FilterType.account)
                    SizedBox(
                      width: 260,
                      child: AccountTreeComboboxWidget(
                        businessId: widget.businessId,
                        selectedAccount: _accountToAdd,
                        onChanged: (acc) {
                          if (acc == null) return;
                          final exists = _selectedAccounts.any(
                            (a) => a.id == acc.id,
                          );
                          setState(() {
                            if (!exists) _selectedAccounts.add(acc);
                            _accountToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                        hintText: t.addAccount,
                      ),
                    ),
                  if (_activePicker == FilterType.check)
                    SizedBox(
                      width: 260,
                      child: CheckComboboxWidget(
                        businessId: widget.businessId,
                        selectedCheckId: _checkToAdd?.id,
                        onChanged: (opt) {
                          if (opt == null) return;
                          final exists = _selectedChecks.any(
                            (c) => c.id == opt.id,
                          );
                          setState(() {
                            if (!exists) _selectedChecks.add(opt);
                            _checkToAdd = null;
                            _activePicker = null;
                          });
                          _scheduleApply();
                        },
                      ),
                    ),
                ],
              ),
            ),
            DropdownButton<String>(
              value: _matchMode,
              onChanged: (v) {
                setState(() => _matchMode = v ?? 'any');
                _scheduleApply();
              },
              items: [
                DropdownMenuItem(value: 'any', child: Text(t.matchModeAny)),
                DropdownMenuItem(
                  value: 'same_line',
                  child: Text(t.matchModeSameLine),
                ),
                DropdownMenuItem(
                  value: 'document_and',
                  child: Text(t.matchModeDocumentAnd),
                ),
              ],
            ),
            DropdownButton<String>(
              value: _resultScope,
              onChanged: (v) {
                setState(() => _resultScope = v ?? 'lines_matching');
                _scheduleApply();
              },
              items: [
                DropdownMenuItem(
                  value: 'lines_matching',
                  child: Text(t.resultScopeLinesMatching),
                ),
                DropdownMenuItem(
                  value: 'lines_of_document',
                  child: Text(t.resultScopeLinesOfDocument),
                ),
              ],
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Switch(
                  value: _includeRunningBalance,
                  onChanged: (v) {
                    setState(() => _includeRunningBalance = v);
                    _scheduleApply();
                  },
                ),
                const SizedBox(width: 6),
                Text(t.includeRunningBalance),
              ],
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Switch(
                  value: _includePreviousBalance,
                  onChanged: (v) {
                    setState(() => _includePreviousBalance = v);
                    _scheduleApply();
                  },
                ),
                const SizedBox(width: 6),
                const Text('مانده از قبل در سطر اول'),
              ],
            ),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Switch(
                  value: _manualApply,
                  onChanged: (v) => setState(() => _manualApply = v),
                ),
                const SizedBox(width: 6),
                Text(t.applyManually),
              ],
            ),
            ElevatedButton.icon(
              onPressed: () {
                setState(() => _filtersExpanded = false);
                _refreshData();
                _updateRouteQuery();
              },
              icon: const Icon(Icons.search),
              label: Text(t.applyFilter),
            ),
          ],
        ),
      ),
    ),
  ],
),
),
);
  }

  Widget _buildTableArea(AppLocalizations t) {
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 0, vertical: 4),
      child: DataTableWidget<Map<String, dynamic>>(
        key: _tableKey,
        config: _buildTableConfig(t),
        fromJson: (json) => Map<String, dynamic>.from(json as Map),
        calendarController: widget.calendarController,
      ),
    );
  }
}
