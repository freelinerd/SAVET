const ok         = (res, data = null, message = 'Éxito', status = 200) =>
  res.status(status).json({ ok: true, message, data });

const created    = (res, data, message = 'Creado exitosamente') =>
  ok(res, data, message, 201);

const fail       = (res, message = 'Error del servidor', status = 500, errors = null) => {
  const body = { ok: false, message };
  if (errors) body.errors = errors;
  return res.status(status).json(body);
};

const notFound   = (res, msg = 'Recurso no encontrado') => fail(res, msg, 404);
const unauthorized = (res, msg = 'No autorizado')       => fail(res, msg, 401);
const forbidden  = (res, msg = 'Sin permisos')          => fail(res, msg, 403);
const badRequest = (res, msg = 'Datos inválidos', errs = null) => fail(res, msg, 400, errs);

module.exports = { ok, created, fail, notFound, unauthorized, forbidden, badRequest };