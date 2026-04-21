// backend/src/services/eventListener.js
// Listens to smart contract events and indexes them into PostgreSQL.
// Designed to be resilient: if the blockchain node is offline it
// logs a warning and keeps retrying in the background.

const logger = require("../utils/logger");
const { CaseIndex, HearingIndex, AuditLog } = require("../models");
const notificationService = require("./notificationService");

let isRunning = false;
let provider, caseRegistryRO, hearingHistoryRO;

const STATUS_REV  = ["Filed","UnderReview","Scheduled","Hearing","Disposed","Closed","Appealed"];
const OUTCOME_REV = ["Adjourned","PartHeard","Concluded","ExPartePassed","Dismissed","SettledOutOfCourt","JudgmentReserved","JudgmentPronounced"];

async function startListening() {
  if (isRunning) return;

  // Lazy-load blockchain service to avoid crashing on startup
  const bc = require("./blockchainService");
  provider       = bc.provider;
  caseRegistryRO = bc.caseRegistryRO;
  hearingHistoryRO = bc.hearingHistoryRO;

  // Test connection first
  try {
    await provider.getBlockNumber();
  } catch {
    throw new Error("Blockchain node is not reachable at " + (process.env.RPC_URL || "http://127.0.0.1:8545"));
  }

  isRunning = true;
  logger.info("[eventListener] Registering contract event listeners…");

  // ── CaseFiled ──────────────────────────────────────────────────────────────
  caseRegistryRO.on("CaseFiled", async (caseId, caseNumber, filedBy, caseType, timestamp, event) => {
    try {
      await CaseIndex.upsert({
        caseId:      caseId.toNumber(),
        caseNumber,
        caseType,
        filedBy:     filedBy.toLowerCase(),
        filedAt:     new Date(timestamp.toNumber() * 1000),
        status:      "Filed",
        txHash:      event.transactionHash,
        blockNumber: event.blockNumber,
        lastIndexed: new Date(),
      });
      await AuditLog.create({
        entityType: "Case", entityId: caseId.toNumber(),
        action: "CaseFiled", actor: filedBy.toLowerCase(),
        txHash: event.transactionHash, blockNumber: event.blockNumber,
        metadata: { caseNumber, caseType },
      });
      await notificationService.notifyCaseFiled(caseId.toNumber(), caseNumber, filedBy);
      logger.info(`[eventListener] CaseFiled indexed: id=${caseId.toNumber()} ${caseNumber}`);
    } catch (err) {
      logger.error("[eventListener] CaseFiled handler error:", err.message);
    }
  });

  // ── CaseStatusUpdated ──────────────────────────────────────────────────────
  caseRegistryRO.on("CaseStatusUpdated", async (caseId, oldStatus, newStatus, updatedBy, timestamp, event) => {
    try {
      await CaseIndex.update(
        { status: STATUS_REV[newStatus], lastIndexed: new Date() },
        { where: { caseId: caseId.toNumber() } }
      );
      await AuditLog.create({
        entityType: "Case", entityId: caseId.toNumber(),
        action: "StatusUpdated", actor: updatedBy.toLowerCase(),
        txHash: event.transactionHash, blockNumber: event.blockNumber,
        metadata: { from: STATUS_REV[oldStatus], to: STATUS_REV[newStatus] },
      });
      await notificationService.notifyStatusChange(caseId.toNumber(), STATUS_REV[oldStatus], STATUS_REV[newStatus]);
      logger.info(`[eventListener] StatusUpdated: case ${caseId.toNumber()} → ${STATUS_REV[newStatus]}`);
    } catch (err) {
      logger.error("[eventListener] StatusUpdated handler error:", err.message);
    }
  });

  // ── CaseDocumentUpdated ────────────────────────────────────────────────────
  caseRegistryRO.on("CaseDocumentUpdated", async (caseId, newIpfsCID, updatedBy, timestamp, event) => {
    try {
      await CaseIndex.update(
        { ipfsCID: newIpfsCID, lastIndexed: new Date() },
        { where: { caseId: caseId.toNumber() } }
      );
      await AuditLog.create({
        entityType: "Case", entityId: caseId.toNumber(),
        action: "DocumentUpdated", actor: updatedBy.toLowerCase(),
        txHash: event.transactionHash, blockNumber: event.blockNumber,
        metadata: { newIpfsCID },
      });
    } catch (err) {
      logger.error("[eventListener] DocumentUpdated handler error:", err.message);
    }
  });

  // ── HearingLogged ──────────────────────────────────────────────────────────
  hearingHistoryRO.on("HearingLogged", async (hearingId, caseId, presidingJudge, outcome, timestamp, event) => {
    try {
      await HearingIndex.upsert({
        hearingId:     hearingId.toNumber(),
        caseId:        caseId.toNumber(),
        presidingJudge: presidingJudge.toLowerCase(),
        outcome:       OUTCOME_REV[outcome] || "Adjourned",
        loggedAt:      new Date(timestamp.toNumber() * 1000),
        txHash:        event.transactionHash,
        blockNumber:   event.blockNumber,
        lastIndexed:   new Date(),
      });
      await AuditLog.create({
        entityType: "Hearing", entityId: hearingId.toNumber(),
        action: "HearingLogged", actor: presidingJudge.toLowerCase(),
        txHash: event.transactionHash, blockNumber: event.blockNumber,
        metadata: { caseId: caseId.toNumber(), outcome: OUTCOME_REV[outcome] },
      });
      await notificationService.notifyHearingLogged(caseId.toNumber(), hearingId.toNumber(), OUTCOME_REV[outcome]);
      logger.info(`[eventListener] HearingLogged: id=${hearingId.toNumber()} case=${caseId.toNumber()}`);
    } catch (err) {
      logger.error("[eventListener] HearingLogged handler error:", err.message);
    }
  });

  // ── JudgmentPronounced ────────────────────────────────────────────────────
  hearingHistoryRO.on("JudgmentPronounced", async (hearingId, caseId, judge, ipfsCID, timestamp, event) => {
    try {
      await AuditLog.create({
        entityType: "Hearing", entityId: hearingId.toNumber(),
        action: "JudgmentPronounced", actor: judge.toLowerCase(),
        txHash: event.transactionHash, blockNumber: event.blockNumber,
        metadata: { ipfsCID },
      });
      await notificationService.notifyJudgmentPronounced(caseId.toNumber(), ipfsCID);
    } catch (err) {
      logger.error("[eventListener] JudgmentPronounced handler error:", err.message);
    }
  });

  // ── Reconnect on network error ────────────────────────────────────────────
  provider.on("error", (err) => {
    logger.warn("[eventListener] Provider error:", err.message);
    isRunning = false;
    setTimeout(() => {
      logger.info("[eventListener] Reconnecting…");
      startListening().catch(e => logger.warn("[eventListener] Reconnect failed:", e.message));
    }, 15_000);
  });

  logger.info("[eventListener] All listeners active.");
}

async function stopListening() {
  if (!caseRegistryRO)   return;
  caseRegistryRO.removeAllListeners();
  hearingHistoryRO.removeAllListeners();
  isRunning = false;
  logger.info("[eventListener] Listeners stopped.");
}

module.exports = { startListening, stopListening };
