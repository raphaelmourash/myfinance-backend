const express = require('express');
const ctrl = require('../controllers/planningController');
const { budgetUpsertValidation, recurringCreateValidation } = require('../validators/planningValidator');

const router = express.Router();

// Metas financeiras (Goals)
router.get('/goals', ctrl.getGoals);
router.post('/goals', ctrl.postGoal);
router.patch('/goals/:id', ctrl.patchGoal);
router.delete('/goals/:id', ctrl.deleteGoal);
router.post('/goals/:id/entries', ctrl.postGoalEntry);

// Orçamentos mensais (Budgets)
router.get('/budgets', ctrl.getBudgets);
router.post('/budgets', budgetUpsertValidation, ctrl.postBudget);
router.patch('/budgets/:id', ctrl.patchBudget);
router.delete('/budgets/:id', ctrl.deleteBudget);

// Regras de recorrência (Recurring Rules)
router.get('/recurring-rules', ctrl.getRecurringRules);
router.post('/recurring-rules', recurringCreateValidation, ctrl.postRecurringRule);
router.patch('/recurring-rules/:id', ctrl.patchRecurringRule);
router.patch('/recurring-rules/:id/pause', ctrl.pauseRecurringRule);
router.patch('/recurring-rules/:id/resume', ctrl.resumeRecurringRule);
router.delete('/recurring-rules/:id', ctrl.deleteRecurringRule);
router.post('/recurring-rules/:id/generate', ctrl.postGenerateRecurring);

module.exports = router;
