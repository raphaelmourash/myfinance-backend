const transactionService = require('../services/transactionService');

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

async function getTransactions(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.listTransactions(userId, req.query);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.getTransactionById(Number(req.params.id), userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function postTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.createTransaction({ ...req.body, userId });
    return res.status(201).json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.updateTransaction(
      Number(req.params.id),
      userId,
      req.body
    );
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchPayTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.payTransaction(Number(req.params.id), userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchCancelTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.cancelTransaction(Number(req.params.id), userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteTransaction(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await transactionService.deleteTransaction(Number(req.params.id), userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  getTransactions,
  getTransaction,
  postTransaction,
  patchTransaction,
  patchPayTransaction,
  patchCancelTransaction,
  deleteTransaction,
};
