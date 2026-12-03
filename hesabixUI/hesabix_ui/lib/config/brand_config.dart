import 'package:flutter/widgets.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';

/// نام نمایشی محصول در بیلد وب و اندروید — از `--dart-define` تزریق می‌شود.
class BrandConfig {
  BrandConfig._();

  static const String appNameEn = 'Aban';

  static const String appNameFa = 'آبان';

  /// وقتی `0`/`false` باشد، [BrandLogo] لوگو را بدون ColorFilter نشان می‌دهد
  /// (مناسب برند کاستوم رنگی مثل سیان روی شفاف).
  static const String _logoTintRaw = String.fromEnvironment(
    'BRAND_LOGO_TINT',
    defaultValue: '1',
  );

  static bool get hasCustomName => true;

  static bool get tintLogo => false;

  /// عنوان MaterialApp / مرورگر.
  static String get materialTitle {
    final fa = appNameFa.trim();
    if (fa.isNotEmpty) return fa;
    final en = appNameEn.trim();
    if (en.isNotEmpty) return en;
    return 'آبان';
  }

  static String resolve({
    required String languageCode,
    required String fallback,
  }) {
    final fa = appNameFa.trim();
    final en = appNameEn.trim();
    if (languageCode.toLowerCase().startsWith('fa')) {
      if (fa.isNotEmpty) return fa;
      if (en.isNotEmpty) return en;
      return 'آبان';
    }
    if (en.isNotEmpty) return en;
    if (fa.isNotEmpty) return fa;
    return 'Aban';
  }

  static String resolveForLocale(Locale locale, String fallback) =>
      resolve(languageCode: locale.languageCode, fallback: fallback);

  static String appTitle(AppLocalizations l10n) {
    return 'آبان';
  }

  static String mobileLauncherBrandName(AppLocalizations l10n) {
    return 'آبان';
  }

  /// نام برند برای زبان داده‌شده (بدون وابستگی به l10n).
  static String displayName({String languageCode = 'fa'}) {
    return languageCode.toLowerCase().startsWith('fa') ? 'آبان' : 'Aban';
  }

  /// جایگزینی «حسابیکس / Hesabix» با نام برند آبان.
  static String rebrand(String input, {String languageCode = 'fa'}) {
    final name = resolve(languageCode: languageCode, fallback: 'آبان');
    return input
        .replaceAll('حسابیکس', name)
        .replaceAll('حساب‌یکس', name)
        .replaceAll('Hesabix', name);
  }

  /// جایگزینی نام محصول در متن‌های l10n که «حسابیکس / Hesabix» دارند.
  static String rebrandText(AppLocalizations l10n, String input) {
    final code = l10n.localeName;
    return rebrand(input, languageCode: code.isNotEmpty ? code : 'fa');
  }

  static String welcomeTitle(AppLocalizations l10n) =>
      rebrandText(l10n, l10n.welcomeTitle);

  static String welcomeSubtitle(AppLocalizations l10n) =>
      rebrandText(l10n, l10n.welcomeSubtitle);

  static String brandTagline(AppLocalizations l10n) =>
      rebrandText(l10n, l10n.brandTagline);
}

/// میان‌بر برای جایگزینی برند در رشته‌های l10n.
extension BrandAppLocalizations on AppLocalizations {
  String branded(String input) => BrandConfig.rebrandText(this, input);
}
