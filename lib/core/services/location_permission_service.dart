import 'package:geolocator/geolocator.dart';

enum LocationRequestStatus {
  ready,
  servicesDisabled,
  denied,
  deniedForever,
  unavailable,
}

class LocationRequestResult {
  final LocationRequestStatus status;
  final Position? position;

  const LocationRequestResult({
    required this.status,
    this.position,
  });

  bool get hasPosition => position != null;
}

class LocationPermissionService {
  LocationPermissionService._();
  static final instance = LocationPermissionService._();

  Future<LocationRequestResult> getEmergencyPosition() async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return const LocationRequestResult(
          status: LocationRequestStatus.servicesDisabled,
        );
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission == LocationPermission.denied) {
        return const LocationRequestResult(
          status: LocationRequestStatus.denied,
        );
      }

      if (permission == LocationPermission.deniedForever) {
        return const LocationRequestResult(
          status: LocationRequestStatus.deniedForever,
        );
      }

      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 12),
      );

      return LocationRequestResult(
        status: LocationRequestStatus.ready,
        position: position,
      );
    } catch (_) {
      return const LocationRequestResult(
        status: LocationRequestStatus.unavailable,
      );
    }
  }

  Future<void> openLocationSettings() => Geolocator.openLocationSettings();

  Future<void> openAppSettings() => Geolocator.openAppSettings();
}
