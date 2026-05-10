import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/request_provider.dart';
import 'service_request_screen.dart';
import 'active_requests_screen.dart';

class ServicesHubScreen extends ConsumerWidget {
  const ServicesHubScreen({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    // Cuenta de solicitudes activas desde el backend
    final state = ref.watch(requestsProvider);
    final pendientes = state.requests
        .where((r) => r.estado == 'pendiente' || r.estado == 'en_proceso')
        .length;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Centro de Servicios', style: AppStyles.screenTitle),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(24),
          children: [
            // Banner informativo
            Container(
              padding: const EdgeInsets.all(18),
              margin: const EdgeInsets.only(bottom: 28),
              decoration: BoxDecoration(
                color: AppColors.navyLight,
                borderRadius: BorderRadius.circular(14),
                border:
                    Border.all(color: AppColors.primaryNavy.withOpacity(0.2)),
              ),
              child: Row(children: [
                Container(
                  padding: const EdgeInsets.all(10),
                  decoration: const BoxDecoration(
                      color: AppColors.primaryNavy, shape: BoxShape.circle),
                  child: const Icon(Icons.info_outline,
                      color: AppColors.accentGold, size: 22),
                ),
                const SizedBox(width: 14),
                const Expanded(
                  child: Text(
                    'Sus solicitudes son atendidas en orden. '
                    'Tiempo promedio de respuesta: 2 a 5 días laborables.',
                    style: TextStyle(
                        fontSize: 15,
                        color: AppColors.primaryNavy,
                        height: 1.4),
                  ),
                ),
              ]),
            ),

            const Text('¿Qué desea hacer?', style: AppStyles.sectionTitle),
            const SizedBox(height: 20),

            _HubCard(
              title: 'Nueva Solicitud',
              subtitle: 'Cree una petición médica, legal o administrativa.',
              icon: Icons.add_circle_rounded,
              iconColor: AppColors.success,
              badgeColor: AppColors.successLight,
              onTap: () => Navigator.push(context,
                  MaterialPageRoute(builder: (_) => const ServiceRequestScreen())),
            ),

            _HubCard(
              title: 'Mis Solicitudes',
              subtitle: pendientes > 0
                  ? 'Tiene $pendientes solicitud${pendientes > 1 ? 'es' : ''} activa${pendientes > 1 ? 's' : ''}.'
                  : 'Revise el estado de sus peticiones.',
              icon: Icons.assignment_rounded,
              iconColor: AppColors.warning,
              badgeColor: AppColors.warningLight,
              badge: pendientes > 0 ? '$pendientes' : null,
              onTap: () => Navigator.push(context,
                  MaterialPageRoute(builder: (_) => const ActiveRequestsScreen())),
            ),
          ],
        ),
      ),
    );
  }
}

class _HubCard extends StatelessWidget {
  final String title, subtitle;
  final IconData icon;
  final Color iconColor, badgeColor;
  final String? badge;
  final VoidCallback onTap;

  const _HubCard({
    required this.title,
    required this.subtitle,
    required this.icon,
    required this.iconColor,
    required this.badgeColor,
    required this.onTap,
    this.badge,
  });

  @override
  Widget build(BuildContext context) => Card(
        margin: const EdgeInsets.only(bottom: 20),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(16),
          child: Padding(
            padding: const EdgeInsets.all(22),
            child: Row(children: [
              Stack(children: [
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration:
                      BoxDecoration(color: badgeColor, shape: BoxShape.circle),
                  child: Icon(icon, size: 38, color: iconColor),
                ),
                if (badge != null)
                  Positioned(
                    top: 0,
                    right: 0,
                    child: Container(
                      padding: const EdgeInsets.all(5),
                      decoration: const BoxDecoration(
                          color: AppColors.accentRed, shape: BoxShape.circle),
                      child: Text(badge!,
                          style: const TextStyle(
                              color: Colors.white,
                              fontSize: 11,
                              fontWeight: FontWeight.bold)),
                    ),
                  ),
              ]),
              const SizedBox(width: 18),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                Text(title, style: AppStyles.cardTitle),
                const SizedBox(height: 5),
                Text(subtitle, style: AppStyles.cardSubtitle),
              ])),
              const Icon(Icons.arrow_forward_ios,
                  color: AppColors.grey400, size: 20),
            ]),
          ),
        ),
      );
}