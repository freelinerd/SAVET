class UserModel {
  final String id;        // String para consistencia — int del backend se convierte
  final String nombre;
  final String apellido;
  final String cedula;
  final String rol;
  final bool activo;

  // Datos del miembro desde la DB de la Hermandad
  final String? noAfiliado;
  final String? rango;
  final String? institucionOrigen;
  final String? institucionActual;
  final String? condicion;
  final String? telefono;
  final String? email;
  final String? direccion;

  // Datos de pensión
  final String? pensionNumero;
  final String? codigoPension;
  final String? cuentaTransferencia;

  // Banco
  final String? cuentaBanco;
  final String? cuentaFinal4;

  const UserModel({
    required this.id,
    required this.nombre,
    required this.apellido,
    required this.cedula,
    required this.rol,
    this.activo = true,
    this.noAfiliado,
    this.rango,
    this.institucionOrigen,
    this.institucionActual,
    this.condicion,
    this.telefono,
    this.email,
    this.direccion,
    this.pensionNumero,
    this.codigoPension,
    this.cuentaTransferencia,
    this.cuentaBanco,
    this.cuentaFinal4,
  });

  String get nombreCompleto => '$nombre $apellido'.trim();

  String get initials {
    final n = nombre.isNotEmpty ? nombre[0] : '';
    final a = apellido.isNotEmpty ? apellido[0] : '';
    return '$n$a'.toUpperCase();
  }

  factory UserModel.fromJson(Map<String, dynamic> json) {
    return UserModel(
      // Convierte cualquier tipo de id a String
      id:               json['id']?.toString() ?? '0',
      nombre:           json['nombre']            as String? ?? '',
      apellido:         json['apellido']           as String? ?? '',
      cedula:           json['cedula']             as String,
      rol:              json['rol']                as String? ?? 'member',
      activo:           json['activo']             as bool?   ?? true,
      noAfiliado:       json['noAfiliado']         as String?,
      rango:            json['rango']              as String?,
      institucionOrigen: json['institucionOrigen'] as String?,
      institucionActual: json['institucionActual'] as String?,
      condicion:        json['condicion']          as String?,
      telefono:         json['telefono']           as String?,
      email:            json['email']              as String?,
      direccion:        json['direccion']          as String?,
      pensionNumero:    json['pensionNumero']       as String?,
      codigoPension:    json['codigoPension']       as String?,
      cuentaTransferencia: json['cuentaTransferencia'] as String?,
      cuentaBanco:      json['cuentaBanco']         as String?,
      cuentaFinal4:     json['cuentaFinal4']        as String?,
    );
  }
}