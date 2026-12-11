import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hesabix_ui/l10n/app_localizations.dart';
import 'package:hesabix_ui/pages/auth/widgets/auth_captcha_field.dart';
import 'package:hesabix_ui/pages/auth/widgets/sign_in_form.dart';

// 1x1 transparent PNG
final Uint8List _validPngBytes = base64Decode(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
);

Widget _wrapWithApp(Widget child) {
  return MaterialApp(
    locale: const Locale('fa'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(body: SingleChildScrollView(child: child)),
  );
}

void main() {
  testWidgets('AuthCaptchaField shows spinner and disables refresh while loading', (tester) async {
    final ctrl = TextEditingController();
    addTearDown(ctrl.dispose);
    var refreshCount = 0;

    await tester.pumpWidget(
      _wrapWithApp(
        AuthCaptchaField(
          controller: ctrl,
          imageBytes: null,
          loading: true,
          captchaMode: 'numeric',
          inputFormatters: const <TextInputFormatter>[],
          onRefresh: () => refreshCount++,
        ),
      ),
    );

    expect(find.byType(CircularProgressIndicator), findsOneWidget);
    expect(find.byIcon(Icons.broken_image_outlined), findsNothing);

    await tester.tap(find.byIcon(Icons.refresh_rounded));
    expect(refreshCount, 0);
  });

  testWidgets('AuthCaptchaField shows error and enables retry when loading fails', (tester) async {
    final ctrl = TextEditingController();
    addTearDown(ctrl.dispose);
    var refreshCount = 0;

    await tester.pumpWidget(
      _wrapWithApp(
        AuthCaptchaField(
          controller: ctrl,
          imageBytes: null,
          loading: false,
          errorText: 'خطا در اتصال به سرور',
          captchaMode: 'numeric',
          inputFormatters: const <TextInputFormatter>[],
          onRefresh: () => refreshCount++,
        ),
      ),
    );

    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byIcon(Icons.broken_image_outlined), findsOneWidget);
    expect(find.text('خطا در اتصال به سرور'), findsOneWidget);

    await tester.tap(find.byIcon(Icons.refresh_rounded));
    expect(refreshCount, 1);

    await tester.tap(find.byIcon(Icons.broken_image_outlined));
    expect(refreshCount, 2);
  });

  testWidgets('AuthCaptchaField renders image when loaded', (tester) async {
    final ctrl = TextEditingController();
    addTearDown(ctrl.dispose);

    await tester.pumpWidget(
      _wrapWithApp(
        AuthCaptchaField(
          controller: ctrl,
          imageBytes: _validPngBytes,
          loading: false,
          captchaMode: 'numeric',
          inputFormatters: const <TextInputFormatter>[],
          onRefresh: () {},
        ),
      ),
    );

    expect(find.byType(Image), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byIcon(Icons.broken_image_outlined), findsNothing);
  });

  testWidgets('SignInForm hides connection error banner while captcha is loading and shows it on failure', (tester) async {
    final formKey = GlobalKey<FormState>();
    final idCtrl = TextEditingController();
    final pwCtrl = TextEditingController();
    final capCtrl = TextEditingController();
    addTearDown(() {
      idCtrl.dispose();
      pwCtrl.dispose();
      capCtrl.dispose();
    });

    await tester.pumpWidget(
      _wrapWithApp(
        SignInForm(
          formKey: formKey,
          identifierController: idCtrl,
          passwordController: pwCtrl,
          captchaController: capCtrl,
          captchaImage: null,
          captchaLoading: true,
          captchaMode: 'numeric',
          captchaFormatters: const <TextInputFormatter>[],
          loading: false,
          registrationEnabled: true,
          onSubmit: () {},
          onRefreshCaptcha: () {},
          onForgotPassword: () {},
          onOtpLogin: () {},
        ),
      ),
    );

    expect(find.byIcon(Icons.wifi_off_rounded), findsNothing);

    await tester.pumpWidget(
      _wrapWithApp(
        SignInForm(
          formKey: formKey,
          identifierController: idCtrl,
          passwordController: pwCtrl,
          captchaController: capCtrl,
          captchaImage: null,
          captchaLoading: false,
          captchaError: 'خطای شبکه',
          captchaMode: 'numeric',
          captchaFormatters: const <TextInputFormatter>[],
          loading: false,
          registrationEnabled: true,
          onSubmit: () {},
          onRefreshCaptcha: () {},
          onForgotPassword: () {},
          onOtpLogin: () {},
        ),
      ),
    );

    expect(find.byIcon(Icons.wifi_off_rounded), findsOneWidget);
  });
}
