import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '/core/constants/app_colors.dart';
import '/core/constants/app_styles.dart';
import '/core/providers/request_provider.dart';
import '/data/models/request_model.dart';

class ServiceRequestScreen extends ConsumerStatefulWidget {
  const ServiceRequestScreen({Key? key}) : super(key: key);
  @override
  ConsumerState<ServiceRequestScreen> createState() =>
      _ServiceRequestScreenState();
}

class _ServiceRequestScreenState extends ConsumerState<ServiceRequestScreen> {
  String? _categoriaSeleccionadaId;
  String? _categoriaSeleccionadaNombre; // Guardamos el nombre para filtrar
  String? _servicioSeleccionado; // Nuevo estado para el servicio
  
  final _detallesController = TextEditingController();
  bool _isSubmitting = false;

  // ── DICCIONARIO DE SERVICIOS (Basado en tu distribución) ──
  final Map<String, List<String>> _serviciosPorCategoria = {
    'Salud y medicinas': [
      'Consultas médicas', 'Asistencia Psicológica', 'Servicios oftalmológicos',
      'Servicios de Odontología', 'Tratamiento especializado, úlceras diabéticas',
      'Tratamiento especializado, gastroenterología y cateterismo',
      'Farmacia Gratuita', 'Atención de emergencia', 'Operativos médicos periódicos',
      'Gestión de sangre y plaquetas', 'Gestión medicina de alto costo',
      'Gestión SENASA contigo', 'Transporte al médico'
    ],
    'Atención a discapacitados': [
      'Atención al discapacitado', 'Gestión prótesis ortopédicas', 'Gestión dispositivo de audición'
    ],
    'Asistencia Jurídica': [
      'Asistencia Jurídica'
    ],
    'Apoyo económico': [
      'Préstamos Solidarios', 'Gestión de empleos', 'Gestión de becas de estudios'
    ],
    'Bienestar y calidad de vida': [
      'Alimentación focalizada', 'Restaurante La Hermandad', 'Panadería y repostería La Hermandad',
      'Casa de acogida diurna', 'Programa de vivienda', 'Salones de evento Casa Club',
      'Plan funerario Honor Memorial', 'Servicio de ambulancia y carro fúnebre'
    ]
  };

  IconData _iconFromName(String? name) {
  switch (name) {
    case 'medical_services':  return Icons.medical_services; // Coincide con 'Salud y medicinas'
    case 'health_and_safety': return Icons.health_and_safety; // Coincide con 'Atención a discapacitados'
    case 'gavel':             return Icons.gavel;             // Coincide con 'Asistencia Jurídica'
    case 'account_balance':   return Icons.account_balance;   // Coincide con 'Apoyo económico'
    case 'mood':              return Icons.mood;              // Coincide con 'Bienestar y calidad de vida'
    default:                  return Icons.more_horiz;
  }
}

  Color _colorForIndex(int i) {
    const colors = [
      AppColors.accentRed, AppColors.warning, AppColors.success,
      AppColors.primaryNavy, AppColors.navyMid, AppColors.accentGold,
      AppColors.primaryNavy, AppColors.grey600,
    ];
    return colors[i % colors.length];
  }

  // ── NUEVO: Función para mostrar el modal de servicios ──
  void _mostrarSelectorServicios(List<String> servicios) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (context) => Container(
        height: MediaQuery.of(context).size.height * 0.65, // Ocupa 65% de la pantalla
        decoration: const BoxDecoration(
          color: AppColors.white,
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
        child: Column(
          children: [
            const SizedBox(height: 12),
            // Pequeña barra indicadora en la parte superior del modal
            Container(width: 50, height: 5, decoration: BoxDecoration(color: AppColors.grey200, borderRadius: BorderRadius.circular(10))),
            Padding(
              padding: const EdgeInsets.all(20),
              child: Text('Seleccione el servicio', style: AppStyles.sectionTitle.copyWith(fontSize: 20)),
            ),
            const Divider(height: 1),
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(vertical: 10),
                itemCount: servicios.length,
                itemBuilder: (context, index) {
                  final servicio = servicios[index];
                  return ListTile(
                    contentPadding: const EdgeInsets.symmetric(horizontal: 24, vertical: 4),
                    title: Text(servicio, style: const TextStyle(fontSize: 17, color: AppColors.textDark, fontWeight: FontWeight.w500)),
                    trailing: const Icon(Icons.chevron_right, color: AppColors.grey400),
                    onTap: () {
                      setState(() => _servicioSeleccionado = servicio);
                      Navigator.pop(context); // Cierra el modal al elegir
                    },
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _enviarSolicitud() async {
    if (_categoriaSeleccionadaId == null) {
      _snack('Por favor seleccione una categoría.', AppColors.accentRed);
      return;
    }
    if (_servicioSeleccionado == null) {
      _snack('Por favor seleccione el servicio específico.', AppColors.accentRed);
      return;
    }
    if (_detallesController.text.trim().length < 10) {
      _snack('Describa su necesidad con más detalle (mínimo 10 caracteres).', AppColors.accentRed);
      return;
    }

    setState(() => _isSubmitting = true);

    // Formateamos la descripción como un reporte estructurado
    final descripcionCompleta = "📌SERVICIO SOLICITADO:\n"
        "$_servicioSeleccionado\n\n"
        "📝DETALLES:\n"
        "${_detallesController.text.trim()}";

    final ok = await ref.read(requestsProvider.notifier).createRequest(
          categoryId:  _categoriaSeleccionadaId!,
          descripcion: descripcionCompleta,
        );

    setState(() => _isSubmitting = false);

    if (!mounted) return;

    if (ok) {
      _detallesController.clear();
      setState(() {
        _categoriaSeleccionadaId = null;
        _categoriaSeleccionadaNombre = null;
        _servicioSeleccionado = null;
      });

      // ... (El resto de tu diálogo de éxito se mantiene igual)
      showDialog(
        context: context,
        barrierDismissible: false,
        builder: (_) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          title: Column(children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: const BoxDecoration(color: AppColors.successLight, shape: BoxShape.circle),
              child: const Icon(Icons.check_circle, color: AppColors.success, size: 52),
            ),
            const SizedBox(height: 14),
            const Text('¡Solicitud Enviada!', textAlign: TextAlign.center,
                style: TextStyle(fontSize: 24, fontWeight: FontWeight.bold, color: AppColors.primaryNavy)),
          ]),
          content: const Text('Recibimos su solicitud. Nos comunicaremos con usted pronto.',
              textAlign: TextAlign.center, style: TextStyle(fontSize: 18, height: 1.4)),
          actionsAlignment: MainAxisAlignment.center,
          actions: [
            SizedBox(width: double.infinity, height: 55,
              child: ElevatedButton(
                onPressed: () { Navigator.of(context).pop(); Navigator.of(context).pop(); },
                child: const Text('Entendido', style: TextStyle(fontSize: 20)),
              ),
            ),
          ],
        ),
      );
    } else {
      final error = ref.read(requestsProvider).error;
      _snack(error ?? 'No se pudo enviar. Intente de nuevo.', AppColors.accentRed);
    }
  }

  void _snack(String msg, Color color) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(msg, style: const TextStyle(fontSize: 16)),
      backgroundColor: color, behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
    ));
  }

  @override
  void dispose() {
    _detallesController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final categoriesAsync = ref.watch(categoriesProvider);

    // Extraemos la lista de servicios basada en la categoría seleccionada
    // Si el nombre de la DB no coincide exacto, devuelve una lista vacía para evitar errores
    final List<String> listaServicios = _categoriaSeleccionadaNombre != null 
        ? _serviciosPorCategoria[_categoriaSeleccionadaNombre] ?? <String>[] 
        : <String>[];

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.primaryNavy,
        title: const Text('Nueva Solicitud', style: AppStyles.screenTitle),
      ),
      body: GestureDetector(
        onTap: () => FocusScope.of(context).unfocus(),
        child: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [

              // ── PASO 1: CATEGORÍA ──
              Row(children: [
                _buildStepCircle('1'),
                const SizedBox(width: 12),
                const Text('Elija la categoría de servicio:', style: AppStyles.sectionTitle),
              ]),
              const SizedBox(height: 16),

              categoriesAsync.when(
                loading: () => const SizedBox(height: 200, child: Center(child: CircularProgressIndicator(color: AppColors.primaryNavy))),
                error: (e, _) => const Text("Error al cargar categorías"),
                data: (categories) => GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 2, crossAxisSpacing: 14, mainAxisSpacing: 14, childAspectRatio: 1.1,
                  ),
                  itemCount: categories.length,
                  itemBuilder: (context, i) {
                    final cat = categories[i];
                    final isSelected = _categoriaSeleccionadaId == cat.id;
                    final color = _colorForIndex(i);

                    return InkWell(
                      onTap: () {
                        setState(() {
                          _categoriaSeleccionadaId = cat.id;
                          _categoriaSeleccionadaNombre = cat.nombre;
                          _servicioSeleccionado = null; // Resetea el servicio al cambiar de categoría
                        });
                      },
                      borderRadius: BorderRadius.circular(14),
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 150),
                        decoration: BoxDecoration(
                          color: isSelected ? AppColors.navyLight : AppColors.white,
                          border: Border.all(color: isSelected ? AppColors.primaryNavy : AppColors.grey200, width: isSelected ? 2.5 : 1),
                          borderRadius: BorderRadius.circular(14),
                          boxShadow: isSelected ? [] : [BoxShadow(color: Colors.black.withOpacity(0.05), blurRadius: 4)],
                        ),
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(color: isSelected ? AppColors.primaryNavy : color.withOpacity(0.1), shape: BoxShape.circle),
                              child: Icon(_iconFromName(cat.icono), size: 32, color: isSelected ? AppColors.accentGold : color),
                            ),
                            const SizedBox(height: 10),
                            Text(cat.nombre, textAlign: TextAlign.center,
                              style: TextStyle(fontSize: 15, fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                color: isSelected ? AppColors.primaryNavy : AppColors.textDark)),
                          ]),
                      ),
                    );
                  },
                ),
              ),

              // ── PASO 2: SERVICIO ESPECÍFICO (Solo aparece si se eligió categoría) ──
              if (_categoriaSeleccionadaId != null && listaServicios.isNotEmpty) ...[
                const SizedBox(height: 32),
                Row(children: [
                  _buildStepCircle('2'),
                  const SizedBox(width: 12),
                  const Text('Elija el servicio:', style: AppStyles.sectionTitle),
                ]),
                const SizedBox(height: 16),
                
                // Botón grande que abre el BottomSheet
                InkWell(
                  onTap: () => _mostrarSelectorServicios(listaServicios),
                  borderRadius: BorderRadius.circular(12),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 18),
                    decoration: BoxDecoration(
                      color: AppColors.white,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: _servicioSeleccionado != null ? AppColors.primaryNavy : AppColors.grey200, width: 2),
                    ),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            _servicioSeleccionado ?? 'Toque aquí para seleccionar...',
                            style: TextStyle(
                              fontSize: 17,
                              color: _servicioSeleccionado != null ? AppColors.textDark : AppColors.grey400,
                              fontWeight: _servicioSeleccionado != null ? FontWeight.bold : FontWeight.normal
                            ),
                          ),
                        ),
                        const Icon(Icons.arrow_drop_down_circle, color: AppColors.primaryNavy, size: 28),
                      ],
                    ),
                  ),
                ),
              ],

              // ── PASO 3: DETALLES (Solo aparece si se eligió un servicio) ──
              if (_servicioSeleccionado != null) ...[
                const SizedBox(height: 32),
                Row(children: [
                  _buildStepCircle('3'),
                  const SizedBox(width: 12),
                  const Text('Describa su necesidad:', style: AppStyles.sectionTitle),
                ]),
                const SizedBox(height: 16),

                TextField(
                  controller: _detallesController,
                  maxLines: 5,
                  style: const TextStyle(fontSize: 18),
                  decoration: AppStyles.inputDecoration('Escriba aquí los detalles extra', hint: 'Ej: Es para mi esposa, ella necesita...')
                          .copyWith(alignLabelWithHint: true),
                ),

                const SizedBox(height: 36),

                SizedBox(
                  height: 62,
                  child: ElevatedButton(
                    onPressed: _isSubmitting ? null : _enviarSolicitud,
                    style: ElevatedButton.styleFrom(backgroundColor: AppColors.success, disabledBackgroundColor: AppColors.grey200),
                    child: _isSubmitting
                        ? const CircularProgressIndicator(color: AppColors.white)
                        : const Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Icon(Icons.send_rounded, size: 24),
                              SizedBox(width: 10),
                              Text('Enviar Solicitud', style: AppStyles.buttonText),
                            ]),
                  ),
                ),
              ],
              
              const SizedBox(height: 20),
            ]),
          ),
        ),
      ),
    );
  }

  // Pequeño widget auxiliar para dibujar los círculos con los números (1, 2, 3)
  Widget _buildStepCircle(String number) {
    return Container(
      width: 30, height: 30,
      decoration: const BoxDecoration(color: AppColors.primaryNavy, shape: BoxShape.circle),
      child: Center(child: Text(number, style: const TextStyle(color: AppColors.white, fontWeight: FontWeight.bold))),
    );
  }
}