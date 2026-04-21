// scripts/grantRoles.js
// Grants blockchain roles to specific wallet addresses.
// Use this after deploying to give a real judge/lawyer/clerk wallet their role.
//
// Usage:
//   npx hardhat run scripts/grantRoles.js --network localhost
//
// To customise: edit the GRANTS array below.

const { ethers } = require("hardhat");
const path = require("path");
const fs   = require("fs");

// ── Edit this array to grant roles to real wallets ────────────────────────────
// Valid roles: JUDGE_ROLE | LAWYER_ROLE | CLERK_ROLE | AUDITOR_ROLE | ADMIN_ROLE
const GRANTS = [
  // Example:
  // { address: "0xYourJudgeWalletAddress", role: "JUDGE_ROLE"  },
  // { address: "0xYourLawyerWallet",       role: "LAWYER_ROLE" },
  // { address: "0xYourClerkWallet",        role: "CLERK_ROLE"  },

  // Hardhat test accounts (already granted by deploy.js for local dev)
  { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", role: "JUDGE_ROLE"  },
  { address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", role: "LAWYER_ROLE" },
  { address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", role: "CLERK_ROLE"  },
  { address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", role: "AUDITOR_ROLE"},
];

async function main() {
  const [admin] = await ethers.getSigners();
  console.log("Using admin wallet:", admin.address);

  // Load deployed addresses
  const addressesPath = path.join(__dirname, "../backend/deployment/addresses.json");
  if (!fs.existsSync(addressesPath)) {
    throw new Error("deployment/addresses.json not found — run deploy.js first");
  }
  const addresses = JSON.parse(fs.readFileSync(addressesPath, "utf8"));

  // Load contract ABIs
  const CaseRegistryABI   = require("../backend/abi/CaseRegistry.json");
  const HearingHistoryABI = require("../backend/abi/HearingHistory.json");

  const caseRegistry   = new ethers.Contract(addresses.CaseRegistry,   CaseRegistryABI.abi,   admin);
  const hearingHistory = new ethers.Contract(addresses.HearingHistory,  HearingHistoryABI.abi, admin);

  console.log("\nGranting roles...\n");

  for (const { address, role } of GRANTS) {
    if (!ethers.utils.isAddress(address)) {
      console.log(`  ⚠️  Skipping invalid address: ${address}`);
      continue;
    }

    const roleHash = await caseRegistry[role]();

    // Grant on CaseRegistry
    const alreadyGranted = await caseRegistry.hasRole(roleHash, address);
    if (!alreadyGranted) {
      await (await caseRegistry.grantRole(roleHash, address)).wait();
      console.log(`  ✅ ${role} granted on CaseRegistry  → ${address}`);
    } else {
      console.log(`  ⏭️  ${role} already set on CaseRegistry for ${address}`);
    }

    // Also grant on HearingHistory for judge and clerk
    if (role === "JUDGE_ROLE" || role === "CLERK_ROLE") {
      let hh_roleHash;
      try { hh_roleHash = await hearingHistory[role](); }
      catch { hh_roleHash = roleHash; }

      const alreadyHH = await hearingHistory.hasRole(hh_roleHash, address);
      if (!alreadyHH) {
        await (await hearingHistory.grantRole(hh_roleHash, address)).wait();
        console.log(`  ✅ ${role} granted on HearingHistory → ${address}`);
      }
    }
  }

  console.log("\n✅ Role grants complete.");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
