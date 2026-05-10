import '../../core/services/api_client.dart';
import '../../core/constants/api_endpoints.dart';

class ChatMessage {
  final String role;    // 'user' | 'assistant'
  final String content;
  ChatMessage({required this.role, required this.content});
  Map<String, String> toJson() => {'role': role, 'content': content};
}

class ChatDataSource {
  final _api = ApiClient.instance;

  /// Envía el historial de conversación al backend y recibe la respuesta de la IA.
  Future<String> sendMessage(List<ChatMessage> messages) async {
    final data = await _api.post(ApiEndpoints.chat, {
      'messages': messages.map((m) => m.toJson()).toList(),
    });
    return data['reply'] as String;
  }
}