/**
 * Utilidades para manejo de cédulas dominicanas.
 *
 * La DB de la Hermandad guarda: 00111709903  (11 dígitos sin guiones)
 * La app Flutter envía:         001-1170990-3 (con guiones)
 * Ambos formatos deben funcionar en todos lados.
 */

/** 001-1170990-3  →  00111709903 */
const strip = (cedula) => (cedula || '').replace(/-/g, '').trim();

/** 00111709903  →  001-1170990-3 */
const format = (cedula) => {
  const c = strip(cedula);
  if (c.length !== 11) return cedula; // devuelve original si no tiene 11 dígitos
  return `${c.slice(0, 3)}-${c.slice(3, 10)}-${c.slice(10)}`;
};

/** Valida que sea cédula dominicana válida (con o sin guiones) */
const isValid = (cedula) => {
  const c = strip(cedula);
  return /^\d{11}$/.test(c);
};

module.exports = { strip, format, isValid };