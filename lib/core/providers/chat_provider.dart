import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/datasources/chat_datasource.dart';

// Reexportamos ChatMessage desde el datasource para usarlo en la UI
export '../../data/datasources/chat_datasource.dart' show ChatMessage;

class ChatState {
  final List<ChatMessage> messages;
  final bool isTyping;
  final String? error;

  const ChatState({
    this.messages = const [],
    this.isTyping = false,
    this.error,
  });

  ChatState copyWith({List<ChatMessage>? messages, bool? isTyping, String? error}) {
    return ChatState(
      messages:  messages  ?? this.messages,
      isTyping:  isTyping  ?? this.isTyping,
      error:     error,
    );
  }
}

class ChatNotifier extends StateNotifier<ChatState> {
  final _ds = ChatDataSource();

  ChatNotifier() : super(const ChatState()) {
    // Mensaje de bienvenida inicial (no se envía al backend)
    _addBotMessage(
      '¡Hola! Soy su Asistente Virtual de la Hermandad. '
      '¿En qué le puedo ayudar hoy? Puede escribir su pregunta '
      'o tocar una de las opciones debajo.',
    );
  }

  void _addBotMessage(String text) {
    state = state.copyWith(
      messages: [...state.messages, ChatMessage(role: 'assistant', content: text)],
    );
  }

  /// Envía un mensaje del usuario y obtiene respuesta de la IA.
  Future<void> sendMessage(String text) async {
    if (text.trim().isEmpty) return;

    // Agregar mensaje del usuario
    final userMsg = ChatMessage(role: 'user', content: text);
    state = state.copyWith(
      messages: [...state.messages, userMsg],
      isTyping: true,
      error: null,
    );

    try {
      // Enviamos solo los mensajes reales (excluye el saludo inicial del bot)
      final history = state.messages
          .where((m) => !(m.role == 'assistant' && state.messages.indexOf(m) == 0))
          .toList();

      final reply = await _ds.sendMessage(history);

      state = state.copyWith(
        messages: [...state.messages, ChatMessage(role: 'assistant', content: reply)],
        isTyping: false,
      );
    } catch (e) {
      _addBotMessage(
        'Lo sentimos, no pudimos conectarnos en este momento. '
        'Por favor llame al (809) 682-8266.',
      );
      state = state.copyWith(isTyping: false);
    }
  }
}

final chatProvider = StateNotifierProvider.autoDispose<ChatNotifier, ChatState>(
  (_) => ChatNotifier(),
  // autoDispose: limpia la conversación al salir de la pantalla del chat
);