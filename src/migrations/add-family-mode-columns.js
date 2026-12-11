'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1. Flag de categoria de sistema em categories (ex.: acertos internos)
    await queryInterface.sequelize.query(`
      ALTER TABLE "categories"
      ADD COLUMN IF NOT EXISTS "is_system" BOOLEAN NOT NULL DEFAULT false;
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "categories_is_system_idx"
      ON "categories" ("is_system");
    `);

    // 2. Vínculo opcional com família em transactions (opt-in)
    await queryInterface.sequelize.query(`
      ALTER TABLE "transactions"
      ADD COLUMN IF NOT EXISTS "family_id" INTEGER;
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_family_id_idx"
      ON "transactions" ("family_id");
    `);

    // 3. Vínculo opcional com item de acerto para evitar dupla contagem
    await queryInterface.sequelize.query(`
      ALTER TABLE "transactions"
      ADD COLUMN IF NOT EXISTS "settlement_item_id" INTEGER;
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_settlement_item_id_idx"
      ON "transactions" ("settlement_item_id");
    `);

    void Sequelize;
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(`
      DROP INDEX IF EXISTS "transactions_settlement_item_id_idx";
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE "transactions"
      DROP COLUMN IF EXISTS "settlement_item_id";
    `);

    await queryInterface.sequelize.query(`
      DROP INDEX IF EXISTS "transactions_family_id_idx";
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE "transactions"
      DROP COLUMN IF EXISTS "family_id";
    `);

    await queryInterface.sequelize.query(`
      DROP INDEX IF EXISTS "categories_is_system_idx";
    `);
    await queryInterface.sequelize.query(`
      ALTER TABLE "categories"
      DROP COLUMN IF EXISTS "is_system";
    `);
  },
};