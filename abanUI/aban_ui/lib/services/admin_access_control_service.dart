import '../core/api_client.dart';

/// سرویس یکپارچه مدیریت کاربران، گروه‌های کاری، نقش‌های شغلی، ریزدسترسی‌ها و ممیزی سیستم.
class AdminAccessControlService {
  final ApiClient _api;
  AdminAccessControlService(this._api);

  Map<String, dynamic> _extractMap(dynamic res) {
    final raw = (res.data is Map) ? res.data as Map : const {};
    final data = raw['data'];
    if (data is Map) return Map<String, dynamic>.from(data);
    return Map<String, dynamic>.from(raw);
  }

  List<Map<String, dynamic>> _extractList(dynamic res) {
    final raw = (res.data is Map) ? res.data as Map : const {};
    final data = raw['data'];
    if (data is List) {
      return data.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList();
    }
    if (data is Map && data['items'] is List) {
      return (data['items'] as List)
          .whereType<Map>()
          .map((e) => Map<String, dynamic>.from(e))
          .toList();
    }
    return const [];
  }

  // ==================== کاتالوگ و الگوهای شغلی ====================

  Future<Map<String, dynamic>> getFullPermissionsCatalog() async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/full-permissions-catalog',
    );
    return _extractMap(res);
  }

  // ==================== مدیریت کامل کاربران ====================

  Future<Map<String, dynamic>> getUserDetail(int userId) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> createUser(Map<String, dynamic> payload) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateUser(
    int userId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> setUserPassword(
    int userId,
    String newPassword, {
    bool revokeExistingSessions = true,
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/set-password',
      data: {
        'new_password': newPassword,
        'revoke_existing_sessions': revokeExistingSessions,
      },
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> suspendUser(
    int userId, {
    String reason = 'تعلیق توسط مدیر سیستم',
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/suspend',
      data: {'reason': reason},
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> activateUser(int userId) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/activate',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> deleteUser(
    int userId, {
    bool force = false,
  }) async {
    final res = await _api.delete<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId',
      query: {'force': force},
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> impersonateUser(
    int userId, {
    int durationHours = 24,
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/impersonate',
      data: {'duration_hours': durationHours},
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> terminateAllSessions(int userId) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/terminate-sessions',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> revokeSingleSession(
    int userId,
    int keyId,
  ) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/sessions/$keyId/revoke',
    );
    return _extractMap(res);
  }

  // ==================== دسترسی‌های سطح اپلیکیشن و مؤثر ====================

  Future<Map<String, dynamic>> getUserAppPermissions(int userId) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/users/$userId/app-permissions',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateUserAppPermissions(
    int userId,
    Map<String, bool> permissions, {
    bool? isGeneralManager,
  }) async {
    final payload = <String, dynamic>{'permissions': permissions};
    if (isGeneralManager != null) {
      payload['is_general_manager'] = isGeneralManager;
    }
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/users/$userId/app-permissions',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> getUserEffectiveAppPermissions(int userId) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/effective-app-permissions',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> syncUserWorkgroups(
    int userId,
    List<Map<String, dynamic>> assignments, {
    int? businessId,
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/workgroups',
      data: {
        'assignments': assignments,
        if (businessId != null) 'business_id': businessId,
      },
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> getUserBusinessEffectivePermissions(
    int userId,
    int businessId,
  ) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/businesses/$businessId/effective-permissions',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateUserBusinessDirectPermissions(
    int userId,
    int businessId,
    Map<String, dynamic> permissions, {
    String? roleKey,
    String? roleTitle,
  }) async {
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users/$userId/businesses/$businessId/direct-permissions',
      data: {
        'permissions': permissions,
        if (roleKey != null) 'role_key': roleKey,
        if (roleTitle != null) 'role_title': roleTitle,
      },
    );
    return _extractMap(res);
  }

  // ==================== گروه‌های کاری ====================

  Future<List<Map<String, dynamic>>> listWorkgroups({
    int? businessId,
    bool includeMembers = true,
  }) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups',
      query: {
        if (businessId != null) 'business_id': businessId,
        'include_members': includeMembers,
      },
    );
    return _extractList(res);
  }

  Future<Map<String, dynamic>> getWorkgroup(int workgroupId) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/$workgroupId',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> createWorkgroup(Map<String, dynamic> payload) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateWorkgroup(
    int workgroupId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/$workgroupId',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> deleteWorkgroup(int workgroupId) async {
    final res = await _api.delete<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/$workgroupId',
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> cloneWorkgroup(
    int workgroupId, {
    String? newName,
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/$workgroupId/clone',
      data: {if (newName != null && newName.trim().isNotEmpty) 'new_name': newName.trim()},
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> addWorkgroupMember(
    int workgroupId, {
    required int userId,
    int? businessId,
    String? expiresAt,
    String? notes,
  }) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/$workgroupId/members',
      data: {
        'user_id': userId,
        if (businessId != null) 'business_id': businessId,
        if (expiresAt != null && expiresAt.isNotEmpty) 'expires_at': expiresAt,
        if (notes != null && notes.isNotEmpty) 'notes': notes,
      },
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateWorkgroupMember(
    int membershipId, {
    bool? isActive,
    String? expiresAt,
    String? notes,
  }) async {
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/members/$membershipId',
      data: {
        if (isActive != null) 'is_active': isActive,
        if (expiresAt != null) 'expires_at': expiresAt,
        if (notes != null) 'notes': notes,
      },
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> removeWorkgroupMember(int membershipId) async {
    final res = await _api.delete<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/workgroups/members/$membershipId',
    );
    return _extractMap(res);
  }

  // ==================== نقش‌های حسابداری و ممیزی ====================

  Future<List<Map<String, dynamic>>> listRoles() async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/roles',
    );
    return _extractList(res);
  }

  Future<Map<String, dynamic>> createRole(Map<String, dynamic> payload) async {
    final res = await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/roles',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<Map<String, dynamic>> updateRole(
    int roleId,
    Map<String, dynamic> payload,
  ) async {
    final res = await _api.put<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/roles/$roleId',
      data: payload,
    );
    return _extractMap(res);
  }

  Future<void> deleteRole(int roleId) async {
    await _api.delete<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/roles/$roleId',
    );
  }

  Future<void> resetDefaultRoles() async {
    await _api.post<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/roles/reset-defaults',
    );
  }

  Future<List<Map<String, dynamic>>> listBusinessesQuick({String? query}) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/businesses',
      query: {
        if (query != null && query.trim().isNotEmpty) 'q': query.trim(),
        'limit': 50,
      },
    );
    return _extractList(res);
  }

  Future<List<Map<String, dynamic>>> listUsersQuick({String? query}) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/users',
      query: {
        if (query != null && query.trim().isNotEmpty) 'q': query.trim(),
        'limit': 100,
      },
    );
    return _extractList(res);
  }

  Future<Map<String, dynamic>> listAuditLogs({
    String? category,
    String? action,
    int? userId,
    int? businessId,
    int page = 1,
    int limit = 50,
  }) async {
    final res = await _api.get<Map<String, dynamic>>(
      '/api/v1/admin/general-manager/audit-logs',
      query: {
        if (category != null && category.isNotEmpty) 'category': category,
        if (action != null && action.isNotEmpty) 'action': action,
        if (userId != null) 'user_id': userId,
        if (businessId != null) 'business_id': businessId,
        'page': page,
        'limit': limit,
      },
    );
    return _extractMap(res);
  }
}
