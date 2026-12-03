import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:hesabix_ui/core/api_client.dart';

class BusinessMigrationService {
  final ApiClient _apiClient;

  BusinessMigrationService({ApiClient? apiClient}) : _apiClient = apiClient ?? ApiClient();

  /// دریافت فهرست پروفایل‌های نرم‌افزارهای مبدأ پشتیبانی‌شده
  Future<List<Map<String, dynamic>>> getProfiles(int businessId) async {
    final res = await _apiClient.get<Map<String, dynamic>>('/businesses/$businessId/migration/profiles');
    final data = (res.data?['data'] as List?) ?? const [];
    return data.cast<Map<String, dynamic>>();
  }

  /// دانلود قالب استاندارد اکسل مهاجرت
  Future<Uint8List> downloadTemplate(int businessId) async {
    final res = await _apiClient.get<List<int>>(
      '/businesses/$businessId/migration/template',
      responseType: ResponseType.bytes,
      options: Options(
        headers: {
          'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/octet-stream'
        },
      ),
    );
    final data = res.data ?? const <int>[];
    return Uint8List.fromList(data);
  }

  /// تحلیل پیش‌پرواز فایل بکاپ و مقایسه رکوردهای جدید با موجود
  Future<Map<String, dynamic>> analyzeBackupFile(
    int businessId, {
    required Uint8List fileBytes,
    required String filename,
    required String sourceSystem,
    required int fiscalYearId,
  }) async {
    final file = MultipartFile.fromBytes(fileBytes, filename: filename);
    final form = FormData.fromMap({
      'file': file,
      'source_system': sourceSystem,
      'fiscal_year_id': fiscalYearId,
    });

    final res = await _apiClient.post<Map<String, dynamic>>(
      '/businesses/$businessId/migration/analyze',
      data: form,
      options: Options(
        contentType: 'multipart/form-data',
        headers: {'Content-Type': 'multipart/form-data'},
      ),
    );
    return (res.data?['data'] as Map?)?.cast<String, dynamic>() ?? <String, dynamic>{};
  }

  /// اجرای عملیات استقرار و مهاجرت اطلاعات با تنظیم افزایشی
  Future<Map<String, dynamic>> executeMigration(
    int businessId, {
    required Uint8List fileBytes,
    required String filename,
    required String sourceSystem,
    required int fiscalYearId,
    bool isIncremental = true,
    bool autoCreateOpeningBalance = false,
  }) async {
    final file = MultipartFile.fromBytes(fileBytes, filename: filename);
    final form = FormData.fromMap({
      'file': file,
      'source_system': sourceSystem,
      'fiscal_year_id': fiscalYearId,
      'is_incremental': isIncremental,
      'auto_create_opening_balance': autoCreateOpeningBalance,
    });

    final res = await _apiClient.post<Map<String, dynamic>>(
      '/businesses/$businessId/migration/execute',
      data: form,
      options: Options(
        contentType: 'multipart/form-data',
        headers: {'Content-Type': 'multipart/form-data'},
      ),
    );
    return (res.data?['data'] as Map?)?.cast<String, dynamic>() ?? <String, dynamic>{};
  }

  /// دریافت تاریخچه عملیات‌های مهاجرت قبلی این کسب‌وکار
  Future<List<Map<String, dynamic>>> getMigrationHistory(int businessId) async {
    final res = await _apiClient.get<Map<String, dynamic>>('/businesses/$businessId/migration/history');
    final data = (res.data?['data'] as List?) ?? const [];
    return data.cast<Map<String, dynamic>>();
  }
}
