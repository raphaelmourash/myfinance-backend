'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const defaultCategories = [
      // Despesas (expense)
      { name: 'Moradia', type: 'expense', icon: 'home', color: '#ef4444', is_default: true },
      { name: 'Alimentação', type: 'expense', icon: 'utensils', color: '#f97316', is_default: true },
      { name: 'Transporte', type: 'expense', icon: 'car', color: '#eab308', is_default: true },
      { name: 'Saúde', type: 'expense', icon: 'heart-pulse', color: '#ec4899', is_default: true },
      { name: 'Educação', type: 'expense', icon: 'graduation-cap', color: '#8b5cf6', is_default: true },
      { name: 'Lazer', type: 'expense', icon: 'gamepad-2', color: '#06b6d4', is_default: true },
      { name: 'Contas e Serviços', type: 'expense', icon: 'receipt', color: '#64748b', is_default: true },
      { name: 'Compras', type: 'expense', icon: 'shopping-bag', color: '#f59e0b', is_default: true },
      { name: 'Outras Despesas', type: 'expense', icon: 'circle-ellipsis', color: '#71717a', is_default: true },

      // Receitas (income)
      { name: 'Salário', type: 'income', icon: 'wallet', color: '#22c55e', is_default: true },
      { name: 'Freelance / Extra', type: 'income', icon: 'briefcase', color: '#10b981', is_default: true },
      { name: 'Investimentos', type: 'income', icon: 'trending-up', color: '#14b8a6', is_default: true },
      { name: 'Outras Receitas', type: 'income', icon: 'plus-circle', color: '#0ea5e9', is_default: true },
    ];

    const now = new Date();
    const rows = defaultCategories.map((cat) => ({
      ...cat,
      user_id: null,
      created_at: now,
      updated_at: now,
    }));

    const [existing] = await queryInterface.sequelize.query(
      "SELECT name, type FROM categories WHERE is_default = true;"
    );
    const existingKeys = new Set(existing.map((r) => `${r.name.toLowerCase()}::${r.type}`));

    const toInsert = rows.filter(
      (r) => !existingKeys.has(`${r.name.toLowerCase()}::${r.type}`)
    );

    if (toInsert.length > 0) {
      await queryInterface.bulkInsert('categories', toInsert, {});
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('categories', { is_default: true }, {});
  },
};