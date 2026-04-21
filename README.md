# Blockchain-Based Case Filing & Hearing History System

> Production-ready, tamper-proof judicial case management built on Ethereum (PBFT) + IPFS + React.

---

## Table of Contents
1. [Overview](#overview)
2. [System Architecture](#system-architecture)
3. [Technology Stack](#technology-stack)
4. [Project Structure](#project-structure)
5. [Smart Contracts](#smart-contracts)
6. [Quick Start — Local Development](#quick-start)
7. [PBFT Network Setup (Hyperledger Besu)](#pbft-network-setup)
8. [Contract Deployment](#contract-deployment)
9. [Backend API](#backend-api)
10. [Frontend](#frontend)
11. [IPFS Integration](#ipfs-integration)
12. [Role-Based Access Control](#role-based-access-control)
13. [DAO Governance](#dao-governance)
14. [Security](#security)
15. [Testing](#testing)
16. [Production Deployment (Docker)](#production-deployment)
17. [API Reference](#api-reference)
18. [Environment Variables](#environment-variables)

---

## Overview

This system replaces centralized judicial databases with a **blockchain-anchored, append-only record system**. Every case filing, hearing outcome, and judgment is:

- Hashed and stored immutably on a permissioned Ethereum blockchain
- Associated with IPFS-stored documents (petition PDFs, court orders, signed judgments)
- Verifiable by any authorized stakeholder without risk of tampering
- Governed by a DAO contract for system-level administrative changes

### Key Properties
| Property | How it's achieved |
|---|---|
| Tamper-proof | Ethereum immutable ledger — block hash chain |
| Transparency | Public cases viewable without login |
| Integrity | IPFS CIDs stored on-chain; any doc change = different CID |
| Accountability | All actions emit on-chain events with timestamps + actor address |
| Privacy | Role-based access; private cases require auth |
| Governance | DAO with on-chain voting for system changes |

---

## System Architecture

```
┌─────────────────────────────────────────────────┐
│            React Frontend (MetaMask)            │
│  Judge │ Lawyer │ Clerk │ Auditor │ Public      │
└────────────────────┬────────────────────────────┘
                     │ REST / JWT
┌────────────────────▼────────────────────────────┐
│         Node.js / Express Backend API           │
│   Event Listener │ IPFS Service │ Auth          │
└──────────┬────────────────────────┬─────────────┘
           │ ethers.js              │ IPFS HTTP
┌──────────▼───────────┐  ┌─────────▼────────────┐
│  Ethereum PBFT Net   │  │      IPFS Node        │
│  (Hyperledger Besu)  │  │   Documents stored    │
│  4 validator nodes   │  │   CIDs on-chain       │
│                      │  └──────────────────────┘
│  ┌─────────────────┐ │
│  │  CaseRegistry   │ │  ┌──────────────────────┐
│  │  HearingHistory │ │  │    PostgreSQL         │
│  │  JudicialDAO    │ │  │  Off-chain index      │
│  └─────────────────┘ │  │  Fast search/filter   │
└──────────────────────┘  └──────────────────────┘
```

---

## Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Smart Contracts | Solidity 0.8.20 + OpenZeppelin 5 | Business logic, immutable storage |
| Blockchain | Hyperledger Besu (IBFT2/PBFT) | Permissioned Ethereum network |
| Contract Tools | Hardhat + ethers.js | Compile, test, deploy |
| Storage | IPFS (go-ipfs) | Off-chain document storage |
| Backend | Node.js 20 + Express 4 | REST API, event indexer |
| ORM | Sequelize + PostgreSQL 16 | Off-chain search index |
| Cache / Queue | Redis 7 | Sessions, job queue |
| Frontend | React 18 + React Router 6 | User portals |
| Wallet | MetaMask + ethers.js 5 | Transaction signing |
| Auth | JWT + EIP-191 wallet signatures | Dual auth modes |
| Proxy | Nginx | TLS, rate limiting, routing |
| Containers | Docker + Docker Compose | Full-stack orchestration |

---

## Project Structure

```
judicial-blockchain/
├── contracts/
│   ├── CaseRegistry.sol          # Case filing + status lifecycle
│   ├── HearingHistory.sol        # Append-only hearing log
│   └── JudicialDAO.sol           # On-chain governance
│
├── scripts/
│   └── deploy.js                 # Hardhat deployment script
│
├── test/
│   └── CaseRegistry.test.js      # Contract unit tests
│
├── backend/
│   ├── src/
│   │   ├── app.js                # Express entry point
│   │   ├── routes/
│   │   │   ├── cases.js          # Case CRUD endpoints
│   │   │   ├── hearings.js       # Hearing endpoints
│   │   │   ├── auth.js           # Login / wallet auth
│   │   │   ├── dao.js            # DAO proposal endpoints
│   │   │   └── ipfs.js           # IPFS upload/verify
│   │   ├── services/
│   │   │   ├── blockchainService.js   # ethers.js contract calls
│   │   │   ├── ipfsService.js         # IPFS upload/retrieval
│   │   │   ├── eventListener.js       # On-chain event indexer
│   │   │   └── notificationService.js # Email/SMS notifications
│   │   ├── middleware/
│   │   │   ├── auth.js           # JWT + wallet auth middleware
│   │   │   └── errorHandler.js   # Global error handler
│   │   └── models/
│   │       └── index.js          # Sequelize models (User, CaseIndex, etc.)
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx               # Routes + providers
│   │   ├── context/
│   │   │   ├── Web3Context.jsx   # MetaMask + contract instances
│   │   │   └── AuthContext.jsx   # JWT auth state
│   │   ├── pages/
│   │   │   ├── FileCasePage.jsx  # 4-step case filing wizard
│   │   │   ├── CaseDetailPage.jsx# Case detail + hearing timeline
│   │   │   ├── CaseListPage.jsx  # Search + filter cases
│   │   │   ├── HearingPage.jsx   # Log a hearing outcome
│   │   │   ├── AuditPage.jsx     # Blockchain audit trail
│   │   │   ├── DAOPage.jsx       # DAO proposals + voting
│   │   │   └── PublicViewPage.jsx# Unauthenticated public view
│   │   └── abi/                  # Auto-generated contract ABIs
│   ├── Dockerfile
│   └── package.json
│
├── deployment/
│   ├── besu/
│   │   └── genesis.json          # IBFT2 genesis for 4-node PBFT
│   ├── nginx/
│   │   └── nginx.conf            # Reverse proxy + TLS
│   └── addresses.json            # Generated after deploy
│
├── docker-compose.yml            # Full-stack orchestration
├── hardhat.config.js
├── package.json
├── .env.example
└── README.md
```

---

## Smart Contracts

### CaseRegistry.sol
Core contract for filing and managing cases.

**Key functions:**
```solidity
// File a new case (LAWYER_ROLE or CLERK_ROLE)
function fileCase(
  string caseNumber, string title, string caseType,
  string ipfsCID, string courtId, bool isPublic,
  Party[] parties
) external returns (uint256 caseId)

// Update status (JUDGE_ROLE or CLERK_ROLE)
function updateStatus(uint256 caseId, CaseStatus newStatus) external

// Update IPFS document CID (LAWYER_ROLE or CLERK_ROLE)
function updateDocuments(uint256 caseId, string newIpfsCID) external
```

**Events emitted:**
- `CaseFiled(caseId, caseNumber, filedBy, caseType, timestamp)`
- `CaseStatusUpdated(caseId, oldStatus, newStatus, updatedBy, timestamp)`
- `CaseDocumentUpdated(caseId, newIpfsCID, updatedBy, timestamp)`

### HearingHistory.sol
Append-only ledger of hearing outcomes.

**Key function:**
```solidity
function logHearing(
  uint256 caseId, uint256 scheduledAt, uint256 actuallyHeldAt,
  uint256 nextHearingDate, address presidingJudge,
  HearingOutcome outcome, string orderSummary, string ipfsCID
) external returns (uint256 hearingId)
```

### JudicialDAO.sol
On-chain governance for system changes.

**Proposal lifecycle:** Active → Passed/Rejected/Expired → Executed

---

## Quick Start

### Prerequisites
- Node.js 20+
- Docker + Docker Compose
- MetaMask browser extension
- (optional) Go-IPFS daemon

### 1. Clone & Install
```bash
git clone https://github.com/your-org/judicial-blockchain
cd judicial-blockchain
cp .env.example .env
# Edit .env with your values

npm run install:all
```

### 2. Start local Ethereum node
```bash
npx hardhat node
```

### 3. Compile & Deploy contracts
```bash
npm run compile
npm run deploy:local
# Outputs deployment/addresses.json and frontend/src/abi/*.json
```

### 4. Start backend
```bash
npm run backend:dev
```

### 5. Start frontend
```bash
npm run frontend:dev
# Open http://localhost:3000
```

---

## PBFT Network Setup (Hyperledger Besu)

```bash
# 1. Generate node keys
for i in 1 2 3 4; do
  mkdir -p deployment/besu/node$i
  besu --data-path=deployment/besu/node$i public-key export-address \
    > deployment/besu/node$i/address
done

# 2. Generate IBFT2 extra data (paste all 4 validator addresses)
besu rlp encode --type=IBFT_EXTRA_DATA \
  --validators=[<addr1>,<addr2>,<addr3>,<addr4>]

# 3. Paste extraData output into deployment/besu/genesis.json
# 4. Replace REPLACE_WITH_* placeholders in genesis.json

# 5. Start network
docker-compose up besu-node1 besu-node2 besu-node3 besu-node4 -d
```

---

## Contract Deployment

```bash
# Deploy to local Hardhat node
npm run deploy:local

# Deploy to PBFT network
npm run deploy:pbft

# Deploy to Sepolia testnet
npm run deploy:sepolia
```

After deployment, `deployment/addresses.json` and `frontend/src/abi/*.json` are generated automatically.

---

## Backend API

### Base URL
```
http://localhost:4000/api
```

### Authentication
All endpoints require `Authorization: Bearer <JWT>` except `/auth/*` and `/public/*`.

```bash
# Login (email/password)
POST /api/auth/login
{ "email": "judge@court.gov", "password": "..." }

# Login (MetaMask wallet)
GET  /api/auth/nonce/:walletAddress
POST /api/auth/wallet
{ "walletAddress": "0x...", "signature": "0x...", "nonce": "abc123" }
```

### Key Endpoints

```
POST   /api/cases                           File a new case
GET    /api/cases                           Search cases
GET    /api/cases/:id                       Get case details
PATCH  /api/cases/:id/status               Update case status
PATCH  /api/cases/:id/documents            Update IPFS CID
GET    /api/cases/:id/audit-trail          On-chain event history

POST   /api/hearings                        Log a hearing
GET    /api/hearings?caseId=X              List hearings for case
GET    /api/hearings/case/:id/chain        Fetch from blockchain (tamper-proof)
GET    /api/hearings/case/:id/verify       Verify DB matches chain

POST   /api/ipfs/upload                    Upload documents to IPFS
GET    /api/ipfs/verify/:cid              Verify document integrity

GET    /api/dao/proposals                  List DAO proposals
POST   /api/dao/proposals                  Create proposal
POST   /api/dao/proposals/:id/vote        Cast vote
POST   /api/dao/proposals/:id/execute     Execute passed proposal
```

---

## Role-Based Access Control

| Role | Capabilities |
|---|---|
| **admin** | Grant roles, pause contracts, create DAO proposals |
| **judge** | Update case status, log hearing outcomes, sign judgments |
| **lawyer** | File cases, update documents, view assigned cases |
| **clerk** | File cases, update status, log hearings, manage records |
| **auditor** | View all cases/hearings/audit trails (read-only) |
| **public** | View publicly-marked judgments only |

Roles are enforced **both** at the smart contract level (Solidity `AccessControl`) and at the API level (`authorize()` middleware).

---

## Security

- **Smart contract**: OpenZeppelin `AccessControl`, `ReentrancyGuard`, `Pausable`
- **API**: JWT + EIP-191 wallet signatures, rate limiting, Helmet headers
- **Transport**: TLS via Nginx, HSTS
- **Secrets**: All keys in environment variables, never committed
- **PBFT network**: Permissioned — only whitelisted nodes can validate
- **Input validation**: `express-validator` on all API inputs
- **Audit log**: Every on-chain event is indexed with actor, timestamp, tx hash

### Recommended: Security audit checklist
- [ ] Run Slither: `npm run slither`
- [ ] Run contract unit tests with coverage: `npm run test:coverage`
- [ ] Review OpenZeppelin upgrade compatibility if upgrading
- [ ] Rotate RELAYER_PRIVATE_KEY periodically
- [ ] Enable database SSL in production (set `DATABASE_URL` with `?ssl=true`)

---

## Testing

```bash
# Smart contract tests
npm test

# With gas report
npm run gas-report

# With coverage
npm run test:coverage

# Backend API tests
npm --prefix backend test

# Lint Solidity
npm run lint
```

---

## Production Deployment

```bash
# 1. Set all values in .env
cp .env.example .env

# 2. Build and start everything
docker-compose up -d --build

# 3. Deploy contracts (one-time)
docker-compose run --rm deployer

# 4. Check logs
docker-compose logs -f backend

# 5. Access
# Frontend:      http://localhost:3000
# API:           http://localhost:4000
# Block explorer:http://localhost:25000
# IPFS gateway:  http://localhost:8080
```

---

## Environment Variables

See `.env.example` for the full list. Critical ones:

| Variable | Description |
|---|---|
| `RPC_URL` | Ethereum node RPC endpoint |
| `DEPLOY_PRIVATE_KEY` | Wallet used for contract deployment |
| `RELAYER_PRIVATE_KEY` | Backend wallet for signing txs |
| `JWT_SECRET` | JWT signing secret (min 64 chars) |
| `DATABASE_URL` | PostgreSQL connection string |
| `IPFS_HOST` / `IPFS_PORT` | IPFS node address |

---

## License
MIT — see LICENSE file.

---

## Authors
Developed as a production-ready reference implementation for blockchain-based judicial systems.
Based on: *Blockchain-Based Case Filing & Hearing History System* specification.
