const goalService = require('../services/goalService');
const budgetService = require('../services/budgetService');
const recurringRuleService = require('../services/recurringRuleService');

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
  return res.status(status).json({ error: err.message || 'Erro interno do servidor.' });
}

// Goals
async function getGoals(req, res) {
  try {
    return res.json(await goalService.listGoals(resolveUserId(req)));
  } catch (err) {
    return handleError(res, err);
  }
}
async function postGoal(req, res) {
  try {
    return res.status(201).json(await goalService.createGoal(resolveUserId(req), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function patchGoal(req, res) {
  try {
    return res.json(await goalService.updateGoal(resolveUserId(req), Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function deleteGoal(req, res) {
  try {
    return res.json(await goalService.deleteGoal(resolveUserId(req), Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}
async function postGoalEntry(req, res) {
  try {
    return res.status(201).json(await goalService.addGoalEntry(resolveUserId(req), Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

// Budgets
async function getBudgets(req, res) {
  try {
    return res.json(await budgetService.listBudgets(resolveUserId(req), req.query));
  } catch (err) {
    return handleError(res, err);
  }
}
async function postBudget(req, res) {
  try {
    return res.status(201).json(await budgetService.upsertBudget(resolveUserId(req), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function patchBudget(req, res) {
  try {
    return res.json(await budgetService.updateBudget(resolveUserId(req), Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function deleteBudget(req, res) {
  try {
    return res.json(await budgetService.deleteBudget(resolveUserId(req), Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}

// Recurring rules
async function getRecurringRules(req, res) {
  try {
    return res.json(await recurringRuleService.listRules(resolveUserId(req)));
  } catch (err) {
    return handleError(res, err);
  }
}
async function postRecurringRule(req, res) {
  try {
    return res.status(201).json(await recurringRuleService.createRule(resolveUserId(req), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function patchRecurringRule(req, res) {
  try {
    return res.json(await recurringRuleService.updateRule(resolveUserId(req), Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}
async function deleteRecurringRule(req, res) {
  try {
    return res.json(await recurringRuleService.deleteRule(resolveUserId(req), Number(req.params.id)));
  } catch (err) {
    return handleError(res, err);
  }
}
async function postGenerateRecurring(req, res) {
  try {
    return res.status(201).json(await recurringRuleService.generateTransactionFromRule(resolveUserId(req), Number(req.params.id), req.body));
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  getGoals,
  postGoal,
  patchGoal,
  deleteGoal,
  postGoalEntry,
  getBudgets,
  postBudget,
  patchBudget,
  deleteBudget,
  getRecurringRules,
  postRecurringRule,
  patchRecurringRule,
  deleteRecurringRule,
  postGenerateRecurring,
};

async function pauseRecurringRule(req, res) {
  try {
    const data = await recurringRuleService.setRuleActive(req.userId, req.params.id, false);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

async function resumeRecurringRule(req, res) {
  try {
    const data = await recurringRuleService.setRuleActive(req.userId, req.params.id, true);
    return res.json(data);
  } catch (err) {
    return handleError(res, err);
  }
}

module.exports = {
  ...module.exports,
  pauseRecurringRule,
  resumeRecurringRule,
};
