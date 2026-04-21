// backend/src/services/notificationService.js
const logger = require("../utils/logger");

// Stub implementation — emails/SMS only sent if SMTP/Twilio is configured
// System works fully without them

async function notifyCaseFiled(caseId, caseNumber, filedBy) {
  logger.info(`[notify] Case filed: #${caseId} (${caseNumber}) by ${filedBy}`);
}

async function notifyStatusChange(caseId, from, to) {
  logger.info(`[notify] Case #${caseId} status: ${from} → ${to}`);
}

async function notifyHearingLogged(caseId, hearingId, outcome) {
  logger.info(`[notify] Hearing #${hearingId} logged for case #${caseId}: ${outcome}`);
}

async function notifyJudgmentPronounced(caseId, ipfsCID) {
  logger.info(`[notify] Judgment pronounced for case #${caseId}, CID: ${ipfsCID}`);
}

module.exports = {
  notifyCaseFiled,
  notifyStatusChange,
  notifyHearingLogged,
  notifyJudgmentPronounced,
};
