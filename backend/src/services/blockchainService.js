// backend/src/services/blockchainService.js
const { ethers } = require("ethers");
const path = require("path");
const logger = require("../utils/logger");

const CaseRegistryABI   = require(path.join(__dirname, "../../abi/CaseRegistry.json"));
const HearingHistoryABI = require(path.join(__dirname, "../../abi/HearingHistory.json"));
const addresses         = require(path.join(__dirname, "../../deployment/addresses.json"));

const rpcUrl  = process.env.RPC_URL || "http://127.0.0.1:8545";
const provider = new ethers.providers.JsonRpcProvider(rpcUrl);

let relayerWallet;
try { relayerWallet = new ethers.Wallet(process.env.RELAYER_PRIVATE_KEY, provider); }
catch { logger.warn("[blockchain] No RELAYER_PRIVATE_KEY — write ops will fail"); }

const caseRegistryRO   = new ethers.Contract(addresses.CaseRegistry,  CaseRegistryABI.abi,   provider);
const hearingHistoryRO = new ethers.Contract(addresses.HearingHistory, HearingHistoryABI.abi, provider);
const caseRegistry     = relayerWallet ? new ethers.Contract(addresses.CaseRegistry,  CaseRegistryABI.abi,   relayerWallet) : caseRegistryRO;
const hearingHistory   = relayerWallet ? new ethers.Contract(addresses.HearingHistory, HearingHistoryABI.abi, relayerWallet) : hearingHistoryRO;

const STATUS_MAP     = { Filed:0,UnderReview:1,Scheduled:2,Hearing:3,Disposed:4,Closed:5,Appealed:6 };
const STATUS_MAP_REV = Object.fromEntries(Object.entries(STATUS_MAP).map(([k,v])=>[v,k]));
const OUTCOME_MAP    = { Adjourned:0,PartHeard:1,Concluded:2,ExPartePassed:3,Dismissed:4,SettledOutOfCourt:5,JudgmentReserved:6,JudgmentPronounced:7 };
const OUTCOME_MAP_REV= Object.fromEntries(Object.entries(OUTCOME_MAP).map(([k,v])=>[v,k]));

async function fileCaseOnChain({ caseNumber, title, caseType, ipfsCID, courtId, isPublic, parties }) {
  logger.info(`[blockchain] Filing case: ${caseNumber}`);
  const fp = parties.map(p => ({ name: p.name, role: p.role, walletAddress: p.walletAddress || ethers.constants.AddressZero }));
  const tx = await caseRegistry.fileCase(caseNumber, title, caseType, ipfsCID, courtId, isPublic, fp, { gasLimit: 600_000 });
  const receipt = await tx.wait();
  const event   = receipt.events?.find(e => e.event === "CaseFiled");
  const caseId  = event?.args?.caseId?.toNumber() || 1;
  logger.info(`[blockchain] Case filed: id=${caseId} tx=${receipt.transactionHash}`);
  return { caseId, txHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
}

async function updateStatusOnChain(caseId, status) {
  const code = STATUS_MAP[status];
  if (code === undefined) throw new Error(`Unknown status: ${status}`);
  const tx = await caseRegistry.updateStatus(caseId, code, { gasLimit: 150_000 });
  const receipt = await tx.wait();
  return { txHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
}

async function updateDocumentsOnChain(caseId, ipfsCID) {
  const tx = await caseRegistry.updateDocuments(caseId, ipfsCID, { gasLimit: 150_000 });
  const receipt = await tx.wait();
  return { txHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
}

async function getCaseFromChain(caseId) {
  const c = await caseRegistryRO.getCase(caseId);
  return { caseId: c.caseId.toNumber(), caseNumber: c.caseNumber, title: c.title, caseType: c.caseType, filedBy: c.filedBy, filedAt: new Date(c.filedAt.toNumber()*1000), status: STATUS_MAP_REV[c.status], ipfsCID: c.ipfsCID, courtId: c.courtId, isPublic: c.isPublic, lastUpdated: new Date(c.lastUpdated.toNumber()*1000) };
}

async function getCasesAuditTrail(caseId) {
  try {
    const [filed, status, docs] = await Promise.all([
      caseRegistryRO.queryFilter(caseRegistryRO.filters.CaseFiled(caseId)),
      caseRegistryRO.queryFilter(caseRegistryRO.filters.CaseStatusUpdated(caseId)),
      caseRegistryRO.queryFilter(caseRegistryRO.filters.CaseDocumentUpdated(caseId)),
    ]);
    return [...filed.map(e=>({type:"CaseFiled",blockNumber:e.blockNumber,txHash:e.transactionHash})), ...status.map(e=>({type:"StatusUpdated",blockNumber:e.blockNumber,txHash:e.transactionHash,data:{from:STATUS_MAP_REV[e.args.oldStatus],to:STATUS_MAP_REV[e.args.newStatus]}})), ...docs.map(e=>({type:"DocumentUpdated",blockNumber:e.blockNumber,txHash:e.transactionHash}))].sort((a,b)=>a.blockNumber-b.blockNumber);
  } catch (err) { logger.warn("[blockchain] Audit trail error:", err.message); return []; }
}

async function logHearingOnChain({ caseId, scheduledAt, actuallyHeldAt, nextHearingDate, presidingJudge, outcome, orderSummary, ipfsCID }) {
  const outcomeCode = OUTCOME_MAP[outcome];
  if (outcomeCode === undefined) throw new Error(`Unknown outcome: ${outcome}`);
  const tx = await hearingHistory.logHearing(caseId, Math.floor(new Date(scheduledAt).getTime()/1000), Math.floor(new Date(actuallyHeldAt).getTime()/1000), nextHearingDate ? Math.floor(new Date(nextHearingDate).getTime()/1000) : 0, presidingJudge, outcomeCode, orderSummary, ipfsCID, { gasLimit: 300_000 });
  const receipt = await tx.wait();
  const event   = receipt.events?.find(e => e.event === "HearingLogged");
  const hearingId = event?.args?.hearingId?.toNumber() || 1;
  logger.info(`[blockchain] Hearing logged: id=${hearingId} tx=${receipt.transactionHash}`);
  return { hearingId, txHash: receipt.transactionHash, blockNumber: receipt.blockNumber };
}

async function getCaseHearingHistoryFromChain(caseId) {
  try {
    const hearings = await hearingHistoryRO.getCaseHearingHistory(caseId);
    return hearings.map(h => ({ hearingId: h.hearingId.toNumber(), caseId: h.caseId.toNumber(), scheduledAt: new Date(h.scheduledAt.toNumber()*1000), actuallyHeldAt: new Date(h.actuallyHeldAt.toNumber()*1000), nextHearingDate: h.nextHearingDate.toNumber()>0?new Date(h.nextHearingDate.toNumber()*1000):null, presidingJudge: h.presidingJudge, outcome: OUTCOME_MAP_REV[h.outcome], orderSummary: h.orderSummary, ipfsCID: h.ipfsCID, loggedBy: h.loggedBy, loggedAt: new Date(h.loggedAt.toNumber()*1000) }));
  } catch (err) { logger.warn("[blockchain] Hearing history error:", err.message); return []; }
}

async function getNetworkInfo() {
  try { const n = await provider.getNetwork(); const b = await provider.getBlockNumber(); return { name: n.name, chainId: n.chainId, latestBlock: b, relayerAddress: relayerWallet?.address }; }
  catch { return { error: "Node not reachable" }; }
}

module.exports = { fileCaseOnChain, updateStatusOnChain, updateDocumentsOnChain, getCaseFromChain, getCasesAuditTrail, logHearingOnChain, getCaseHearingHistoryFromChain, getNetworkInfo, provider, caseRegistryRO, hearingHistoryRO };
