import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/request_provider.dart';
import '/data/models/request_model.dart';

class ActiveRequestsScreen extends ConsumerWidget {
  const ActiveRequestsScreen({Key? key}) : super(key: key);

  Map<String, dynamic> _estadoConfig(String estado) {
    switch (estado) {
      case 'pendiente':  return {'label': 'Pendiente',  'color': AppColors.warning,     'bg': AppColors.warningLight};
      case 'en_proceso': return {'label': 'En Proceso', 'color': AppColors.primaryNavy,  'bg': AppColors.navyLight};
      case 'completado': return {'label': 'Completado', 'color': AppColors.success,      'bg': AppColors.successLight};
      case 'rechazado':  return {'label': 'Rechazado',  'color': AppColors.accentRed,    'bg': AppColors.redLight};
      default:           return {'label': estado,       'color': AppColors.grey600,      'bg': AppColors.grey100};
    }
  }

  void _mostrarDetalle(BuildContext context, RequestModel s) {
    final cfg = _estadoConfig(s.estado);
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(22))),
      builder: (_) => Padding(
        padding: const EdgeInsets.fromLTRB(24, 20, 24, 32),
        child: Column(mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
          Center(
            child: Container(
                width: 40, height: 4,
                decoration: BoxDecoration(
                    color: AppColors.grey200,
                    borderRadius: BorderRadius.circular(2))),
          ),
          const SizedBox(height: 20),

          Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
            Text(s.categoriaNombre ?? s.departamento,
                style: const TextStyle(
                    fontSize: 22,
                    fontWeight: FontWeight.bold,
                    color: AppColors.primaryNavy)),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
              decoration: BoxDecoration(
                color: cfg['bg'] as Color,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: cfg['color'] as Color),
              ),
              child: Text(cfg['label'],
                  style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.bold,
                      color: cfg['color'] as Color)),
            ),
          ]),
          const SizedBox(height: 16),

          // Descripción
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
                color: AppColors.grey50,
                borderRadius: BorderRadius.circular(12)),
            child: Text(s.descripcion,
                style: const TextStyle(
                    fontSize: 17, color: AppColors.textDark, height: 1.4)),
          ),

          // Comentario del admin
          if (s.comentarioAdmin != null &&
              s.comentarioAdmin!.isNotEmpty) ...[
            const SizedBox(height: 14),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AppColors.navyLight,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                    color: AppColors.primaryNavy.withOpacity(0.2)),
              ),
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                const Row(children: [
                  Icon(Icons.comment_outlined,
                      color: AppColors.primaryNavy, size: 18),
                  SizedBox(width: 8),
                  Text('Comentario de la oficina',
                      style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.bold,
                          color: AppColors.primaryNavy)),
                ]),
                const SizedBox(height: 8),
                Text(s.comentarioAdmin!,
                    style: const TextStyle(
                        fontSize: 16,
                        color: AppColors.textDark,
                        height: 1.4)),
              ]),
            ),
          ],

          const SizedBox(height: 14),
          Text(
              'ID: #${s.id.toString().padLeft(4, '0')}  •  '
              '${s.createdAt.day}/${s.createdAt.month}/${s.createdAt.year}',
              style: const TextStyle(fontSize: 13, color: AppColors.grey400)),
        ]),
      ),
    );
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(requestsProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Mis Solicitudes', style: AppStyles.screenTitle),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.white),
            tooltip: 'Actualizar',
            onPressed: () => ref.read(requestsProvider.notifier).loadRequests(),
          ),
        ],
      ),
      body: RefreshIndicator(
        color: AppColors.primaryNavy,
        onRefresh: () => ref.read(requestsProvider.notifier).loadRequests(),
        child: Builder(builder: (_) {
          // Cargando
          if (state.isLoading && state.requests.isEmpty) {
            return const Center(
                child: CircularProgressIndicator(color: AppColors.primaryNavy));
          }

          // Error
          if (state.error != null && state.requests.isEmpty) {
            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(mainAxisSize: MainAxisSize.min, children: [
                  const Icon(Icons.cloud_off, size: 60, color: AppColors.grey200),
                  const SizedBox(height: 16),
                  Text(state.error!,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                          fontSize: 17, color: AppColors.grey600)),
                  const SizedBox(height: 20),
                  ElevatedButton(
                    onPressed: () =>
                        ref.read(requestsProvider.notifier).loadRequests(),
                    child: const Text('Reintentar'),
                  ),
                ]),
              ),
            );
          }

          // Sin solicitudes
          if (state.requests.isEmpty) {
            return ListView(children: [
              const SizedBox(height: 80),
              Center(
                child: Column(children: [
                  const Icon(Icons.inbox_outlined,
                      size: 60, color: AppColors.grey200),
                  const SizedBox(height: 16),
                  const Text('No tiene solicitudes aún.',
                      style: TextStyle(fontSize: 18, color: AppColors.grey400)),
                  const SizedBox(height: 8),
                  const Text('Cree una en "Nueva Solicitud".',
                      style: TextStyle(fontSize: 15, color: AppColors.grey400)),
                ]),
              ),
            ]);
          }

          // Lista de solicitudes
          return ListView.builder(
            padding: const EdgeInsets.all(20),
            itemCount: state.requests.length,
            itemBuilder: (context, index) {
              final s = state.requests[index];
              final cfg = _estadoConfig(s.estado);

              return Card(
                margin: const EdgeInsets.only(bottom: 16),
                child: InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => _mostrarDetalle(context, s),
                  child: Padding(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                        Expanded(
                          child: Text(
                              s.categoriaNombre ?? s.departamento,
                              style: const TextStyle(
                                  fontSize: 19,
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.primaryNavy)),
                        ),
                        Text(
                            '${s.createdAt.day}/${s.createdAt.month}/${s.createdAt.year}',
                            style: const TextStyle(
                                fontSize: 13, color: AppColors.grey400)),
                      ]),
                      const SizedBox(height: 8),
                      Text(s.descripcion,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                              fontSize: 15, color: AppColors.grey800)),
                      const Divider(height: 24),
                      Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                        Text(
                            'ID: #${s.id.toString().padLeft(4, '0')}',
                            style: const TextStyle(
                                fontSize: 13, color: AppColors.grey400)),
                        Row(children: [
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 4),
                            decoration: BoxDecoration(
                              color: cfg['bg'] as Color,
                              borderRadius: BorderRadius.circular(20),
                              border: Border.all(
                                  color: (cfg['color'] as Color)
                                      .withOpacity(0.5)),
                            ),
                            child: Text(cfg['label'],
                                style: TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.bold,
                                    color: cfg['color'] as Color)),
                          ),
                          const SizedBox(width: 4),
                          const Icon(Icons.chevron_right,
                              color: AppColors.grey400, size: 20),
                        ]),
                      ]),
                    ]),
                  ),
                ),
              );
            },
          );
        }),
      ),
    );
  }
}