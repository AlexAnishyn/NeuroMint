import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:webview_flutter/webview_flutter.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      statusBarColor: Colors.transparent,
      statusBarIconBrightness: Brightness.light,
      systemNavigationBarColor: Color(0xFF040D16),
      systemNavigationBarIconBrightness: Brightness.light,
    ),
  );
  runApp(const NeuroMintApp());
}

class NeuroMintApp extends StatelessWidget {
  const NeuroMintApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NeuroMint',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: const Color(0xFF040D16),
        useMaterial3: true,
      ),
      home: const NeuroMintWebViewScreen(),
    );
  }
}

/// Lightweight local HTTP server serving bundled Flutter assets (`assets/web/*`)
/// over 127.0.0.1 so ES modules, localStorage, and images work 100% offline.
class _LocalWebServer {
  HttpServer? _server;
  int port = 48921;

  Future<String> start() async {
    try {
      _server = await HttpServer.bind(InternetAddress.loopbackIPv4, port);
    } catch (_) {
      _server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      port = _server!.port;
    }

    _server!.listen((HttpRequest request) async {
      final rawPath = request.uri.path;
      final normalized = (rawPath.isEmpty || rawPath == '/')
          ? '/index.html'
          : rawPath;
      final assetKey = 'assets/web$normalized';

      ByteData? data;
      String resolvedPath = normalized;
      try {
        data = await rootBundle.load(assetKey);
      } catch (_) {
        try {
          data = await rootBundle.load('assets/web/index.html');
          resolvedPath = '/index.html';
        } catch (_) {
          data = null;
        }
      }

      if (data == null) {
        request.response
          ..statusCode = HttpStatus.notFound
          ..write('Not Found')
          ..close();
        return;
      }

      request.response.headers.contentType = _mimeFor(resolvedPath);
      request.response.headers.set('Cache-Control', 'no-cache');
      request.response.add(data.buffer.asUint8List());
      await request.response.close();
    });

    return 'http://127.0.0.1:$port/';
  }

  ContentType _mimeFor(String path) {
    final lower = path.toLowerCase();
    if (lower.endsWith('.html')) return ContentType.html;
    if (lower.endsWith('.js') || lower.endsWith('.mjs')) {
      return ContentType('application', 'javascript', charset: 'utf-8');
    }
    if (lower.endsWith('.css')) {
      return ContentType('text', 'css', charset: 'utf-8');
    }
    if (lower.endsWith('.json')) return ContentType.json;
    if (lower.endsWith('.svg')) return ContentType('image', 'svg+xml');
    if (lower.endsWith('.png')) return ContentType('image', 'png');
    if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      return ContentType('image', 'jpeg');
    }
    if (lower.endsWith('.webp')) return ContentType('image', 'webp');
    if (lower.endsWith('.woff2')) return ContentType('font', 'woff2');
    if (lower.endsWith('.woff')) return ContentType('font', 'woff');
    if (lower.endsWith('.ico')) return ContentType('image', 'x-icon');
    return ContentType.binary;
  }

  Future<void> stop() async {
    await _server?.close(force: true);
    _server = null;
  }
}

class NeuroMintWebViewScreen extends StatefulWidget {
  const NeuroMintWebViewScreen({super.key});

  @override
  State<NeuroMintWebViewScreen> createState() => _NeuroMintWebViewScreenState();
}

class _NeuroMintWebViewScreenState extends State<NeuroMintWebViewScreen> {
  final _LocalWebServer _localServer = _LocalWebServer();
  WebViewController? _controller;
  bool _isLoading = true;
  bool _hasCustomSplash = false;

  @override
  void initState() {
    super.initState();
    _initApp();
  }

  Future<void> _initApp() async {
    await _checkCustomSplash();
    final url = await _localServer.start();

    final controller = WebViewController(
      onPermissionRequest: (WebViewPermissionRequest request) async {
        await Permission.microphone.request();
        await request.grant();
      },
    )
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setBackgroundColor(const Color(0xFF040D16))
      ..setNavigationDelegate(
        NavigationDelegate(
          onPageFinished: (_) {
            if (mounted) {
              setState(() => _isLoading = false);
            }
          },
        ),
      );

    await controller.loadRequest(Uri.parse(url));

    if (mounted) {
      setState(() {
        _controller = controller;
      });
    }
  }

  Future<void> _checkCustomSplash() async {
    try {
      await rootBundle.load('assets/web/assets/aistudio/5233600830991180041_b0d5424f.jpg');
      if (mounted) setState(() => _hasCustomSplash = true);
    } catch (_) {
      try {
        await rootBundle.load('assets/web/splash-bg.jpg');
        if (mounted) setState(() => _hasCustomSplash = true);
      } catch (_) {
        if (mounted) setState(() => _hasCustomSplash = false);
      }
    }
  }

  @override
  void dispose() {
    _localServer.stop();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (bool didPop, Object? result) async {
        if (didPop) return;
        final controller = _controller;
        if (controller != null && await controller.canGoBack()) {
          await controller.goBack();
        } else {
          await SystemNavigator.pop();
        }
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF040D16),
        body: SafeArea(
          child: Stack(
            children: [
              if (_controller != null)
                WebViewWidget(controller: _controller!),
              if (_isLoading) _buildNativeSplash(),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNativeSplash() {
    return Positioned.fill(
      child: Stack(
        fit: StackFit.expand,
        children: [
          Container(
            decoration: const BoxDecoration(
              gradient: LinearGradient(
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
                colors: [
                  Color(0xFF040D16),
                  Color(0xFF071B2B),
                  Color(0xFF061320),
                ],
              ),
            ),
          ),
          if (_hasCustomSplash)
            Image.asset(
              'assets/web/assets/aistudio/5233600830991180041_b0d5424f.jpg',
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
              errorBuilder: (_, __, ___) => Image.asset(
                'assets/web/splash-bg.jpg',
                fit: BoxFit.cover,
                alignment: Alignment.topCenter,
                errorBuilder: (_, __, ___) => const SizedBox.shrink(),
              ),
            ),
          if (!_hasCustomSplash)
            const Center(
              child: Text(
                'NeuroMint',
                style: TextStyle(
                  fontSize: 30,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFFEBD096),
                  letterSpacing: 0.5,
                ),
              ),
            ),
          const Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: EdgeInsets.only(bottom: 36),
              child: SizedBox(
                width: 26,
                height: 26,
                child: CircularProgressIndicator(
                  strokeWidth: 2.6,
                  valueColor: AlwaysStoppedAnimation<Color>(Color(0xFFEBD096)),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
