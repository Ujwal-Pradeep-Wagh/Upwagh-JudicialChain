# ╔══════════════════════════════════════════════════════════════════╗
# ║   JUDICIAL BLOCKCHAIN SYSTEM — COMPLETE SETUP GUIDE            ║
# ║   From Zero to Running in ~15 Minutes (Local Dev)              ║
# ╚══════════════════════════════════════════════════════════════════╝

# ─────────────────────────────────────────────────────────────────
# PART 1 — PREREQUISITES  (install these first)
# ─────────────────────────────────────────────────────────────────

# 1A. Node.js v20 (check with: node --version)
#     Download: https://nodejs.org/en/download
#     macOS:    brew install node@20
#     Ubuntu:   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
#               sudo apt-get install -y nodejs

# 1B. PostgreSQL 16 (check with: psql --version)
#     macOS:    brew install postgresql@16 && brew services start postgresql@16
#     Ubuntu:   sudo apt install postgresql postgresql-contrib
#     Windows:  https://www.postgresql.org/download/windows/

# 1C. MetaMask browser extension (Chrome/Firefox)
#     Install from: https://metamask.io/download/

# 1D. (OPTIONAL) IPFS Desktop for document storage
#     Download: https://docs.ipfs.tech/install/ipfs-desktop/
#     OR command line: npm install -g ipfs
#     NOTE: Without IPFS, you can still run the system — just enter
#           a dummy CID like "QmTestDocument123" when testing.

# ─────────────────────────────────────────────────────────────────
# PART 2 — EXTRACT & CONFIGURE
# ─────────────────────────────────────────────────────────────────

# 2A. Extract the project zip
unzip judicial-blockchain-system.zip
cd judicial-blockchain

# 2B. Copy the ready-to-use local .env files
cp .env.local .env
cp .env.local backend/.env

# The .env.local file is pre-configured for local development.
# It uses:
#   - Hardhat's default test wallet keys (safe for local only)
#   - localhost PostgreSQL
#   - localhost IPFS
#   - No email/SMS (disabled — works without them)
# You do NOT need to change anything to get started.

# ─────────────────────────────────────────────────────────────────
# PART 3 — DATABASE SETUP
# ─────────────────────────────────────────────────────────────────

# 3A. Create the PostgreSQL database and user
# macOS / Linux:
sudo -u postgres psql << 'SQL'
CREATE USER judicial_user WITH PASSWORD 'judicial_local_password';
CREATE DATABASE judicial_db OWNER judicial_user;
GRANT ALL PRIVILEGES ON DATABASE judicial_db TO judicial_user;
\q
SQL

# Windows (run in PowerShell as Administrator):
# psql -U postgres -c "CREATE USER judicial_user WITH PASSWORD 'judicial_local_password';"
# psql -U postgres -c "CREATE DATABASE judicial_db OWNER judicial_user;"

# 3B. Test the connection
psql -U judicial_user -d judicial_db -c "SELECT version();"
# If it prints a PostgreSQL version — you're good.

# ─────────────────────────────────────────────────────────────────
# PART 4 — INSTALL DEPENDENCIES
# ─────────────────────────────────────────────────────────────────

# From the project root (/judicial-blockchain):

# 4A. Root dependencies (Hardhat + OpenZeppelin)
npm install

# 4B. Backend dependencies
cd backend && npm install && cd ..

# 4C. Frontend dependencies
cd frontend && npm install && cd ..

# ─────────────────────────────────────────────────────────────────
# PART 5 — COMPILE SMART CONTRACTS
# ─────────────────────────────────────────────────────────────────

npx hardhat compile

# Expected output:
#   Compiled 3 Solidity files successfully (evm target: paris).
# This creates the /artifacts/ folder with compiled ABIs.

# ─────────────────────────────────────────────────────────────────
# PART 6 — START LOCAL ETHEREUM NODE
# ─────────────────────────────────────────────────────────────────

# Open a NEW terminal window and run:
npx hardhat node

# Expected output:
#   Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/
#   Accounts (20 accounts, each with 10000 ETH):
#   Account #0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 (10000 ETH)
#   Private Key: 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
#   ...
#
# KEEP THIS TERMINAL OPEN. The blockchain node must stay running.

# ─────────────────────────────────────────────────────────────────
# PART 7 — DEPLOY SMART CONTRACTS
# ─────────────────────────────────────────────────────────────────

# In a SECOND terminal (project root):
npx hardhat run scripts/deploy.js --network localhost

# Expected output:
#   Deploying contracts with account: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
#   [1/3] Deploying CaseRegistry...
#     CaseRegistry deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3
#   [2/3] Deploying HearingHistory...
#     HearingHistory deployed to: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
#   [3/3] Deploying JudicialDAO...
#     JudicialDAO deployed to: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0
#   Addresses saved to deployment/addresses.json
#   ABIs copied to frontend/src/abi/ and backend/abi/
#   ✅ Deployment complete.
#
# This auto-populates:
#   - deployment/addresses.json
#   - frontend/src/abi/*.json
#   - backend/abi/*.json

# ─────────────────────────────────────────────────────────────────
# PART 8 — START IPFS (OPTIONAL but recommended)
# ─────────────────────────────────────────────────────────────────

# Option A: IPFS Desktop App — just open it, it runs automatically.

# Option B: Command line
ipfs init       # First time only
ipfs daemon     # Run in a NEW terminal, keep it open

# If you skip IPFS: 
#   When uploading documents during testing, just type any text in the 
#   IPFS CID field (e.g., "QmTestDocument123"). The system will still 
#   record the hash on-chain; you just won't have real documents stored.

# ─────────────────────────────────────────────────────────────────
# PART 9 — START BACKEND API SERVER
# ─────────────────────────────────────────────────────────────────

# In a NEW terminal:
cd backend
npm run dev

# Expected output:
#   2024-01-01 12:00:00 [INFO] Database connection established.
#   2024-01-01 12:00:00 [INFO] Database models synced.
#   2024-01-01 12:00:00 [INFO] Judicial Blockchain API running on port 4000
#
# The backend auto-creates all PostgreSQL tables on first start.
# If you see "Database connection established" — it's working!

# Verify the API is running:
curl http://localhost:4000/health
# Should return: {"status":"ok","ts":...}

# ─────────────────────────────────────────────────────────────────
# PART 10 — SEED TEST USERS
# ─────────────────────────────────────────────────────────────────

# Create 5 pre-built test accounts (admin, judge, lawyer, clerk, auditor):
curl -X POST http://localhost:4000/api/auth/seed

# Expected:
#   {"seeded":[...],"message":"5 test users created"}
#
# Test credentials:
#   Role    | Email                 | Password
#   --------+-----------------------+-----------
#   Admin   | admin@court.local     | Admin@1234
#   Judge   | judge@court.local     | Judge@1234
#   Lawyer  | lawyer@court.local    | Lawyer@1234
#   Clerk   | clerk@court.local     | Clerk@1234
#   Auditor | audit@court.local     | Audit@1234

# ─────────────────────────────────────────────────────────────────
# PART 11 — START FRONTEND
# ─────────────────────────────────────────────────────────────────

# In a NEW terminal:
cd frontend
npm start

# Expected output:
#   Compiled successfully!
#   Local:  http://localhost:3000
#
# Browser should open automatically at http://localhost:3000

# ─────────────────────────────────────────────────────────────────
# PART 12 — CONNECT METAMASK TO LOCAL HARDHAT NETWORK
# ─────────────────────────────────────────────────────────────────

# 12A. Open MetaMask → Click the network dropdown (top center)
#      → "Add a custom network" (or "Add network manually")

# 12B. Fill in:
#   Network name:   Hardhat Local
#   RPC URL:        http://127.0.0.1:8545
#   Chain ID:       31337
#   Currency:       ETH
#   Block explorer: (leave blank)
#
#   Click Save.

# 12C. Import a test account into MetaMask:
#   Click MetaMask avatar → Import Account → Paste Private Key:
#   0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
#   (This is Hardhat's Account #0 — has 10,000 ETH on local network)
#
#   IMPORTANT: This key is PUBLIC and only safe for local testing.
#              Never use it on mainnet or testnet.

# 12D. Switch MetaMask to the "Hardhat Local" network you just added.

# ─────────────────────────────────────────────────────────────────
# PART 13 — FIRST USE WALKTHROUGH
# ─────────────────────────────────────────────────────────────────

# Step 1: Open http://localhost:3000
# Step 2: Click "Lawyer" quick-login button → auto-fills credentials
# Step 3: Click "Sign In"
# Step 4: Click "🦊 Connect Wallet" in navbar → approve MetaMask popup
# Step 5: Click "File Case" in navbar

# Filing a Case:
#   Page 1 (Details):
#     Case Number:  CIV/2024/001
#     Case Type:    Civil
#     Title:        Test Petitioner vs Test Respondent
#     Court ID:     COURT-MUMBAI-001
#     Visibility:   ✅ Public
#     → Click Next
#
#   Page 2 (Parties):
#     Party 1: Name="Arjun Sharma", Role=Petitioner
#     Party 2: Name="Priya Mehta",  Role=Respondent
#     → Click Next
#
#   Page 3 (Documents):
#     Upload any PDF or type a CID manually.
#     If IPFS running: upload a file → get real CID.
#     If no IPFS: click "Upload to IPFS" → enters dummy CID.
#     → Click Next
#
#   Page 4 (Review):
#     Check all details → Click "⛓️ File Case on Blockchain"
#     MetaMask popup appears → Click "Confirm"
#     Wait ~2 seconds → "Case filed successfully!"

# Logging a Hearing (as Judge):
#   1. Logout → login as judge@court.local / Judge@1234
#   2. Find the case in Cases list → click it
#   3. Click "+ Log Hearing" button
#   4. Fill in dates, select outcome "Adjourned"
#   5. Paste judge wallet: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8
#   6. Enter any CID or text in IPFS CID field
#   7. Click "Log Hearing on Blockchain"

# ─────────────────────────────────────────────────────────────────
# PART 14 — RUN TESTS
# ─────────────────────────────────────────────────────────────────

# Smart contract tests (from project root, while hardhat node is running):
npx hardhat test

# With gas usage report:
REPORT_GAS=true npx hardhat test

# Expected: 20+ passing tests for CaseRegistry

# ─────────────────────────────────────────────────────────────────
# QUICK REFERENCE — Terminal layout
# ─────────────────────────────────────────────────────────────────
#
#   Terminal 1: npx hardhat node              ← Ethereum blockchain
#   Terminal 2: ipfs daemon                   ← IPFS (optional)
#   Terminal 3: cd backend && npm run dev     ← API server :4000
#   Terminal 4: cd frontend && npm start      ← React app  :3000
#
# ─────────────────────────────────────────────────────────────────
# TROUBLESHOOTING
# ─────────────────────────────────────────────────────────────────

# ❌ "Cannot connect to database"
#    → Check PostgreSQL is running:   sudo service postgresql status
#    → Verify user/password:          psql -U judicial_user -d judicial_db
#    → Re-run:  sudo -u postgres psql -c "ALTER USER judicial_user PASSWORD 'judicial_local_password';"

# ❌ "connect ECONNREFUSED 127.0.0.1:8545"
#    → Start Hardhat node in a separate terminal: npx hardhat node

# ❌ "Compiled 0 files" or ABI errors
#    → Re-compile:  npx hardhat compile --force
#    → Re-deploy:   npx hardhat run scripts/deploy.js --network localhost

# ❌ MetaMask shows wrong network
#    → Make sure MetaMask is set to "Hardhat Local" (Chain ID 31337)
#    → Reset MetaMask account: Settings → Advanced → Clear activity tab data

# ❌ "5 test users created" but login fails
#    → Confirm backend is running on :4000
#    → Check backend terminal for error messages

# ❌ IPFS upload fails
#    → Skip IPFS, enter any text in the CID field for testing
#    → Or start IPFS daemon: ipfs daemon

# ❌ Frontend blank screen or errors
#    → Check frontend terminal for compilation errors
#    → Delete node_modules and reinstall: cd frontend && rm -rf node_modules && npm install

# ─────────────────────────────────────────────────────────────────
# PORT SUMMARY
# ─────────────────────────────────────────────────────────────────
#   http://localhost:3000   → React Frontend
#   http://localhost:4000   → Backend REST API
#   http://localhost:8545   → Hardhat Ethereum RPC
#   http://localhost:5001   → IPFS API (if running)
#   http://localhost:8080   → IPFS Gateway (if running)
