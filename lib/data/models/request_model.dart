// ── Modelo de Categoría ───────────────────────────────────────────
class CategoryModel {
  final String id;       // int del backend, guardamos como String para flexibilidad
  final String nombre;
  final String? icono;
  final String departamento;
  final bool activo;
  final int orden;

  const CategoryModel({
    required this.id,
    required this.nombre,
    required this.departamento,
    this.icono,
    this.activo = true,
    this.orden = 0,
  });

  factory CategoryModel.fromJson(Map<String, dynamic> json) {
    return CategoryModel(
      id:           json['id'].toString(),
      nombre:       json['nombre']       as String,
      icono:        json['icono']        as String?,
      departamento: json['departamento'] as String,
      activo:       json['activo']       as bool?  ?? true,
      orden:        json['orden']        as int?   ?? 0,
    );
  }
}

// ── Modelo de Solicitud ───────────────────────────────────────────
class RequestModel {
  final String id;
  final String descripcion;
  final String estado;
  final String departamento;
  final String? comentarioAdmin;
  final String? prioridad;
  final DateTime createdAt;

  // Populados por el backend
  final String? categoriaNombre;
  final String? categoriaIcono;

  const RequestModel({
    required this.id,
    required this.descripcion,
    required this.estado,
    required this.departamento,
    required this.createdAt,
    this.comentarioAdmin,
    this.prioridad,
    this.categoriaNombre,
    this.categoriaIcono,
  });

  String get estadoLabel {
    const labels = {
      'pendiente':  'Pendiente',
      'en_proceso': 'En Proceso',
      'completado': 'Completado',
      'rechazado':  'Rechazado',
    };
    return labels[estado] ?? estado;
  }

  factory RequestModel.fromJson(Map<String, dynamic> json) {
    // categoria puede venir como objeto anidado o como campos planos
    final cat = json['categoria'] as Map<String, dynamic>?;

    return RequestModel(
      id:              json['id'].toString(),
      descripcion:     json['descripcion']      as String,
      estado:          json['estado']           as String,
      departamento:    json['departamento']      as String,
      comentarioAdmin: json['comentarioAdmin']   as String?,
      prioridad:       json['prioridad']         as String?,
      createdAt:       DateTime.parse(
          json['created_at'] as String? ?? json['createdAt'] as String),
      categoriaNombre: cat?['nombre']            as String?,
      categoriaIcono:  cat?['icono']             as String?,
    );
  }
}