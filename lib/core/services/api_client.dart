import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import '../constants/api_endpoints.dart';
import '../services/token_storage.dart';

class ApiException implements Exception {
  final String message;
  final int? statusCode;
  final bool isNetworkError;

  const ApiException(this.message, {this.statusCode, this.isNetworkError = false});

  @override
  String toString() => message;

  String get userMessage {
    if (isNetworkError) return 'Sin conexión. Verifique su señal de internet.';
    switch (statusCode) {
      case 401: return 'Cédula o PIN incorrecto.';
      case 403: return 'No tiene permisos para esta acción.';
      case 404: return 'Información no encontrada.';
      case 429: return 'Demasiadas solicitudes. Espere un momento.';
      case 500:
      case 503: return 'El servidor no está disponible. Intente más tarde.';
      default:  return message;
    }
  }

  bool get isUnauthorized => statusCode == 401;
}

class ApiClient {
  ApiClient._();
  static final ApiClient instance = ApiClient._();

  final _client  = http.Client();
  final _storage = TokenStorage.instance;

  Future<Map<String, String>> _headers({bool auth = true}) async {
    final h = {
      'Content-Type': 'application/json',
      'Accept':        'application/json',
    };
    if (auth) {
      final token = await _storage.getToken();
      if (token != null) h['Authorization'] = 'Bearer $token';
    }
    return h;
  }

  Map<String, dynamic> _parse(http.Response res) {
    final body = jsonDecode(utf8.decode(res.bodyBytes)) as Map<String, dynamic>;
    if (res.statusCode >= 200 && res.statusCode < 300 && body['ok'] == true) {
      return body['data'] as Map<String, dynamic>? ?? {};
    }
    throw ApiException(
      body['message'] as String? ?? 'Error desconocido',
      statusCode: res.statusCode,
    );
  }

  // ── CORRECCIÓN: ahora captura TimeoutException también ────────────
  Future<T> _call<T>(Future<T> Function() fn) async {
    try {
      return await fn();
    } on ApiException {
      rethrow; // ya está formateada, la dejamos pasar
    } on TimeoutException {
      throw const ApiException(
        'El servidor tardó demasiado. Verifique su conexión.',
        isNetworkError: true,
      );
    } on SocketException {
      throw const ApiException(
        'No se pudo conectar al servidor.',
        isNetworkError: true,
      );
    } on HttpException {
      throw const ApiException('Error de red.');
    } on FormatException {
      throw const ApiException('Respuesta del servidor no válida.');
    } catch (e) {
      // Catch-all: ningún error debe dejar la app colgada
      throw ApiException('Error inesperado: ${e.toString()}');
    }
  }

  Future<Map<String, dynamic>> get(String path, {bool auth = true}) {
    return _call(() async {
      final res = await _client.get(
        Uri.parse('${ApiEndpoints.baseUrl}$path'),
        headers: await _headers(auth: auth),
      ).timeout(const Duration(seconds: 10));
      return _parse(res);
    });
  }

  Future<Map<String, dynamic>> post(String path, Map<String, dynamic> body,
      {bool auth = true}) {
    return _call(() async {
      final res = await _client.post(
        Uri.parse('${ApiEndpoints.baseUrl}$path'),
        headers: await _headers(auth: auth),
        body:    jsonEncode(body),
      ).timeout(const Duration(seconds: 10));
      return _parse(res);
    });
  }

  Future<Map<String, dynamic>> put(String path, Map<String, dynamic> body) {
    return _call(() async {
      final res = await _client.put(
        Uri.parse('${ApiEndpoints.baseUrl}$path'),
        headers: await _headers(),
        body:    jsonEncode(body),
      ).timeout(const Duration(seconds: 10));
      return _parse(res);
    });
  }
}