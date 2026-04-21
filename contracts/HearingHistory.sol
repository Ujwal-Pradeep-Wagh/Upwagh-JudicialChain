// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title HearingHistory
 * @dev Immutable append-only log of all hearings against a case.
 *      Each hearing record stores scheduled time, actual time, outcome,
 *      presiding judge, next date, and an IPFS CID for the order/notes.
 *      Records can never be deleted or overwritten — only appended.
 */
contract HearingHistory is AccessControl, ReentrancyGuard, Pausable {
    uint256 private _hearingCounter;

    bytes32 public constant JUDGE_ROLE  = keccak256("JUDGE_ROLE");
    bytes32 public constant CLERK_ROLE  = keccak256("CLERK_ROLE");
    bytes32 public constant ADMIN_ROLE  = keccak256("ADMIN_ROLE");

    // ─── Enums ───────────────────────────────────────────────────────────────
    enum HearingOutcome {
        Adjourned,
        PartHeard,
        Concluded,
        ExPartePassed,
        Dismissed,
        SettledOutOfCourt,
        JudgmentReserved,
        JudgmentPronounced
    }

    // ─── Structs ─────────────────────────────────────────────────────────────
    struct Hearing {
        uint256 hearingId;
        uint256 caseId;
        uint256 scheduledAt;       // Unix timestamp of when it was scheduled
        uint256 actuallyHeldAt;    // Unix timestamp of when it actually occurred
        uint256 nextHearingDate;   // Unix timestamp; 0 if case is disposed
        address presidingJudge;
        HearingOutcome outcome;
        string  orderSummary;      // Brief text summary of order
        string  ipfsCID;           // IPFS CID of signed order / hearing notes
        address loggedBy;
        uint256 loggedAt;
    }

    // ─── State ───────────────────────────────────────────────────────────────

    mapping(uint256 => Hearing)    public hearings;            // hearingId → Hearing
    mapping(uint256 => uint256[])  public caseHearings;        // caseId → []hearingId
    mapping(address => uint256[])  public judgeHearings;       // judge → []hearingId

    // ─── Events ──────────────────────────────────────────────────────────────
    event HearingLogged(
        uint256 indexed hearingId,
        uint256 indexed caseId,
        address indexed presidingJudge,
        HearingOutcome outcome,
        uint256 timestamp
    );
    event JudgmentPronounced(
        uint256 indexed hearingId,
        uint256 indexed caseId,
        address indexed judge,
        string  ipfsCID,
        uint256 timestamp
    );

    // ─── Constructor ─────────────────────────────────────────────────────────
    constructor(address adminAddress) {
        _grantRole(DEFAULT_ADMIN_ROLE, adminAddress);
        _grantRole(ADMIN_ROLE, adminAddress);
    }

    // ─── Core logging function ────────────────────────────────────────────────
    /**
     * @dev Log a hearing outcome for a given case. Append-only.
     * @param caseId          The on-chain case identifier from CaseRegistry
     * @param scheduledAt     Epoch timestamp when hearing was originally scheduled
     * @param actuallyHeldAt  Epoch timestamp when hearing was actually held
     * @param nextHearingDate Epoch timestamp of next date; 0 if disposed
     * @param presidingJudge  Wallet address of presiding judge
     * @param outcome         Enum outcome of this hearing
     * @param orderSummary    Plain-text order summary (stored on-chain for quick read)
     * @param ipfsCID         IPFS CID of the full signed order document
     */
    function logHearing(
        uint256        caseId,
        uint256        scheduledAt,
        uint256        actuallyHeldAt,
        uint256        nextHearingDate,
        address        presidingJudge,
        HearingOutcome outcome,
        string calldata orderSummary,
        string calldata ipfsCID
    )
        external
        nonReentrant
        whenNotPaused
        returns (uint256 hearingId)
    {
        require(
            hasRole(JUDGE_ROLE, msg.sender) || hasRole(CLERK_ROLE, msg.sender),
            "HearingHistory: not authorized"
        );
        require(caseId > 0,                       "HearingHistory: invalid case ID");
        require(actuallyHeldAt > 0,               "HearingHistory: invalid hearing time");
        require(bytes(ipfsCID).length > 0,        "HearingHistory: IPFS CID required");
        require(presidingJudge != address(0),     "HearingHistory: invalid judge address");

        _hearingCounter++;
        hearingId = _hearingCounter;

        hearings[hearingId] = Hearing({
            hearingId:       hearingId,
            caseId:          caseId,
            scheduledAt:     scheduledAt,
            actuallyHeldAt:  actuallyHeldAt,
            nextHearingDate: nextHearingDate,
            presidingJudge:  presidingJudge,
            outcome:         outcome,
            orderSummary:    orderSummary,
            ipfsCID:         ipfsCID,
            loggedBy:        msg.sender,
            loggedAt:        block.timestamp
        });

        caseHearings[caseId].push(hearingId);
        judgeHearings[presidingJudge].push(hearingId);

        emit HearingLogged(hearingId, caseId, presidingJudge, outcome, block.timestamp);

        // Special event for judgment
        if (outcome == HearingOutcome.JudgmentPronounced) {
            emit JudgmentPronounced(hearingId, caseId, presidingJudge, ipfsCID, block.timestamp);
        }
    }

    // ─── View functions ───────────────────────────────────────────────────────
    function getHearing(uint256 hearingId)
        external view returns (Hearing memory)
    {
        require(hearings[hearingId].loggedAt != 0, "HearingHistory: hearing not found");
        return hearings[hearingId];
    }

    function getCaseHearingHistory(uint256 caseId)
        external view returns (Hearing[] memory result)
    {
        uint256[] memory ids = caseHearings[caseId];
        result = new Hearing[](ids.length);
        for (uint i = 0; i < ids.length; i++) {
            result[i] = hearings[ids[i]];
        }
    }

    function getHearingCount(uint256 caseId)
        external view returns (uint256)
    {
        return caseHearings[caseId].length;
    }

    function getJudgeHearings(address judge)
        external view returns (uint256[] memory)
    {
        return judgeHearings[judge];
    }

    function totalHearings() external view returns (uint256) {
        return _hearingCounter;
    }

    // ─── Admin ────────────────────────────────────────────────────────────────
    function pause()   external onlyRole(ADMIN_ROLE) { _pause(); }
    function unpause() external onlyRole(ADMIN_ROLE) { _unpause(); }
}
