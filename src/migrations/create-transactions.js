'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.sequelize.query(`
      CREATE TABLE IF NOT EXISTS "transactions" (
        "id" SERIAL PRIMARY KEY,
        "user_id" INTEGER NOT NULL REFERENCES "users" ("id") ON UPDATE CASCADE ON DELETE CASCADE,
        "category_id" INTEGER NOT NULL REFERENCES "categories" ("id") ON UPDATE CASCADE ON DELETE RESTRICT,
        "account_id" INTEGER REFERENCES "accounts" ("id") ON UPDATE CASCADE ON DELETE SET NULL,
        "credit_card_id" INTEGER REFERENCES "credit_cards" ("id") ON UPDATE CASCADE ON DELETE SET NULL,
        "destination_account_id" INTEGER REFERENCES "accounts" ("id") ON UPDATE CASCADE ON DELETE SET NULL,
        "type" VARCHAR(20) NOT NULL,
        "amount" DECIMAL(14, 2) NOT NULL,
        "description" VARCHAR(200) NOT NULL,
        "transaction_date" DATE NOT NULL,
        "status" VARCHAR(20) NOT NULL DEFAULT 'paid',
        "installment_number" INTEGER,
        "total_installments" INTEGER,
        "is_recurring" BOOLEAN NOT NULL DEFAULT false,
        "notes" TEXT,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
      );
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_user_date_idx"
      ON "transactions" ("user_id", "transaction_date");
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_user_type_idx"
      ON "transactions" ("user_id", "type");
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_category_id_idx"
      ON "transactions" ("category_id");
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_account_id_idx"
      ON "transactions" ("account_id");
    `);

    await queryInterface.sequelize.query(`
      CREATE INDEX IF NOT EXISTS "transactions_credit_card_id_idx"
      ON "transactions" ("credit_card_id");
    `);

    void Sequelize;
  },

  async down(queryInterface) {
    await queryInterface.dropTable('transactions');
  },
};