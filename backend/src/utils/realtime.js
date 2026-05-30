const emitAreaUpdate = (req, room, event, payload = {}, notification = null, extraRooms = []) => {
  if (!req.io) return;

  const rooms = [...new Set([room, ...extraRooms].filter(Boolean))];
  const audience = rooms.reduce((target, targetRoom) => target.to(targetRoom), req.io);
  const data = {
    area: room,
    event,
    timestamp: new Date().toISOString(),
    ...payload,
  };

  audience.emit(event, data);
  audience.emit('area_actualizada', data);

  if (notification) {
    audience.emit('notificacion', {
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
