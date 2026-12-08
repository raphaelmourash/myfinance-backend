const { Op } = require('sequelize');
const { RecurringRule, PasswordReset } = require('../models');
const recurringRuleService = require('../services/recurringRuleService');

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

async function processDueRecurringRules(referenceDate = todayIsoDate()) {
  const dueRules = await RecurringRule.findAll({
    where: {
      active: true,
      nextRunDate: { [Op.lte]: referenceDate },
    },
    order: [['id', 'ASC']],
  });

  let processed = 0;
  const errors = [];

  for (const rule of dueRules) {
    try {
      await recurringRuleService.generateTransactionFromRule(rule.userId, rule.id);
      processed += 1;
    } catch (err) {
      errors.push({ ruleId: rule.id, userId: rule.userId, error: err.message });
    }
  }

  return { referenceDate, found: dueRules.length, processed, errors };
}

async function cleanupExpiredPasswordResets() {
  const now = new Date();
  const deletedCount = await PasswordReset.destroy({
    where: {
      [Op.or]: [
        { expiresAt: { [Op.lt]: now } },
        { usedAt: { [Op.ne]: null } },
      ],
    },
  });

  return { deletedCount };
}

async function runAllJobs(referenceDate = todayIsoDate()) {
  const recurring = await processDueRecurringRules(referenceDate);
  const passwordResets = await cleanupExpiredPasswordResets();
  return { recurring, passwordResets };
}

module.exports = {
  processDueRecurringRules,
  cleanupExpiredPasswordResets,
  runAllJobs,
};
