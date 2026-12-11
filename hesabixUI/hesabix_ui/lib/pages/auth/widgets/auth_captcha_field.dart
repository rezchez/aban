import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';

import 'auth_text_field.dart';

/// ویجت کپچا با باکس جدا و ظاهر حرفه‌ای.
class AuthCaptchaField extends StatelessWidget {
  final TextEditingController controller;
  final Uint8List? imageBytes;
  final bool loading;
  final String? errorText;
  final String captchaMode;
  final List<TextInputFormatter> inputFormatters;
  final VoidCallback onRefresh;
  final String? Function(String?)? validator;
  final FocusNode? focusNode;
  final void Function(String)? onFieldSubmitted;

  const AuthCaptchaField({
    super.key,
    required this.controller,
    required this.imageBytes,
    required this.loading,
    this.errorText,
    required this.captchaMode,
    required this.inputFormatters,
    required this.onRefresh,
    this.validator,
    this.focusNode,
    this.onFieldSubmitted,
  });

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final hasError = !loading && imageBytes == null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          t.captcha,
          style: Theme.of(context).textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w600,
              ),
        ),
        const SizedBox(height: 8),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: scheme.surfaceContainerLow,
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: hasError
                  ? scheme.error.withValues(alpha: 0.5)
                  : scheme.outlineVariant.withValues(alpha: 0.7),
            ),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: AuthTextField(
                  controller: controller,
                  label: t.captcha,
                  prefixIcon: Icons.shield_outlined,
                  focusNode: focusNode,
                  keyboardType: captchaMode == 'alphanumeric'
                      ? TextInputType.text
                      : TextInputType.number,
                  inputFormatters: inputFormatters,
                  validator: validator,
                  textInputAction: TextInputAction.done,
                  onFieldSubmitted: onFieldSubmitted,
                ),
              ),
              const SizedBox(width: 12),
              _CaptchaImage(
                bytes: imageBytes,
                loading: loading,
                onRefresh: onRefresh,
                refreshTooltip: hasError ? t.retry : t.refresh,
              ),
            ],
          ),
        ),
        if (hasError && errorText != null && errorText!.trim().isNotEmpty) ...[
          const SizedBox(height: 6),
          Text(
            errorText!,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: scheme.error,
                ),
          ),
        ],
      ],
    );
  }
}

class _CaptchaImage extends StatelessWidget {
  final Uint8List? bytes;
  final bool loading;
  final VoidCallback onRefresh;
  final String refreshTooltip;

  const _CaptchaImage({
    required this.bytes,
    required this.loading,
    required this.onRefresh,
    required this.refreshTooltip,
  });

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    final hasError = !loading && bytes == null;

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: Material(
            color: scheme.surface,
            child: InkWell(
              onTap: loading ? null : onRefresh,
              child: Container(
                width: 128,
                height: 48,
                alignment: Alignment.center,
                child: loading
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : bytes != null
                        ? Image.memory(bytes!, fit: BoxFit.contain)
                        : Icon(
                            Icons.broken_image_outlined,
                            color: scheme.error.withValues(alpha: 0.8),
                          ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 4),
        TextButton.icon(
          onPressed: loading ? null : onRefresh,
          icon: Icon(
            Icons.refresh_rounded,
            size: 18,
            color: hasError ? scheme.error : null,
          ),
          label: Text(
            refreshTooltip,
            style: hasError ? TextStyle(color: scheme.error) : null,
          ),
          style: TextButton.styleFrom(
            visualDensity: VisualDensity.compact,
            padding: const EdgeInsets.symmetric(horizontal: 8),
          ),
        ),
      ],
    );
  }
}
