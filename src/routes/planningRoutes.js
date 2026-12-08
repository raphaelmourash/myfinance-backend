const express = require('express');
const ctrl = require('../controllers/planningController');

const router = express.Router();

// Goals
router.get('/goals', ctrl.getGoals);
router.post('/goals', ctrl.postGoal);
router.patch('/goals/:id', ctrl.patchGoal);
router.delete('/goals/:id', ctrl.deleteGoal);
router.post('/goals/:id/entries', ctrl.postGoalEntry);

// Budgets
router.get('/budgets', ctrl.getBudgets);
router.post('/budgets', ctrl.postBudget);
router.patch('/budgets/:id', ctrl.patchBudget);
router.delete('/budgets/:id', ctrl.deleteBudget);

// Recurring rules
router.get('/recurring-rules', ctrl.getRecurringRules);
router.post('/recurring-rules', ctrl.postRecurringRule);
router.patch('/recurring-rules/:id', ctrl.patchRecurringRule);
router.delete('/recurring-rules/:id', ctrl.deleteRecurringRule);
router.post('/recurring-rules/:id/generate', ctrl.postGenerateRecurring);

module.exports = router;
