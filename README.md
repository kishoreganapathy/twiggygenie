# Twiggy Genie 🍽️
### AI-Powered Food Discovery & Ordering Assistant

Twiggy Genie is an AI-powered food ordering assistant that helps users discover restaurants, explore dishes based on dietary preferences, manage their carts, and preview orders through natural conversation.

Built with **LangGraph, Groq, Model Context Protocol (MCP), FastAPI, Next.js, and PostgreSQL**, Twiggy Genie connects conversational AI with real commerce operations while prioritising food safety and user control.

## 🚀 Live Application

**Live Demo:** https://twiggy-genie-wine-nine.vercel.app/

**GitHub Repository:** https://github.com/kishoreganapathy/twiggygenie

| Service | URL |
|---|---|
| Frontend | https://twiggy-genie-wine-nine.vercel.app/ |
| Agent Health | https://twiggy-genie-agent-187q.onrender.com/health |
| Backend Health | https://twiggy-genie-backend-6lge.onrender.com/health |
| MCP Server | https://twiggy-genie-mcp-qbs7.onrender.com/mcp |

## 💡 The Problem

Traditional food ordering applications require users to manually browse restaurants, compare menus, check dietary preferences, and manage their orders.

For users with dietary restrictions or food allergies, this process can be particularly challenging.

Twiggy Genie brings these interactions into a conversational experience, allowing users to express what they want in natural language while the system coordinates restaurant discovery, menu retrieval, food-safety checks, and cart operations.

## ✨ Key Features

### Conversational Food Discovery
- Discover restaurants using natural-language requests.
- Search by city, cuisine, availability, rating, and price band.
- Retrieve restaurant menus through MCP tools.
- Find dishes matching vegetarian and Jain preferences.
- Apply price filters to menu discovery.

### Food Safety & Dietary Awareness
- Uses the authenticated user's dietary profile.
- Supports allergen-aware food discovery.
- Enforces backend food-safety validation.
- Treats unknown or incomplete allergen metadata conservatively.
- Prevents unsafe dishes from being treated as safe recommendations or additions.

### Cart & Ordering
- Add dishes to the shopping cart.
- View and manage cart contents.
- Preview order details and payable amounts.
- Require explicit user approval before order placement.
- Track and cancel orders through the commerce API.

### AI Agent Architecture
- LangGraph-based agent orchestration.
- Groq-hosted language model.
- Remote authenticated MCP integration.
- Multi-turn conversational context.
- Backend API integration for real commerce operations.

## 🏗️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Vercel AI SDK |
| Agent Service | Python, FastAPI, LangGraph |
| Language Model | Groq, `openai/gpt-oss-20b` |
| Tool Integration | Model Context Protocol, Python MCP SDK |
| MCP Client | LangChain MCP Adapters |
| Backend | Node.js, Express.js |
| Database | PostgreSQL, Prisma ORM |
| Deployment | Vercel, Render, Neon |

## 🧩 System Architecture

```text
                 USER
                   |
                   v
          Next.js Frontend
                   |
                   v
          FastAPI Agent Service
                   |
             LangGraph Agent
                   |
              Groq LLM
                   |
                   v
           MCP Client Adapter
                   |
                   v
          Remote MCP Server
                   |
             Authenticated
              MCP Tools
                   |
                   v
          Express Commerce API
                   |
                   v
             Prisma ORM
                   |
                   v
             PostgreSQL
```

The LLM interprets user requests and selects appropriate tools. The MCP server exposes authenticated commerce capabilities, while the backend remains responsible for business rules, data validation, and food-safety enforcement.

For a detailed explanation, see [`architecture.md`](./architecture.md).

## 🔧 MCP Tools

The MCP server exposes commerce operations to the AI agent.

| Tool | Responsibility |
|---|---|
| `search_restaurants` | Search restaurants using supported filters |
| `get_menu` | Retrieve restaurant dishes with dietary and price filters |
| `add_to_cart` | Add dishes to the cart |
| `remove_from_cart` | Remove cart items |
| `view_cart` | Retrieve cart contents |
| `preview_order` | Calculate and preview an order |
| `place_order` | Place an order after explicit approval |
| `track_order` | Retrieve order status |
| `cancel_order` | Cancel an eligible order |
| `add_user_allergens` | Update the user's allergen restrictions |

## 🛡️ Safety & User Confirmation

Food safety and user consent are treated as backend responsibilities, not merely instructions to the language model.

- Allergen checks are enforced by the commerce backend.
- Unknown or incomplete allergen metadata is handled conservatively.
- The agent does not override backend safety decisions.
- Order previews are separate from order placement.
- The application requires explicit approval before invoking the order-placement operation.

## 📁 Project Structure

```text
twiggy-genie/
│
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── scripts/
│   └── package.json
│
├── mcp-server/
│   ├── server.py
│   └── requirements.txt
│
├── agent-service/
│   ├── main.py
│   ├── requirements.txt
│   └── .env.example
│
├── genie-web/
│   ├── src/
│   │   └── app/
│   ├── package.json
│   └── .env.example
│
├── dataset/
│
├── architecture.md
└── README.md
```

## ⚙️ Local Development Setup

### Prerequisites

- Node.js and npm
- Python 3.10+
- PostgreSQL database
- Groq API key

### 1. Clone the repository

```bash
git clone https://github.com/kishoreganapathy/twiggygenie.git
cd twiggygenie
```

### 2. Configure the backend

Navigate to `backend/`, install dependencies, and configure the database environment variables using the backend's environment example.

```bash
cd backend
npm install
npx prisma generate
npx prisma migrate deploy
```

Seed the database using the project's seed script:

```bash
npm run seed
```

Start the backend:

```bash
npm start
```

### 3. Configure the MCP server

Navigate to `mcp-server/`, install Python dependencies, and configure the backend API URL.

```bash
cd mcp-server
pip install -r requirements.txt
python server.py
```

### 4. Configure the agent service

Navigate to `agent-service/`, install dependencies, and configure the required environment variables.

```bash
pip install -r requirements.txt
python main.py
```

Required configuration includes:

```env
GROQ_API_KEY=your_groq_api_key
GROQ_MODEL=openai/gpt-oss-20b
MCP_SERVER_URL=http://127.0.0.1:8000/mcp
```

Configure the backend API URL according to the agent's environment configuration.

### 5. Configure the frontend

Navigate to `genie-web/` and install dependencies.

```bash
npm install
```

Configure the agent service URL:

```env
AGENT_SERVICE_URL=http://127.0.0.1:8001
```

Start the frontend:

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

> Keep credentials in environment variables. Never commit `.env` files, API keys, bearer tokens, or database credentials.

## 🔐 Authentication

The application uses bearer-token authentication to associate commerce requests with the authenticated user.

The agent service forwards the user's authorization token when connecting to the remote MCP server. The MCP server uses the token when communicating with the backend API.

User profile information is retrieved from the backend and used to provide relevant dietary and location context to the agent.

## ☁️ Deployment

| Component | Hosting |
|---|---|
| Next.js frontend | Vercel |
| FastAPI agent | Render |
| Remote MCP server | Render |
| Express backend | Render |
| PostgreSQL database | Neon |

Each service is independently deployable and communicates through configured service URLs.

## 🎯 Engineering Highlights

- Separated conversational reasoning from commerce business logic.
- Integrated AI agents with external operations through MCP.
- Implemented authenticated, user-specific tool execution.
- Enforced food-safety rules at the backend layer.
- Designed explicit order confirmation to prevent unintended purchases.
- Used a multi-service architecture to separate frontend, agent, MCP, and backend responsibilities.

## 🔮 Future Improvements

- Deterministic multi-restaurant menu discovery.
- Rich dish cards with restaurant details and prices.
- More comprehensive automated integration tests.
- Improved observability and agent execution tracing.
- Persistent conversational memory across service restarts.
- More advanced dietary and ingredient-based recommendations.

## 👨‍💻 Author

Developed as an individual project for the **AccioJob India AI Open – Round 2 Build Challenge**.

**Repository:** https://github.com/kishoreganapathy/twiggygenie

---

*Twiggy Genie — Better food discovery through conversational AI, connected tools, and safety-first engineering.*
