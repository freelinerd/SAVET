import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/service_status_provider.dart';
import '/data/models/service_status_model.dart';
import 'help_screen.dart';

class PaymentHistoryScreen extends ConsumerWidget {
  const PaymentHistoryScreen({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final status = ref.watch(serviceStatusProvider);

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Consulta de estados', style: AppStyles.screenTitle),
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            ref.invalidate(serviceStatusProvider);
            await ref.read(serviceStatusProvider.future);
          },
          color: AppColors.primaryNavy,
          child: status.when(
            loading: () => const _LoadingState(),
            error: (_, __) => _ErrorState(
              onRetry: () => ref.invalidate(serviceStatusProvider),
            ),
            data: (summary) => _ServicesContent(summary: summary),
          ),
        ),
      ),
    );
  }
}

class _ServicesContent extends StatelessWidget {
  final ServiceStatusSummary summary;

  const _ServicesContent({required this.summary});

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.fromLTRB(18, 18, 18, 32),
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Servicios inscritos',
                style: AppStyles.sectionTitle,
              ),
            ),
            const Icon(Icons.swipe_down_rounded,
                color: AppColors.grey600, size: 28),
          ],
        ),
        const SizedBox(height: 6),
        const Text(
          'Deslice hacia abajo para actualizar.',
          style: TextStyle(
            fontSize: 16,
            color: AppColors.grey600,
            height: 1.3,
          ),
        ),
        const SizedBox(height: 16),
        if (summary.periodoNomina != null) ...[
          _PayrollPeriod(period: summary.periodoNomina!),
          const SizedBox(height: 16),
        ],
        if (summary.servicios.isEmpty)
          const _EmptyServices()
        else
          ...summary.servicios.map((s) => _ServiceCard(service: s)),
        const SizedBox(height: 10),
        if (summary.aviso.isNotEmpty) _LegalNotice(text: summary.aviso),
        const SizedBox(height: 18),
        ElevatedButton.icon(
          onPressed: () => Navigator.push(
            context,
            MaterialPageRoute(builder: (_) => const HelpScreen()),
          ),
          icon: const Icon(Icons.support_agent_rounded, size: 30),
          label: const Text('Necesito ayuda'),
        ),
      ],
    );
  }
}

class _PayrollPeriod extends StatelessWidget {
  final String period;

  const _PayrollPeriod({required this.period});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 14),
      decoration: BoxDecoration(
        color: AppColors.navyLight,
        borderRadius: BorderRadius.circular(10),
        border:
            Border.all(color: AppColors.primaryNavy.withValues(alpha: 0.18)),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.calendar_month_rounded,
            color: AppColors.primaryNavy,
            size: 30,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              'Nomina consultada: $period',
              style: const TextStyle(
                color: AppColors.primaryNavy,
                fontSize: 17,
                fontWeight: FontWeight.bold,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ServiceCard extends StatelessWidget {
  final MemberServiceStatus service;

  const _ServiceCard({required this.service});

  @override
  Widget build(BuildContext context) {
    final colors = _colorsFor(service);
    final hasBalance =
        service.balanceLabel != null && service.balanceLabel!.isNotEmpty;
    final hasAmount =
        service.montoLabel != null && service.montoLabel!.isNotEmpty;

    return Card(
      margin: const EdgeInsets.only(bottom: 16),
      child: Padding(
        padding: const EdgeInsets.all(18),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  width: 54,
                  height: 54,
                  decoration: BoxDecoration(
                    color: colors.background,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(
                    _iconFor(service.tipo),
                    color: colors.foreground,
                    size: 31,
                  ),
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        service.nombre,
                        style: const TextStyle(
                          fontSize: 23,
                          fontWeight: FontWeight.bold,
                          color: AppColors.textDark,
                          height: 1.15,
                        ),
                      ),
                      const SizedBox(height: 8),
                      _StatusBadge(
                        label: service.estadoLabel,
                        background: colors.background,
                        foreground: colors.foreground,
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (service.resumen.isNotEmpty) ...[
              const SizedBox(height: 14),
              Text(
                service.resumen,
                style: const TextStyle(
                  fontSize: 17,
                  color: AppColors.grey600,
                  height: 1.35,
                ),
              ),
            ],
            if (hasBalance || hasAmount) ...[
              const SizedBox(height: 16),
              Wrap(
                spacing: 10,
                runSpacing: 10,
                children: [
                  if (hasBalance)
                    _MoneyBox(
                      title: service.balanceTitulo ?? 'Balance',
                      value: service.balanceLabel!,
                      strong: true,
                    ),
                  if (hasAmount)
                    _MoneyBox(
                      title: service.montoTitulo ?? 'Monto mensual',
                      value: service.montoLabel!,
                    ),
                ],
              ),
            ],
            if (service.detalles.isNotEmpty) ...[
              const SizedBox(height: 16),
              const Divider(height: 1),
              const SizedBox(height: 6),
              ...service.detalles.map((d) => _DetailRow(detail: d)),
            ],
            if (service.actualizadoEn != null) ...[
              const SizedBox(height: 8),
              Text(
                'Actualizado: ${_formatDate(service.actualizadoEn!)}',
                style: const TextStyle(
                  fontSize: 15,
                  color: AppColors.grey600,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StatusBadge extends StatelessWidget {
  final String label;
  final Color background;
  final Color foreground;

  const _StatusBadge({
    required this.label,
    required this.background,
    required this.foreground,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 8),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.check_circle_rounded, color: foreground, size: 21),
          const SizedBox(width: 7),
          Flexible(
            child: Text(
              label,
              style: TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.bold,
                color: foreground,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _MoneyBox extends StatelessWidget {
  final String title;
  final String value;
  final bool strong;

  const _MoneyBox({
    required this.title,
    required this.value,
    this.strong = false,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minWidth: 145),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
      decoration: BoxDecoration(
        color: strong ? AppColors.navyLight : AppColors.grey50,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: strong
              ? AppColors.primaryNavy.withValues(alpha: 0.18)
              : AppColors.grey100,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              fontSize: 14,
              color: AppColors.grey600,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            value,
            style: TextStyle(
              fontSize: strong ? 22 : 20,
              color: strong ? AppColors.primaryNavy : AppColors.textDark,
              fontWeight: FontWeight.bold,
              height: 1.1,
            ),
          ),
        ],
      ),
    );
  }
}

class _DetailRow extends StatelessWidget {
  final ServiceDetail detail;

  const _DetailRow({required this.detail});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Text(
              detail.label,
              style: AppStyles.labelSmall.copyWith(fontSize: 15),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              detail.value,
              textAlign: TextAlign.right,
              style: const TextStyle(
                fontSize: 17,
                fontWeight: FontWeight.w700,
                color: AppColors.textDark,
                height: 1.25,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _LegalNotice extends StatelessWidget {
  final String text;

  const _LegalNotice({required this.text});

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      textAlign: TextAlign.center,
      style: const TextStyle(
        fontSize: 14,
        color: AppColors.grey600,
        height: 1.35,
      ),
    );
  }
}

class _EmptyServices extends StatelessWidget {
  const _EmptyServices();

  @override
  Widget build(BuildContext context) {
    return const Card(
      child: Padding(
        padding: EdgeInsets.all(22),
        child: Column(
          children: [
            Icon(Icons.folder_off_rounded, size: 54, color: AppColors.grey400),
            SizedBox(height: 12),
            Text(
              'No hay servicios para mostrar',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 21,
                fontWeight: FontWeight.bold,
                color: AppColors.textDark,
              ),
            ),
            SizedBox(height: 8),
            Text(
              'Si entiende que falta un servicio, toque "Necesito ayuda".',
              textAlign: TextAlign.center,
              style: TextStyle(
                fontSize: 17,
                color: AppColors.grey600,
                height: 1.35,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _LoadingState extends StatelessWidget {
  const _LoadingState();

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(24),
      children: const [
        SizedBox(height: 120),
        Center(
          child: CircularProgressIndicator(color: AppColors.primaryNavy),
        ),
        SizedBox(height: 24),
        Text(
          'Consultando sus servicios...',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 20,
            color: AppColors.textDark,
            fontWeight: FontWeight.w700,
          ),
        ),
      ],
    );
  }
}

class _ErrorState extends StatelessWidget {
  final VoidCallback onRetry;

  const _ErrorState({required this.onRetry});

  @override
  Widget build(BuildContext context) {
    return ListView(
      physics: const AlwaysScrollableScrollPhysics(),
      padding: const EdgeInsets.all(24),
      children: [
        const SizedBox(height: 80),
        const Icon(Icons.wifi_off_rounded,
            size: 70, color: AppColors.accentRed),
        const SizedBox(height: 18),
        const Text(
          'No pudimos consultar sus servicios',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 24,
            fontWeight: FontWeight.bold,
            color: AppColors.textDark,
          ),
        ),
        const SizedBox(height: 10),
        const Text(
          'Revise su conexion e intente de nuevo. Si el problema continua, contacte a la Hermandad.',
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 18,
            height: 1.35,
            color: AppColors.grey600,
          ),
        ),
        const SizedBox(height: 24),
        ElevatedButton.icon(
          onPressed: onRetry,
          icon: const Icon(Icons.refresh_rounded, size: 30),
          label: const Text('Intentar de nuevo'),
        ),
      ],
    );
  }
}

class _ServiceColors {
  final Color background;
  final Color foreground;

  const _ServiceColors(this.background, this.foreground);
}

_ServiceColors _colorsFor(MemberServiceStatus service) {
  if (service.prioridad == 'alta') {
    return const _ServiceColors(AppColors.redLight, AppColors.accentRed);
  }
  if (service.prioridad == 'media') {
    return const _ServiceColors(AppColors.warningLight, AppColors.warning);
  }
  return const _ServiceColors(AppColors.successLight, AppColors.success);
}

IconData _iconFor(String tipo) {
  final t = tipo.toLowerCase();
  if (t.contains('coop')) return Icons.account_balance_rounded;
  if (t.contains('pension')) return Icons.payments_rounded;
  if (t.contains('nomina')) return Icons.receipt_long_rounded;
  if (t.contains('prestamo')) return Icons.request_quote_rounded;
  if (t.contains('funer')) return Icons.volunteer_activism_rounded;
  if (t.contains('seguro')) return Icons.health_and_safety_rounded;
  return Icons.verified_rounded;
}

String _formatDate(DateTime date) {
  final d = date.day.toString().padLeft(2, '0');
  final m = date.month.toString().padLeft(2, '0');
  return '$d/$m/${date.year}';
}
