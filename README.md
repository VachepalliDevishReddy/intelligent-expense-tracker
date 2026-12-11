# Intelligent Expense Tracker

An expense-tracking web application for recording income and spending, organizing transactions, setting category budgets, and reviewing spending trends. It combines a React dashboard with a user-scoped Express/MongoDB API, optional Gemini categorization, rule-based fallback categorization, SMS ingestion, and CSV import/export.

## Features

- **Accounts and authentication:** registration/login, bcrypt password hashing, and 30-day JWTs. Protected API calls use `Authorization: Bearer <token>`.
- **Transaction management:** create, browse, filter, edit, and delete income and expense transactions.
- **MongoDB persistence:** users, transactions, budgets, and categories are stored in MongoDB and scoped to their owner.
- **Budgets and categories:** persistent per-user category lists and monthly spending limits.
- **AI categorization:** transaction descriptions are categorized and cleaned with Gemini when `GEMINI_API_KEY` is configured; deterministic merchant/keyword rules are used otherwise.
- **Spending insights:** month-over-month expense change, current-month top category, budget overruns, and unusually large transaction flags.
- **UPI SMS ingestion:** authenticated bank/UPI alerts are screened for settled debit/credit transactions, deduplicated by UTR, categorized, and saved with their source message for review.
- **CSV:** preview and import transaction rows, and download the authenticated user's transactions as CSV.
- **Dashboard:** KPI cards, recent transactions, category charts, spending trends, and live insights.

## Tech stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4 |
| Charts and UI | Recharts, Lucide React |
| CSV | Papa Parse |
| HTTP | Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB with Mongoose |
| Authentication | JSON Web Tokens (`jsonwebtoken`), `bcryptjs` |
| AI | Google GenAI SDK (`@google/genai`), optional Gemini API key |
| SMS | Authenticated UPI/bank-alert webhook and parser |

## Architecture

```text
+----------------------+       HTTP / JSON        +----------------------+       Mongoose       +------------------+
| Browser              | -----------------------> | Express API :5000    | ------------------> | MongoDB          |
| React + Vite :5173   |   Bearer JWT on private  | /api/*               |                     | User             |
| Dashboard / pages    | <----------------------- | auth + controllers   |                     | Transaction      |
+----------------------+                           +----------+-----------+                     | Budget / Category|
          |                                                   |                                 +------------------+
          | JWT in localStorage                               |
          |                                                   +------ optional ------> Gemini API
          |
SMS forwarder -- POST Body/From + shared secret --> Express API /api/sms/incoming --> UPI parser --> MongoDB
```

### Data models

- **User:** name, unique email, hashed password, optional phone number.
- **Transaction:** owner, title, positive amount, `income`/`expense` type, category, date, source, optional UTR/raw SMS, and review flag.
- **Budget:** owner, category, spending limit; one budget per user/category.
- **Category:** owner and name; category names are unique per user.

## Project layout

```text
backend/
  config/          MongoDB connection
  controllers/     Authentication, transactions, budgets, categories, AI
  middleware/      JWT authentication
  models/          Mongoose schemas
  routes/          Express API routes
  server.js        API entry point
  .env.example     Safe local configuration template
frontend/
  src/
    components/    Shared navigation and dashboard components
    pages/         Dashboard, transactions, categories, budgets, auth
    api.js         Axios client and bearer-token attachment
  public/          Static assets
```

## Local setup

### Requirements

- Node.js and npm (use a current Node.js LTS release compatible with Vite 8).
- A running MongoDB Community Server or a MongoDB Atlas cluster.
- A Gemini API key is optional; the local rule-based categorizer works without one.

### 1. Configure the backend

From the project root, copy the safe template:

```powershell
Copy-Item backend\.env.example backend\.env
```

On macOS/Linux, use `cp backend/.env.example backend/.env`.

Edit `backend/.env` with local values:

```dotenv
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/intelligent-expense-tracker
JWT_SECRET=replace_with_a_long_random_secret
WEBHOOK_SECRET=replace_with_a_long_random_webhook_secret
GEMINI_API_KEY=
```

`MONGO_URI` can instead point to an Atlas connection string. Keep real credentials out of source control; `backend/.env` is ignored by Git. Set `GEMINI_API_KEY` to enable Gemini categorization. Leave it empty to use deterministic rules. Set `WEBHOOK_SECRET` to a long random value for authenticated SMS-forwarder requests.

### 2. Start MongoDB

Start the local MongoDB service and confirm it is accepting connections on port `27017`, or configure `MONGO_URI` for Atlas. The default local URI creates/uses the `intelligent-expense-tracker` database.

### 3. Install and start the backend

Open a terminal at the project root:

```powershell
cd backend
npm install
npm run dev
```

The API listens on `http://localhost:5000` by default. `npm start` starts it without nodemon. A successful startup logs `MongoDB Connected: ...`.

### 4. Install and start the frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The frontend API client targets `VITE_API_URL` when configured, or `http://localhost:5000/api` by default.

### 5. Optional: configure SMS ingestion

Forward supported bank/UPI notifications as `POST` requests to:

```text
https://<public-api-host>/api/sms/incoming
```

For local development, expose the API through a secure tunnel. The endpoint accepts form-encoded or JSON `Body` and `From` fields. Authenticate with either the signed-in user's `Authorization: Bearer <JWT>` token, or `x-webhook-secret: <WEBHOOK_SECRET>` from a trusted mobile forwarder. Webhook-secret requests must include the account holder's phone number in `From`; unmatched senders are never assigned to another account. Configure a trusted forwarder to validate its upstream provider's signature and attach the shared secret. The endpoint returns JSON and does not implement Twilio's signature validation or TwiML responses.

Only settled bank/UPI alerts with an INR amount, debit/credit indicator, and 12-digit UTR/UPI reference are auto-logged. OTPs, failed payments, collect requests, promotional/loan messages, and `-P` promotional sender IDs are ignored with a reason. Repeated UTRs for the same account are ignored. The transaction is saved with source `upi_sms`; uncertain categorization is marked for review. The Transactions page includes a simulator for testing these accepted and rejected cases.

## API reference

Base URL: `http://localhost:5000`. Protected endpoints require `Authorization: Bearer <JWT>`. Unless specified otherwise, request and response bodies are JSON.

| Method | Endpoint | Auth | Description |
|---|---|---:|---|
| `GET` | `/` | No | API health message |
| `POST` | `/api/auth/register` | No | Register with `{ name, email, password, phone? }`; returns user details and token |
| `POST` | `/api/auth/login` | No | Login with `{ email, password }`; returns user details and token |
| `GET` | `/api/transactions` | Yes | List the signed-in user's transactions, newest first |
| `POST` | `/api/transactions` | Yes | Create `{ title, amount, type, category, date? }`; amount must be greater than zero |
| `PUT` | `/api/transactions/:id` | Yes | Update owned transaction fields (`title`, `amount`, `type`, `category`, `date`) |
| `DELETE` | `/api/transactions/:id` | Yes | Delete an owned transaction |
| `GET` | `/api/transactions/export` | Yes | Download `transactions.csv` with `title,amount,type,category,date` headers |
| `POST` | `/api/transactions/import` | Yes | Import up to 1,000 parsed rows as `{ "transactions": [...] }` or a raw array. Each row has `title`, positive `amount`, `type`, and optional `category`, `date`. Missing categories are auto-categorized. Imported transactions use source `csv_import`. Returns `{ imported, transactions }`. |
| `GET` | `/api/budgets` | Yes | List the signed-in user's budgets |
| `POST` | `/api/budgets` | Yes | Create `{ category, limit }` |
| `PUT` | `/api/budgets/:id` | Yes | Update a budget's `category` and/or `limit` |
| `DELETE` | `/api/budgets/:id` | Yes | Delete a budget |
| `GET` | `/api/categories` | Yes | List the signed-in user's categories |
| `POST` | `/api/categories` | Yes | Create `{ name }` |
| `PUT` | `/api/categories/:id` | Yes | Rename a category and update matching transaction/budget references; `General` cannot be renamed |
| `DELETE` | `/api/categories/:id` | Yes | Reassign matching transactions and budgets to `Other`; `General` and the reserved `Other` category cannot be deleted |
| `POST` | `/api/ai/categorize` | Yes | Accept `{ "title": "..." }` or `{ "description": "..." }`; returns `{ category, cleanTitle, confidence }` |
| `POST` | `/api/ai/analyze` | Yes | Analyze the user's MongoDB transactions and budgets; returns month-over-month spend, top category, budget warnings, and anomaly flags |
| `POST` | `/api/sms/incoming` | JWT or `x-webhook-secret` | Parse and validate an Indian UPI/bank alert; return `{ ignored, reason }` for rejected/duplicate messages or the saved transaction for accepted alerts |

Anomaly flags use a per-category historical median: a transaction is flagged when at least three expenses exist in that category and its amount is more than three times the median.

## Validation and scripts

```powershell
cd frontend
npm run lint
npm run build
```

The backend currently provides `npm start` and `npm run dev`; it does not define a test script.

## Configuration and secret handling

- Do not commit `backend/.env`, root `.env`, or API credentials.
- `backend/.env.example` contains placeholders only.
- The root `.gitignore` excludes environment files, `node_modules`, generated frontend output, and logs.
