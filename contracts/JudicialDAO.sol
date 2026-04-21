// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title JudicialDAO
 * @dev Governance contract for the judicial blockchain system.
 *      Allows ADMIN_ROLE members to propose system-level changes
 *      (e.g., adding a new court, upgrading a contract address, granting roles).
 *      Proposals pass with ≥ 51% approval from registered voters.
 *      Voting period: configurable (default 7 days).
 */
contract JudicialDAO is AccessControl, ReentrancyGuard {
    uint256 private _proposalCounter;

    bytes32 public constant ADMIN_ROLE  = keccak256("ADMIN_ROLE");
    bytes32 public constant VOTER_ROLE  = keccak256("VOTER_ROLE");

    uint256 public votingPeriod    = 7 days;
    uint256 public quorumThreshold = 51;   // 51%

    enum ProposalStatus { Active, Passed, Rejected, Executed, Expired }

    struct Proposal {
        uint256 proposalId;
        string  description;
        string  proposalType;    // "RoleGrant", "ContractUpgrade", "PolicyChange"
        bytes   callData;        // Encoded function call to execute on pass
        address targetContract;
        address proposer;
        uint256 createdAt;
        uint256 deadline;
        uint256 votesFor;
        uint256 votesAgainst;
        ProposalStatus status;
        bool    executed;
    }


    mapping(uint256 => Proposal)             public proposals;
    mapping(uint256 => mapping(address => bool)) public hasVoted;
    address[] public voters;
    mapping(address => bool) public isVoter;

    event ProposalCreated(
        uint256 indexed proposalId,
        address indexed proposer,
        string  proposalType,
        uint256 deadline
    );
    event Voted(
        uint256 indexed proposalId,
        address indexed voter,
        bool    inFavor,
        uint256 weight
    );
    event ProposalExecuted(uint256 indexed proposalId, bool success);
    event VoterAdded(address indexed voter);
    event VoterRemoved(address indexed voter);

    constructor(address adminAddress) {
        _grantRole(DEFAULT_ADMIN_ROLE, adminAddress);
        _grantRole(ADMIN_ROLE, adminAddress);
        _addVoter(adminAddress);
    }

    // ─── Voter management ─────────────────────────────────────────────────────
    function addVoter(address account) external onlyRole(ADMIN_ROLE) {
        _addVoter(account);
    }

    function removeVoter(address account) external onlyRole(ADMIN_ROLE) {
        require(isVoter[account], "JudicialDAO: not a voter");
        isVoter[account] = false;
        revokeRole(VOTER_ROLE, account);
        emit VoterRemoved(account);
    }

    function _addVoter(address account) internal {
        if (!isVoter[account]) {
            isVoter[account] = true;
            voters.push(account);
            _grantRole(VOTER_ROLE, account);
            emit VoterAdded(account);
        }
    }

    // ─── Proposals ────────────────────────────────────────────────────────────
    function createProposal(
        string  calldata description,
        string  calldata proposalType,
        address targetContract,
        bytes   calldata callData
    )
        external
        onlyRole(ADMIN_ROLE)
        returns (uint256 proposalId)
    {
        require(bytes(description).length > 0, "JudicialDAO: empty description");

        _proposalCounter++;
        proposalId = _proposalCounter;

        proposals[proposalId] = Proposal({
            proposalId:     proposalId,
            description:    description,
            proposalType:   proposalType,
            callData:       callData,
            targetContract: targetContract,
            proposer:       msg.sender,
            createdAt:      block.timestamp,
            deadline:       block.timestamp + votingPeriod,
            votesFor:       0,
            votesAgainst:   0,
            status:         ProposalStatus.Active,
            executed:       false
        });

        emit ProposalCreated(proposalId, msg.sender, proposalType, block.timestamp + votingPeriod);
    }

    function vote(uint256 proposalId, bool inFavor)
        external
        nonReentrant
        onlyRole(VOTER_ROLE)
    {
        Proposal storage p = proposals[proposalId];
        require(p.createdAt != 0,          "JudicialDAO: proposal not found");
        require(p.status == ProposalStatus.Active, "JudicialDAO: proposal not active");
        require(block.timestamp <= p.deadline,     "JudicialDAO: voting closed");
        require(!hasVoted[proposalId][msg.sender],  "JudicialDAO: already voted");

        hasVoted[proposalId][msg.sender] = true;
        if (inFavor) { p.votesFor++;     }
        else          { p.votesAgainst++; }

        emit Voted(proposalId, msg.sender, inFavor, 1);

        _tryFinalize(proposalId);
    }

    function executeProposal(uint256 proposalId)
        external
        nonReentrant
        onlyRole(ADMIN_ROLE)
    {
        Proposal storage p = proposals[proposalId];
        require(p.status == ProposalStatus.Passed, "JudicialDAO: proposal not passed");
        require(!p.executed, "JudicialDAO: already executed");

        p.executed = true;
        p.status   = ProposalStatus.Executed;

        bool success;
        if (p.callData.length > 0 && p.targetContract != address(0)) {
            (success,) = p.targetContract.call(p.callData);
        } else {
            success = true; // Off-chain action proposals
        }

        emit ProposalExecuted(proposalId, success);
        require(success, "JudicialDAO: execution failed");
    }

    function expireProposal(uint256 proposalId) external {
        Proposal storage p = proposals[proposalId];
        require(p.status == ProposalStatus.Active, "JudicialDAO: not active");
        require(block.timestamp > p.deadline,      "JudicialDAO: not expired yet");
        p.status = ProposalStatus.Expired;
    }

    // ─── Internal helpers ─────────────────────────────────────────────────────
    function _tryFinalize(uint256 proposalId) internal {
        Proposal storage p = proposals[proposalId];
        uint256 total    = _activeVoterCount();
        uint256 totalVoted = p.votesFor + p.votesAgainst;

        if (totalVoted == 0 || total == 0) return;

        uint256 forPct = (p.votesFor * 100) / total;
        if (forPct >= quorumThreshold) {
            p.status = ProposalStatus.Passed;
        } else if (((p.votesAgainst * 100) / total) > (100 - quorumThreshold)) {
            p.status = ProposalStatus.Rejected;
        }
    }

    function _activeVoterCount() internal view returns (uint256 count) {
        for (uint i = 0; i < voters.length; i++) {
            if (isVoter[voters[i]]) count++;
        }
    }

    // ─── Views ────────────────────────────────────────────────────────────────
    function getProposal(uint256 proposalId) external view returns (Proposal memory) {
        return proposals[proposalId];
    }

    function totalProposals() external view returns (uint256) {
        return _proposalCounter;
    }

    function totalVoters() external view returns (uint256) {
        return _activeVoterCount();
    }

    // ─── Config (admin only) ─────────────────────────────────────────────────
    function setVotingPeriod(uint256 newPeriod) external onlyRole(ADMIN_ROLE) {
        require(newPeriod >= 1 days, "JudicialDAO: period too short");
        votingPeriod = newPeriod;
    }

    function setQuorum(uint256 newQuorum) external onlyRole(ADMIN_ROLE) {
        require(newQuorum > 50 && newQuorum <= 100, "JudicialDAO: invalid quorum");
        quorumThreshold = newQuorum;
    }
}
