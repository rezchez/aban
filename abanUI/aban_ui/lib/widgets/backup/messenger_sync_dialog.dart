import 'dart:typed_data';

import 'package:flutter/material.dart';
import '../../services/backup_service.dart';
import '../../services/messenger_sync_service.dart';
import '../../utils/snackbar_helper.dart';

class MessengerSyncDialog extends StatefulWidget {
  final int? businessId;
  final String? backupId;
  final String? backupFilename;
  final Uint8List? backupBytes;
  final VoidCallback? onRestored;

  const MessengerSyncDialog({
    super.key,
    this.businessId,
    this.backupId,
    this.backupFilename,
    this.backupBytes,
    this.onRestored,
  });

  static Future<void> show(
    BuildContext context, {
    int? businessId,
    String? backupId,
    String? backupFilename,
    Uint8List? backupBytes,
    VoidCallback? onRestored,
  }) {
    return showDialog(
      context: context,
      barrierDismissible: true,
      builder: (ctx) => MessengerSyncDialog(
        businessId: businessId,
        backupId: backupId,
        backupFilename: backupFilename,
        backupBytes: backupBytes,
        onRestored: onRestored,
      ),
    );
  }

  @override
  State<MessengerSyncDialog> createState() => _MessengerSyncDialogState();
}

class _MessengerSyncDialogState extends State<MessengerSyncDialog>
    with SingleTickerProviderStateMixin {
  late TabController _tabController;
  final MessengerSyncService _syncService = MessengerSyncService.instance;
  final BackupService _backupService = BackupService();

  late TextEditingController _baleTokenCtrl;
  late TextEditingController _baleChatIdCtrl;
  late TextEditingController _tgTokenCtrl;
  late TextEditingController _tgChatIdCtrl;

  bool _isSending = false;
  double _sendProgress = 0.0;
  String _sendProgressText = '';

  bool _isLoadingRemote = false;
  List<RemoteMessengerFile> _remoteFiles = [];
  bool _isRestoring = false;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 3, vsync: this);
    _baleTokenCtrl = TextEditingController(text: _syncService.baleToken);
    _baleChatIdCtrl = TextEditingController(text: _syncService.baleChatId);
    _tgTokenCtrl = TextEditingController(text: _syncService.telegramToken);
    _tgChatIdCtrl = TextEditingController(text: _syncService.telegramChatId);

    // اگر فایلی برای ارسال پاس داده شده باشد روی تب ارسال می‌مانیم
    // وگرنه روی تب دریافت از ربات‌ها می‌رویم
    if (widget.backupBytes == null && widget.backupId == null) {
      _tabController.index = 1;
      _loadRemoteBackups();
    }
  }

  @override
  void dispose() {
    _tabController.dispose();
    _baleTokenCtrl.dispose();
    _baleChatIdCtrl.dispose();
    _tgTokenCtrl.dispose();
    _tgChatIdCtrl.dispose();
    super.dispose();
  }

  Future<Uint8List> _resolveBackupBytes() async {
    if (widget.backupBytes != null) return widget.backupBytes!;
    if (widget.businessId != null && widget.backupId != null) {
      return await _backupService.downloadBackup(
        widget.businessId!,
        widget.backupId!,
      );
    }
    throw Exception('فایل پشتیبان در دسترس نیست');
  }

  Future<void> _shareViaSystem() async {
    setState(() => _isSending = true);
    try {
      final bytes = await _resolveBackupBytes();
      final fname = widget.backupFilename ?? 'hesabix_backup_${DateTime.now().millisecondsSinceEpoch}.hbx';
      await _syncService.shareBackupViaSystem(
        bytes: bytes,
        filename: fname,
        title: 'ارسال پشتیبان حسابیکس',
      );
    } catch (e) {
      if (mounted) SnackBarHelper.showError(context, message: 'خطا در اشتراک‌گذاری: $e');
    } finally {
      if (mounted) setState(() => _isSending = false);
    }
  }

  Future<void> _sendToBaleBot() async {
    if (!_syncService.isBaleConfigured) {
      _tabController.animateTo(2);
      SnackBarHelper.showInfo(context, message: 'ابتدا توکن و چت‌آیدی ربات بله را وارد و ذخیره کنید.');
      return;
    }

    setState(() {
      _isSending = true;
      _sendProgress = 0.0;
      _sendProgressText = 'در حال ارسال به بله...';
    });

    try {
      final bytes = await _resolveBackupBytes();
      final fname = widget.backupFilename ?? 'hesabix_backup_${DateTime.now().millisecondsSinceEpoch}.hbx';
      await _syncService.sendToBale(
        bytes: bytes,
        filename: fname,
        onProgress: (sent, total) {
          if (mounted && total > 0) {
            setState(() {
              _sendProgress = sent / total;
              _sendProgressText = 'ارسال: ${((sent / total) * 100).toInt()}% (${(sent / 1024).round()} KB)';
            });
          }
        },
      );
      if (mounted) {
        SnackBarHelper.showSuccess(context, message: 'فایل با موفقیت به ربات بله ارسال شد!');
      }
    } catch (e) {
      if (mounted) SnackBarHelper.showError(context, message: 'خطا در ارسال به بله: $e');
    } finally {
      if (mounted) setState(() => _isSending = false);
    }
  }

  Future<void> _sendToTelegramBot() async {
    if (!_syncService.isTelegramConfigured) {
      _tabController.animateTo(2);
      SnackBarHelper.showInfo(context, message: 'ابتدا توکن و چت‌آیدی ربات تلگرام را وارد و ذخیره کنید.');
      return;
    }

    setState(() {
      _isSending = true;
      _sendProgress = 0.0;
      _sendProgressText = 'در حال ارسال به تلگرام...';
    });

    try {
      final bytes = await _resolveBackupBytes();
      final fname = widget.backupFilename ?? 'hesabix_backup_${DateTime.now().millisecondsSinceEpoch}.hbx';
      await _syncService.sendToTelegram(
        bytes: bytes,
        filename: fname,
        onProgress: (sent, total) {
          if (mounted && total > 0) {
            setState(() {
              _sendProgress = sent / total;
              _sendProgressText = 'ارسال: ${((sent / total) * 100).toInt()}% (${(sent / 1024).round()} KB)';
            });
          }
        },
      );
      if (mounted) {
        SnackBarHelper.showSuccess(context, message: 'فایل با موفقیت به ربات تلگرام ارسال شد!');
      }
    } catch (e) {
      if (mounted) SnackBarHelper.showError(context, message: 'خطا در ارسال به تلگرام: $e');
    } finally {
      if (mounted) setState(() => _isSending = false);
    }
  }

  Future<void> _loadRemoteBackups() async {
    setState(() {
      _isLoadingRemote = true;
      _remoteFiles = [];
    });

    try {
      final baleFiles = await _syncService.fetchBaleBackups();
      final tgFiles = await _syncService.fetchTelegramBackups();
      final all = [...baleFiles, ...tgFiles];
      all.sort((a, b) => b.date.compareTo(a.date));
      if (mounted) {
        setState(() {
          _remoteFiles = all;
        });
      }
    } catch (e) {
      if (mounted) SnackBarHelper.showError(context, message: 'خطا در دریافت لیست از ربات‌ها: $e');
    } finally {
      if (mounted) setState(() => _isLoadingRemote = false);
    }
  }

  Future<void> _restoreRemoteFile(RemoteMessengerFile file) async {
    if (widget.businessId == null) {
      SnackBarHelper.showInfo(context, message: 'برای بازیابی، ابتدا وارد یک کسب‌وکار شوید.');
      return;
    }

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('تأیید بازیابی فایل'),
        content: Text('آیا می‌خواهید فایل «${file.filename}» دانلود و روی کسب‌وکار بازیابی شود؟'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx, false), child: const Text('انصراف')),
          FilledButton(onPressed: () => Navigator.pop(ctx, true), child: const Text('دانلود و بازیابی')),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() => _isRestoring = true);
    try {
      Uint8List bytes;
      if (file.source == 'bale') {
        bytes = await _syncService.downloadFromBale(file.fileId);
      } else {
        bytes = await _syncService.downloadFromTelegram(file.fileId);
      }

      await _backupService.startRestoreFromFileAsync(
        widget.businessId!,
        fileBytes: bytes,
        filename: file.filename,
        mode: 'replace',
      );

      if (mounted) {
        SnackBarHelper.showSuccess(context, message: 'فایل با موفقیت دریافت و فرایند بازیابی آغاز شد!');
        widget.onRestored?.call();
        Navigator.of(context).pop();
      }
    } catch (e) {
      if (mounted) SnackBarHelper.showError(context, message: 'خطا در دانلود و بازیابی: $e');
    } finally {
      if (mounted) setState(() => _isRestoring = false);
    }
  }

  Future<void> _saveSettings() async {
    await _syncService.saveSettings(
      baleToken: _baleTokenCtrl.text,
      baleChatId: _baleChatIdCtrl.text,
      telegramToken: _tgTokenCtrl.text,
      telegramChatId: _tgChatIdCtrl.text,
    );
    if (mounted) {
      SnackBarHelper.showSuccess(context, message: 'تنظیمات ربات‌های بله و تلگرام ذخیره شد.');
      _loadRemoteBackups();
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return AlertDialog(
      title: Row(
        children: [
          Icon(Icons.send_to_mobile_rounded, color: theme.colorScheme.primary),
          const SizedBox(width: 8),
          const Expanded(
            child: Text(
              'انتقال و اشتراک در پیام‌رسان‌ها (بله / تلگرام)',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
          ),
        ],
      ),
      content: SizedBox(
        width: 520,
        height: 440,
        child: Column(
          children: [
            TabBar(
              controller: _tabController,
              tabs: const [
                Tab(icon: Icon(Icons.share_outlined), text: 'ارسال / اشتراک'),
                Tab(icon: Icon(Icons.cloud_download_outlined), text: 'دریافت از ربات'),
                Tab(icon: Icon(Icons.smart_toy_outlined), text: 'تنظیمات ربات‌ها'),
              ],
            ),
            const SizedBox(height: 12),
            Expanded(
              child: TabBarView(
                controller: _tabController,
                children: [
                  _buildSendTab(theme),
                  _buildReceiveTab(theme),
                  _buildSettingsTab(theme),
                ],
              ),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(),
          child: const Text('بستن'),
        ),
      ],
    );
  }

  Widget _buildSendTab(ThemeData theme) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'شما می‌توانید فایل پشتیبان یا به‌روزرسانی را از طریق تمام پیام‌رسان‌ها به اشتراک بگذارید یا مستقیماً به بازوی بله ارسال کنید:',
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: 16),
          // ۱. اشتراک‌گذاری سیستمی
          Card(
            elevation: 0,
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            child: ListTile(
              leading: const CircleAvatar(
                backgroundColor: Colors.blueAccent,
                child: Icon(Icons.share, color: Colors.white),
              ),
              title: const Text('اشتراک‌گذاری در تمام برنامه‌ها'),
              subtitle: const Text('ارسال به بله، تلگرام، ایتا، واتساپ، روبیکا، بلوتوث و...'),
              trailing: const Icon(Icons.arrow_forward_ios, size: 16),
              onTap: _isSending ? null : _shareViaSystem,
            ),
          ),
          const SizedBox(height: 8),
          // ۲. ارسال مستقیم به ربات بله
          Card(
            elevation: 0,
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: Colors.green.shade600,
                child: const Icon(Icons.send, color: Colors.white),
              ),
              title: const Text('ارسال مستقیم به ربات بله (بدون فیلتر)'),
              subtitle: Text(
                _syncService.isBaleConfigured
                    ? 'اتصال به چت: ${_syncService.baleChatId}'
                    : 'نیازمند تنظیم توکن در تب تنظیمات',
              ),
              trailing: const Icon(Icons.arrow_forward_ios, size: 16),
              onTap: _isSending ? null : _sendToBaleBot,
            ),
          ),
          const SizedBox(height: 8),
          // ۳. ارسال مستقیم به ربات تلگرام
          Card(
            elevation: 0,
            color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor: Colors.lightBlue.shade600,
                child: const Icon(Icons.telegram, color: Colors.white),
              ),
              title: const Text('ارسال مستقیم به ربات تلگرام'),
              subtitle: Text(
                _syncService.isTelegramConfigured
                    ? 'اتصال به چت: ${_syncService.telegramChatId}'
                    : 'نیازمند تنظیم توکن در تب تنظیمات',
              ),
              trailing: const Icon(Icons.arrow_forward_ios, size: 16),
              onTap: _isSending ? null : _sendToTelegramBot,
            ),
          ),
          if (_isSending) ...[
            const SizedBox(height: 16),
            LinearProgressIndicator(value: _sendProgress > 0 ? _sendProgress : null),
            const SizedBox(height: 6),
            Text(_sendProgressText, textAlign: TextAlign.center, style: const TextStyle(fontSize: 12)),
          ],
        ],
      ),
    );
  }

  Widget _buildReceiveTab(ThemeData theme) {
    if (_isRestoring) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 12),
            Text('در حال دانلود فایل از ربات و شروع بازیابی...'),
          ],
        ),
      );
    }

    if (_isLoadingRemote) {
      return const Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircularProgressIndicator(),
            SizedBox(height: 12),
            Text('در حال دریافت لیست فایل‌ها از ربات بله / تلگرام...'),
          ],
        ),
      );
    }

    if (!_syncService.isBaleConfigured && !_syncService.isTelegramConfigured) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.smart_toy_outlined, size: 48, color: Colors.grey),
            const SizedBox(height: 8),
            const Text('هیچ رباتی تنظیم نشده است.'),
            const SizedBox(height: 8),
            FilledButton.tonal(
              onPressed: () => _tabController.animateTo(2),
              child: const Text('تنظیم ربات بله / تلگرام'),
            ),
          ],
        ),
      );
    }

    if (_remoteFiles.isEmpty) {
      return Center(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.folder_open, size: 48, color: Colors.grey),
            const SizedBox(height: 8),
            const Text('فایل پشتیبانی در چت ربات یافت نشد.'),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _loadRemoteBackups,
              icon: const Icon(Icons.refresh),
              label: const Text('بررسی مجدد'),
            ),
          ],
        ),
      );
    }

    return Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text('تعداد فایل‌های یافت‌شده: ${_remoteFiles.length}'),
            IconButton(
              icon: const Icon(Icons.refresh),
              onPressed: _loadRemoteBackups,
              tooltip: 'تازه‌سازی',
            ),
          ],
        ),
        const SizedBox(height: 6),
        Expanded(
          child: ListView.builder(
            itemCount: _remoteFiles.length,
            itemBuilder: (ctx, index) {
              final f = _remoteFiles[index];
              return Card(
                elevation: 0,
                color: theme.colorScheme.surfaceContainerHighest.withValues(alpha: 0.5),
                margin: const EdgeInsets.symmetric(vertical: 4),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: f.source == 'bale' ? Colors.green : Colors.blue,
                    child: Icon(f.source == 'bale' ? Icons.chat : Icons.send, color: Colors.white, size: 18),
                  ),
                  title: Text(f.filename, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13)),
                  subtitle: Text(
                    '${f.source == "bale" ? "بازوی بله" : "تلگرام"} | ${(f.fileSize / 1024).round()} KB | ${f.date.toString().split(".").first}',
                    style: const TextStyle(fontSize: 11),
                  ),
                  trailing: FilledButton.tonal(
                    onPressed: () => _restoreRemoteFile(f),
                    child: const Text('بازیابی', style: TextStyle(fontSize: 12)),
                  ),
                ),
              );
            },
          ),
        ),
      ],
    );
  }

  Widget _buildSettingsTab(ThemeData theme) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'تنظیمات ربات اختصاصی جهت ارسال و دریافت خودکار فایل‌ها در غیاب سرور مرکزی:',
            style: TextStyle(fontSize: 12),
          ),
          const SizedBox(height: 12),
          // تنظیمات بله
          Text('بازوی پیام‌رسان بله (پیشنهادی برای ایران - بدون فیلتر)', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.green.shade700)),
          const SizedBox(height: 6),
          TextField(
            controller: _baleTokenCtrl,
            decoration: const InputDecoration(
              labelText: 'توکن ربات بله (از BotFather@ در بله)',
              hintText: '123456789:ABCdefGhIjkLmNoPqRsTuVwXyZ',
              border: OutlineInputBorder(),
              isDense: true,
            ),
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _baleChatIdCtrl,
            decoration: const InputDecoration(
              labelText: 'شناسه چت یا کانال بله (Chat ID)',
              hintText: 'مثال: 123456789 یا نام کاربری کانال',
              border: OutlineInputBorder(),
              isDense: true,
            ),
          ),
          const Divider(height: 24),
          // تنظیمات تلگرام
          const Text('ربات تلگرام', style: TextStyle(fontWeight: FontWeight.bold, color: Colors.blue)),
          const SizedBox(height: 6),
          TextField(
            controller: _tgTokenCtrl,
            decoration: const InputDecoration(
              labelText: 'توکن ربات تلگرام (از BotFather@)',
              hintText: '123456789:ABCdefGhIjkLmNoPqRsTuVwXyZ',
              border: OutlineInputBorder(),
              isDense: true,
            ),
          ),
          const SizedBox(height: 6),
          TextField(
            controller: _tgChatIdCtrl,
            decoration: const InputDecoration(
              labelText: 'شناسه چت تلگرام (Chat ID)',
              hintText: 'مثال: 123456789 یا channel_id@',
              border: OutlineInputBorder(),
              isDense: true,
            ),
          ),
          const SizedBox(height: 14),
          FilledButton.icon(
            onPressed: _saveSettings,
            icon: const Icon(Icons.save),
            label: const Text('ذخیره تنظیمات ربات‌ها'),
          ),
        ],
      ),
    );
  }
}
