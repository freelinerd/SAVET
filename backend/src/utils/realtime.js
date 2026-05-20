const emitAreaUpdate = (req, room, event, payload = {}, notification = null) => {
  if (!req.io) return;

  const data = {
    area: room,
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  };

  req.io.to(room).emit(event, data);
  req.io.to(room).emit('area_actualizada', data);

  if (notification) {
    req.io.to(room).emit('notificacion', {
      area: room,
      event,
      timestamp: data.timestamp,
      ...notification,
    });
  }
};

const emitToAdmin = (req, adminId, event, payload = {}) => {
  if (!req.io || !adminId) return;
  req.io.to(`admin:${adminId}`).emit(event, {
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  });
};

module.exports = { emitAreaUpdate, emitToAdmin };
