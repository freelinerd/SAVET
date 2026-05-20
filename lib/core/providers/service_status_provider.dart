import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../data/datasources/service_status_datasource.dart';
import '../../data/models/service_status_model.dart';

final serviceStatusProvider =
    FutureProvider.autoDispose<ServiceStatusSummary>((ref) async {
  return ServiceStatusDataSource().getMyServiceStatus();
});
