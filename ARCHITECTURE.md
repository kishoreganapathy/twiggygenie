# Twiggy Genie – System Architecture

## 1. Overview

Twiggy Genie is a multi-service AI-powered food ordering system that combines conversational AI, agent orchestration, the Model Context Protocol (MCP), and a backend commerce platform.

The architecture separates natural-language understanding from business operations.

The AI agent interprets user intent and coordinates tools. The MCP server exposes commerce operations through a standardised tool interface. The Express backend owns the actual business logic, persistence, validation, and food-safety enforcement.

### Architectural Goals

1. Enable natural-language restaurant and dish discovery.
2. Connect AI agents to commerce operations through MCP.
3. Keep business rules independent of LLM decisions.
4. Enforce user authentication across service boundaries.
5. Treat dietary restrictions and allergen safety conservatively.
6. Require explicit user confirmation before placing orders.
7. Keep services independently deployable and maintainable.

## 2. High-Level Architecture

```mermaid
flowchart TD
    U[User]

    FE[Next.js Frontend]
    AG[FastAPI Agent Service]
    LG[LangGraph Orchestration]
    LLM[Groq LLM]

    MCPC[Python MCP Client]
    MCP[Remote MCP Server]

    API[Express Commerce API]
    PR[Prisma ORM]
    DB[(PostgreSQL - Neon)]

    U --> FE
    FE --> AG
    AG --> LG
    LG <--> LLM
    LG --> MCPC
    MCPC <--> MCP
    MCP --> API
    API --> PR
    PR --> DB
```

## 3. Service Responsibilities

### 3.1 Frontend – Next.js

**Location:** `genie-web/`

**Responsibilities:**

- Provides the user-facing conversational interface.
- Accepts user messages and evaluation bearer tokens.
- Maintains frontend conversation state.
- Sends chat requests to the agent service.
- Displays assistant responses.
- Keeps authentication tokens in application state rather than persistent browser storage.

**Communication:**

The frontend communicates with the FastAPI agent through a Next.js API route.

The API route forwards the user's bearer token and message to the agent service.

### 3.2 Agent Service – FastAPI and LangGraph

**Location:** `agent-service/`

**Responsibilities:**

- Exposes the chat API.
- Validates incoming bearer-token authentication.
- Retrieves the authenticated user's profile from the backend.
- Builds a system prompt using user-specific context.
- Connects to the remote MCP server.
- Discovers available MCP tools.
- Uses LangGraph to orchestrate multi-step agent execution.
- Uses Groq as the language model provider.
- Maintains conversational checkpoint state.
- Coordinates order-preview and confirmation workflows.

**Agent Flow:**

1. Receive the user's message.
2. Validate the authorization header.
3. Derive a user-specific conversation key.
4. Retrieve the user's profile.
5. Connect to the authenticated MCP server.
6. Obtain the available tools.
7. Construct the agent with the appropriate system prompt.
8. Execute the conversation through LangGraph.
9. Return the assistant's response.

**Model Configuration:**

- Provider: Groq
- Model: `openai/gpt-oss-20b`
- Orchestration: LangGraph ReAct agent
- Tool integration: LangChain MCP Adapters

The agent is responsible for interpreting intent and selecting tools. It is not the source of truth for prices, availability, or food-safety decisions.

### 3.3 MCP Server – Python MCP SDK

**Location:** `mcp-server/`

**Responsibilities:**

- Exposes commerce operations as MCP tools.
- Provides a remote Streamable HTTP MCP endpoint.
- Receives authenticated requests from the agent.
- Forwards the user's bearer token to the backend.
- Converts MCP tool arguments into backend API requests.
- Returns backend results to the agent.

**Transport:**

Streamable HTTP.

**Endpoint:**

`/mcp`

**Authentication:**

The MCP client supplies an authorization bearer token. The server forwards the token when invoking protected backend endpoints.

The MCP server acts as the integration layer between the AI agent and the commerce backend. It does not replace backend business validation.

### 3.4 Commerce Backend – Node.js and Express

**Location:** `backend/`

**Responsibilities:**

- Exposes REST API endpoints for commerce operations.
- Validates request parameters and payloads.
- Authenticates users.
- Retrieves and updates user profiles.
- Searches restaurants.
- Retrieves restaurant menus.
- Manages shopping carts.
- Calculates order pricing.
- Validates allergen and dietary restrictions.
- Creates and manages orders.
- Tracks and cancels eligible orders.

**Technology:**

- Node.js
- Express.js
- Prisma ORM
- PostgreSQL

The backend is the authoritative layer for commerce data, validation, pricing, and food-safety decisions.

### 3.5 Database – PostgreSQL

**Hosting:** Neon

The database stores the application's commerce and user data.

Primary data domains include:

- Users and user profiles
- Restaurants
- Dishes
- Allergen categories
- Dish-allergen relationships
- Shopping carts and cart items
- Orders and order-related information

Prisma provides database access and schema management.

The project uses migrations to manage database schema changes and a seed process to import restaurant and dish datasets.

## 4. MCP Tool Architecture

The MCP server exposes tools that allow the agent to interact with the commerce backend.

| Tool | Purpose |
|---|---|
| `search_restaurants` | Search restaurants using supported filters |
| `get_menu` | Retrieve dishes from a restaurant |
| `add_to_cart` | Add dishes to a cart |
| `remove_from_cart` | Remove dishes from a cart |
| `view_cart` | Retrieve cart contents |
| `preview_order` | Calculate order totals and preview the order |
| `place_order` | Create an order |
| `track_order` | Retrieve order status |
| `cancel_order` | Cancel an eligible order |
| `add_user_allergens` | Add allergen restrictions to the user profile |

### Restaurant Discovery

The restaurant search operation supports filters such as:

- City
- Cuisine
- Availability
- Minimum rating
- Price band
- Text search

Dietary filtering is performed at the menu level rather than assuming that an entire restaurant is vegetarian or Jain.

### Menu Retrieval

The `get_menu` tool supports:

- Restaurant ID
- Vegetarian or non-vegetarian type
- Minimum and maximum price
- Spice level
- Jain-friendly filter
- Availability
- Dish search
- Pagination
- Sorting

This separation allows the system to search restaurants first and then inspect their actual menu items.

## 5. Food Safety Architecture

Food safety is enforced by the backend rather than relying exclusively on the language model.

### Safety Principles

1. User dietary restrictions are retrieved from the authenticated profile.
2. Allergen restrictions are applied during food-safety validation.
3. Dish allergen metadata is evaluated before a dish is considered safe.
4. Unknown, missing, or incomplete allergen metadata is not treated as proof of safety.
5. Backend safety decisions cannot be overridden by the agent.
6. Unsafe dishes must not be added to the cart.

### Fail-Closed Behaviour

The system follows a conservative approach:

- Known conflicting allergen information results in rejection.
- Unknown or incomplete allergen information requires review.
- Missing safety information must never be interpreted as allergen-free.

This is an important distinction: a dish being labelled vegetarian does not automatically make it safe for someone with a food allergy.

## 6. Cart and Order Lifecycle

```mermaid
flowchart TD
    A[User requests food]
    B[Discover restaurants]
    C[Retrieve restaurant menus]
    D[Apply dietary and safety checks]
    E[Recommend suitable dishes]
    F[User selects dishes]
    G[Add dishes to cart]
    H[View cart]
    I[Preview order and pricing]
    J{Explicit user approval?}
    K[Place order]
    L[Return order details]
    M[Wait for further user input]

    A --> B
    B --> C
    C --> D
    D --> E
    E --> F
    F --> G
    G --> H
    H --> I
    I --> J
    J -- Yes --> K
    K --> L
    J -- No --> M
```

### Order Confirmation

Order placement is intentionally separated from ordinary LLM tool selection.

The application retains the actual `place_order` tool outside the model's available tool list.

The agent can preview the order and prepare a confirmation workflow. The application invokes order placement only after receiving explicit approval and validating the pending confirmation.

This prevents an LLM from independently deciding to complete a purchase.

## 7. Authentication and Security

### Bearer Token Propagation

```text
Frontend
   |
   | Authorization: Bearer <token>
   v
Agent Service
   |
   | Authorization: Bearer <token>
   v
MCP Server
   |
   | Authorization: Bearer <token>
   v
Commerce Backend
```

### Security Measures

- Protected backend endpoints require authentication.
- The agent validates bearer-token input.
- The MCP server forwards authentication credentials to the backend.
- Conversation identifiers are isolated using a user-specific hashed session key.
- The frontend avoids persisting evaluation tokens in local storage.
- Sensitive configuration is provided through environment variables.
- Secrets and environment files must not be committed to source control.

## 8. Conversation State

LangGraph uses a checkpointing mechanism to preserve conversation context.

The agent derives a session key using a hash of the user token and conversation identifier.

This helps isolate conversational state between users and conversations without using the raw token as the checkpoint identifier.

The current implementation uses in-memory checkpointing. Consequently, conversation checkpoint data is not guaranteed to survive agent service restarts.

## 9. Deployment Architecture

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Agent Service | Render |
| MCP Server | Render |
| Commerce Backend | Render |
| PostgreSQL | Neon |

Each service has its own deployment configuration and environment variables.

### Service Communication

- Frontend → Agent: HTTPS
- Agent → MCP: Streamable HTTP over HTTPS
- MCP → Backend: HTTPS REST API
- Backend → Database: Prisma/PostgreSQL connection

### Environment Configuration

The application uses environment variables for deployment-specific configuration.

Agent configuration includes:

- `GROQ_API_KEY`
- `GROQ_MODEL`
- `MCP_SERVER_URL`
- `BACKEND_API_URL`

MCP configuration includes:

- `BACKEND_API_URL`
- Host and port configuration

Frontend configuration includes:

- `AGENT_SERVICE_URL`

Backend configuration includes:

- `DATABASE_URL`
- `JWT_SECRET`
- `NODE_ENV`
- Order and pricing configuration

Actual credentials must never be stored in this document or committed to Git.

## 10. Engineering Decisions

### Why LangGraph?

LangGraph provides a structured way to orchestrate multi-step agent workflows and coordinate tool execution.

### Why Groq?

Groq provides hosted LLM inference and allows the project to use a capable model without operating its own inference infrastructure.

### Why MCP?

MCP provides a standardised interface between the agent and external commerce operations.

It separates tool definitions and execution from the LLM provider and the frontend.

### Why a Separate MCP Server?

The separate MCP service keeps AI tool integration independent of the commerce backend.

It also allows the agent to discover and invoke tools through a consistent interface.

### Why Keep Business Logic in the Backend?

LLMs can interpret intent, but they should not be trusted to enforce financial, security, or food-safety rules.

The backend remains authoritative for validation, pricing, persistence, and safety decisions.

### Why Explicit Order Confirmation?

Placing an order creates a real commerce operation. Requiring explicit approval gives the user control and prevents unintended purchases.

## 11. Current Limitations and Future Work

Potential improvements include:

- Deterministic multi-restaurant menu discovery.
- Persistent conversation storage.
- Automated end-to-end tests across all deployed services.
- Better tool execution tracing and observability.
- Richer frontend presentation of restaurant and dish results.
- Improved recovery from temporary service failures.
- More comprehensive safety and dietary test coverage.

## 12. Summary

Twiggy Genie combines conversational AI with a modular commerce architecture.

The frontend provides the user experience, LangGraph coordinates reasoning, Groq powers language understanding, MCP connects the agent to commerce operations, and the backend enforces business rules and food-safety validation.

The central architectural principle is:

**Use AI to understand and coordinate. Use deterministic backend systems to validate, protect, and execute.**
