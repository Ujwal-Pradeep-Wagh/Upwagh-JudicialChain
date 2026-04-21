// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title CaseRegistry
 * @dev Immutable on-chain registry for judicial case filings.
 *      Each case stores metadata + IPFS CID for associated documents.
 *      Only authorized LAWYER_ROLE or CLERK_ROLE may file a case.
 */
contract CaseRegistry is AccessControl, ReentrancyGuard, Pausable {
    uint256 private _caseIds;

    // ─── Roles ──────────────────────────────────────────────────────────────
    bytes32 public constant JUDGE_ROLE   = keccak256("JUDGE_ROLE");
    bytes32 public constant LAWYER_ROLE  = keccak256("LAWYER_ROLE");
    bytes32 public constant CLERK_ROLE   = keccak256("CLERK_ROLE");
    bytes32 public constant ADMIN_ROLE   = keccak256("ADMIN_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");

    // ─── Case status lifecycle ───────────────────────────────────────────────
    enum CaseStatus {
        Filed,
        UnderReview,
        Scheduled,
        Hearing,
        Disposed,
        Closed,
        Appealed
    }

    // ─── Core data structures ────────────────────────────────────────────────
    struct Case {
        uint256 caseId;
        string  caseNumber;          // Human-readable: e.g. "CIV/2024/001"
        string  title;               // Brief description
        string  caseType;            // "Civil", "Criminal", "Family", etc.
        address filedBy;             // Lawyer/Clerk wallet address
        uint256 filedAt;             // Block timestamp
        CaseStatus status;
        string  ipfsCID;             // IPFS CID pointing to filed documents
        string  courtId;             // Court identifier
        bool    isPublic;            // Whether judgment is publicly visible
        uint256 lastUpdated;
    }

    struct Party {
        string  name;
        string  role;                // "Petitioner", "Respondent", "Intervenor"
        address walletAddress;       // Optional: 0x0 if not on-chain
    }

    // ─── State ───────────────────────────────────────────────────────────────

    mapping(uint256 => Case)     public cases;
    mapping(uint256 => Party[])  public caseParties;
    mapping(string  => uint256)  public caseNumberToId;   // caseNumber → caseId
    mapping(address => uint256[]) public casesByFiler;

    // ─── Events ──────────────────────────────────────────────────────────────
    event CaseFiled(
        uint256 indexed caseId,
        string  indexed caseNumber,
        address indexed filedBy,
        string  caseType,
        uint256 timestamp
    );
    event CaseStatusUpdated(
        uint256 indexed caseId,
        CaseStatus oldStatus,
        CaseStatus newStatus,
        address  updatedBy,
        uint256  timestamp
    );
    event CaseDocumentUpdated(
        uint256 indexed caseId,
        string  newIpfsCID,
        address updatedBy,
        uint256 timestamp
    );
    event PartyAdded(
        uint256 indexed caseId,
        string  partyName,
        string  partyRole
    );

    // ─── Constructor ─────────────────────────────────────────────────────────
    constructor(address adminAddress) {
        _grantRole(DEFAULT_ADMIN_ROLE, adminAddress);
        _grantRole(ADMIN_ROLE, adminAddress);
    }

    // ─── Modifiers ───────────────────────────────────────────────────────────
    modifier caseExists(uint256 caseId) {
        require(cases[caseId].filedAt != 0, "CaseRegistry: case does not exist");
        _;
    }

    modifier onlyLawyerOrClerk() {
        require(
            hasRole(LAWYER_ROLE, msg.sender) || hasRole(CLERK_ROLE, msg.sender),
            "CaseRegistry: caller is not a lawyer or clerk"
        );
        _;
    }

    modifier onlyJudgeOrClerk() {
        require(
            hasRole(JUDGE_ROLE, msg.sender) || hasRole(CLERK_ROLE, msg.sender),
            "CaseRegistry: caller is not a judge or clerk"
        );
        _;
    }

    // ─── Filing ───────────────────────────────────────────────────────────────
    /**
     * @dev File a new case on-chain.
     * @param caseNumber  Unique human-readable case number issued by court registry
     * @param title       Brief title / description of the case
     * @param caseType    Category: "Civil", "Criminal", "Family", etc.
     * @param ipfsCID     IPFS CID of uploaded case documents
     * @param courtId     Identifier for the presiding court
     * @param isPublic    Whether this case's judgments will be publicly visible
     * @param parties     Array of Party structs (petitioner, respondent, …)
     */
    function fileCase(
        string  calldata caseNumber,
        string  calldata title,
        string  calldata caseType,
        string  calldata ipfsCID,
        string  calldata courtId,
        bool             isPublic,
        Party[] calldata parties
    )
        external
        nonReentrant
        whenNotPaused
        onlyLawyerOrClerk
        returns (uint256 caseId)
    {
        require(bytes(caseNumber).length > 0,  "CaseRegistry: empty case number");
        require(bytes(title).length > 0,        "CaseRegistry: empty title");
        require(bytes(ipfsCID).length > 0,      "CaseRegistry: empty IPFS CID");
        require(caseNumberToId[caseNumber] == 0,"CaseRegistry: duplicate case number");
        require(parties.length >= 2,            "CaseRegistry: need at least 2 parties");

        _caseIds++;
        caseId = _caseIds;

        cases[caseId] = Case({
            caseId:      caseId,
            caseNumber:  caseNumber,
            title:       title,
            caseType:    caseType,
            filedBy:     msg.sender,
            filedAt:     block.timestamp,
            status:      CaseStatus.Filed,
            ipfsCID:     ipfsCID,
            courtId:     courtId,
            isPublic:    isPublic,
            lastUpdated: block.timestamp
        });

        caseNumberToId[caseNumber] = caseId;
        casesByFiler[msg.sender].push(caseId);

        for (uint i = 0; i < parties.length; i++) {
            caseParties[caseId].push(parties[i]);
            emit PartyAdded(caseId, parties[i].name, parties[i].role);
        }

        emit CaseFiled(caseId, caseNumber, msg.sender, caseType, block.timestamp);
    }

    // ─── Status update ────────────────────────────────────────────────────────
    function updateStatus(uint256 caseId, CaseStatus newStatus)
        external
        whenNotPaused
        caseExists(caseId)
        onlyJudgeOrClerk
    {
        CaseStatus old = cases[caseId].status;
        require(old != newStatus, "CaseRegistry: status unchanged");

        cases[caseId].status      = newStatus;
        cases[caseId].lastUpdated = block.timestamp;

        emit CaseStatusUpdated(caseId, old, newStatus, msg.sender, block.timestamp);
    }

    // ─── Document update (append new IPFS CID) ───────────────────────────────
    function updateDocuments(uint256 caseId, string calldata newIpfsCID)
        external
        whenNotPaused
        caseExists(caseId)
        onlyLawyerOrClerk
    {
        require(bytes(newIpfsCID).length > 0, "CaseRegistry: empty CID");

        cases[caseId].ipfsCID     = newIpfsCID;
        cases[caseId].lastUpdated = block.timestamp;

        emit CaseDocumentUpdated(caseId, newIpfsCID, msg.sender, block.timestamp);
    }

    // ─── View functions ───────────────────────────────────────────────────────
    function getCase(uint256 caseId)
        external view caseExists(caseId) returns (Case memory)
    {
        Case memory c = cases[caseId];
        if (!c.isPublic) {
            require(
                hasRole(JUDGE_ROLE,   msg.sender) ||
                hasRole(LAWYER_ROLE,  msg.sender) ||
                hasRole(CLERK_ROLE,   msg.sender) ||
                hasRole(AUDITOR_ROLE, msg.sender) ||
                c.filedBy == msg.sender,
                "CaseRegistry: not authorized to view private case"
            );
        }
        return c;
    }

    function getCaseParties(uint256 caseId)
        external view caseExists(caseId) returns (Party[] memory)
    {
        return caseParties[caseId];
    }

    function getCasesByFiler(address filer)
        external view returns (uint256[] memory)
    {
        return casesByFiler[filer];
    }

    function totalCases() external view returns (uint256) {
        return _caseIds;
    }

    // ─── Admin ────────────────────────────────────────────────────────────────
    function pause()   external onlyRole(ADMIN_ROLE) { _pause(); }
    function unpause() external onlyRole(ADMIN_ROLE) { _unpause(); }
}
