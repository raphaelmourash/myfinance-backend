const { sequelize, Goal, GoalEntry, Account } = require('../models');

function buildError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

function toCents(value, { allowZero = false } = {}) {
  const num = Number(value);
  if (!Number.isFinite(num) || (!allowZero && num <= 0) || (allowZero && num < 0)) {
    throw buildError('Valor monetário inválido.', 400);
  }
  return Math.round(num * 100);
}

function toSignedCents(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return 0;
  return Math.round(num * 100);
}

function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

function getTodayDateStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function decorateGoal(goal) {
  const plain = typeof goal.toJSON === 'function' ? goal.toJSON() : { ...goal };
  const targetCents = toSignedCents(plain.targetAmount);
  const currentCents = toSignedCents(plain.currentAmount);
  const progressPercent = targetCents > 0 ? Math.min(100, Number(((currentCents / targetCents) * 100).toFixed(2))) : 0;
  return {
    ...plain,
    remainingAmount: fromCents(Math.max(0, targetCents - currentCents)),
    progressPercent,
  };
}

async function listGoals(userId) {
  const goals = await Goal.findAll({
    where: { userId },
    include: [{ model: GoalEntry, as: 'entries', separate: true, order: [['entryDate', 'DESC'], ['id', 'DESC']] }],
    order: [['id', 'ASC']],
  });
  return goals.map(decorateGoal);
}

async function createGoal(userId, payload) {
  const { name, targetAmount, currentAmount = '0.00', targetDate = null } = payload;
  if (!name || !String(name).trim()) {
    throw buildError('Nome da meta é obrigatório.', 400);
  }
  const targetCents = toCents(targetAmount, { allowZero: false });
  const currentCents = toCents(currentAmount, { allowZero: true });

  const goal = await Goal.create({
    userId,
    name: String(name).trim(),
    targetAmount: fromCents(targetCents),
    currentAmount: fromCents(currentCents),
    targetDate,
    status: currentCents >= targetCents ? 'completed' : 'active',
  });
  return decorateGoal(goal);
}

async function updateGoal(userId, goalId, payload) {
  const goal = await Goal.findOne({ where: { id: goalId, userId } });
  if (!goal) throw buildError('Meta não encontrada.', 404);

  if (payload.name !== undefined) {
    if (!String(payload.name).trim()) throw buildError('Nome da meta é obrigatório.', 400);
    goal.name = String(payload.name).trim();
  }
  if (payload.targetAmount !== undefined) {
    goal.targetAmount = fromCents(toCents(payload.targetAmount, { allowZero: false }));
  }
  if (payload.targetDate !== undefined) {
    goal.targetDate = payload.targetDate;
  }
  if (payload.status !== undefined) {
    goal.status = payload.status;
  }

  await goal.save();
  return decorateGoal(goal);
}

async function deleteGoal(userId, goalId) {
  const goal = await Goal.findOne({ where: { id: goalId, userId } });
  if (!goal) throw buildError('Meta não encontrada.', 404);
  await goal.destroy();
  return { deleted: true, id: goalId };
}

async function addGoalEntry(userId, goalId, payload) {
  const { type, amount, accountId = null, entryDate = getTodayDateStr(), notes = null } = payload;
  if (!['deposit', 'withdraw'].includes(type)) {
    throw buildError('Tipo de movimentação da meta deve ser deposit ou withdraw.', 400);
  }
  const deltaCents = toCents(amount, { allowZero: false });

  return sequelize.transaction(async (t) => {
    const goal = await Goal.findOne({ where: { id: goalId, userId }, transaction: t, lock: t.LOCK.UPDATE });
    if (!goal) throw buildError('Meta não encontrada.', 404);

    let account = null;
    if (accountId) {
      account = await Account.findOne({ where: { id: accountId, userId }, transaction: t, lock: t.LOCK.UPDATE });
      if (!account) throw buildError('Conta não encontrada.', 404);
    }

    const currentGoalCents = toSignedCents(goal.currentAmount);
    const targetGoalCents = toSignedCents(goal.targetAmount);

    if (type === 'deposit') {
      const nextGoalCents = currentGoalCents + deltaCents;
      if (account) {
        const accCents = toSignedCents(account.currentBalance);
        account.currentBalance = fromCents(accCents - deltaCents);
        await account.save({ transaction: t });
      }
      goal.currentAmount = fromCents(nextGoalCents);
      if (nextGoalCents >= targetGoalCents && goal.status === 'active') {
        goal.status = 'completed';
      }
    } else {
      if (currentGoalCents < deltaCents) {
        throw buildError('Saldo acumulado na meta insuficiente para retirada.', 422);
      }
      const nextGoalCents = currentGoalCents - deltaCents;
      if (account) {
        const accCents = toSignedCents(account.currentBalance);
        account.currentBalance = fromCents(accCents + deltaCents);
        await account.save({ transaction: t });
      }
      goal.currentAmount = fromCents(nextGoalCents);
      if (goal.status === 'completed' && nextGoalCents < targetGoalCents) {
        goal.status = 'active';
      }
    }

    await goal.save({ transaction: t });

    const entry = await GoalEntry.create(
      {
        goalId: goal.id,
        userId,
        accountId: account ? account.id : null,
        type,
        amount: fromCents(deltaCents),
        entryDate,
        notes,
      },
      { transaction: t }
    );

    return {
      goal: decorateGoal(goal),
      entry,
    };
  });
}

module.exports = {
  listGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  addGoalEntry,
};
