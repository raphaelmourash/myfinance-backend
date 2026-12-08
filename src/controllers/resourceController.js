const resourceService = require('../services/resourceService');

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

async function getAccounts(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.listAccounts(userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.getAccountById(userId, Number(req.params.id));
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAccountBalance(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.getAccountBalance(userId, Number(req.params.id));
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function postAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.createAccount(userId, req.body);
    return res.status(201).json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.updateAccount(userId, Number(req.params.id), req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.deleteAccount(userId, Number(req.params.id));
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getCreditCards(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.listCreditCards(userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function postCreditCard(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.createCreditCard(userId, req.body);
    return res.status(201).json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchCreditCard(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.updateCreditCard(userId, Number(req.params.id), req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function getCategories(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.listCategories(userId);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function postCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.createCategory(userId, req.body);
    return res.status(201).json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.updateCategory(userId, Number(req.params.id), req.body);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    const data = await resourceService.deleteCategory(userId, Number(req.params.id));
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  getAccounts,
  getAccount,
  getAccountBalance,
  postAccount,
  patchAccount,
  deleteAccount,
  getCreditCards,
  postCreditCard,
  patchCreditCard,
  getCategories,
  postCategory,
  patchCategory,
  deleteCategory,
};
