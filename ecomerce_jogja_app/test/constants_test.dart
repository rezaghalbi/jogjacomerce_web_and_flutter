import 'package:flutter_test/flutter_test.dart';
import 'package:ecomerce_jogja_app/utils/constants.dart';

void main() {
  group('AppConstants', () {
    test('baseUrl terisi dan tidak lagi memakai ngrok', () {
      expect(AppConstants.baseUrl, isNotEmpty);
      expect(AppConstants.baseUrl.contains('ngrok'), isFalse);
    });

    test('endpoint dibangun dari baseUrl dan memakai prefix /api/', () {
      final urls = <String>[
        AppConstants.loginUrl,
        AppConstants.registerUrl,
        AppConstants.profileUrl,
        AppConstants.productsUrl,
      ];

      for (final url in urls) {
        expect(url, startsWith(AppConstants.baseUrl));
        expect(url.contains('/api/'), isTrue, reason: url);
      }
    });

    test('nama aplikasi tetap konsisten', () {
      expect(AppConstants.appName, contains('COMMERCE'));
    });
  });
}
