const resourceService = require('../services/resourceService');
const invoiceService = require('../services/invoiceService');

function resolveUserId(req) {
  const raw = req.userId || req.headers['x-user-id'] || req.body?.userId || req.query?.userId;
  const userId = Number(raw);
  if (!Number.isInteger(userId) || userId <= 0) {
    const err = new Error('Usuário não autenticado ou userId inválido.');
    err.statusCode = 401;
    throw err;
  }
  return userId;
}

function handleError(res, err) {
  const status = err.statusCode || 500;
  const payload = { error: err.message || 'Erro interno do servidor.' };
  if (err.details) payload.details = err.details;
  return res.status(status).json(payload);
}

async function getAccounts(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.listAccounts(userId));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.getAccountById(userId, Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAccountBalance(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.getAccountBalance(userId, Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getAccountDependencies(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.getAccountDependencies(userId, Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

async function postAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.status(201).json(await resourceService.createAccount(userId, req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.updateAccount(userId, Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteAccount(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.deleteAccount(userId, Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getCreditCards(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.listCreditCards(userId));
  } catch (err) {
    return handleError(res, err);
  }
}

async function postCreditCard(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.status(201).json(await resourceService.createCreditCard(userId, req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchCreditCard(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.updateCreditCard(userId, Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getCardInvoices(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await invoiceService.getCardInvoicesSummary(userId, Number(req.params.id), req.query));
  } catch (err) {
    return handleError(res, err);
  }
}

async function postPayCardInvoice(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await invoiceService.payCardInvoice(userId, Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function getCategories(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.listCategories(userId));
  } catch (err) {
    return handleError(res, err);
  }
}

async function postCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.status(201).json(await resourceService.createCategory(userId, req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function patchCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.updateCategory(userId, Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

async function deleteCategory(req, res) {
  try {
    const userId = resolveUserId(req);
    return res.json(await resourceService.deleteCategory(userId, Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  getAccounts,
  getAccount,
  getAccountBalance,
  getAccountDependencies,
  postAccount,
  patchAccount,
  deleteAccount,
  getCreditCards,
  postCreditCard,
  patchCreditCard,
  getCardInvoices,
  postPayCardInvoice,
  getCategories,
  postCategory,
  patchCategory,
  deleteCategory,
};