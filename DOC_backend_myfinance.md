# Documentação Técnica — Backend MyFinance

API REST construída com **Node.js**, **Express 5**, **Sequelize 6** e **PostgreSQL**, responsável pela autenticação, gestão financeira pessoal, planejamento (metas, orçamentos, regras de recorrência e faturas de cartão), relatórios, administração e tarefas agendadas (`jobs`).

---

## 1. Visão Geral e Arquitetura

O projeto segue uma arquitetura em camadas organizada sob `src/`:

- `src/app.js`: instancia o Express, configura CORS, parsing JSON, cabeçalhos de segurança básicos, rotas públicas (`/api/health` e `/api/auth`) e rotas protegidas via `authenticate`.
- `src/server.js`: inicializa a aplicação HTTP e escuta na porta configurada (`PORT`, padrão `3000` ou conforme `.env`).
- `src/config/database.js`: configuração de conexão Sequelize/PostgreSQL.
- `src/middlewares/`: autenticação JWT (`authMiddleware.js`), autorização/RBAC e controle de taxa (`rateLimitMiddleware.js`).
- `src/validators/`: validação de payload com `express-validator` (`authValidator.js`, `planningValidator.js` etc.).
- `src/routes/`: definição dos endpoints REST agrupados por domínio.
- `src/controllers/`: adaptação HTTP (`req`/`res`), resolução de usuário autenticado e tratamento de erros.
- `src/services/`: regras de negócio, cálculos financeiros, transações atômicas Sequelize e regras de domínio (`RN*`).
- `src/models/`: definições e associações dos modelos Sequelize.
- `src/migrations/` e `src/seeders/`: evolução de schema e dados iniciais (ex.: categorias padrão).
- `src/jobs/`: processamento agendado/CLI de recorrências vencidas e limpeza de tokens de recuperação (`recurringJob.js`, `runJobs.js`).
- `tests/`: suíte automatizada executada via `node:test` (`npm test`).

### Estrutura de Diretórios (`backend/`)

```text
backend/
├── src/
│   ├── config/
│   │   └── database.js
│   ├── controllers/
│   │   ├── adminController.js
│   │   ├── authController.js
│   │   ├── dashboardController.js
│   │   ├── planningController.js
│   │   ├── reportController.js
│   │   ├── resourceController.js
│   │   └── transactionController.js
│   ├── jobs/
│   │   ├── recurringJob.js
│   │   └── runJobs.js
│   ├── middlewares/
│   │   ├── authMiddleware.js
│   │   └── rateLimitMiddleware.js
│   ├── models/
│   │   ├── Account.js
│   │   ├── Budget.js
│   │   ├── Category.js
│   │   ├── CreditCard.js
│   │   ├── Goal.js
│   │   ├── GoalEntry.js
│   │   ├── PasswordReset.js
│   │   ├── RecurringRule.js
│   │   ├── Transaction.js
│   │   ├── User.js
│   │   └── index.js
│   ├── routes/
│   │   ├── adminRoutes.js
│   │   ├── authRoutes.js
│   │   ├── dashboardRoutes.js
│   │   ├── planningRoutes.js
│   │   ├── reportRoutes.js
│   │   ├── resourceRoutes.js
│   │   └── transactionRoutes.js
│   ├── services/
│   │   ├── authService.js
│   │   ├── budgetService.js
│   │   ├── dashboardService.js
│   │   ├── goalService.js
│   │   ├── invoiceService.js
│   │   ├── recurringRuleService.js
│   │   ├── reportService.js
│   │   ├── resourceService.js
│   │   └── transactionService.js
│   ├── validators/
│   │   ├── authValidator.js
│   │   └── planningValidator.js
│   ├── app.js
│   └── server.js
├── tests/
│   └── api.security.test.js
└── package.json
```

---

## 2. Configuração e Variáveis de Ambiente

Crie um arquivo `.env` na raiz de `backend/` com as variáveis necessárias para banco de dados, autenticação e servidor:

- `PORT`: porta HTTP da API (ex.: `3000`).
- `JWT_SECRET`: chave secreta usada para assinar e validar tokens JWT.
- `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` (ou `DATABASE_URL`, conforme `src/config/database.js`): credenciais do PostgreSQL.
- `CORS_ORIGIN`: origem permitida para o frontend (ex.: `http://localhost:5173`).

### Scripts Disponíveis (`package.json`)

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor em modo desenvolvimento com `nodemon` (`src/server.js`). |
| `npm start` | Inicia o servidor em modo padrão (`node src/server.js`). |
| `npm test` | Executa a suíte de testes automatizados (`node --test tests/*.test.js`). |
| `npm run jobs` | Executa os jobs programados via CLI (`node src/jobs/runJobs.js`). |

---

## 3. Segurança, Autenticação e Validação

### Autenticação e Autorização (JWT + RBAC)
- Rotas protegidas exigem token JWT válido no cabeçalho `Authorization: Bearer <token>`.
- Ausência ou token inválido/expirado retorna HTTP `401`.
- Rotas administrativas (`/api/admin/*`) exigem perfil/papel `admin` (RBAC); usuários comuns recebem HTTP `403`.
- Inclui fluxo completo de recuperação de senha (`forgot-password` / `reset-password`) e exclusão de conta (`DELETE /api/auth/account` em conformidade com LGPD).

### Rate Limiting em Rotas Sensíveis
O middleware `createRateLimiter` (`src/middlewares/rateLimitMiddleware.js`) limita requisições por rota e IP em rotas críticas de autenticação (`/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`):
- Ao ultrapassar o limite na janela configurada, responde com HTTP `429`, cabeçalho `Retry-After` (em segundos) e corpo JSON com `error` e `retryAfterSeconds`.
- Exporta `clearRateLimitBuckets()` para isolar o estado entre testes automatizados.

### Validação Estrita de Payload
Implementada com `express-validator` + `handleValidationErrors`:
- Em caso de falha de validação, retorna HTTP `400` com `error` (primeira mensagem) e `details` (`[{ field, message }]`).
- Cobre formatos de e-mail, tamanho mínimo de senha, datas (`YYYY-MM-DD` / ISO 8601), enumerações (`income`/`expense`, `weekly`/`monthly`/`yearly`) e valores numéricos positivos.

---

## 4. Domínios, Regras de Negócio e Endpoints

Todas as rotas da aplicação ficam sob o prefixo `/api` (salvo rotas de saúde como `/api/health`).

### 4.1. Saúde da Aplicação
- `GET /api/health`: verifica disponibilidade do serviço e retorna `200` (`{ status: 'ok', service: 'myfinance-backend' }`).

### 4.2. Autenticação e Conta (`/api/auth`)
- `POST /api/auth/register`: cadastro de usuário (com rate limit e validação).
- `POST /api/auth/login`: autenticação e emissão de JWT (com rate limit e validação).
- `POST /api/auth/forgot-password`: solicitação de recuperação de senha (com rate limit e validação).
- `POST /api/auth/reset-password`: redefinição de senha via token (com validação).
- `GET /api/auth/me`: retorna dados do usuário autenticado.
- `PATCH /api/auth/me` e `PUT /api/auth/me`: atualiza perfil do usuário autenticado.
- `PATCH /api/auth/password` e `PUT /api/auth/password`: altera senha do usuário autenticado.
- `DELETE /api/auth/account`: exclui/anonimiza conta do usuário conforme diretrizes de privacidade (LGPD).

### 4.3. Dashboard (`/api/dashboard`)
- `GET /api/dashboard/summary` (ou rota principal de resumo em `dashboardRoutes.js`): consolida saldos, receitas, despesas, indicadores mensais e alertas de planejamento.

### 4.4. Recursos Financeiros e Cartões (`/api/accounts`, `/api/credit-cards`, `/api/categories`)
Gerenciados por `resourceRoutes.js` e `resourceController.js` / `resourceService.js`:
- **Contas (`accounts`)**: listagem, consulta por ID, consulta de saldo, criação, atualização e remoção.
- **Cartões de Crédito (`credit-cards`)**: listagem, criação, atualização, consulta de faturas (`getCardInvoices`) e pagamento de fatura (`postPayCardInvoice`).
- **Categorias (`categories`)**: listagem, criação, atualização e remoção.

### 4.5. Transações (`/api/transactions`)
Gerenciadas por `transactionRoutes.js`, `transactionController.js` e `transactionService.js`:
- Listagem com filtros, consulta unitária, criação, atualização e exclusão.
- Operações de estado de lançamento: marcar como pago (`patchPayTransaction`) e cancelar (`patchCancelTransaction`), preservando integridade financeira.

### 4.6. Planejamento: Metas, Orçamentos e Recorrências
Gerenciados por `planningRoutes.js`, `planningController.js` e serviços dedicados (`goalService.js`, `budgetService.js`, `recurringRuleService.js`):

- **Metas (`goals`)**:
  - `GET /api/goals`, `POST /api/goals`, `PATCH /api/goals/:id`, `DELETE /api/goals/:id`
  - `POST /api/goals/:id/entries`: registra aportes/entradas na meta.
- **Orçamentos Mensais (`budgets`)**:
  - `GET /api/budgets`, `POST /api/budgets` (com `budgetUpsertValidation`), `PATCH /api/budgets/:id`, `DELETE /api/budgets/:id`
  - Monitora consumo por categoria/mês/ano e emite alertas quando atinge o limiar de **80%** ou ultrapassa o limite.
- **Regras de Recorrência (`recurring-rules`)**:
  - `GET /api/recurring-rules`, `POST /api/recurring-rules` (com `recurringCreateValidation`), `PATCH /api/recurring-rules/:id`, `DELETE /api/recurring-rules/:id`
  - `PATCH /api/recurring-rules/:id/pause`: pausa recorrência mantendo histórico.
  - `PATCH /api/recurring-rules/:id/resume`: retoma recorrência pausada.
  - `POST /api/recurring-rules/:id/generate`: gera lançamento a partir da regra e avança `nextRunDate` conforme frequência (`weekly`, `monthly`, `yearly`), respeitando `endDate` opcional.

### 4.7. Relatórios (`/api/reports`)
Gerenciados por `reportRoutes.js`, `reportController.js` e `reportService.js`:
- Relatórios de receitas, despesas, fluxo de caixa e exportação em CSV.

### 4.8. Administração (`/api/admin`)
Gerenciados por `adminRoutes.js` e `adminController.js` (restrito a usuários `admin`):
- Listagem e atualização de status de usuários.
- Estatísticas gerais da plataforma.
- Criação de categorias padrão.

---

## 5. Modelos de Dados (Sequelize)

| Model | Arquivo | Papel no Domínio |
| :--- | :--- | :--- |
| `User` | `src/models/User.js` | Usuários do sistema, credenciais e papel (`role`: `user` / `admin`). |
| `PasswordReset` | `src/models/PasswordReset.js` | Tokens temporários de recuperação de senha (`expiresAt`, `usedAt`). |
| `Account` | `src/models/Account.js` | Contas financeiras do usuário e saldos. |
| `Category` | `src/models/Category.js` | Categorias de receitas/despesas (padrão ou do usuário). |
| `CreditCard` | `src/models/CreditCard.js` | Cartões de crédito, limites e datas de fechamento/vencimento. |
| `Transaction` | `src/models/Transaction.js` | Lançamentos financeiros (receitas, despesas, pagamentos, status). |
| `RecurringRule` | `src/models/RecurringRule.js` | Regras de recorrência (`frequency`, `nextRunDate`, `endDate`, `active`). |
| `Budget` | `src/models/Budget.js` | Orçamentos mensais por categoria e valor limite (`amountLimit`). |
| `Goal` | `src/models/Goal.js` | Metas financeiras do usuário. |
| `GoalEntry` | `src/models/GoalEntry.js` | Lançamentos/aportes vinculados a uma meta. |

---

## 6. Jobs e Tarefas Programadas

Localizados em `src/jobs/`:
- `src/jobs/recurringJob.js`:
  - `processDueRecurringRules(referenceDate)`: consulta `RecurringRule` com `active: true` e `nextRunDate <= referenceDate` e invoca `recurringRuleService.generateTransactionFromRule(rule.userId, rule.id)`, contabilizando processados e eventuais erros por regra.
  - `cleanupExpiredPasswordResets()`: remove tokens de `PasswordReset` expirados (`expiresAt < now`) ou já utilizados (`usedAt != null`).
  - `runAllJobs(referenceDate)`: executa ambos os processos e retorna o consolidado.
- `src/jobs/runJobs.js`: entrypoint CLI (`npm run jobs`) que carrega `.env`, autentica o Sequelize, executa `runAllJobs()`, imprime o resumo em JSON e encerra a conexão com código `0` (ou `1` em falha).

---

## 7. Testes Automatizados

A suíte fica em `tests/api.security.test.js` e é executada com `npm test`:
- Verificação de saúde (`GET /api/health` -> `200`).
- Bloqueio de rotas protegidas sem autenticação (`401`).
- Rejeição de payloads inválidos via validação estrita (`400`).
- Acionamento do rate limiter em excesso de tentativas (`429`).