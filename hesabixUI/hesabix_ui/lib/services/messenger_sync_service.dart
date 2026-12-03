import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';
import 'package:share_plus/share_plus.dart';
import 'package:shared_preferences/shared_preferences.dart';

class RemoteMessengerFile {
  final String fileId;
  final String filename;
  final int fileSize;
  final DateTime date;
  final String? caption;
  final String source; // 'bale' or 'telegram'

  const RemoteMessengerFile({
    required this.fileId,
    required this.filename,
    required this.fileSize,
    required this.date,
    this.caption,
    required this.source,
  });
}

class MessengerSyncService {
  static final MessengerSyncService instance = MessengerSyncService._();
  MessengerSyncService._();

  static const String _prefBaleTokenKey = 'sync_bale_token';
  static const String _prefBaleChatIdKey = 'sync_bale_chat_id';
  static const String _prefTelegramTokenKey = 'sync_tg_token';
  static const String _prefTelegramChatIdKey = 'sync_tg_chat_id';

  String _baleToken = '';
  String _baleChatId = '';
  String _telegramToken = '';
  String _telegramChatId = '';

  String get baleToken => _baleToken;
  String get baleChatId => _baleChatId;
  String get telegramToken => _telegramToken;
  String get telegramChatId => _telegramChatId;

  bool get isBaleConfigured => _baleToken.isNotEmpty && _baleChatId.isNotEmpty;
  bool get isTelegramConfigured => _telegramToken.isNotEmpty && _telegramChatId.isNotEmpty;

  Future<void> init() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      _baleToken = prefs.getString(_prefBaleTokenKey) ?? '';
      _baleChatId = prefs.getString(_prefBaleChatIdKey) ?? '';
      _telegramToken = prefs.getString(_prefTelegramTokenKey) ?? '';
      _telegramChatId = prefs.getString(_prefTelegramChatIdKey) ?? '';
    } catch (e) {
      debugPrint('[MessengerSyncService] Error during init: $e');
    }
  }

  Future<void> saveSettings({
    String? baleToken,
    String? baleChatId,
    String? telegramToken,
    String? telegramChatId,
  }) async {
    if (baleToken != null) _baleToken = baleToken.trim();
    if (baleChatId != null) _baleChatId = baleChatId.trim();
    if (telegramToken != null) _telegramToken = telegramToken.trim();
    if (telegramChatId != null) _telegramChatId = telegramChatId.trim();

    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefBaleTokenKey, _baleToken);
      await prefs.setString(_prefBaleChatIdKey, _baleChatId);
      await prefs.setString(_prefTelegramTokenKey, _telegramToken);
      await prefs.setString(_prefTelegramChatIdKey, _telegramChatId);
    } catch (e) {
      debugPrint('[MessengerSyncService] Error saving settings: $e');
    }
  }

  // ===========================================================================
  // ۱. اشتراک‌گذاری سیستمی (ارسال به تمام پیام‌رسان‌ها: بله، تلگرام، ایتا، و...)
  // ===========================================================================
  Future<bool> shareBackupViaSystem({
    required Uint8List bytes,
    required String filename,
    String? title,
  }) async {
    try {
      if (kIsWeb) {
        // در وب اشتراک‌گذاری داده مستقیم صورت می‌گیرد
        await Share.shareXFiles(
          [XFile.fromData(bytes, name: filename, mimeType: 'application/octet-stream')],
          subject: title ?? filename,
        );
        return true;
      }

      // در اندروید و دسکتاپ ذخیره در فایل موقت جهت اشتراک پایدار
      final tempDir = await getTemporaryDirectory();
      final tempFile = File('${tempDir.path}/$filename');
      await tempFile.writeAsBytes(bytes, flush: true);

      final result = await Share.shareXFiles(
        [XFile(tempFile.path, name: filename, mimeType: 'application/octet-stream')],
        subject: title ?? 'فایل پشتیبان حسابیکس',
        text: 'فایل پشتیبان / به‌روزرسانی سیستم حسابداری حسابیکس (آبان)',
      );
      return result.status != ShareResultStatus.dismissed;
    } catch (e) {
      debugPrint('[MessengerSyncService] Share error: $e');
      return false;
    }
  }

  // ===========================================================================
  // ۲. ارسال مستقیم به ربات بله (بدون فیلتر در ایران)
  // ===========================================================================
  Future<Map<String, dynamic>> sendToBale({
    required Uint8List bytes,
    required String filename,
    String? caption,
    void Function(int sent, int total)? onProgress,
  }) async {
    if (!isBaleConfigured) {
      throw Exception('تنظیمات ربات بله (توکن یا شناسه چت) تکمیل نشده است.');
    }

    final dio = Dio(BaseOptions(
      baseUrl: 'https://tapi.bale.ai/bot$_baleToken',
      connectTimeout: const Duration(seconds: 40),
      receiveTimeout: const Duration(seconds: 40),
    ));

    final formData = FormData.fromMap({
      'chat_id': _baleChatId,
      'caption': caption ?? '📦 فایل پشتیبان خودکار حسابداری آبان\nتاریخ: ${DateTime.now().toString().split('.').first}',
      'document': MultipartFile.fromBytes(bytes, filename: filename),
    });

    final response = await dio.post(
      '/sendDocument',
      data: formData,
      onSendProgress: onProgress,
    );

    if (response.statusCode == 200 && response.data['ok'] == true) {
      return Map<String, dynamic>.from(response.data['result']);
    } else {
      throw Exception('خطای ربات بله: ${response.data['description'] ?? response.statusMessage}');
    }
  }

  /// دریافت لیست آخرین فایل‌های موجود در چت ربات بله
  Future<List<RemoteMessengerFile>> fetchBaleBackups() async {
    if (!isBaleConfigured) return [];

    final dio = Dio(BaseOptions(
      baseUrl: 'https://tapi.bale.ai/bot$_baleToken',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
    ));

    final response = await dio.get('/getUpdates');
    final items = <RemoteMessengerFile>[];

    if (response.statusCode == 200 && response.data['ok'] == true) {
      final list = (response.data['result'] as List?) ?? [];
      for (final update in list.reversed) {
        final message = update['message'] ?? update['channel_post'];
        if (message != null && message['document'] != null) {
          final doc = message['document'];
          final fname = doc['file_name']?.toString() ?? 'backup.hbx';
          final fsize = (doc['file_size'] as num?)?.toInt() ?? 0;
          final fid = doc['file_id']?.toString() ?? '';
          final dateSec = (message['date'] as num?)?.toInt() ?? 0;
          final dt = DateTime.fromMillisecondsSinceEpoch(dateSec * 1000);
          final cap = message['caption']?.toString();

          items.add(RemoteMessengerFile(
            fileId: fid,
            filename: fname,
            fileSize: fsize,
            date: dt,
            caption: cap,
            source: 'bale',
          ));
        }
      }
    }
    return items;
  }

  /// دانلود فایل از سرورهای بله با استفاده از file_id
  Future<Uint8List> downloadFromBale(String fileId) async {
    final dio = Dio(BaseOptions(
      connectTimeout: const Duration(seconds: 60),
      receiveTimeout: const Duration(seconds: 60),
    ));

    // مرحله ۱: دریافت اطلاعات فایل
    final fileInfoRes = await dio.get(
      'https://tapi.bale.ai/bot$_baleToken/getFile',
      queryParameters: {'file_id': fileId},
    );

    if (fileInfoRes.statusCode != 200 || fileInfoRes.data['ok'] != true) {
      throw Exception('خطا در دریافت مسیر فایل از بله');
    }

    final filePath = fileInfoRes.data['result']?['file_path']?.toString();
    if (filePath == null || filePath.isEmpty) {
      throw Exception('مسیر دانلود فایل در بله مشخص نیست');
    }

    // مرحله ۲: دانلود باینری
    final downloadUrl = 'https://tapi.bale.ai/file/bot$_baleToken/$filePath';
    final downloadRes = await dio.get<List<int>>(
      downloadUrl,
      options: Options(responseType: ResponseType.bytes),
    );

    return Uint8List.fromList(downloadRes.data ?? []);
  }

  // ===========================================================================
  // ۳. ارسال مستقیم به ربات تلگرام
  // ===========================================================================
  Future<Map<String, dynamic>> sendToTelegram({
    required Uint8List bytes,
    required String filename,
    String? caption,
    void Function(int sent, int total)? onProgress,
  }) async {
    if (!isTelegramConfigured) {
      throw Exception('تنظیمات ربات تلگرام (توکن یا شناسه چت) تکمیل نشده است.');
    }

    final dio = Dio(BaseOptions(
      baseUrl: 'https://api.telegram.org/bot$_telegramToken',
      connectTimeout: const Duration(seconds: 40),
      receiveTimeout: const Duration(seconds: 40),
    ));

    final formData = FormData.fromMap({
      'chat_id': _telegramChatId,
      'caption': caption ?? '📦 فایل پشتیبان خودکار حسابداری آبان\nتاریخ: ${DateTime.now().toString().split('.').first}',
      'document': MultipartFile.fromBytes(bytes, filename: filename),
    });

    final response = await dio.post(
      '/sendDocument',
      data: formData,
      onSendProgress: onProgress,
    );

    if (response.statusCode == 200 && response.data['ok'] == true) {
      return Map<String, dynamic>.from(response.data['result']);
    } else {
      throw Exception('خطای ربات تلگرام: ${response.data['description'] ?? response.statusMessage}');
    }
  }

  /// دریافت لیست آخرین فایل‌های موجود در چت ربات تلگرام
  Future<List<RemoteMessengerFile>> fetchTelegramBackups() async {
    if (!isTelegramConfigured) return [];

    final dio = Dio(BaseOptions(
      baseUrl: 'https://api.telegram.org/bot$_telegramToken',
      connectTimeout: const Duration(seconds: 20),
      receiveTimeout: const Duration(seconds: 20),
    ));

    final response = await dio.get('/getUpdates');
    final items = <RemoteMessengerFile>[];

    if (response.statusCode == 200 && response.data['ok'] == true) {
      final list = (response.data['result'] as List?) ?? [];
      for (final update in list.reversed) {
        final message = update['message'] ?? update['channel_post'];
        if (message != null && message['document'] != null) {
          final doc = message['document'];
          final fname = doc['file_name']?.toString() ?? 'backup.hbx';
          final fsize = (doc['file_size'] as num?)?.toInt() ?? 0;
          final fid = doc['file_id']?.toString() ?? '';
          final dateSec = (message['date'] as num?)?.toInt() ?? 0;
          final dt = DateTime.fromMillisecondsSinceEpoch(dateSec * 1000);
          final cap = message['caption']?.toString();

          items.add(RemoteMessengerFile(
            fileId: fid,
            filename: fname,
            fileSize: fsize,
            date: dt,
            caption: cap,
            source: 'telegram',
          ));
        }
      }
    }
    return items;
  }

  /// دانلود فایل از سرورهای تلگرام
  Future<Uint8List> downloadFromTelegram(String fileId) async {
    final dio = Dio(BaseOptions(
      connectTimeout: const Duration(seconds: 60),
      receiveTimeout: const Duration(seconds: 60),
    ));

    final fileInfoRes = await dio.get(
      'https://api.telegram.org/bot$_telegramToken/getFile',
      queryParameters: {'file_id': fileId},
    );

    if (fileInfoRes.statusCode != 200 || fileInfoRes.data['ok'] != true) {
      throw Exception('خطا در دریافت مسیر فایل از تلگرام');
    }

    final filePath = fileInfoRes.data['result']?['file_path']?.toString();
    if (filePath == null || filePath.isEmpty) {
      throw Exception('مسیر دانلود فایل در تلگرام مشخص نیست');
    }

    final downloadUrl = 'https://api.telegram.org/file/bot$_telegramToken/$filePath';
    final downloadRes = await dio.get<List<int>>(
      downloadUrl,
      options: Options(responseType: ResponseType.bytes),
    );

    return Uint8List.fromList(downloadRes.data ?? []);
  }
}
