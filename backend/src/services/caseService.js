// backend/src/services/caseService.js
const { CaseIndex, AuditLog } = require("../models");
const blockchainSvc = require("./blockchainService");
const { Op }        = require("sequelize");
const logger        = require("../utils/logger");

const STATUS_CODES = {
  Filed: 0, UnderReview: 1, Scheduled: 2,
  Hearing: 3, Disposed: 4, Closed: 5, Appealed: 6,
};

async function searchCases({ courtId, caseType, status, search, page = 1, limit = 20, role, wallet }) {
  const where = {};
  if (courtId)  where.courtId  = courtId;
  if (caseType) where.caseType = caseType;
  if (status)   where.status   = status;
  if (search) {
    where[Op.or] = [
      { caseNumber: { [Op.iLike]: `%${search}%` } },
      { title:      { [Op.iLike]: `%${search}%` } },
    ];
  }
  // Non-auditor/admin roles only see public cases or their own
  if (!["admin", "auditor", "judge"].includes(role)) {
    where[Op.or] = [
      { isPublic: true },
      { filedBy: wallet?.toLowerCase() },
    ];
  }

  const { rows, count } = await CaseIndex.findAndCountAll({
    where,
    order:  [["filedAt", "DESC"]],
    offset: (page - 1) * limit,
    limit,
  });

  return { cases: rows, total: count, page, pages: Math.ceil(count / limit) };
}

async function getCaseById(caseId, user) {
  const c = await CaseIndex.findOne({ where: { caseId } });
  if (!c) return null;
  if (!c.isPublic && !["admin","auditor","judge","clerk"].includes(user?.role)
      && c.filedBy !== user?.walletAddress?.toLowerCase()) {
    return null;
  }
  return c;
}

async function getCaseByNumber(caseNumber, user) {
  const c = await CaseIndex.findOne({ where: { caseNumber } });
  if (!c) return null;
  return getCaseById(c.caseId, user);
}

async function fileCase(data, user) {
  // 1. Write to blockchain
  const { caseId, txHash, blockNumber } = await blockchainSvc.fileCaseOnChain(data);

  // 2. Index locally for fast search
  await CaseIndex.create({
    caseId,
    caseNumber:  data.caseNumber,
    title:       data.title,
    caseType:    data.caseType,
    courtId:     data.courtId,
    filedBy:     user.walletAddress?.toLowerCase() || "0x",
    filedAt:     new Date(),
    status:      "Filed",
    ipfsCID:     data.ipfsCID,
    txHash,
    blockNumber,
    isPublic:    data.isPublic,
    lastIndexed: new Date(),
  });

  logger.info(`[caseService] Case filed: id=${caseId} tx=${txHash}`);
  return { caseId, txHash, blockNumber };
}

async function updateStatus(caseId, status, user) {
  const { txHash } = await blockchainSvc.updateStatusOnChain(caseId, status);
  await CaseIndex.update({ status, lastIndexed: new Date() }, { where: { caseId } });

  await AuditLog.create({
    entityType: "Case", entityId: caseId,
    action: "StatusUpdated", actor: user.walletAddress,
    txHash, metadata: { newStatus: status },
  });

  return { caseId, status, txHash };
}

async function updateDocuments(caseId, ipfsCID, user) {
  const { txHash } = await blockchainSvc.updateDocumentsOnChain(caseId, ipfsCID);
  await CaseIndex.update({ ipfsCID, lastIndexed: new Date() }, { where: { caseId } });
  return { caseId, ipfsCID, txHash };
}

async function getAuditTrail(caseId) {
  const [onChainEvents, dbLogs] = await Promise.all([
    blockchainSvc.getCasesAuditTrail(caseId),
    AuditLog.findAll({
      where:   { entityType: "Case", entityId: caseId },
      order:   [["createdAt", "ASC"]],
    }),
  ]);
  return { onChain: onChainEvents, offChain: dbLogs };
}

module.exports = { searchCases, getCaseById, getCaseByNumber, fileCase, updateStatus, updateDocuments, getAuditTrail };
