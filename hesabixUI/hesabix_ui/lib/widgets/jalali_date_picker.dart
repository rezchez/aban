import 'package:flutter/material.dart';
import 'package:shamsi_date/shamsi_date.dart';

import '../core/api_client.dart';
import '../core/calendar_controller.dart';
import '../core/date_utils.dart';

enum _DatePickerView { days, months, years }

/// DatePicker جامع و منعطف با قابلیت انتخاب سال، ماه و روز به صورت مجزا
/// و پشتیبانی خودکار از هر دو تقویم شمسی (Jalali) و میلادی (Gregorian).
class JalaliDatePicker extends StatefulWidget {
  final DateTime? initialDate;
  final DateTime? firstDate;
  final DateTime? lastDate;
  final String? helpText;
  final bool isJalali;
  final ValueChanged<DateTime>? onDateChanged;

  const JalaliDatePicker({
    super.key,
    this.initialDate,
    this.firstDate,
    this.lastDate,
    this.helpText,
    this.isJalali = true,
    this.onDateChanged,
  });

  @override
  State<JalaliDatePicker> createState() => _JalaliDatePickerState();
}

class _JalaliDatePickerState extends State<JalaliDatePicker> {
  late DateTime _selectedDate;
  late int _selectedYear;
  late int _selectedMonth;
  late int _selectedDay;

  _DatePickerView _currentView = _DatePickerView.days;
  final ScrollController _yearScrollController = ScrollController();

  // نام ماه‌های شمسی
  static const List<String> _jalaliMonthNames = [
    'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
    'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'
  ];

  // نام ماه‌های میلادی
  static const List<String> _gregorianMonthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // روزهای هفته شمسی (شنبه تا جمعه)
  static const List<String> _jalaliWeekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  static const List<String> _jalaliFullWeekdays = [
    'شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'
  ];

  // روزهای هفته میلادی (یکشنبه تا شنبه)
  static const List<String> _gregorianWeekdays = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
  static const List<String> _gregorianFullWeekdays = [
    'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'
  ];

  int get _minYear {
    if (widget.firstDate != null) {
      return widget.isJalali
          ? Jalali.fromDateTime(widget.firstDate!).year
          : widget.firstDate!.year;
    }
    return widget.isJalali ? 1300 : 1930;
  }

  int get _maxYear {
    if (widget.lastDate != null) {
      return widget.isJalali
          ? Jalali.fromDateTime(widget.lastDate!).year
          : widget.lastDate!.year;
    }
    return widget.isJalali ? 1450 : 2070;
  }

  List<String> get _currentMonthNames =>
      widget.isJalali ? _jalaliMonthNames : _gregorianMonthNames;

  List<String> get _currentWeekdays =>
      widget.isJalali ? _jalaliWeekdays : _gregorianWeekdays;

  @override
  void initState() {
    super.initState();
    _selectedDate = widget.initialDate ?? DateTime.now();

    // اعتبارسنجی بازه مجاز
    if (widget.firstDate != null && _selectedDate.isBefore(widget.firstDate!)) {
      _selectedDate = widget.firstDate!;
    }
    if (widget.lastDate != null && _selectedDate.isAfter(widget.lastDate!)) {
      _selectedDate = widget.lastDate!;
    }

    _syncFieldsFromDate(_selectedDate);
  }

  @override
  void dispose() {
    _yearScrollController.dispose();
    super.dispose();
  }

  void _syncFieldsFromDate(DateTime dt) {
    if (widget.isJalali) {
      final j = Jalali.fromDateTime(dt);
      _selectedYear = j.year;
      _selectedMonth = j.month;
      _selectedDay = j.day;
    } else {
      _selectedYear = dt.year;
      _selectedMonth = dt.month;
      _selectedDay = dt.day;
    }
  }

  int _getMonthLength(int year, int month) {
    if (widget.isJalali) {
      return Jalali(year, month, 1).monthLength;
    } else {
      return DateTime(year, month + 1, 0).day;
    }
  }

  DateTime _buildDateTime(int year, int month, int day) {
    final maxDay = _getMonthLength(year, month);
    final clampedDay = day.clamp(1, maxDay);
    if (widget.isJalali) {
      return Jalali(year, month, clampedDay).toDateTime();
    } else {
      return DateTime(year, month, clampedDay);
    }
  }

  void _updateDate(int year, int month, int day) {
    final newDt = _buildDateTime(year, month, day);
    setState(() {
      _selectedDate = newDt;
      _syncFieldsFromDate(newDt);
    });
  }

  void _onYearSelected(int year) {
    final maxD = _getMonthLength(year, _selectedMonth);
    final newDay = _selectedDay.clamp(1, maxD);
    _updateDate(year, _selectedMonth, newDay);
    setState(() {
      _currentView = _DatePickerView.days;
    });
  }

  void _onMonthSelected(int month) {
    final maxD = _getMonthLength(_selectedYear, month);
    final newDay = _selectedDay.clamp(1, maxD);
    _updateDate(_selectedYear, month, newDay);
    setState(() {
      _currentView = _DatePickerView.days;
    });
  }

  void _onDaySelected(int day) {
    _updateDate(_selectedYear, _selectedMonth, day);
  }

  void _previousMonth() {
    int y = _selectedYear;
    int m = _selectedMonth - 1;
    if (m < 1) {
      m = 12;
      y--;
    }
    if (y < _minYear) return;
    final maxD = _getMonthLength(y, m);
    final newDay = _selectedDay.clamp(1, maxD);
    _updateDate(y, m, newDay);
  }

  void _nextMonth() {
    int y = _selectedYear;
    int m = _selectedMonth + 1;
    if (m > 12) {
      m = 1;
      y++;
    }
    if (y > _maxYear) return;
    final maxD = _getMonthLength(y, m);
    final newDay = _selectedDay.clamp(1, maxD);
    _updateDate(y, m, newDay);
  }

  void _goToToday() {
    final now = DateTime.now();
    setState(() {
      _selectedDate = now;
      _syncFieldsFromDate(now);
      _currentView = _DatePickerView.days;
    });
  }

  void _confirmSelection() {
    widget.onDateChanged?.call(_selectedDate);
    Navigator.of(context).pop(_selectedDate);
  }

  void _scrollToSelectedYear() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_yearScrollController.hasClients) return;
      final yearIndex = (_selectedYear - _minYear).clamp(0, _maxYear - _minYear);
      final rowIndex = yearIndex ~/ 4;
      final targetOffset = (rowIndex * 44.0) - 80.0;
      _yearScrollController.jumpTo(
        targetOffset.clamp(0.0, _yearScrollController.position.maxScrollExtent),
      );
    });
  }

  String _formatWeekday(DateTime dt) {
    if (widget.isJalali) {
      final idx = (dt.weekday + 1) % 7; // شنبه = ۰
      return _jalaliFullWeekdays[idx];
    } else {
      final idx = dt.weekday % 7; // یکشنبه = ۰
      return _gregorianFullWeekdays[idx];
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;
    final isDark = theme.brightness == Brightness.dark;

    final formattedDateText = widget.isJalali
        ? '$_selectedDay ${_jalaliMonthNames[_selectedMonth - 1]} $_selectedYear'
        : '$_selectedDay ${_gregorianMonthNames[_selectedMonth - 1]} $_selectedYear';
    final weekdayText = _formatWeekday(_selectedDate);

    return Dialog(
      backgroundColor: theme.dialogTheme.backgroundColor ?? scheme.surface,
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      clipBehavior: Clip.antiAlias,
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 380, maxHeight: 560),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // هدر زیبا شامل عنوان، نام روز هفته، تاریخ انتخابی و دکمه امروز
            Container(
              padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
              decoration: BoxDecoration(
                color: scheme.primaryContainer.withValues(alpha: isDark ? 0.45 : 0.75),
                border: Border(bottom: BorderSide(color: scheme.outlineVariant.withValues(alpha: 0.5))),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(Icons.calendar_month_outlined, size: 20, color: scheme.primary),
                          const SizedBox(width: 8),
                          Text(
                            widget.helpText ?? 'انتخاب تاریخ',
                            style: theme.textTheme.labelMedium?.copyWith(
                              color: scheme.onSurfaceVariant,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                      // دکمه پرش سریع به امروز
                      InkWell(
                        onTap: _goToToday,
                        borderRadius: BorderRadius.circular(16),
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: scheme.primary.withValues(alpha: 0.12),
                            borderRadius: BorderRadius.circular(16),
                            border: Border.all(color: scheme.primary.withValues(alpha: 0.3)),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(Icons.today_rounded, size: 14, color: scheme.primary),
                              const SizedBox(width: 4),
                              Text(
                                'امروز',
                                style: theme.textTheme.labelSmall?.copyWith(
                                  color: scheme.primary,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.baseline,
                    textBaseline: TextBaseline.alphabetic,
                    children: [
                      Text(
                        formattedDateText,
                        style: theme.textTheme.titleLarge?.copyWith(
                          color: scheme.onSurface,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        weekdayText,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: scheme.primary,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // نوار انتخاب مجزا: سال، ماه و روز
            Container(
              padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
              color: scheme.surfaceContainerHighest.withValues(alpha: 0.35),
              child: Row(
                children: [
                  // دراپ‌داون سال
                  Expanded(
                    flex: 3,
                    child: _buildDropdownSelector<int>(
                      label: 'سال',
                      value: _selectedYear,
                      items: List.generate(
                        _maxYear - _minYear + 1,
                        (index) => _minYear + index,
                      ).reversed.toList(),
                      itemLabel: (y) => y.toString(),
                      onChanged: (y) {
                        if (y != null) _onYearSelected(y);
                      },
                      onTitleTap: () {
                        setState(() {
                          _currentView = _currentView == _DatePickerView.years
                              ? _DatePickerView.days
                              : _DatePickerView.years;
                          if (_currentView == _DatePickerView.years) {
                            _scrollToSelectedYear();
                          }
                        });
                      },
                      isActiveView: _currentView == _DatePickerView.years,
                    ),
                  ),
                  const SizedBox(width: 8),

                  // دراپ‌داون ماه
                  Expanded(
                    flex: 4,
                    child: _buildDropdownSelector<int>(
                      label: 'ماه',
                      value: _selectedMonth,
                      items: List.generate(12, (i) => i + 1),
                      itemLabel: (m) => _currentMonthNames[m - 1],
                      onChanged: (m) {
                        if (m != null) _onMonthSelected(m);
                      },
                      onTitleTap: () {
                        setState(() {
                          _currentView = _currentView == _DatePickerView.months
                              ? _DatePickerView.days
                              : _DatePickerView.months;
                        });
                      },
                      isActiveView: _currentView == _DatePickerView.months,
                    ),
                  ),
                  const SizedBox(width: 8),

                  // دراپ‌داون روز
                  Expanded(
                    flex: 3,
                    child: _buildDropdownSelector<int>(
                      label: 'روز',
                      value: _selectedDay,
                      items: List.generate(
                        _getMonthLength(_selectedYear, _selectedMonth),
                        (i) => i + 1,
                      ),
                      itemLabel: (d) => d.toString(),
                      onChanged: (d) {
                        if (d != null) _onDaySelected(d);
                      },
                      onTitleTap: () {
                        setState(() {
                          _currentView = _DatePickerView.days;
                        });
                      },
                      isActiveView: _currentView == _DatePickerView.days,
                    ),
                  ),
                ],
              ),
            ),

            // بخش بدنه دیالوگ (بر اساس نمای فعال: روز، ماه، یا سال)
            Expanded(
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 200),
                child: _buildCurrentView(theme),
              ),
            ),

            const Divider(height: 1),

            // فوتر دیالوگ شامل دکمه‌های تایید، انصراف
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('انصراف'),
                  ),
                  const SizedBox(width: 8),
                  FilledButton.icon(
                    onPressed: _confirmSelection,
                    icon: const Icon(Icons.check, size: 18),
                    label: const Text('تأیید'),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  /// ویجت سلکتور کمبو با قابلیت کلیک روی عنوان برای تغییر نمای اصلی
  Widget _buildDropdownSelector<T>({
    required String label,
    required T value,
    required List<T> items,
    required String Function(T) itemLabel,
    required ValueChanged<T?> onChanged,
    required VoidCallback onTitleTap,
    required bool isActiveView,
  }) {
    final theme = Theme.of(context);
    final scheme = theme.colorScheme;

    return Container(
      height: 40,
      decoration: BoxDecoration(
        color: isActiveView
            ? scheme.primary.withValues(alpha: 0.12)
            : scheme.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(
          color: isActiveView ? scheme.primary : scheme.outlineVariant,
          width: isActiveView ? 1.5 : 1,
        ),
      ),
      child: DropdownButtonHideUnderline(
        child: DropdownButton<T>(
          value: items.contains(value) ? value : null,
          isDense: true,
          isExpanded: true,
          icon: Icon(
            Icons.arrow_drop_down,
            size: 20,
            color: isActiveView ? scheme.primary : scheme.onSurfaceVariant,
          ),
          padding: const EdgeInsets.symmetric(horizontal: 8),
          borderRadius: BorderRadius.circular(10),
          items: items.map((T item) {
            return DropdownMenuItem<T>(
              value: item,
              child: Text(
                itemLabel(item),
                style: theme.textTheme.bodySmall?.copyWith(
                  fontWeight: item == value ? FontWeight.bold : FontWeight.normal,
                  color: item == value ? scheme.primary : scheme.onSurface,
                ),
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            );
          }).toList(),
          onChanged: onChanged,
        ),
      ),
    );
  }

  Widget _buildCurrentView(ThemeData theme) {
    switch (_currentView) {
      case _DatePickerView.years:
        return _buildYearGrid(theme);
      case _DatePickerView.months:
        return _buildMonthGrid(theme);
      case _DatePickerView.days:
        return _buildDayGrid(theme);
    }
  }

  /// نمای تقویم ماهانه و روزهای هفته
  Widget _buildDayGrid(ThemeData theme) {
    final scheme = theme.colorScheme;
    final monthLength = _getMonthLength(_selectedYear, _selectedMonth);

    // محاسبه شروع روز هفته
    final int startWeekday;
    if (widget.isJalali) {
      final firstDay = Jalali(_selectedYear, _selectedMonth, 1).toDateTime();
      startWeekday = (firstDay.weekday + 1) % 7; // شنبه = ۰
    } else {
      final firstDay = DateTime(_selectedYear, _selectedMonth, 1);
      startWeekday = firstDay.weekday % 7; // یکشنبه = ۰
    }

    // تاریخ امروز برای هایلایت
    final now = DateTime.now();
    final todayYear = widget.isJalali ? Jalali.fromDateTime(now).year : now.year;
    final todayMonth = widget.isJalali ? Jalali.fromDateTime(now).month : now.month;
    final todayDay = widget.isJalali ? Jalali.fromDateTime(now).day : now.day;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
      child: Column(
        children: [
          // نوار هدایت ماه قبل و ماه بعد
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              IconButton(
                icon: const Icon(Icons.chevron_left, size: 22),
                tooltip: 'ماه قبل',
                visualDensity: VisualDensity.compact,
                onPressed: _previousMonth,
              ),
              InkWell(
                onTap: () => setState(() => _currentView = _DatePickerView.months),
                borderRadius: BorderRadius.circular(6),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        '${_currentMonthNames[_selectedMonth - 1]} $_selectedYear',
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      const SizedBox(width: 4),
                      Icon(Icons.arrow_drop_down, size: 18, color: scheme.onSurfaceVariant),
                    ],
                  ),
                ),
              ),
              IconButton(
                icon: const Icon(Icons.chevron_right, size: 22),
                tooltip: 'ماه بعد',
                visualDensity: VisualDensity.compact,
                onPressed: _nextMonth,
              ),
            ],
          ),

          // نام روزهای هفته
          Row(
            children: _currentWeekdays.map((dayName) {
              return Expanded(
                child: Center(
                  child: Text(
                    dayName,
                    style: theme.textTheme.labelSmall?.copyWith(
                      fontWeight: FontWeight.bold,
                      color: scheme.onSurfaceVariant.withValues(alpha: 0.7),
                    ),
                  ),
                ),
              );
            }).toList(),
          ),
          const SizedBox(height: 4),

          // جدول روزهای ماه
          Expanded(
            child: GridView.builder(
              physics: const ClampingScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 7,
                childAspectRatio: 1.15,
              ),
              itemCount: 42, // ۶ سطر × ۷ ستون
              itemBuilder: (context, index) {
                final dayNumber = index - startWeekday + 1;
                if (dayNumber < 1 || dayNumber > monthLength) {
                  return const SizedBox.shrink();
                }

                final isSelected = dayNumber == _selectedDay;
                final isToday = _selectedYear == todayYear &&
                    _selectedMonth == todayMonth &&
                    dayNumber == todayDay;

                // بررسی بازه مجاز تاریخ
                final cellDate = _buildDateTime(_selectedYear, _selectedMonth, dayNumber);
                final isDisabled = (widget.firstDate != null && cellDate.isBefore(widget.firstDate!)) ||
                    (widget.lastDate != null && cellDate.isAfter(widget.lastDate!));

                return Padding(
                  padding: const EdgeInsets.all(2.0),
                  child: Material(
                    color: Colors.transparent,
                    child: InkWell(
                      borderRadius: BorderRadius.circular(8),
                      onTap: isDisabled ? null : () => _onDaySelected(dayNumber),
                      onDoubleTap: isDisabled ? null : () {
                        _onDaySelected(dayNumber);
                        _confirmSelection();
                      },
                      child: Container(
                        decoration: BoxDecoration(
                          color: isSelected
                              ? scheme.primary
                              : isToday
                                  ? scheme.primary.withValues(alpha: 0.12)
                                  : Colors.transparent,
                          borderRadius: BorderRadius.circular(8),
                          border: isToday && !isSelected
                              ? Border.all(color: scheme.primary, width: 1.2)
                              : null,
                        ),
                        child: Center(
                          child: Text(
                            dayNumber.toString(),
                            style: theme.textTheme.bodyMedium?.copyWith(
                              fontWeight: isSelected || isToday ? FontWeight.bold : FontWeight.normal,
                              color: isDisabled
                                  ? theme.disabledColor
                                  : isSelected
                                      ? scheme.onPrimary
                                      : isToday
                                          ? scheme.primary
                                          : scheme.onSurface,
                            ),
                          ),
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  /// نمای انتخاب از ۱۲ ماه
  Widget _buildMonthGrid(ThemeData theme) {
    final scheme = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.all(12.0),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 8.0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'انتخاب ماه برای سال $_selectedYear',
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                ),
                TextButton.icon(
                  onPressed: () => setState(() => _currentView = _DatePickerView.days),
                  icon: const Icon(Icons.calendar_today, size: 16),
                  label: const Text('بازگشت'),
                ),
              ],
            ),
          ),
          Expanded(
            child: GridView.builder(
              physics: const ClampingScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 3,
                childAspectRatio: 1.8,
                crossAxisSpacing: 8,
                mainAxisSpacing: 8,
              ),
              itemCount: 12,
              itemBuilder: (context, index) {
                final month = index + 1;
                final isSelected = month == _selectedMonth;

                return InkWell(
                  onTap: () => _onMonthSelected(month),
                  borderRadius: BorderRadius.circular(10),
                  child: Container(
                    decoration: BoxDecoration(
                      color: isSelected ? scheme.primary : scheme.surfaceContainerHighest.withValues(alpha: 0.5),
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(
                        color: isSelected ? scheme.primary : scheme.outlineVariant,
                      ),
                    ),
                    child: Center(
                      child: Text(
                        _currentMonthNames[index],
                        style: theme.textTheme.bodyMedium?.copyWith(
                          fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          color: isSelected ? scheme.onPrimary : scheme.onSurface,
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  /// نمای اسکرول‌شونده و شبکه‌ای انتخاب سال
  Widget _buildYearGrid(ThemeData theme) {
    final scheme = theme.colorScheme;
    final totalYears = _maxYear - _minYear + 1;

    return Padding(
      padding: const EdgeInsets.all(12.0),
      child: Column(
        children: [
          Padding(
            padding: const EdgeInsets.only(bottom: 8.0),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'انتخاب سال ($_minYear تا $_maxYear)',
                  style: theme.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600),
                ),
                TextButton.icon(
                  onPressed: () => setState(() => _currentView = _DatePickerView.days),
                  icon: const Icon(Icons.calendar_today, size: 16),
                  label: const Text('بازگشت'),
                ),
              ],
            ),
          ),
          Expanded(
            child: GridView.builder(
              controller: _yearScrollController,
              physics: const ClampingScrollPhysics(),
              gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: 4,
                childAspectRatio: 1.6,
                crossAxisSpacing: 8,
                mainAxisSpacing: 8,
              ),
              itemCount: totalYears,
              itemBuilder: (context, index) {
                final year = _minYear + index;
                final isSelected = year == _selectedYear;

                return InkWell(
                  onTap: () => _onYearSelected(year),
                  borderRadius: BorderRadius.circular(8),
                  child: Container(
                    decoration: BoxDecoration(
                      color: isSelected ? scheme.primary : scheme.surfaceContainerHighest.withValues(alpha: 0.5),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(
                        color: isSelected ? scheme.primary : scheme.outlineVariant,
                      ),
                    ),
                    child: Center(
                      child: Text(
                        year.toString(),
                        style: theme.textTheme.bodyMedium?.copyWith(
                          fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                          color: isSelected ? scheme.onPrimary : scheme.onSurface,
                        ),
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}

/// تابع کمکی برای نمایش Jalali DatePicker
Future<DateTime?> showJalaliDatePicker({
  required BuildContext context,
  required DateTime initialDate,
  required DateTime firstDate,
  required DateTime lastDate,
  String? helpText,
}) {
  return showDialog<DateTime>(
    context: context,
    builder: (context) => JalaliDatePicker(
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
      helpText: helpText,
      isJalali: true,
    ),
  );
}

/// انتخاب تاریخ متناسب با تقویم انتخاب‌شده کاربر (شمسی یا میلادی).
///
/// اگر [calendarController] نباشد، از [ApiClient.getCalendarController] و در نهایت
/// [CalendarController.load] استفاده می‌شود.
Future<DateTime?> showAdaptiveDatePicker({
  required BuildContext context,
  CalendarController? calendarController,
  DateTime? initialDate,
  DateTime? firstDate,
  DateTime? lastDate,
  String? helpText,
}) async {
  final cal = calendarController ?? ApiClient.getCalendarController();
  final controller = cal ?? await CalendarController.load();
  final now = DateTime.now();
  final initial = initialDate ?? now;
  final first = firstDate ?? (controller.isJalali ? DateTime(now.year - 50) : DateTime(now.year - 50));
  final last = lastDate ?? (controller.isJalali ? DateTime(now.year + 50) : DateTime(now.year + 50));

  return showDialog<DateTime>(
    context: context,
    builder: (context) => JalaliDatePicker(
      initialDate: initial,
      firstDate: first,
      lastDate: last,
      helpText: helpText,
      isJalali: controller.isJalali,
    ),
  );
}