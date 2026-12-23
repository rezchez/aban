import 'package:flutter_test/flutter_test.dart';
import 'package:aban_ui/services/sms_bank/sms_bank_launch_navigation.dart';

void main() {
  group('normalizeInitialLocation', () {
    test('maps Windows file:// install path to /', () {
      final base = Uri.parse('file:///C:/Program%20Files/Aban/');
      expect(SmsBankLaunchNavigation.normalizeInitialLocation(base), '/');
      expect(SmsBankLaunchNavigation.shouldOverridePlatformDefault(base), isTrue);
    });

    test('maps Windows file:// exe path to /', () {
      final base = Uri.parse('file:///D:/abanArc/build/windows/x64/runner/Debug/aban_ui.exe');
      expect(SmsBankLaunchNavigation.normalizeInitialLocation(base), '/');
      expect(SmsBankLaunchNavigation.isFilesystemRoutePath(base.path), isTrue);
    });

    test('keeps Android-style file:/// root as /', () {
      final base = Uri.parse('file:///');
      expect(SmsBankLaunchNavigation.normalizeInitialLocation(base), '/');
      expect(SmsBankLaunchNavigation.shouldOverridePlatformDefault(base), isFalse);
    });

    test('keeps web http path', () {
      final base = Uri.parse('https://app.hesabix.ir/user/profile/dashboard');
      expect(
        SmsBankLaunchNavigation.normalizeInitialLocation(base),
        '/user/profile/dashboard',
      );
      expect(SmsBankLaunchNavigation.shouldOverridePlatformDefault(base), isFalse);
    });

    test('maps sms-bank capture to /', () {
      final base = Uri.parse('aban://sms-bank/capture?id=42');
      expect(SmsBankLaunchNavigation.normalizeInitialLocation(base), '/');
    });
  });

  group('isFilesystemRoutePath', () {
    test('detects Windows drive paths', () {
      expect(SmsBankLaunchNavigation.isFilesystemRoutePath('/C:/Program Files/Aban'), isTrue);
      expect(SmsBankLaunchNavigation.isFilesystemRoutePath('/D/abanArc/build'), isTrue);
      expect(SmsBankLaunchNavigation.isFilesystemRoutePath('/user/profile/dashboard'), isFalse);
      expect(SmsBankLaunchNavigation.isFilesystemRoutePath('/'), isFalse);
    });
  });

  group('isRecognizedAppRoutePath', () {
    test('accepts app routes', () {
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/'), isTrue);
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/login'), isTrue);
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/user/profile/dashboard'), isTrue);
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/business/5/tab0/invoices'), isTrue);
    });

    test('rejects filesystem-like paths', () {
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/C:/Program Files/Aban'), isFalse);
      expect(SmsBankLaunchNavigation.isRecognizedAppRoutePath('/Program Files/Aban'), isFalse);
    });
  });

  group('shouldRedirectUnknownPathToRoot', () {
    test('redirects unknown desktop paths', () {
      expect(
        SmsBankLaunchNavigation.shouldRedirectUnknownPathToRoot('/C:/Program Files/Aban'),
        isTrue,
      );
      expect(
        SmsBankLaunchNavigation.shouldRedirectUnknownPathToRoot('/Program Files/Aban'),
        isTrue,
      );
      expect(
        SmsBankLaunchNavigation.shouldRedirectUnknownPathToRoot('/user/profile/dashboard'),
        isFalse,
      );
    });
  });
}
