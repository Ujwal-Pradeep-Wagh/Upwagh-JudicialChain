#!/usr/bin/env node
// scripts/setupLocal.js
// ─────────────────────────────────────────────────────────────────────────────
// ONE-SHOT LOCAL SETUP SCRIPT
// Runs all setup steps in sequence with clear progress output.
// Usage: node scripts/setupLocal.js
// ─────────────────────────────────────────────────────────────────────────────

const { execSync, spawn } = require("child_process");
const fs   = require("fs");
const path = require("path");
const http = require("http");

const ROOT    = path.join(__dirname, "..");
const BACKEND = path.join(ROOT, "backend");
const FRONTEND= path.join(ROOT, "frontend");

const GREEN  = "\x1b[32m";
const YELLOW = "\x1b[33m";
const RED    = "\x1b[31m";
const CYAN   = "\x1b[36m";
const RESET  = "\x1b[0m";
const BOLD   = "\x1b[1m";

function log(msg)   { console.log(`${GREEN}✅${RESET} ${msg}`); }
function warn(msg)  { console.log(`${YELLOW}⚠️ ${RESET} ${msg}`); }
function error(msg) { console.log(`${RED}❌${RESET} ${msg}`); }
function step(msg)  { console.log(`\n${BOLD}${CYAN}▶ ${msg}${RESET}`); }
function info(msg)  { console.log(`   ${msg}`); }

function run(cmd, cwd = ROOT, silent = false) {
  try {
    execSync(cmd, { cwd, stdio: silent ? "pipe" : "inherit" });
    return true;
  } catch (e) {
    return false;
  }
}

function waitForPort(port, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const start = Date.now();
    const check = () => {
      const req = http.request({ hostname:"127.0.0.1", port, path:"/", method:"HEAD" }, () => resolve());
      req.on("error", () => {
        if (Date.now() - start > timeout) reject(new Error(`Port ${port} not ready after ${timeout}ms`));
        else setTimeout(check, 1000);
      });
      req.end();
    };
    check();
  });
}

async function main() {
  console.log(`
${BOLD}╔══════════════════════════════════════════════════════════╗
║   JudicialChain — Local Setup Script                     ║
║   This will set up your entire dev environment           ║
╚══════════════════════════════════════════════════════════╝${RESET}
`);

  // ── Step 1: Check Node.js version ─────────────────────────────────────────
  step("Checking Node.js version");
  const nodeVersion = process.version;
  const major = parseInt(nodeVersion.slice(1).split(".")[0]);
  if (major < 18) {
    error(`Node.js ${nodeVersion} is too old. Please install Node.js 18 or 20.`);
    process.exit(1);
  }
  log(`Node.js ${nodeVersion} — OK`);

  // ── Step 2: Check .env files ───────────────────────────────────────────────
  step("Checking environment files");
  if (!fs.existsSync(path.join(ROOT, ".env"))) {
    fs.copyFileSync(path.join(ROOT, ".env.local"), path.join(ROOT, ".env"));
    log("Created root .env from .env.local");
  } else {
    log("Root .env already exists");
  }
  if (!fs.existsSync(path.join(BACKEND, ".env"))) {
    fs.copyFileSync(path.join(ROOT, ".env.local"), path.join(BACKEND, ".env"));
    log("Created backend/.env from .env.local");
  } else {
    log("backend/.env already exists");
  }

  // ── Step 3: Install dependencies ──────────────────────────────────────────
  step("Installing root dependencies (Hardhat + OpenZeppelin)");
  if (!fs.existsSync(path.join(ROOT, "node_modules"))) {
    run("npm install");
    log("Root node_modules installed");
  } else {
    log("Root node_modules already present — skipping");
  }

  step("Installing backend dependencies");
  if (!fs.existsSync(path.join(BACKEND, "node_modules"))) {
    run("npm install", BACKEND);
    log("Backend node_modules installed");
  } else {
    log("Backend node_modules already present — skipping");
  }

  step("Installing frontend dependencies");
  if (!fs.existsSync(path.join(FRONTEND, "node_modules"))) {
    run("npm install", FRONTEND);
    log("Frontend node_modules installed");
  } else {
    log("Frontend node_modules already present — skipping");
  }

  // ── Step 4: Compile contracts ─────────────────────────────────────────────
  step("Compiling smart contracts");
  const compiled = run("npx hardhat compile");
  if (compiled) {
    log("Contracts compiled successfully");
  } else {
    error("Contract compilation failed. Check your Solidity files.");
    process.exit(1);
  }

  // ── Step 5: Check PostgreSQL ───────────────────────────────────────────────
  step("Checking PostgreSQL connection");
  const pgOk = run(
    `psql postgresql://judicial_user:judicial_local_password@localhost:5432/judicial_db -c "SELECT 1" -q`,
    ROOT, true
  );
  if (!pgOk) {
    warn("Cannot connect to PostgreSQL. Please:");
    info("  macOS:   brew services start postgresql@16");
    info("  Ubuntu:  sudo service postgresql start");
    info("  Then run: sudo -u postgres psql -c \"CREATE USER judicial_user WITH PASSWORD 'judicial_local_password';\"");
    info("           sudo -u postgres psql -c \"CREATE DATABASE judicial_db OWNER judicial_user;\"");
    warn("Continuing — backend will retry on startup...");
  } else {
    log("PostgreSQL connection OK");
  }

  // ── Step 6: Print summary ─────────────────────────────────────────────────
  console.log(`
${BOLD}╔══════════════════════════════════════════════════════════╗
║   Setup Complete! Now start your services:               ║
╚══════════════════════════════════════════════════════════╝${RESET}

${BOLD}Open 4 terminals and run one command in each:${RESET}

  ${CYAN}Terminal 1${RESET} — Ethereum blockchain:
    ${BOLD}npx hardhat node${RESET}

  ${CYAN}Terminal 2${RESET} — Deploy contracts (after Terminal 1 is ready):
    ${BOLD}npx hardhat run scripts/deploy.js --network localhost${RESET}

  ${CYAN}Terminal 3${RESET} — Backend API:
    ${BOLD}cd backend && npm run dev${RESET}
    Then seed users: ${BOLD}curl -X POST http://localhost:4000/api/auth/seed${RESET}

  ${CYAN}Terminal 4${RESET} — Frontend:
    ${BOLD}cd frontend && npm start${RESET}

${BOLD}Then open: http://localhost:3000${RESET}

${BOLD}MetaMask setup:${RESET}
  Network Name:  Hardhat Local
  RPC URL:       http://127.0.0.1:8545
  Chain ID:      31337
  Import key:    0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80

${BOLD}Test login credentials (after seeding):${RESET}
  admin@court.local  / Admin@1234
  judge@court.local  / Judge@1234
  lawyer@court.local / Lawyer@1234
  clerk@court.local  / Clerk@1234
  audit@court.local  / Audit@1234
`);
}

main().catch(err => { error(err.message); process.exit(1); });
