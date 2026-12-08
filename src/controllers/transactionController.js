const { Transaction } = require('../models');
const { createTransaction, cancelTransaction } = require('../services/transactionService');

function resolveUserId(req) {
  return Number(req.user?.id || req.headers['x-user-id'] || req.body?.userId);
}

async function store(req, res, next) {
  try {
    const userId = resolveUserId(req);
    const created = await createTransaction({
      ...req.body,
      userId,
    });
    return res.status(201).json(created);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next(err);
  }
}

async function index(req, res, next) {
  try {
    const userId = resolveUserId(req) || Number(req.query.userId);
    if (!userId) {
      return res.status(400).json({ error: 'userId é obrigatório para listar lançamentos.' });
    }

    const where = { userId };
    if (req.query.type) where.type = req.query.type;
    if (req.query.status) where.status = req.query.status;
    if (req.query.accountId) where.accountId = Number(req.query.accountId);
    if (req.query.creditCardId) where.creditCardId = Number(req.query.creditCardId);

    const rows = await Transaction.findAll({
      where,
      order: [
        ['transactionDate', 'DESC'],
        ['id', 'DESC'],
      ],
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
}

async function show(req, res, next) {
  try {
    const userId = resolveUserId(req) || Number(req.query.userId);
    const tx = await Transaction.findByPk(Number(req.params.id));
    if (!tx) {
      return res.status(404).json({ error: 'Lançamento não encontrado.' });
    }
    if (userId && tx.userId !== userId) {
      return res.status(403).json({ error: 'Lançamento não pertence ao usuário.' });
    }
    return res.json(tx);
  } catch (err) {
    return next(err);
  }
}

async function cancel(req, res, next) {
  try {
    const userId = resolveUserId(req);
    if (!userId) {
      return res.status(400).json({ error: 'userId é obrigatório para cancelar lançamento.' });
    }
    const updated = await cancelTransaction(Number(req.params.id), userId);
    return res.json(updated);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ error: err.message });
    }
    return next(err);
  }
}

module.exports = {
  store,
  index,
  show,
  cancel,
};