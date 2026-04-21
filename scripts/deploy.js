// scripts/deploy.js
const { ethers } = require("hardhat");
const fs   = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("\n🔑 Deployer:", deployer.address);
  console.log("💰 Balance:", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "ETH\n");

  console.log("[1/3] Deploying CaseRegistry...");
  const CaseRegistry = await ethers.getContractFactory("CaseRegistry");
  const caseRegistry = await CaseRegistry.deploy(deployer.address);
  await caseRegistry.waitForDeployment();
  console.log("  ✅ CaseRegistry:", await caseRegistry.getAddress());

  console.log("[2/3] Deploying HearingHistory...");
  const HearingHistory = await ethers.getContractFactory("HearingHistory");
  const hearingHistory = await HearingHistory.deploy(deployer.address);
  await hearingHistory.waitForDeployment();
  console.log("  ✅ HearingHistory:", await hearingHistory.getAddress());

  console.log("[3/3] Deploying JudicialDAO...");
  const JudicialDAO = await ethers.getContractFactory("JudicialDAO");
  const judicialDAO = await JudicialDAO.deploy(deployer.address);
  await judicialDAO.waitForDeployment();
  console.log("  ✅ JudicialDAO:", await judicialDAO.getAddress());

  // Grant DAO admin role on registry contracts
  const ADMIN_ROLE = ethers.keccak256(ethers.toUtf8Bytes("ADMIN_ROLE"));
  await caseRegistry.grantRole(ADMIN_ROLE, await judicialDAO.getAddress());
  await hearingHistory.grantRole(ADMIN_ROLE, await judicialDAO.getAddress());
  console.log("\n🔐 DAO granted ADMIN_ROLE on both contracts");

  // Grant roles to Hardhat test accounts (local dev)
  const chainInfo = await ethers.provider.getNetwork();
  if (chainInfo.chainId === 1337 || chainInfo.chainId === 31337) {
    console.log("\n🧪 Granting test roles to Hardhat accounts...");
    const testAccounts = [
      { address: "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", role: "JUDGE_ROLE"  },
      { address: "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", role: "LAWYER_ROLE" },
      { address: "0x90F79bf6EB2c4f870365E785982E1f101E93b906", role: "CLERK_ROLE"  },
      { address: "0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65", role: "AUDITOR_ROLE"},
      { address: "0x9965507D1a55bcC2695C58ba16FB37d819B0A4dc", role: "LAWYER_ROLE" },
    ];
    for (const { address, role } of testAccounts) {
      const roleHash = await caseRegistry[role]();
      await caseRegistry.grantRole(roleHash, address);
      if (role === "JUDGE_ROLE" || role === "CLERK_ROLE") {
        await hearingHistory.grantRole(roleHash, address);
      }
      console.log(`  ✅ ${role} → ${address.slice(0,10)}...`);
    }
  }

  const addresses = {
    network: chainInfo.name || "localhost",
    chainId: Number(chainInfo.chainId),
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
    CaseRegistry: await caseRegistry.getAddress(),
    HearingHistory: await hearingHistory.getAddress(),
    JudicialDAO: await judicialDAO.getAddress(),
  };

  // Write addresses to both root deployment/ and backend/deployment/
  for (const dir of ["../deployment", "../backend/deployment"]) {
    const d = path.join(__dirname, dir);
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, "addresses.json"), JSON.stringify(addresses, null, 2));
  }

  // Copy compiled ABIs to frontend/src/abi/ AND backend/abi/
  for (const abiDir of ["../frontend/src/abi", "../backend/abi"]) {
    const d = path.join(__dirname, abiDir);
    fs.mkdirSync(d, { recursive: true });
    for (const name of ["CaseRegistry", "HearingHistory", "JudicialDAO"]) {
      const artifact = require(`../artifacts/contracts/${name}.sol/${name}.json`);
      fs.writeFileSync(
        path.join(d, `${name}.json`),
        JSON.stringify({ abi: artifact.abi, address: addresses[name] }, null, 2)
      );
    }
  }

  console.log("\n📁 Written: deployment/addresses.json | backend/deployment/addresses.json");
  console.log("📁 Written: frontend/src/abi/*.json | backend/abi/*.json");
  console.log("\n✅ Deployment complete!\n");
  console.table({ CaseRegistry: addresses.CaseRegistry, HearingHistory: addresses.HearingHistory, JudicialDAO: addresses.JudicialDAO });
  console.log("\n📋 Next: cd backend && npm run dev  →  curl -X POST http://localhost:4000/api/auth/seed  →  cd frontend && npm start\n");
}

main().catch(err => { console.error("❌", err.message); process.exit(1); });
