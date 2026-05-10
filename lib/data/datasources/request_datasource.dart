import '../../core/services/api_client.dart';
import '../../core/constants/api_endpoints.dart';
import '../models/request_model.dart';

class RequestDataSource {
  final _api = ApiClient.instance;

  Future<List<CategoryModel>> getCategories() async {
    final data = await _api.get(ApiEndpoints.categories);
    final list = data['categories'] as List<dynamic>;
    return list
        .map((e) => CategoryModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<List<RequestModel>> getRequests() async {
    final data = await _api.get(ApiEndpoints.requests);
    final list = data['requests'] as List<dynamic>;
    return list
        .map((e) => RequestModel.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  Future<RequestModel> createRequest({
    required String categoryId,
    required String descripcion,
  }) async {
    final data = await _api.post(ApiEndpoints.requests, {
      'categoriaId': int.parse(categoryId), // ← era 'categoryId', debe ser 'categoriaId'
      'descripcion': descripcion,
    });
    return RequestModel.fromJson(data['solicitud'] as Map<String, dynamic>);
  }
}
