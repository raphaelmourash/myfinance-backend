const dashboardService = require('../services/dashboardService');

function resolveUserId(req) {
  const raw = req.headers['x-user-id'] ?? req.userId ?? req.query.userId;
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    const err = new Error('Header x-user-id inválido ou ausente.');
    err.statusCode = 400;
    throw err;
  }
  return id;
}

async function getSummary(req, res, next) {
  try {
    const userId = resolveUserId(req);
    const { startDate, endDate } = req.query;
    const summary = await dashboardService.getSummary(userId, { startDate, endDate });
    return res.status(200).json(summary);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next ? next(err) : res.status(500).json({ error: err.message });
  }
}

module.exports = {
  getSummary,
};
