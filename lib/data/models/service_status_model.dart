class ServiceStatusSummary {
  final ServiceStatusHolder titular;
  final DateTime? actualizadoEn;
  final String? periodoNomina;
  final List<MemberServiceStatus> servicios;
  final String aviso;

  const ServiceStatusSummary({
    required this.titular,
    required this.servicios,
    this.actualizadoEn,
    this.periodoNomina,
    this.aviso = '',
  });

  factory ServiceStatusSummary.fromJson(Map<String, dynamic> json) {
    final list = json['servicios'] as List<dynamic>? ?? const [];
    return ServiceStatusSummary(
      titular: ServiceStatusHolder.fromJson(
        json['titular'] as Map<String, dynamic>? ?? const {},
      ),
      actualizadoEn: DateTime.tryParse(json['actualizadoEn']?.toString() ?? ''),
      periodoNomina: json['periodoNomina'] as String?,
      servicios: list
          .map((e) => MemberServiceStatus.fromJson(e as Map<String, dynamic>))
          .toList(),
      aviso: json['aviso'] as String? ?? '',
    );
  }
}

class ServiceStatusHolder {
  final String cedula;
  final String nombre;
  final String apellido;
  final String? noAfiliado;

  const ServiceStatusHolder({
    required this.cedula,
    required this.nombre,
    required this.apellido,
    this.noAfiliado,
  });

  String get nombreCompleto => '$nombre $apellido'.trim();

  factory ServiceStatusHolder.fromJson(Map<String, dynamic> json) {
    return ServiceStatusHolder(
      cedula: json['cedula'] as String? ?? '',
      nombre: json['nombre'] as String? ?? 'Miembro',
      apellido: json['apellido'] as String? ?? '',
      noAfiliado: json['noAfiliado'] as String?,
    );
  }
}

class MemberServiceStatus {
  final String id;
  final String tipo;
  final String nombre;
  final String estado;
  final String estadoLabel;
  final String resumen;
  final String prioridad;
  final String? balanceTitulo;
  final String? balanceLabel;
  final String? montoTitulo;
  final String? montoLabel;
  final DateTime? actualizadoEn;
  final List<ServiceDetail> detalles;
  final String? mensajeAyuda;

  const MemberServiceStatus({
    required this.id,
    required this.tipo,
    required this.nombre,
    required this.estado,
    required this.estadoLabel,
    required this.resumen,
    required this.prioridad,
    this.balanceTitulo,
    this.balanceLabel,
    this.montoTitulo,
    this.montoLabel,
    required this.detalles,
    this.actualizadoEn,
    this.mensajeAyuda,
  });

  bool get necesitaAtencion => prioridad == 'alta' || prioridad == 'media';

  factory MemberServiceStatus.fromJson(Map<String, dynamic> json) {
    final detailList = json['detalles'] as List<dynamic>? ?? const [];
    return MemberServiceStatus(
      id: json['id']?.toString() ?? '',
      tipo: json['tipo'] as String? ?? '',
      nombre: json['nombre'] as String? ?? 'Servicio',
      estado: json['estado'] as String? ?? 'por_confirmar',
      estadoLabel: json['estadoLabel'] as String? ?? 'Por confirmar',
      resumen: json['resumen'] as String? ?? '',
      prioridad: json['prioridad'] as String? ?? 'normal',
      balanceTitulo: json['balanceTitulo'] as String?,
      balanceLabel: json['balanceLabel'] as String?,
      montoTitulo: json['montoTitulo'] as String?,
      montoLabel: json['montoLabel'] as String?,
      actualizadoEn: DateTime.tryParse(json['actualizadoEn']?.toString() ?? ''),
      detalles: detailList
          .map((e) => ServiceDetail.fromJson(e as Map<String, dynamic>))
          .toList(),
      mensajeAyuda: json['mensajeAyuda'] as String?,
    );
  }
}

class ServiceDetail {
  final String label;
  final String value;

  const ServiceDetail({
    required this.label,
    required this.value,
  });

  factory ServiceDetail.fromJson(Map<String, dynamic> json) {
    return ServiceDetail(
      label: json['label']?.toString() ?? '',
      value: json['value']?.toString() ?? '',
    );
  }
}
