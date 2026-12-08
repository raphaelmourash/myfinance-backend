require('dotenv').config();
const { sequelize } = require('../models');
const { runAllJobs } = require('./recurringJob');

async function main() {
  try {
    await sequelize.authenticate();
    const summary = await runAllJobs();
    console.log('Jobs executados com sucesso:', JSON.stringify(summary, null, 2));
    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error('Falha ao executar jobs:', err);
    await sequelize.close().catch(() => {});
    process.exit(1);
  }
}

main();
