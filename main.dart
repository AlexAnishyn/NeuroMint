import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';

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
/// over loopback (127.0.0.1 + ::1) so ES modules, localStorage, images, and
/// Chrome `http://localhost:<port>` Google Drive handoff work reliably.
class _LocalWebServer {
  HttpServer? _server;
  HttpServer? _serverV6;
  int port = 48921;

  Future<void> _handleRequest(HttpRequest request) async {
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
  }

  Future<String> start() async {
    try {
      _server = await HttpServer.bind(
        InternetAddress.loopbackIPv4,
        port,
        shared: true,
      );
    } catch (_) {
      _server = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
      port = _server!.port;
    }
    _server!.listen(_handleRequest);

    // Also bind IPv6 loopback on the exact same port so Android Chrome resolving
    // `http://localhost:<port>` over ::1 connects with zero delay or fallback error.
    try {
      _serverV6 = await HttpServer.bind(
        InternetAddress.loopbackIPv6,
        port,
        shared: true,
      );
      _serverV6!.listen(_handleRequest);
    } catch (_) {
      _serverV6 = null;
    }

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
    if (lower.endsWith('.json') || lower.endsWith('.webmanifest')) {
      return ContentType.json;
    }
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
    await _serverV6?.close(force: true);
    _server = null;
    _serverV6 = null;
  }
}

class NeuroMintWebViewScreen extends StatefulWidget {
  const NeuroMintWebViewScreen({super.key});

  @override
  State<NeuroMintWebViewScreen> createState() => _NeuroMintWebViewScreenState();
}

class _NeuroMintWebViewScreenState extends State<NeuroMintWebViewScreen>
    with WidgetsBindingObserver {
  static const MethodChannel _sheetsChannel = MethodChannel('com.neuromint/sheets');
  static const MethodChannel _autoBackupChannel = MethodChannel('com.neuromint/autobackup');
  static const MethodChannel _monobankBgChannel = MethodChannel('com.neuromint/monobank_bg');
  static const MethodChannel _speechChannel = MethodChannel('com.neuromint/speech');
  final _LocalWebServer _localServer = _LocalWebServer();
  final LocalAuthentication _localAuth = LocalAuthentication();
  WebViewController? _controller;
  bool _isLoading = true;
  bool _hideSplashMounted = false;
  bool _hasCustomSplash = false;
  double _loadProgress = 0.14;
  Timer? _readyFallbackTimer;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _monobankBgChannel
        .invokeMethod<bool>('setAppForeground', <String, dynamic>{'inForeground': true})
        .catchError((_) => false);
    _initApp();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _monobankBgChannel
          .invokeMethod<bool>('setAppForeground', <String, dynamic>{'inForeground': true})
          .catchError((_) => false);
      final controller = _controller;
      if (controller != null) {
        controller.runJavaScript(
          'window.__nmOnAppResume && window.__nmOnAppResume();',
        ).catchError((_) {});
      }
    } else if (state == AppLifecycleState.paused ||
        state == AppLifecycleState.detached ||
        state == AppLifecycleState.hidden) {
      _monobankBgChannel
          .invokeMethod<bool>('setAppForeground', <String, dynamic>{'inForeground': false})
          .catchError((_) => false);
    }
  }

  void _dismissNativeSplash() {
    _readyFallbackTimer?.cancel();
    if (!mounted || !_isLoading) return;
    setState(() {
      _loadProgress = 1.0;
      _isLoading = false;
    });
    Future<void>.delayed(const Duration(milliseconds: 280), () {
      if (mounted) {
        setState(() => _hideSplashMounted = true);
      }
    });
  }

  Future<void> _handleNativeBiometric(String rawMessage) async {
    final controller = _controller;
    if (controller == null) return;
    String reqId = '';
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      reqId = (decoded['id'] as String?) ?? '';
      final String action = (decoded['action'] as String?) ?? 'authenticate';
      final String reason = (decoded['reason'] as String?)?.trim().isNotEmpty == true
          ? (decoded['reason'] as String).trim()
          : 'Подтвердите вход отпечатком пальца';

      if (action == 'check') {
        final bool canCheck = await _localAuth.canCheckBiometrics;
        final bool isSupported = await _localAuth.isDeviceSupported();
        final String payload = jsonEncode(<String, dynamic>{
          'ok': true,
          'available': canCheck || isSupported,
        });
        await controller.runJavaScript(
          'window.__nmBioResolve && window.__nmBioResolve(${jsonEncode(reqId)}, $payload);',
        );
        return;
      }

      final bool canCheck = await _localAuth.canCheckBiometrics;
      final bool isSupported = await _localAuth.isDeviceSupported();
      if (!canCheck && !isSupported) {
        final String payload = jsonEncode(<String, dynamic>{
          'ok': false,
          'reason': 'unsupported',
        });
        await controller.runJavaScript(
          'window.__nmBioResolve && window.__nmBioResolve(${jsonEncode(reqId)}, $payload);',
        );
        return;
      }

      final bool authenticated = await _localAuth.authenticate(
        localizedReason: reason,
        options: const AuthenticationOptions(
          biometricOnly: false,
          stickyAuth: true,
          useErrorDialogs: true,
        ),
      );

      final String payload = jsonEncode(<String, dynamic>{
        'ok': authenticated,
        'reason': authenticated ? 'ok' : 'cancelled',
      });
      await controller.runJavaScript(
        'window.__nmBioResolve && window.__nmBioResolve(${jsonEncode(reqId)}, $payload);',
      );
    } on PlatformException catch (err) {
      final String code = err.code.toLowerCase();
      final String reason = (code.contains('notavailable') ||
              code.contains('notenrolled') ||
              code.contains('passcodenotset'))
          ? 'unsupported'
          : (code.contains('cancel') ? 'cancelled' : 'error');
      final String payload = jsonEncode(<String, dynamic>{
        'ok': false,
        'reason': reason,
      });
      await controller.runJavaScript(
        'window.__nmBioResolve && window.__nmBioResolve(${jsonEncode(reqId)}, $payload);',
      );
    } catch (_) {
      final String payload = jsonEncode(<String, dynamic>{
        'ok': false,
        'reason': 'error',
      });
      await controller.runJavaScript(
        'window.__nmBioResolve && window.__nmBioResolve(${jsonEncode(reqId)}, $payload);',
      );
    }
  }

  Future<void> _handleNativeJsonExport(String rawMessage) async {
    final controller = _controller;
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      final String rawName =
          ((decoded['fileName'] ?? decoded['filename']) as String?)?.trim() ?? '';
      final String fileName =
          rawName.isNotEmpty ? rawName : 'neuromint-backup.json';
      final bool isBase64 = decoded['isBase64'] == true;
      final String content = (decoded['content'] as String?) ?? (isBase64 ? '' : '{}');
      final Uint8List bytes = isBase64
          ? base64Decode(content)
          : Uint8List.fromList(utf8.encode(content));

      final Uri? savedUri = await FilePicker.saveFile(
        dialogTitle: fileName.endsWith('.xlsx')
            ? 'Save Excel Template'
            : fileName.endsWith('.png')
                ? 'Save Artwork Image'
                : 'Save NeuroMint File',
        fileName: fileName,
        bytes: bytes,
      );

      final bool saved = savedUri != null;
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmExportDone && window.__nmExportDone(${saved ? 'true' : 'false'});',
        );
      }
    } catch (_) {
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmExportDone && window.__nmExportDone(false);',
        );
      }
    }
  }

  Future<void> _handleNativeShareFile(String rawMessage) async {
    final controller = _controller;
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      final String rawName =
          ((decoded['fileName'] ?? decoded['filename']) as String?)?.trim() ?? '';
      final String safeName = rawName.isNotEmpty
          ? rawName.replaceAll(RegExp(r'[^A-Za-z0-9._\-\u0400-\u04FF]'), '_')
          : 'NeuroMint_Template.xlsx';
      final String mimeType = (decoded['mimeType'] as String?)?.trim().isNotEmpty == true
          ? (decoded['mimeType'] as String).trim()
          : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      final String subject = (decoded['subject'] as String?)?.trim().isNotEmpty == true
          ? (decoded['subject'] as String).trim()
          : safeName;
      final String content = (decoded['content'] as String?) ?? '';
      final Uint8List bytes = base64Decode(content);

      final bool? shared = await _sheetsChannel.invokeMethod<bool>(
        'shareFile',
        <String, dynamic>{
          'fileName': safeName,
          'mimeType': mimeType,
          'subject': subject,
          'bytes': bytes,
        },
      );

      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmShareDone && window.__nmShareDone(${shared == true ? 'true' : 'false'});',
        );
      }
    } catch (_) {
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmShareDone && window.__nmShareDone(false);',
        );
      }
    }
  }

  Future<void> _handleNativeAutoBackup(String rawMessage) async {
    final controller = _controller;
    String reqId = '';
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      reqId = (decoded['reqId'] as String?) ?? '';
      final String action = (decoded['action'] as String?) ?? 'read';
      final String fileName =
          (decoded['fileName'] as String?)?.trim().isNotEmpty == true
              ? (decoded['fileName'] as String).trim()
              : 'neuromint-auto-backup.json';
      final bool requestPermission = decoded['requestPermission'] == true;

      if (action == 'openFolder') {
        final Map<dynamic, dynamic>? res =
            await _autoBackupChannel.invokeMethod<Map<dynamic, dynamic>>(
          'openBackupFolder',
          <String, dynamic>{
            'fileName': fileName,
            'requestPermission': requestPermission,
          },
        );
        final String payload = jsonEncode(<String, dynamic>{
          'ok': res?['ok'] == true,
          'path': (res?['path'] as String?) ?? 'Neuromint/$fileName',
        });
        if (controller != null) {
          await controller.runJavaScript(
            'window.__nmAutoBackupResolve && window.__nmAutoBackupResolve(${jsonEncode(reqId)}, $payload);',
          );
        }
        return;
      }

      if (action == 'save') {
        final String content = (decoded['content'] as String?) ?? '{}';
        final Map<dynamic, dynamic>? res =
            await _autoBackupChannel.invokeMethod<Map<dynamic, dynamic>>(
          'saveBackup',
          <String, dynamic>{
            'fileName': fileName,
            'content': content,
            'requestPermission': requestPermission,
          },
        );
        final String payload = jsonEncode(<String, dynamic>{
          'ok': res?['ok'] == true,
          'path': (res?['path'] as String?) ?? 'Neuromint/$fileName',
        });
        if (controller != null) {
          await controller.runJavaScript(
            'window.__nmAutoBackupResolve && window.__nmAutoBackupResolve(${jsonEncode(reqId)}, $payload);',
          );
        }
        return;
      }

      final Map<dynamic, dynamic>? res =
          await _autoBackupChannel.invokeMethod<Map<dynamic, dynamic>>(
        'readBackup',
        <String, dynamic>{
          'fileName': fileName,
        },
      );
      final String payload = jsonEncode(<String, dynamic>{
        'ok': res?['ok'] == true,
        'content': res?['content'] as String?,
        'path': (res?['path'] as String?) ?? 'Neuromint/$fileName',
      });
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmAutoBackupResolve && window.__nmAutoBackupResolve(${jsonEncode(reqId)}, $payload);',
        );
      }
    } catch (_) {
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmAutoBackupResolve && window.__nmAutoBackupResolve(${jsonEncode(reqId)}, {"ok":false});',
        );
      }
    }
  }

  Future<void> _handleNativeMonobankBg(String rawMessage) async {
    String reqId = '';
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      final String action = (decoded['action'] as String?) ?? '';
      reqId = (decoded['reqId'] as String?) ?? '';
      if (action == 'configure') {
        final Map<String, int> currencies = <String, int>{};
        if (decoded['accountCurrencies'] is Map) {
          (decoded['accountCurrencies'] as Map).forEach((dynamic k, dynamic v) {
            if (k != null && v is num) {
              currencies[k.toString()] = v.toInt();
            }
          });
        }
        final Map<String, String> labels = <String, String>{};
        if (decoded['accountLabels'] is Map) {
          (decoded['accountLabels'] as Map).forEach((dynamic k, dynamic v) {
            if (k != null && v != null) {
              labels[k.toString()] = v.toString();
            }
          });
        }
        await _monobankBgChannel.invokeMethod<bool>(
          'configure',
          <String, dynamic>{
            'enabled': decoded['enabled'] == true,
            'notificationsEnabled': decoded['notificationsEnabled'] != false,
            'token': (decoded['token'] as String?) ?? '',
            'accountIds': (decoded['accountIds'] as List<dynamic>?)
                    ?.map((dynamic e) => e.toString())
                    .toList() ??
                <String>[],
            'accountCurrencies': currencies,
            'accountLabels': labels,
            'knownIds': (decoded['knownIds'] as List<dynamic>?)
                    ?.map((dynamic e) => e.toString())
                    .toList() ??
                <String>[],
            'liveSinceSec': (decoded['liveSinceSec'] as num?)?.toInt() ?? 0,
            'lastApiCallAt': (decoded['lastApiCallAt'] as num?)?.toInt() ?? 0,
            'lang': (decoded['lang'] as String?) ?? 'ru',
          },
        );
      } else if (action == 'drainPending') {
        final String? rawJson =
            await _monobankBgChannel.invokeMethod<String>('drainPending');
        final String safeJson =
            (rawJson != null && rawJson.trim().startsWith('{'))
                ? rawJson
                : '{"items":[]}';
        final activeController = _controller;
        if (activeController != null && reqId.isNotEmpty) {
          await activeController.runJavaScript(
            'window.__nmMonoPendingResolve && window.__nmMonoPendingResolve(${jsonEncode(reqId)}, ${jsonEncode(safeJson)});',
          );
        }
      } else if (action == 'ackPending') {
        final List<String> ids = (decoded['ids'] as List<dynamic>?)
                ?.map((dynamic e) => e.toString())
                .where((String s) => s.trim().isNotEmpty)
                .toList() ??
            <String>[];
        if (ids.isNotEmpty) {
          await _monobankBgChannel.invokeMethod<bool>(
            'ackPending',
            <String, dynamic>{'ids': ids},
          );
        }
      } else if (action == 'notify') {
        await _monobankBgChannel.invokeMethod<bool>(
          'notify',
          <String, dynamic>{
            'title': (decoded['title'] as String?) ?? 'NeuroMint',
            'body': (decoded['body'] as String?) ?? '',
            'subText': (decoded['subText'] as String?) ?? 'Monobank',
            'amountText': (decoded['amountText'] as String?) ?? '',
            'merchant': (decoded['merchant'] as String?) ?? '',
            'category': (decoded['category'] as String?) ?? '',
            'isIncome': decoded['isIncome'] == true,
            'count': (decoded['count'] as num?)?.toInt() ?? 1,
            'dedupeKey': (decoded['dedupeKey'] as String?) ?? '',
          },
        );
      } else if (action == 'requestPermission') {
        await _monobankBgChannel.invokeMethod<bool>('requestPermission');
      } else if (action == 'getBgStatus') {
        final Map<dynamic, dynamic>? raw =
            await _monobankBgChannel.invokeMethod<Map<dynamic, dynamic>>('getBgStatus');
        final String payload = jsonEncode(<String, dynamic>{
          'notificationsGranted': raw?['notificationsGranted'] != false,
          'batteryOptIgnored': raw?['batteryOptIgnored'] != false,
          'exactAlarmsAllowed': raw?['exactAlarmsAllowed'] != false,
          'enabled': raw?['enabled'] == true,
        });
        final activeController = _controller;
        if (activeController != null && reqId.isNotEmpty) {
          await activeController.runJavaScript(
            'window.__nmMonoBgStatusResolve && window.__nmMonoBgStatusResolve(${jsonEncode(reqId)}, $payload);',
          );
        }
      } else if (action == 'openBgSettings') {
        await _monobankBgChannel.invokeMethod<bool>('openBgSettings');
      }
    } catch (_) {
      final activeController = _controller;
      if (activeController != null && reqId.isNotEmpty) {
        try {
          await activeController.runJavaScript(
            'window.__nmMonoPendingResolve && window.__nmMonoPendingResolve(${jsonEncode(reqId)}, {"items":[]});',
          );
          await activeController.runJavaScript(
            'window.__nmMonoBgStatusResolve && window.__nmMonoBgStatusResolve(${jsonEncode(reqId)}, null);',
          );
        } catch (_) {}
      }
    }
  }

  Future<void> _handleNativeOpenInSheets(String rawMessage) async {
    final controller = _controller;
    String reqId = '';
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      reqId = (decoded['reqId'] as String?) ?? '';
      final String rawName =
          ((decoded['fileName'] ?? decoded['filename']) as String?)?.trim() ?? '';
      final String safeName = rawName.isNotEmpty
          ? rawName
          : 'NeuroMint_Template.xlsx';
      final String content = (decoded['content'] as String?) ?? '';
      final Uint8List bytes = base64Decode(content);

      final String? outcome = await _sheetsChannel.invokeMethod<String>(
        'openInGoogleSheets',
        <String, dynamic>{
          'fileName': safeName,
          'bytes': bytes,
        },
      );

      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmSheetsOpenDone && window.__nmSheetsOpenDone(${jsonEncode(reqId)}, ${jsonEncode(outcome ?? 'none')});',
        );
      }
    } catch (_) {
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmSheetsOpenDone && window.__nmSheetsOpenDone(${jsonEncode(reqId)}, "none");',
        );
      }
    }
  }

  Future<void> _handleNativeSpeech(String rawMessage) async {
    final controller = _controller;
    String reqId = '';
    try {
      final dynamic decoded = jsonDecode(rawMessage);
      if (decoded is! Map<String, dynamic>) return;
      final String action = (decoded['action'] as String?) ?? 'start';
      if (action == 'stop') {
        try {
          await _speechChannel.invokeMethod<bool>('stopSpeech');
        } catch (_) {}
        return;
      }

      reqId = (decoded['reqId'] as String?) ?? '';
      final String locale = (decoded['lang'] as String?)?.trim().isNotEmpty == true
          ? (decoded['lang'] as String).trim()
          : 'ru-RU';
      final String prompt = (decoded['prompt'] as String?)?.trim() ?? '';

      // MainActivity checks and requests RECORD_AUDIO in-place without leaving the activity,
      // and uses in-process SpeechRecognizer so the WebView never reloads or restarts.
      final Map<dynamic, dynamic>? res =
          await _speechChannel.invokeMethod<Map<dynamic, dynamic>>(
        'recognizeSpeech',
        <String, dynamic>{
          'lang': locale,
          'prompt': prompt,
        },
      );
      final String payload = jsonEncode(<String, dynamic>{
        'ok': res?['ok'] == true,
        'text': (res?['text'] as String?) ?? '',
        'error': (res?['error'] as String?) ?? '',
      });
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmSpeechResolve && window.__nmSpeechResolve(${jsonEncode(reqId)}, $payload);',
        );
      }
    } catch (_) {
      if (controller != null) {
        await controller.runJavaScript(
          'window.__nmSpeechResolve && window.__nmSpeechResolve(${jsonEncode(reqId)}, {"ok":false,"error":"unavailable"});',
        );
      }
    }
  }

  Future<void> _initApp() async {
    await _checkCustomSplash();
    final url = await _localServer.start();

    final controller = WebViewController(
      onPermissionRequest: (WebViewPermissionRequest request) async {
        PermissionStatus status = await Permission.microphone.status;
        if (!status.isGranted) {
          status = await Permission.microphone.request();
        }
        if (status.isGranted) {
          await request.grant();
        } else {
          await request.deny();
        }
      },
    )
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
      )
      ..setBackgroundColor(const Color(0xFF040D16))
      ..addJavaScriptChannel(
        'NeuroMintReady',
        onMessageReceived: (_) {
          // React has painted its first frame — fade out native splash with zero white flash
          Future<void>.delayed(const Duration(milliseconds: 90), _dismissNativeSplash);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintExport',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeJsonExport(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintBiometric',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeBiometric(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintShareFile',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeShareFile(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintOpenInSheets',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeOpenInSheets(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintAutoBackup',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeAutoBackup(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintMonobankBg',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeMonobankBg(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintSpeech',
        onMessageReceived: (JavaScriptMessage msg) {
          _handleNativeSpeech(msg.message);
        },
      )
      ..addJavaScriptChannel(
        'NeuroMintOpenUrl',
        onMessageReceived: (JavaScriptMessage msg) async {
          final String raw = msg.message.trim();
          final Uri? uri = Uri.tryParse(raw);
          if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http')) {
            try {
              final bool launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
              if (!launched) {
                await launchUrl(uri, mode: LaunchMode.platformDefault);
              }
            } catch (_) {
              try {
                await launchUrl(uri, mode: LaunchMode.platformDefault);
              } catch (_) {}
            }
          }
        },
      )
      ..setNavigationDelegate(
        NavigationDelegate(
          onNavigationRequest: (NavigationRequest request) {
            final Uri? uri = Uri.tryParse(request.url);
            if (uri != null && (uri.scheme == 'https' || uri.scheme == 'http')) {
              final String host = uri.host.toLowerCase();
              final bool isLocal = host == '127.0.0.1' || host == 'localhost';
              final bool isGoogleAuthFlow =
                  host == 'accounts.google.com' ||
                  host == 'accounts.youtube.com' ||
                  host == 'myaccount.google.com' ||
                  host == 'oauth2.googleapis.com' ||
                  host == 'apis.google.com' ||
                  host == 'gstatic.com' ||
                  host.endsWith('.gstatic.com') ||
                  host.endsWith('.firebaseapp.com') ||
                  host.endsWith('.web.app');
              if (!isLocal && !isGoogleAuthFlow) {
                launchUrl(uri, mode: LaunchMode.externalApplication).then((ok) {
                  if (!ok) {
                    launchUrl(uri, mode: LaunchMode.platformDefault);
                  }
                }).catchError((_) {
                  launchUrl(uri, mode: LaunchMode.platformDefault);
                });
                return NavigationDecision.prevent;
              }
            }
            return NavigationDecision.navigate;
          },
          onProgress: (int progress) {
            if (mounted && _isLoading) {
              setState(() {
                _loadProgress = (progress / 100.0).clamp(0.14, 0.94).toDouble();
              });
            }
          },
          onPageFinished: (_) {
            _controller?.runJavaScript('window.__nmNativeBiometric = true;');
            // Safety fallback in case React ready signal is delayed
            _readyFallbackTimer?.cancel();
            _readyFallbackTimer = Timer(const Duration(milliseconds: 1100), _dismissNativeSplash);
          },
        ),
      );

    // Enable native Android file chooser for <input type="file"> (JSON & Excel upload)
    if (controller.platform is AndroidWebViewController) {
      final AndroidWebViewController androidCtrl =
          controller.platform as AndroidWebViewController;
      await androidCtrl.setOnShowFileSelector((FileSelectorParams params) async {
        try {
          final PlatformFile? picked = await FilePicker.pickFile(
            type: FileType.any,
          );
          final String? path = picked?.path;
          if (path != null && path.isNotEmpty) {
            return <String>[Uri.file(path).toString()];
          }
        } catch (_) {
          // User canceled or permission unavailable
        }
        return <String>[];
      });
    }

    // Assign _controller BEFORE loadRequest so early JS bridge messages (e.g. drainPending)
    // on cold start never observe _controller == null and drop their replies.
    if (mounted) {
      setState(() {
        _controller = controller;
      });
    } else {
      _controller = controller;
    }

    await controller.loadRequest(Uri.parse(url));
  }

  Future<void> _checkCustomSplash() async {
    try {
      await rootBundle.load('assets/web/assets/splash-bg.jpg');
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
    WidgetsBinding.instance.removeObserver(this);
    _readyFallbackTimer?.cancel();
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
        if (controller != null) {
          try {
            final Object jsRes = await controller.runJavaScriptReturningResult(
              '(typeof window.__nmHandleBackPress === "function") ? window.__nmHandleBackPress() : false',
            );
            final String normalized =
                jsRes.toString().trim().replaceAll('"', '').toLowerCase();
            if (normalized == 'true') {
              return;
            }
          } catch (_) {
            // Fall through to WebView history / minimize
          }
          if (await controller.canGoBack()) {
            await controller.goBack();
            return;
          }
        }
        await SystemNavigator.pop();
      },
      child: Scaffold(
        backgroundColor: const Color(0xFF040D16),
        resizeToAvoidBottomInset: false,
        body: SafeArea(
          child: Stack(
            children: [
              if (_controller != null)
                WebViewWidget(controller: _controller!),
              if (!_hideSplashMounted)
                Positioned.fill(
                  child: IgnorePointer(
                    ignoring: !_isLoading,
                    child: AnimatedOpacity(
                      opacity: _isLoading ? 1.0 : 0.0,
                      duration: const Duration(milliseconds: 240),
                      curve: Curves.easeOut,
                      child: _buildNativeSplash(),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildNativeSplash() {
    final pct = (_loadProgress * 100).round();
    return Stack(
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
              'assets/web/assets/splash-bg.jpg',
              fit: BoxFit.cover,
              alignment: Alignment.topCenter,
              errorBuilder: (BuildContext _, Object _, StackTrace? _) => Image.asset(
                'assets/web/splash-bg.jpg',
                fit: BoxFit.cover,
                alignment: Alignment.topCenter,
                errorBuilder: (BuildContext _, Object _, StackTrace? _) => const SizedBox.shrink(),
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
          Align(
            alignment: Alignment.bottomCenter,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(36, 0, 36, 44),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'NEUROMINT',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          letterSpacing: 2.2,
                          color: Color(0xCCF3DEAA),
                        ),
                      ),
                      Text(
                        '$pct%',
                        style: const TextStyle(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF5EEAD4),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Container(
                    height: 8,
                    decoration: BoxDecoration(
                      color: const Color(0xB8040E1A),
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(
                        color: const Color(0x52D8AF63),
                        width: 1,
                      ),
                    ),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(999),
                      child: LayoutBuilder(
                        builder: (BuildContext context, BoxConstraints constraints) {
                          final double barWidth = constraints.maxWidth *
                              _loadProgress.clamp(0.05, 1.0).toDouble();
                          return Align(
                            alignment: Alignment.centerLeft,
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              width: barWidth,
                              height: 8,
                              decoration: const BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    Color(0xFF14B8A6),
                                    Color(0xFF5EEAD4),
                                    Color(0xFFEBD096),
                                    Color(0xFFFFF4D2),
                                  ],
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
    );
  }
}
