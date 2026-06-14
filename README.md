# MyNet ISP Billing System v2.0

A full-featured ISP billing and management platform with AI chatbot, automated SMS, ticket management, and payment integration for Bangladesh ISPs.

---

## Features

- **Dashboard** — Real-time stats, revenue charts, zone overview, AI insights
- **Customer Management** — Add, edit, suspend, activate; PPPoE username support
- **Billing Engine** — Auto invoice generation, bKash/Nagad/Cash payments
- **AI Chatbot** — Bangla + English, voice input, context-aware (Claude API)
- **Ticket System** — AI auto-classification, priority detection, reply suggestions
- **SMS Automation** — Due reminders, payment confirmation, expiry alerts (Bangla/English)
- **Zone / NAS** — Multi-zone Mikrotik + FreeRADIUS integration
- **Reports** — Revenue, customers, tickets, SMS reports with charts
- **Role-based Access** — Admin, Manager, Collector, Support roles
- **Cron Jobs** — Auto suspend overdue, auto renewal invoices, daily SMS

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js 20 + Express |
| Database | PostgreSQL 15 |
| Cache | Redis 7 |
| AI | Anthropic Claude (claude-sonnet-4-6) |
| Frontend | React 18 + Recharts |
| SMS | SSL Wireless Bangladesh |
| Payments | bKash Tokenized / Nagad |
| DevOps | Docker + Docker Compose |

---

## Quick Start (Docker)

```bash
# 1. Clone / extract the project
cd isp-billing

# 2. Copy env file and fill in your keys
cp backend/.env.example backend/.env
# Edit backend/.env with your ANTHROPIC_API_KEY, SMS keys, bKash keys

# 3. Start everything
docker-compose up -d

# 4. Run database migrations
docker-compose exec backend node src/utils/migrate.js

# 5. Open in browser
# Frontend: http://localhost:3000
# Backend API: http://localhost:5000
```

---

## Manual Setup (Development)

### Backend

```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your credentials

# Start PostgreSQL and Redis first, then:
node src/utils/migrate.js    # Create tables + seed data
npm run dev                  # Start dev server with nodemon
```

### Frontend

```bash
cd frontend
npm install
npm start                    # Starts on http://localhost:3000
```

---

## Default Login

| Field | Value |
|-------|-------|
| Email | admin@mynetisp.com |
| Password | Admin@1234 |

**Change password immediately after first login!**

---

## Environment Variables (backend/.env)

```env
# Required
ANTHROPIC_API_KEY=sk-ant-...        # Get from console.anthropic.com
JWT_SECRET=your_long_random_secret

# Database
DB_HOST=localhost
DB_PASSWORD=your_postgres_password

# SMS (SSL Wireless Bangladesh)
SMS_API_TOKEN=your_ssl_token
SMS_SID=your_sms_sid

# bKash (optional)
BKASH_APP_KEY=...
BKASH_APP_SECRET=...
BKASH_USERNAME=...
BKASH_PASSWORD=...
```

---

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/login | Login |
| GET | /api/dashboard | Dashboard stats |
| GET | /api/customers | List customers |
| POST | /api/customers | Create customer |
| GET | /api/invoices | List invoices |
| POST | /api/payments | Record payment |
| GET | /api/tickets | List tickets |
| POST | /api/chat/message | AI chat |
| POST | /api/sms/send-bulk-due | Send bulk due reminders |
| GET | /api/reports | Generate reports |

---

## SMS Gateway Setup (Bangladesh)

1. Register at **ssl.com.bd** or **bulksmsprovider.com.bd**
2. Get API token and SID
3. Set in `backend/.env`:
   ```
   SMS_API_URL=https://msms.sslwireless.com/api/v3/send-sms
   SMS_API_TOKEN=your_token
   SMS_SID=your_sid
   ```

---

## AI Chatbot Setup

1. Get API key from [console.anthropic.com](https://console.anthropic.com)
2. Set `ANTHROPIC_API_KEY` in `backend/.env`
3. Chatbot supports:
   - English and Bangla (বাংলা)
   - Voice input (Web Speech API)
   - Context-aware responses (customer data, billing, tickets)

---

## Cron Jobs (Auto-Scheduled)

| Time | Job |
|------|-----|
| 8:00 AM daily | Expiry warnings (3 days before) |
| 9:00 AM daily | Due payment reminders |
| 10:00 AM daily | Auto-suspend overdue customers |
| Midnight daily | Auto-renewal invoice generation |
| Every hour | SMS queue processing |

---

## Project Structure

```
isp-billing/
├── backend/
│   ├── config/
│   │   └── database.js          # PostgreSQL pool
│   ├── src/
│   │   ├── index.js             # Express server entry
│   │   ├── controllers/         # Business logic
│   │   │   ├── authController.js
│   │   │   ├── customerController.js
│   │   │   ├── billingController.js
│   │   │   ├── ticketController.js
│   │   │   ├── dashboardController.js
│   │   │   └── chatController.js
│   │   ├── routes/              # API routes
│   │   ├── middleware/
│   │   │   └── auth.js          # JWT middleware
│   │   ├── services/
│   │   │   ├── aiService.js     # Claude AI integration
│   │   │   ├── smsService.js    # SSL Wireless SMS
│   │   │   └── cronService.js   # Scheduled jobs
│   │   └── utils/
│   │       ├── migrate.js       # DB migrations
│   │       ├── helpers.js       # Code generators
│   │       └── logger.js        # Winston logger
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── index.html
│   └── src/
│       ├── App.jsx              # Routes
│       ├── hooks/
│       │   └── useAuth.js       # Auth context
│       ├── utils/
│       │   └── api.js           # Axios client
│       ├── components/
│       │   ├── layout/
│       │   │   └── Layout.jsx   # Sidebar + topbar
│       │   └── chat/
│       │       └── AIChatbot.jsx # Floating AI chat
│       └── pages/
│           ├── Login.jsx
│           ├── Dashboard.jsx
│           ├── Customers.jsx
│           ├── CustomerDetail.jsx
│           ├── Billing.jsx
│           ├── Tickets.jsx
│           ├── TicketDetail.jsx
│           ├── Zones.jsx
│           ├── SMS.jsx
│           ├── Reports.jsx
│           ├── Settings.jsx
│           └── Users.jsx
├── docker-compose.yml
└── README.md
```

---

## Support

Built for Bangladesh ISPs. For support, open an issue or contact your developer.
