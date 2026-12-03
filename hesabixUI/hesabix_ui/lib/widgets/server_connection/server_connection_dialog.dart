import 'package:flutter/material.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:qr_flutter/qr_flutter.dart';

import '../../core/server_connection_service.dart';
import '../../utils/snackbar_helper.dart';

class ServerConnectionDialog extends StatefulWidget {
  const ServerConnectionDialog({super.key});

  static Future<void> show(BuildContext context) {
    return showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => const ServerConnectionDialog(),
    );
  }

  @override
  State<ServerConnectionDialog> createState() => _ServerConnectionDialogState();
}

class _ServerConnectionDialogState extends State<ServerConnectionDialog>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final ServerConnectionService _service = ServerConnectionService.instance;

  late ServerConnectionMode _selectedMode;
  late TextEditingController _lanHostCtrl;
  late TextEditingController _lanPortCtrl;
  late TextEditingController _customUrlCtrl;

  bool _testing = false;
  ServerTestResult? _testResult;

  bool _scanning = false;
  double _scanProgress = 0.0;
  String _scanningIp = '';
  List<String> _discoveredIps = [];

  bool _isCameraScanning = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 5, vsync: this);
    _selectedMode = _service.mode;
    _lanHostCtrl = TextEditingController(text: _service.lanHost);
    _lanPortCtrl = TextEditingController(text: _service.lanPort.toString());
    _customUrlCtrl = TextEditingController(text: _service.customUrl);

    // انتخاب تب پیش‌فرض بر اساس حالت فعلی
    switch (_selectedMode) {
      case ServerConnectionMode.localLan:
        _tabController.index = 0;
        break;
      case ServerConnectionMode.hotspot:
        _tabController.index = 1;
        break;
      case ServerConnectionMode.usbTethering:
        _tabController.index = 2;
        break;
      case ServerConnectionMode.customRemote:
        _tabController.index = 3;
        break;
      case ServerConnectionMode.defaultHost:
        _tabController.index = 0;
        break;
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    _lanHostCtrl.dispose();
    _lanPortCtrl.dispose();
    _customUrlCtrl.dispose();
    super.dispose();
  }

  String _getCurrentPreviewUrl() {
    switch (_selectedMode) {
      case ServerConnectionMode.localLan:
      case ServerConnectionMode.hotspot:
        final h = _lanHostCtrl.text.trim().replaceAll(RegExp(r'^https?://'), '');
        final p = int.tryParse(_lanPortCtrl.text.trim()) ?? 8000;
        return 'http://$h:$p';
      case ServerConnectionMode.usbTethering:
        return 'http://127.0.0.1:8000';
      case ServerConnectionMode.customRemote:
        var url = _customUrlCtrl.text.trim();
        if (url.isNotEmpty && !url.startsWith('http://') && !url.startsWith('https://')) {
          url = 'https://$url';
        }
        return url;
      case ServerConnectionMode.defaultHost:
        return 'http://${ServerConnectionService.defaultServerIp}:8000';
    }
  }

  Future<void> _runConnectionTest() async {
    setState(() {
      _testing = true;
      _testResult = null;
    });

    final url = _getCurrentPreviewUrl();
    final res = await _service.testConnection(url);

    if (mounted) {
      setState(() {
        _testing = false;
        _testResult = res;
      });
    }
  }

  Future<void> _scanNetwork() async {
    setState(() {
      _scanning = true;
      _scanProgress = 0.0;
      _discoveredIps.clear();
    });

    final hostParts = _lanHostCtrl.text.trim().split('.');
    String? baseSubnet;
    if (hostParts.length >= 3) {
      baseSubnet = '${hostParts[0]}.${hostParts[1]}.${hostParts[2]}';
    }

    final ips = await _service.scanLocalNetwork(
      baseSubnet: baseSubnet,
      port: int.tryParse(_lanPortCtrl.text.trim()) ?? 8000,
      onProgress: (prog, curIp) {
        if (mounted) {
          setState(() {
            _scanProgress = prog;
            _scanningIp = curIp;
          });
        }
      },
    );

    if (mounted) {
      setState(() {
        _scanning = false;
        _discoveredIps = ips;
      });

      if (ips.isNotEmpty) {
        _lanHostCtrl.text = ips.first;
        SnackBarHelper.showSuccess(
          context,
          message: 'سرور آبان در IP ${ips.first} پیدا شد!',
        );
        _runConnectionTest();
      } else {
        SnackBarHelper.show(
          context,
          message: 'سرور فعالی در زیرشبکه ${baseSubnet ?? "192.168.1"} پیدا نشد. آدرس را دستی بررسی کنید.',
        );
      }
    }
  }

  Future<void> _saveAndClose() async {
    final port = int.tryParse(_lanPortCtrl.text.trim()) ?? 8000;
    await _service.saveSettings(
      mode: _selectedMode,
      lanHost: _lanHostCtrl.text.trim(),
      lanPort: port,
      customUrl: _customUrlCtrl.text.trim(),
    );

    if (mounted) {
      SnackBarHelper.showSuccess(
        context,
        message: 'آدرس اتصال به سرور آبان ذخیره شد.',
      );
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    if (_isCameraScanning) {
      return Dialog(
        insetPadding: const EdgeInsets.all(16),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AppBar(
                title: const Text('اسکن کد QR سرور آبان', style: TextStyle(fontSize: 16)),
                leading: IconButton(
                  icon: const Icon(Icons.arrow_back),
                  onPressed: () => setState(() => _isCameraScanning = false),
                ),
              ),
              SizedBox(
                height: 320,
                child: MobileScanner(
                  onDetect: (capture) {
                    final barcodes = capture.barcodes;
                    for (final barcode in barcodes) {
                      final raw = barcode.rawValue;
                      if (raw != null && raw.isNotEmpty) {
                        final ok = _service.applyQrPayload(raw);
                        if (ok) {
                          SnackBarHelper.showSuccess(
                            context,
                            message: 'آدرس سرور از کد QR دریافت شد!',
                          );
                          Navigator.of(context).pop();
                          return;
                        }
                      }
                    }
                  },
                ),
              ),
              const Padding(
                padding: EdgeInsets.all(12),
                child: Text(
                  'دوربین را مقابل کد QR نمایش داده شده در نرم‌افزار دسکتاپ بگیرید.',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12),
                ),
              ),
            ],
          ),
        ),
      );
    }

    return AlertDialog(
      title: Row(
        children: [
          Icon(Icons.hub_rounded, color: theme.colorScheme.primary),
          const SizedBox(width: 8),
          const Expanded(
            child: Text(
              'روش‌های اتصال به سرور آبان',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: 540,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'یکی از روش‌های زیر را جهت برقراری ارتباط سریع و پایدار با سرور سیستم انتخاب کنید:',
                style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
              ),
              const SizedBox(height: 12),
              TabBar(
                controller: _tabController,
                isScrollable: true,
                onTap: (index) {
                  setState(() {
                    if (index == 0) _selectedMode = ServerConnectionMode.localLan;
                    if (index == 1) _selectedMode = ServerConnectionMode.hotspot;
                    if (index == 2) _selectedMode = ServerConnectionMode.usbTethering;
                    if (index == 3) _selectedMode = ServerConnectionMode.customRemote;
                    if (index == 4) _selectedMode = ServerConnectionMode.localLan;
                    _testResult = null;
                  });
                },
                tabs: const [
                  Tab(icon: Icon(Icons.wifi_rounded), text: 'وای‌فای محلی'),
                  Tab(icon: Icon(Icons.wifi_tethering_rounded), text: 'هات‌اسپات مستقیم'),
                  Tab(icon: Icon(Icons.usb_rounded), text: 'کابل USB'),
                  Tab(icon: Icon(Icons.cloud_rounded), text: 'اینترنت / تونل'),
                  Tab(icon: Icon(Icons.qr_code_2_rounded), text: 'کد QR'),
                ],
              ),
              const SizedBox(height: 16),
              if (_tabController.index == 0) _buildLanTab(theme),
              if (_tabController.index == 1) _buildHotspotTab(theme),
              if (_tabController.index == 2) _buildUsbTab(theme),
              if (_tabController.index == 3) _buildRemoteTab(theme),
              if (_tabController.index == 4) _buildQrTab(theme),
              const SizedBox(height: 16),
              _buildTestSection(theme),
            ],
          ),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('انصراف'),
        ),
        FilledButton.icon(
          onPressed: _saveAndClose,
          icon: const Icon(Icons.check),
          label: const Text('ذخیره و اتصال'),
        ),
      ],
    );
  }

  Widget _buildLanTab(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              flex: 3,
              child: TextField(
                controller: _lanHostCtrl,
                decoration: const InputDecoration(
                  labelText: 'آدرس IP کامپیوتر در شبکه',
                  hintText: ServerConnectionService.defaultServerIp,
                  prefixIcon: Icon(Icons.router_outlined),
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                keyboardType: TextInputType.datetime,
              ),
            ),
            const SizedBox(width: 8),
            Expanded(
              flex: 2,
              child: TextField(
                controller: _lanPortCtrl,
                decoration: const InputDecoration(
                  labelText: 'پورت',
                  hintText: '8000',
                  border: OutlineInputBorder(),
                  isDense: true,
                ),
                keyboardType: TextInputType.number,
              ),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          children: [
            Expanded(
              child: OutlinedButton.icon(
                onPressed: _scanning ? null : _scanNetwork,
                icon: _scanning
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.search),
                label: Text(_scanning
                    ? 'در حال جستجو... ${(_scanProgress * 100).toInt()}%'
                    : 'اسکن خودکار شبکه وای‌فای'),
              ),
            ),
            const SizedBox(width: 8),
            IconButton.filledTonal(
              tooltip: 'اسکن QR Code از مانیتور کامپیوتر',
              icon: const Icon(Icons.qr_code_scanner),
              onPressed: () => setState(() => _isCameraScanning = true),
            ),
          ],
        ),
        if (_scanning) ...[
          const SizedBox(height: 6),
          LinearProgressIndicator(value: _scanProgress),
          const SizedBox(height: 4),
          Text(
            'بررسی: $_scanningIp',
            style: const TextStyle(fontSize: 11, color: Colors.grey),
            textAlign: TextAlign.center,
          ),
        ],
        if (_discoveredIps.isNotEmpty) ...[
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            children: _discoveredIps.map((ip) {
              return ActionChip(
                avatar: const Icon(Icons.check_circle, size: 16, color: Colors.green),
                label: Text('یافت شد: $ip'),
                onPressed: () {
                  setState(() {
                    _lanHostCtrl.text = ip;
                  });
                },
              );
            }).toList(),
          ),
        ],
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            borderRadius: BorderRadius.circular(8),
          ),
          child: const Text(
            '💡 راهنما: گوشی و سیستم را به یک مودم وای‌فای مشترک وصل کنید. آی‌پی کامپیوتر شما در حال حاضر 192.168.1.105 است.',
            style: TextStyle(fontSize: 11),
          ),
        ),
      ],
    );
  }

  Widget _buildHotspotTab(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'اتصال مستقیم به هات‌اسپات (بدون نیاز به مودم اینترنت):',
          style: theme.textTheme.labelMedium?.copyWith(fontWeight: FontWeight.bold),
        ),
        const SizedBox(height: 8),
        Text(
          'کافی است هات‌اسپات کامپیوتر یا گوشی را روشن کرده و به آن متصل شوید، سپس گزینه مربوطه را انتخاب کنید:',
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: 10),
        ...ServerConnectionService.hotspotPresets.map((preset) {
          final isSelected = _lanHostCtrl.text.trim() == preset['ip'];
          return Padding(
            padding: const EdgeInsets.only(bottom: 6),
            child: InkWell(
              borderRadius: BorderRadius.circular(8),
              onTap: () {
                setState(() {
                  _selectedMode = ServerConnectionMode.hotspot;
                  _lanHostCtrl.text = preset['ip']!;
                  _lanPortCtrl.text = preset['port']!;
                });
                _runConnectionTest();
              },
              child: Container(
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  border: Border.all(
                    color: isSelected ? theme.colorScheme.primary : theme.colorScheme.outlineVariant,
                    width: isSelected ? 2 : 1,
                  ),
                  borderRadius: BorderRadius.circular(8),
                  color: isSelected ? theme.colorScheme.primaryContainer.withValues(alpha: 0.3) : null,
                ),
                child: Row(
                  children: [
                    Icon(
                      isSelected ? Icons.radio_button_checked : Icons.radio_button_off,
                      color: isSelected ? theme.colorScheme.primary : theme.colorScheme.outline,
                      size: 20,
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(preset['title']!, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                          Text('${preset['desc']} (${preset['ip']}:${preset['port']})', style: const TextStyle(fontSize: 11, color: Colors.grey)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ],
    );
  }

  Widget _buildUsbTab(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            borderRadius: BorderRadius.circular(8),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: const [
              Text(
                'اتصال فوق‌سریع و پایدار با کابل USB:',
                style: TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
              ),
              SizedBox(height: 6),
              Text(
                '۱. گوشی را با کابل به کامپیوتر متصل کنید.\n'
                '۲. در ترمینال کامپیوتر دستور زیر را اجرا کنید:\n'
                '   adb forward tcp:8000 tcp:8000\n'
                '۳. در این حالت برنامه بدون نیاز به وای‌فای از طریق کابل کار خواهد کرد.',
                style: TextStyle(fontSize: 11, height: 1.6),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        FilledButton.tonalIcon(
          onPressed: () {
            setState(() {
              _selectedMode = ServerConnectionMode.usbTethering;
            });
            _runConnectionTest();
          },
          icon: const Icon(Icons.usb),
          label: const Text('فعال‌سازی حالت اتصال کابل USB (127.0.0.1:8000)'),
        ),
      ],
    );
  }

  Widget _buildRemoteTab(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        TextField(
          controller: _customUrlCtrl,
          decoration: const InputDecoration(
            labelText: 'آدرس اینترنتی یا تونل اختصاصی',
            hintText: 'https://your-tunnel.trycloudflare.com یا https://example.com',
            prefixIcon: Icon(Icons.link),
            border: OutlineInputBorder(),
            isDense: true,
          ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            borderRadius: BorderRadius.circular(8),
          ),
          child: const Text(
            '💡 راهنما: در صورتی که سرور ابری ندارید، با ابزارهای رایگان Cloudflare Tunnel یا Ngrok روی کامپیوتر خود یک لینک اینترنتی امن بسازید تا از بیرون مغازه یا منزل به آبان دسترسی داشته باشید.',
            style: TextStyle(fontSize: 11),
          ),
        ),
      ],
    );
  }

  Widget _buildQrTab(ThemeData theme) {
    final payload = ServerConnectionService.instance.generateQrPayload();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(
          child: Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(12),
            ),
            child: QrImageView(
              data: payload,
              version: QrVersions.auto,
              size: 160.0,
            ),
          ),
        ),
        const SizedBox(height: 10),
        const Text(
          'برای اتصال فوری گوشی دیگر، این کد QR را با دوربین اپلیکیشن آبان اسکن کنید.',
          textAlign: TextAlign.center,
          style: TextStyle(fontSize: 11),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () => setState(() => _isCameraScanning = true),
          icon: const Icon(Icons.camera_alt),
          label: const Text('باز کردن دوربین جهت اسکن QR'),
        ),
      ],
    );
  }

  Widget _buildTestSection(ThemeData theme) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'آدرس هدف: ${_getCurrentPreviewUrl()}',
                style: const TextStyle(fontSize: 12, fontWeight: FontWeight.bold),
                overflow: TextOverflow.ellipsis,
              ),
            ),
            const SizedBox(width: 8),
            OutlinedButton.icon(
              onPressed: _testing ? null : _runConnectionTest,
              icon: _testing
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.network_ping, size: 18),
              label: const Text('تست اتصال'),
            ),
          ],
        ),
        if (_testResult != null) ...[
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: _testResult!.isSuccess
                  ? Colors.green.withValues(alpha: 0.12)
                  : Colors.red.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: _testResult!.isSuccess ? Colors.green : Colors.red,
                width: 1,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(
                      _testResult!.isSuccess ? Icons.check_circle : Icons.error,
                      color: _testResult!.isSuccess ? Colors.green : Colors.red,
                      size: 18,
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        _testResult!.message,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.bold,
                          color: _testResult!.isSuccess ? Colors.green.shade800 : Colors.red.shade800,
                        ),
                      ),
                    ),
                  ],
                ),
                if (_testResult!.latencyMs > 0) ...[
                  const SizedBox(height: 4),
                  Text(
                    'زمان پاسخگویی سرور: ${_testResult!.latencyMs} میلی‌ثانیه',
                    style: const TextStyle(fontSize: 11, color: Colors.grey),
                  ),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }
}
