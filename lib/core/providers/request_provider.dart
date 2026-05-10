import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/datasources/request_datasource.dart';
import '../../data/models/request_model.dart';

// ── Categorías ────────────────────────────────────────────────────
final categoriesProvider = FutureProvider<List<CategoryModel>>((ref) async {
  return RequestDataSource().getCategories();
});

// ── Estado de solicitudes ─────────────────────────────────────────
class RequestsState {
  final List<RequestModel> requests;
  final bool isLoading;
  final String? error;

  const RequestsState({
    this.requests = const [],
    this.isLoading = false,
    this.error,
  });

  RequestsState copyWith({
    List<RequestModel>? requests,
    bool? isLoading,
    String? error,
  }) =>
      RequestsState(
        requests:  requests  ?? this.requests,
        isLoading: isLoading ?? this.isLoading,
        error:     error,
      );
}

class RequestsNotifier extends StateNotifier<RequestsState> {
  final _ds = RequestDataSource();

  RequestsNotifier() : super(const RequestsState()) {
    loadRequests();
  }

  Future<void> loadRequests() async {
    state = state.copyWith(isLoading: true, error: null);
    try {
      final list = await _ds.getRequests();
      state = state.copyWith(requests: list, isLoading: false);
    } catch (e) {
      state = state.copyWith(
        isLoading: false,
        error: 'No se pudieron cargar las solicitudes. '
               'Verifique su conexión.',
      );
    }
  }

  /// Crea una solicitud y recarga la lista automáticamente.
  /// categoryId es un String que representa un int (ej: "3")
  Future<bool> createRequest({
    required String categoryId,
    required String descripcion,
  }) async {
    try {
      await _ds.createRequest(
        categoryId:  categoryId,
        descripcion: descripcion,
      );
      await loadRequests(); // recarga para mostrar la nueva
      return true;
    } catch (e) {
      state = state.copyWith(error: e.toString());
      return false;
    }
  }
}

final requestsProvider =
    StateNotifierProvider<RequestsNotifier, RequestsState>(
  (_) => RequestsNotifier(),
);