import 'dart:async';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:ecomerce_jogja_app/services/transaction_service.dart';

class PaymentScreen extends StatefulWidget {
  final String paymentUrl;
  final String paymentToken;
  final String orderId;
  final String authToken;

  const PaymentScreen({
    Key? key,
    required this.paymentUrl,
    required this.paymentToken,
    required this.orderId,
    required this.authToken,
  }) : super(key: key);

  @override
  State<PaymentScreen> createState() => _PaymentScreenState();
}

class _PaymentScreenState extends State<PaymentScreen> {
  late final WebViewController _controller;
  final TransactionService _transactionService = TransactionService();

  bool _isLoading = true;
  bool _finished = false;
  Timer? _pollTimer;

  static const List<String> _successStatuses = ['settlement', 'capture'];
  static const List<String> _failedStatuses = [
    'deny',
    'cancel',
    'expire',
    'refund',
  ];

  @override
  void initState() {
    super.initState();

    _controller = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageStarted: (String url) {
            if (mounted) setState(() => _isLoading = true);
          },
          onPageFinished: (String url) {
            if (mounted) setState(() => _isLoading = false);
            _checkUrl(url);
          },
          onNavigationRequest: (NavigationRequest request) {
            if (request.url.contains('cancel') && !_finished) {
              _finish(false, 'Pembayaran dibatalkan');
              return NavigationDecision.prevent;
            }
            return NavigationDecision.navigate;
          },
        ),
      )
      ..loadRequest(Uri.parse(widget.paymentUrl));

    // Jaring pengaman: status ditarik langsung dari Midtrans lewat backend,
    // tidak bergantung pada URL redirect yang mungkin tidak diset di dashboard.
    _pollTimer = Timer.periodic(
      const Duration(seconds: 4),
      (_) => _syncStatus(),
    );
  }

  Future<void> _syncStatus() async {
    if (_finished) return;

    final result = await _transactionService.syncStatus(
      widget.authToken,
      widget.orderId,
    );

    if (!mounted || _finished) return;
    if (result['success'] != true) return;

    final data = result['data'];
    final status = (data is Map ? data['payment_status'] : null)?.toString();

    if (status != null && _successStatuses.contains(status)) {
      _finish(true, 'Pembayaran berhasil!');
    } else if (status != null && _failedStatuses.contains(status)) {
      _finish(false, 'Pembayaran tidak berhasil ($status)');
    }
  }

  void _checkUrl(String url) {
    if (_finished) return;

    if (url.contains('status_code=200') ||
        url.contains('status=success') ||
        url.contains('transaction_status=settlement') ||
        url.contains('transaction_status=capture')) {
      _finish(true, 'Pembayaran berhasil!');
    } else if (url.contains('status_code=400') ||
        url.contains('transaction_status=deny') ||
        url.contains('transaction_status=expire')) {
      _finish(false, 'Pembayaran tidak berhasil');
    }
  }

  void _finish(bool success, String message) {
    if (_finished) return;
    _finished = true;
    _pollTimer?.cancel();

    if (!mounted) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: success ? Colors.green : Colors.red,
      ),
    );
    Navigator.of(context).pop(success);
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Pembayaran'),
        backgroundColor: Colors.blue,
        foregroundColor: Colors.white,
      ),
      body: Stack(
        children: [
          WebViewWidget(controller: _controller),
          if (_isLoading) const Center(child: CircularProgressIndicator()),
        ],
      ),
    );
  }
}
