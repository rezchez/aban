import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../config/app_config.dart';

enum ServerConnectionMode {
  /// اتصال در شبکه محلی (وای‌فای) با وارد کردن IP یا اسکن خودکار
  localLan,

  /// اتصال مستقیم به نقطه اتصال (Direct Hotspot) بدون نیاز به مودم
  hotspot,

  /// اتصال با کابل USB از طریق Reverse ADB Port Forward
  usbTethering,

  /// اتصال دستی از طریق اینترنت، تونل یا دامنه اختصاصی
  customRemote,

  /// اتصال پیش‌فرض
  defaultHost,
}

class ServerProfile {
  final String id;
  final String name;
  final String url;
  final ServerConnectionMode mode;

  const ServerProfile({
    required this.id,
    required this.name,
    required this.url,
    required this.mode,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'url': url,
        'mode': mode.name,
      };

  factory ServerProfile.fromJson(Map<String, dynamic> json) => ServerProfile(
        id: json['id']?.toString() ?? '',
        name: json['name']?.toString() ?? '',
        url: json['url']?.toString() ?? '',
        mode: ServerConnectionMode.values.firstWhere(
          (m) => m.name == json['mode'],
          orElse: () => ServerConnectionMode.localLan,
        ),
      );
}

class ServerTestResult {
  final bool isSuccess;
  final int latencyMs;
  final String message;
  final String? serverVersion;
  final Map<String, dynamic>? details;

  const ServerTestResult({
    required this.isSuccess,
    required this.latencyMs,
    required this.message,
    this.serverVersion,
    this.details,
  });
}

class ServerConnectionService {
  static final ServerConnectionService instance = ServerConnectionService._();
  ServerConnectionService._();

  static const String _prefModeKey = 'srv_conn_mode';
  static const String _prefLanHostKey = 'srv_conn_lan_host';
  static const String _prefLanPortKey = 'srv_conn_lan_port';
  static const String _prefCustomUrlKey = 'srv_conn_custom_url';
  static const String _prefProfilesKey = 'srv_conn_profiles';

  static const String defaultServerIp = '192.168.1.105';
  static const int defaultServerPort = 8000;

  /// پریست‌های هات‌اسپات برای سیستم‌عامل‌های مختلف
  static const List<Map<String, String>> hotspotPresets = [
    {
      'title': 'هات‌اسپات لینوکس (Linux NetworkManager)',
      'ip': '10.42.0.1',
      'port': '8000',
      'desc': 'آدرس استاندارد هات‌اسپات در توزیع‌های اوبونتو و لینوکس',
    },
    {
      'title': 'هات‌اسپات ویندوز (Windows Mobile Hotspot)',
      'ip': '192.168.137.1',
      'port': '8000',
      'desc': 'آدرس استاندارد کارت شبکه هات‌اسپات در ویندوز ۱۰ و ۱۱',
    },
    {
      'title': 'هات‌اسپات موبایل (Android Wi-Fi Hotspot)',
      'ip': '192.168.43.1',
      'port': '8000',
      'desc': 'آدرس گیت‌وی هنگامی که گوشی هات‌اسپات ایجاد کرده است',
    },
    {
      'title': 'شبکه محلی فعلی سیستم (LAN Wi-Fi)',
      'ip': defaultServerIp,
      'port': '$defaultServerPort',
      'desc': 'آدرس سرور آبان روی مودم وای‌فای مشترک',
    },
  ];

  ServerConnectionMode _mode = ServerConnectionMode.defaultHost;
  String _lanHost = defaultServerIp;
  int _lanPort = defaultServerPort;
  String _customUrl = '';
  List<ServerProfile> _profiles = [];

  ServerConnectionMode get mode => _mode;
  String get lanHost => _lanHost;
  int get lanPort => _lanPort;
  String get customUrl => _customUrl;
  List<ServerProfile> get profiles => List.unmodifiable(_profiles);

  /// بارگذاری تنظیمات ذخیره‌شده و اعمال روی AppConfig
  Future<void> init() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final modeStr = prefs.getString(_prefModeKey);
      if (modeStr != null) {
        _mode = ServerConnectionMode.values.firstWhere(
          (m) => m.name == modeStr,
          orElse: () => ServerConnectionMode.defaultHost,
        );
      } else {
        // در شروع اولیه روی اندروید مستقیماً حالت شبکه محلی با IP پیش‌فرض فعال شود
        if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
          _mode = ServerConnectionMode.localLan;
        }
      }

      _lanHost = prefs.getString(_prefLanHostKey) ?? defaultServerIp;
      _lanPort = prefs.getInt(_prefLanPortKey) ?? defaultServerPort;
      _customUrl = prefs.getString(_prefCustomUrlKey) ?? '';

      final profJson = prefs.getString(_prefProfilesKey);
      if (profJson != null) {
        final list = jsonDecode(profJson) as List<dynamic>;
        _profiles = list
            .map((e) => ServerProfile.fromJson(e as Map<String, dynamic>))
            .toList();
      }

      _applyToAppConfig();
    } catch (e) {
      debugPrint('[ServerConnectionService] Error during init: $e');
    }
  }

  /// آدرس نهایی سرور بر اساس حالت فعلی
  String get resolvedBaseUrl {
    switch (_mode) {
      case ServerConnectionMode.localLan:
      case ServerConnectionMode.hotspot:
        final cleanHost = _lanHost.trim().replaceAll(RegExp(r'^https?://'), '');
        return 'http://$cleanHost:$_lanPort';
      case ServerConnectionMode.usbTethering:
        return 'http://127.0.0.1:8000';
      case ServerConnectionMode.customRemote:
        var url = _customUrl.trim();
        if (url.isNotEmpty && !url.startsWith('http://') && !url.startsWith('https://')) {
          url = 'https://$url';
        }
        return url;
      case ServerConnectionMode.defaultHost:
        if (kIsWeb) {
          // روی وب، API همان مبدأ صفحه است (Nginx مسیرهای /api و /ws را پروکسی می‌کند).
          return Uri.base.origin;
        }
        if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
          return 'http://$defaultServerIp:$defaultServerPort';
        }
        return 'http://localhost:8000';
    }
  }

  void _applyToAppConfig() {
    if (kIsWeb) {
      // باگ قبلی: روی وب مقدار پیش‌فرض http://localhost:8000 در AppConfig ست می‌شد
      // و در نتیجه کپچا/API از دستگاه کاربر به localhost خودش می‌رفت و لود نمی‌شد.
      // فقط آدرس راه دوری که کاربر صراحتاً انتخاب کرده مجاز است مبدأ را override کند.
      if (_mode == ServerConnectionMode.customRemote && _customUrl.trim().isNotEmpty) {
        AppConfig.setCustomApiBaseUrl(resolvedBaseUrl);
      } else {
        AppConfig.setCustomApiBaseUrl(null);
      }
      return;
    }
    final url = resolvedBaseUrl;
    if (url.isNotEmpty) {
      AppConfig.setCustomApiBaseUrl(url);
    }
  }

  /// ذخیره تنظیمات و فعال‌سازی فوری
  Future<void> saveSettings({
    required ServerConnectionMode mode,
    String? lanHost,
    int? lanPort,
    String? customUrl,
  }) async {
    _mode = mode;
    if (lanHost != null && lanHost.trim().isNotEmpty) {
      _lanHost = lanHost.trim();
    }
    if (lanPort != null && lanPort > 0) {
      _lanPort = lanPort;
    }
    if (customUrl != null) {
      _customUrl = customUrl.trim();
    }

    _applyToAppConfig();

    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefModeKey, _mode.name);
      await prefs.setString(_prefLanHostKey, _lanHost);
      await prefs.setInt(_prefLanPortKey, _lanPort);
      await prefs.setString(_prefCustomUrlKey, _customUrl);
    } catch (e) {
      debugPrint('[ServerConnectionService] Error saving preferences: $e');
    }
  }

  /// ذخیره یک پروفایل جدید
  Future<void> addProfile(ServerProfile profile) async {
    _profiles.removeWhere((p) => p.id == profile.id);
    _profiles.add(profile);
    try {
      final prefs = await SharedPreferences.getInstance();
      final list = _profiles.map((p) => p.toJson()).toList();
      await prefs.setString(_prefProfilesKey, jsonEncode(list));
    } catch (e) {
      debugPrint('[ServerConnectionService] Error saving profiles: $e');
    }
  }

  /// حذف یک پروفایل
  Future<void> removeProfile(String profileId) async {
    _profiles.removeWhere((p) => p.id == profileId);
    try {
      final prefs = await SharedPreferences.getInstance();
      final list = _profiles.map((p) => p.toJson()).toList();
      await prefs.setString(_prefProfilesKey, jsonEncode(list));
    } catch (e) {
      debugPrint('[ServerConnectionService] Error saving profiles: $e');
    }
  }

  /// تست زنده دسترسی به سرور و محاسبه زمان پاسخ (Latency)
  Future<ServerTestResult> testConnection(String rawUrl) async {
    var target = rawUrl.trim().replaceAll(RegExp(r'/+$'), '');
    if (target.isEmpty) {
      return const ServerTestResult(
        isSuccess: false,
        latencyMs: 0,
        message: 'آدرس سرور خالی است',
      );
    }

    if (!target.startsWith('http://') && !target.startsWith('https://')) {
      target = 'http://$target';
    }

    final dio = Dio(
      BaseOptions(
        connectTimeout: const Duration(seconds: 4),
        receiveTimeout: const Duration(seconds: 4),
        headers: {'Accept': 'application/json'},
      ),
    );

    final stopwatch = Stopwatch()..start();

    // 1. بررسی اندپوینت اصلی سلامت
    try {
      final res = await dio.get('$target/api/v1/health');
      stopwatch.stop();
      final ms = stopwatch.elapsedMilliseconds;

      if (res.statusCode == 200 && res.data is Map) {
        final data = res.data['data'] as Map?;
        final status = data?['status'] ?? 'ok';
        final ver = data?['version']?.toString();
        return ServerTestResult(
          isSuccess: true,
          latencyMs: ms,
          message: 'اتصال به سرور آبان موفقیت‌آمیز است (وضعیت: $status)',
          serverVersion: ver,
          details: data?.cast<String, dynamic>(),
        );
      }
    } catch (_) {}

    // 2. آزمایش مسیر fallback
    try {
      final res = await dio.get('$target/api/v1/auth/public-config');
      stopwatch.stop();
      final ms = stopwatch.elapsedMilliseconds;

      if (res.statusCode == 200) {
        return ServerTestResult(
          isSuccess: true,
          latencyMs: ms,
          message: 'اتصال به سرور آبان برقرار شد (پاسخ معتبر auth)',
        );
      }
    } catch (e) {
      stopwatch.stop();
      return ServerTestResult(
        isSuccess: false,
        latencyMs: stopwatch.elapsedMilliseconds,
        message: 'عدم برقراری ارتباط با سرور: ${_readableError(e)}',
      );
    }

    return const ServerTestResult(
      isSuccess: false,
      latencyMs: 0,
      message: 'پاسخ معتبری از سرور دریافت نشد',
    );
  }

  /// اسکن هوشمند شبکه محلی جهت یافتن خودکار سرور آبان در وای‌فای
  Future<List<String>> scanLocalNetwork({
    String? baseSubnet,
    int port = 8000,
    void Function(double progress, String currentIp)? onProgress,
  }) async {
    final discovered = <String>[];
    final subnet = baseSubnet ?? '192.168.1';

    final totalIps = 254;
    var scannedCount = 0;

    const batchSize = 15;
    for (var i = 1; i <= totalIps; i += batchSize) {
      final futures = <Future<void>>[];
      for (var j = i; j < i + batchSize && j <= totalIps; j++) {
        final ip = '$subnet.$j';
        futures.add(() async {
          final isAban = await _quickProbeHost(ip, port);
          if (isAban) {
            discovered.add(ip);
          }
          scannedCount++;
          onProgress?.call(scannedCount / totalIps, ip);
        }());
      }
      await Future.wait(futures);
    }

    return discovered;
  }

  Future<bool> _quickProbeHost(String host, int port) async {
    try {
      final socket = await Socket.connect(
        host,
        port,
        timeout: const Duration(milliseconds: 350),
      );
      socket.destroy();
      final dio = Dio(
        BaseOptions(
          connectTimeout: const Duration(milliseconds: 700),
          receiveTimeout: const Duration(milliseconds: 700),
        ),
      );
      final res = await dio.get('http://$host:$port/api/v1/health');
      if (res.statusCode == 200) return true;
    } catch (_) {}
    return false;
  }

  /// ساخت دیتای QR Code برای نمایش در نسخه دسکتاپ/وب
  String generateQrPayload({String? hostOverride, int? portOverride}) {
    final host = hostOverride ?? _lanHost;
    final port = portOverride ?? _lanPort;
    return jsonEncode({
      'type': 'aban_server',
      'url': 'http://$host:$port',
      'host': host,
      'port': port,
      'created_at': DateTime.now().toIso8601String(),
    });
  }

  /// پردازش و اعمال بارکد اسکن‌شده
  bool applyQrPayload(String raw) {
    try {
      final trimmed = raw.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        final data = jsonDecode(trimmed) as Map<String, dynamic>;
        final url = data['url']?.toString();
        if (url != null && url.isNotEmpty) {
          final uri = Uri.tryParse(url);
          if (uri != null && uri.host.isNotEmpty) {
            saveSettings(
              mode: ServerConnectionMode.localLan,
              lanHost: uri.host,
              lanPort: uri.port > 0 ? uri.port : 8000,
            );
            return true;
          }
        }
      } else if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        final uri = Uri.parse(trimmed);
        saveSettings(
          mode: ServerConnectionMode.customRemote,
          customUrl: trimmed,
          lanHost: uri.host,
          lanPort: uri.port > 0 ? uri.port : 8000,
        );
        return true;
      }
    } catch (e) {
      debugPrint('[ServerConnectionService] Error applying QR code: $e');
    }
    return false;
  }

  String _readableError(dynamic error) {
    if (error is DioException) {
      if (error.type == DioExceptionType.connectionTimeout ||
          error.type == DioExceptionType.sendTimeout ||
          error.type == DioExceptionType.receiveTimeout) {
        return 'مهلت زمان اتصال تمام شد (Timeout)';
      }
      if (error.type == DioExceptionType.connectionError) {
        return 'سروری در این آدرس و پورت پاسخگو نیست';
      }
      return error.message ?? 'خطای شبکه';
    }
    return error.toString();
  }
}
