import '../../core/constants/api_endpoints.dart';
import '../../core/services/api_client.dart';
import '../models/service_status_model.dart';

class ServiceStatusDataSource {
  final _api = ApiClient.instance;

  Future<ServiceStatusSummary> getMyServiceStatus() async {
    final data = await _api.get(ApiEndpoints.serviceStatus);
    return ServiceStatusSummary.fromJson(data);
  }
}
