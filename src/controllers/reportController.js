const reportService = require('../services/reportService');

function resolveUserId(req) {
  const raw = req.headers['x-user-id'] || req.body?.userId || req.query?.userId;
  const userId = Number(raw);
  if (!Number.isInteger(userId) || userId <= 0) {
    const err = new Error('userId válido é obrigatório (via x-user-id, query ou body).');
    err.statusCode = 400;
    throw err;
  }
  return userId;
}

function handleError(res, err) {
  const status = err.statusCode || 500;
  return res.status(status).json({ error: err.message || 'Erro interno do servidor.' });
}

async function income(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await reportService.getIncomeReport(userId, req.query);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function expenses(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await reportService.getExpenseReport(userId, req.query);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function cashFlow(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await reportService.getCashFlowReport(userId, req.query);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function exportCsv(req, res) {
  try {
    const userId = resolveUserId(req);
    const csv = await reportService.exportTransactionsCsv(userId, req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="myfinance-report.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  income,
  expenses,
  cashFlow,
  exportCsv,
};
