// test/CaseRegistry.test.js
const { expect }        = require("chai");
const { ethers }        = require("hardhat");
const { loadFixture }   = require("@nomicfoundation/hardhat-network-helpers");

describe("CaseRegistry", function () {
  // ── Fixture ────────────────────────────────────────────────────────────────
  async function deployFixture() {
    const [admin, judge, lawyer, clerk, auditor, stranger] =
      await ethers.getSigners();

    const CaseRegistry = await ethers.getContractFactory("CaseRegistry");
    const registry     = await CaseRegistry.deploy(admin.address);
    await registry.deployed();

    const JUDGE_ROLE   = await registry.JUDGE_ROLE();
    const LAWYER_ROLE  = await registry.LAWYER_ROLE();
    const CLERK_ROLE   = await registry.CLERK_ROLE();
    const AUDITOR_ROLE = await registry.AUDITOR_ROLE();

    await registry.connect(admin).grantRole(JUDGE_ROLE,   judge.address);
    await registry.connect(admin).grantRole(LAWYER_ROLE,  lawyer.address);
    await registry.connect(admin).grantRole(CLERK_ROLE,   clerk.address);
    await registry.connect(admin).grantRole(AUDITOR_ROLE, auditor.address);

    const sampleParties = [
      { name: "Rajan Kumar",  role: "Petitioner", walletAddress: ethers.constants.AddressZero },
      { name: "Meera Singh",  role: "Respondent", walletAddress: ethers.constants.AddressZero },
    ];

    return { registry, admin, judge, lawyer, clerk, auditor, stranger, sampleParties,
             JUDGE_ROLE, LAWYER_ROLE, CLERK_ROLE };
  }

  // ── Helpers ────────────────────────────────────────────────────────────────
  async function fileCase(registry, signer, parties, overrides = {}) {
    const defaults = {
      caseNumber: "CIV/2024/001",
      title:      "Rajan Kumar vs Meera Singh",
      caseType:   "Civil",
      ipfsCID:    "QmTestCID123",
      courtId:    "COURT-MUMBAI-001",
      isPublic:   true,
    };
    const p = { ...defaults, ...overrides };
    return registry.connect(signer).fileCase(
      p.caseNumber, p.title, p.caseType, p.ipfsCID, p.courtId, p.isPublic, parties
    );
  }

  // ── Tests: Filing ──────────────────────────────────────────────────────────
  describe("Filing cases", function () {
    it("should allow a lawyer to file a case", async function () {
      const { registry, lawyer, sampleParties } = await loadFixture(deployFixture);
      await expect(fileCase(registry, lawyer, sampleParties))
        .to.emit(registry, "CaseFiled")
        .withArgs(1, "CIV/2024/001", lawyer.address, "Civil", anyValue);

      const c = await registry.getCase(1);
      expect(c.caseNumber).to.equal("CIV/2024/001");
      expect(c.filedBy).to.equal(lawyer.address);
      expect(c.status).to.equal(0); // CaseStatus.Filed
    });

    it("should allow a clerk to file a case", async function () {
      const { registry, clerk, sampleParties } = await loadFixture(deployFixture);
      await expect(fileCase(registry, clerk, sampleParties))
        .to.emit(registry, "CaseFiled");
    });

    it("should reject filing from unauthorized accounts", async function () {
      const { registry, stranger, sampleParties } = await loadFixture(deployFixture);
      await expect(fileCase(registry, stranger, sampleParties))
        .to.be.revertedWith("CaseRegistry: caller is not a lawyer or clerk");
    });

    it("should reject duplicate case numbers", async function () {
      const { registry, lawyer, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties);
      await expect(fileCase(registry, lawyer, sampleParties))
        .to.be.revertedWith("CaseRegistry: duplicate case number");
    });

    it("should reject filing with fewer than 2 parties", async function () {
      const { registry, lawyer } = await loadFixture(deployFixture);
      await expect(fileCase(registry, lawyer, [
        { name: "Solo", role: "Petitioner", walletAddress: ethers.constants.AddressZero }
      ])).to.be.revertedWith("CaseRegistry: need at least 2 parties");
    });

    it("should increment caseId correctly", async function () {
      const { registry, lawyer, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties, { caseNumber: "CIV/2024/001" });
      await fileCase(registry, lawyer, sampleParties, { caseNumber: "CIV/2024/002" });
      expect(await registry.totalCases()).to.equal(2);
    });
  });

  // ── Tests: Status updates ─────────────────────────────────────────────────
  describe("Status updates", function () {
    it("should allow a judge to update case status", async function () {
      const { registry, lawyer, judge, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties);
      await expect(registry.connect(judge).updateStatus(1, 2)) // Scheduled
        .to.emit(registry, "CaseStatusUpdated")
        .withArgs(1, 0, 2, judge.address, anyValue);
    });

    it("should reject status update from unauthorized role", async function () {
      const { registry, lawyer, stranger, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties);
      await expect(registry.connect(stranger).updateStatus(1, 2))
        .to.be.revertedWith("CaseRegistry: caller is not a judge or clerk");
    });

    it("should reject same status update", async function () {
      const { registry, lawyer, judge, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties);
      await expect(registry.connect(judge).updateStatus(1, 0))
        .to.be.revertedWith("CaseRegistry: status unchanged");
    });
  });

  // ── Tests: Document update ────────────────────────────────────────────────
  describe("Document updates", function () {
    it("should allow updating IPFS CID", async function () {
      const { registry, lawyer, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties);
      await expect(registry.connect(lawyer).updateDocuments(1, "QmNewCID456"))
        .to.emit(registry, "CaseDocumentUpdated")
        .withArgs(1, "QmNewCID456", lawyer.address, anyValue);
      const c = await registry.getCase(1);
      expect(c.ipfsCID).to.equal("QmNewCID456");
    });
  });

  // ── Tests: Pause mechanism ─────────────────────────────────────────────────
  describe("Pausable", function () {
    it("should block filing when paused", async function () {
      const { registry, admin, lawyer, sampleParties } = await loadFixture(deployFixture);
      await registry.connect(admin).pause();
      await expect(fileCase(registry, lawyer, sampleParties))
        .to.be.revertedWith("Pausable: paused");
    });

    it("should resume after unpause", async function () {
      const { registry, admin, lawyer, sampleParties } = await loadFixture(deployFixture);
      await registry.connect(admin).pause();
      await registry.connect(admin).unpause();
      await expect(fileCase(registry, lawyer, sampleParties))
        .to.emit(registry, "CaseFiled");
    });
  });

  // ── Tests: Public vs private visibility ───────────────────────────────────
  describe("Case visibility", function () {
    it("should allow auditor to view private case", async function () {
      const { registry, lawyer, auditor, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties, { isPublic: false });
      const c = await registry.connect(auditor).getCase(1);
      expect(c.caseId).to.equal(1);
    });

    it("should deny stranger access to private case", async function () {
      const { registry, lawyer, stranger, sampleParties } = await loadFixture(deployFixture);
      await fileCase(registry, lawyer, sampleParties, { isPublic: false });
      await expect(registry.connect(stranger).getCase(1))
        .to.be.revertedWith("CaseRegistry: not authorized to view private case");
    });
  });
});

// Helper for any-value matching in events
function anyValue() { return true; }
