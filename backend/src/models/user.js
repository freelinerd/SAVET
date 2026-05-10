const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // ── Identidad ─────────────────────────────────────────────────
  cedula: {
    type: String, required: true, unique: true, trim: true,
    match: [/^\d{3}-\d{7}-\d$/, 'Formato de cédula inválido (000-0000000-0)'],
  },
  pin: {
    type: String, required: true, minlength: 4, select: false,
  },
  nombre:    { type: String, required: true, trim: true },
  apellido:  { type: String, required: true, trim: true },
  telefono:  { type: String, trim: true },
  email:     { type: String, lowercase: true, trim: true },
  fotoUrl:   { type: String, default: null },

  // ── Datos militares / policiales ──────────────────────────────
  rango:             { type: String, trim: true },
  institucionOrigen: { type: String, trim: true }, // Ejército, Armada, Fuerza Aérea, PN
  institucionActual: { type: String, trim: true },
  noAfiliado:        { type: String, unique: true, sparse: true },
  condicion:         { type: String, enum: ['Pensionado', 'Viuda', 'Dependiente', 'Activo'], default: 'Pensionado' },
  vencimientoCarnet: { type: Date },

  // ── Sistema ───────────────────────────────────────────────────
  rol: {
    type: String,
    enum: ['member', 'admin', 'superadmin'],
    default: 'member',
  },
  activo:    { type: Boolean, default: true },
  lastLogin: { type: Date },

  // ── Info bancaria (solo últimos 4 dígitos + banco) ─────────────
  cuentaBanco:  { type: String },
  cuentaFinal4: { type: String, maxlength: 4 },

}, { timestamps: true });

// ── Hash del PIN antes de guardar ─────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('pin')) return next();
  this.pin = await bcrypt.hash(this.pin, 12);
  next();
});

// ── Comparar PIN ──────────────────────────────────────────────────
userSchema.methods.checkPin = async function (pin) {
  return bcrypt.compare(pin, this.pin);
};

// ── Nombre completo virtual ───────────────────────────────────────
userSchema.virtual('nombreCompleto').get(function () {
  return `${this.nombre} ${this.apellido}`;
});

module.exports = mongoose.model('User', userSchema);