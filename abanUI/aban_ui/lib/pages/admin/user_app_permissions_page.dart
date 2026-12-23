import 'package:flutter/material.dart';
import 'package:hesabix_ui/core/api_client.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import 'package:hesabix_ui/services/admin_users_service.dart';
import 'package:hesabix_ui/theme/semantic_color_resolver.dart';
import 'package:hesabix_ui/utils/error_extractor.dart';

import 'users_rbac/permission_matrix_widget.dart';

class UserAppPermissionsPage extends StatefulWidget {
  final int userId;
  final String userEmail;

  const UserAppPermissionsPage({
    super.key,
    required this.userId,
    required this.userEmail,
  });

  @override
  State<UserAppPermissionsPage> createState() => _UserAppPermissionsPageState();
}

class _UserAppPermissionsPageState extends State<UserAppPermissionsPage> {
  final _service = AdminUsersService(ApiClient());
  bool _isLoading = true;
  bool _isSaving = false;
  bool _isSuperadmin = false;
  Map<String, bool> _permissions = {};
  List<Map<String, dynamic>> _categories = [];
  List<Map<String, dynamic>> _presets = [];

  bool get _canToggleSuperadmin =>
      ApiClient.getAuthStore()?.isSuperAdmin == true;

  @override
  void initState() {
    super.initState();
    _loadPermissions();
  }

  Future<void> _loadPermissions() async {
    setState(() => _isLoading = true);
    try {
      final results = await Future.wait([
        _service.getPermissionsCatalog(),
        _service.getUserAppPermissions(widget.userId),
      ]);
      final catalog = results[0];
      final data = results[1];
      final rawApp = asStringMap(data['app_permissions']);
      if (!mounted) return;
      setState(() {
        _categories = (catalog['app_categories'] as List? ?? const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _presets = (catalog['role_presets'] as List? ?? const [])
            .whereType<Map>()
            .map((e) => Map<String, dynamic>.from(e))
            .toList();
        _permissions = {
          for (final entry in rawApp.entries)
            if (entry.value is bool) entry.key: entry.value as bool,
        };
        _isSuperadmin = _permissions['superadmin'] == true ||
            _permissions['general_manager'] == true ||
            data['is_superadmin'] == true;
        _isLoading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _isLoading = false);
      final t = AppLocalizations.of(context);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('${t.errorLoadingSettings}: ${ErrorExtractor.forContext(e, context)}'),
          backgroundColor: SemanticColorResolver.negative(context),
        ),
      );
    }
  }

  Future<void> _savePermissions() async {
    setState(() => _isSaving = true);
    try {
      await _service.updateUserAppPermissions(
        widget.userId,
        _permissions,
        isGeneralManager: _canToggleSuperadmin ? _isSuperadmin : null,
      );
      if (mounted) {
        final t = AppLocalizations.of(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(t.settingsSavedSuccessfully),
            backgroundColor: SemanticColorResolver.positive(context),
          ),
        );
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      if (mounted) {
        final t = AppLocalizations.of(context);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('${t.errorSavingSettings}: ${ErrorExtractor.forContext(e, context)}'),
            backgroundColor: SemanticColorResolver.negative(context),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isSaving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    return Scaffold(
      appBar: AppBar(
        title: const Text('مدیریت ریزدسترسی‌های سیستمی'),
        actions: [
          if (!_isLoading)
            TextButton.icon(
              onPressed: _isSaving ? null : _savePermissions,
              icon: _isSaving
                  ? const SizedBox(
                      width: 16,
                      height: 16,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                      ),
                    )
                  : const Icon(Icons.save, color: Colors.white),
              label: Text(
                _isSaving ? t.saving : t.save,
                style: const TextStyle(color: Colors.white),
              ),
            ),
        ],
      ),
      body: _isLoading
          ? const Center(child: CircularProgressIndicator())
          : SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Card(
                    child: ListTile(
                      leading: CircleAvatar(
                        child: Text(
                          widget.userEmail.isNotEmpty
                              ? widget.userEmail[0].toUpperCase()
                              : 'U',
                        ),
                      ),
                      title: Text(widget.userEmail),
                      subtitle: const Text('تنظیم دسترسی مدیر کل (سوپرادمین) و مجوزهای ریز هر ماژول'),
                    ),
                  ),
                  const SizedBox(height: 16),
                  RolePresetsStrip(
                    presets: _presets,
                    onApplyPreset: (preset) {
                      final pMap = asStringMap(preset['app_permissions']);
                      final wantsSuper =
                          pMap['superadmin'] == true || pMap['general_manager'] == true;
                      if (wantsSuper && !_canToggleSuperadmin) return;
                      setState(() {
                        _isSuperadmin = wantsSuper;
                        _permissions = {
                          for (final entry in pMap.entries)
                            if (entry.value is bool) entry.key: entry.value as bool,
                        };
                      });
                    },
                  ),
                  const SizedBox(height: 16),
                  AppPermissionsMatrixEditor(
                    categories: _categories,
                    values: {
                      ..._permissions,
                      if (_isSuperadmin) 'superadmin': true,
                    },
                    readOnly: _isSaving,
                    allowSuperadminToggle: _canToggleSuperadmin,
                    onChanged: (key, value) {
                      setState(() {
                        if (key == 'superadmin') {
                          _isSuperadmin = value;
                          if (value) {
                            _permissions['superadmin'] = true;
                            _permissions['general_manager'] = true;
                            _permissions['مدیر کل'] = true;
                          } else {
                            _permissions.remove('superadmin');
                            _permissions.remove('general_manager');
                            _permissions.remove('مدیر کل');
                          }
                        } else {
                          _permissions[key] = value;
                        }
                      });
                    },
                    onBulkChanged: (next) => setState(() => _permissions = next),
                  ),
                ],
              ),
            ),
    );
  }
}
