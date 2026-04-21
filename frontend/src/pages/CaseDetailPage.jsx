// frontend/src/pages/CaseDetailPage.jsx
import React, { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useAuth }  from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import api          from "../utils/api";
import { formatDate, shortAddress, getStatusColor, getOutcomeLabel } from "../utils/format";

const STATUS_TRANSITIONS = {
  Filed:       ["UnderReview"],
  UnderReview: ["Scheduled"],
  Scheduled:   ["Hearing"],
  Hearing:     ["Disposed", "Appealed"],
  Disposed:    ["Closed", "Appealed"],
  Closed:      [],
  Appealed:    ["Hearing"],
};

export default function CaseDetailPage() {
  const { caseId }  = useParams();
  const navigate    = useNavigate();
  const { user }    = useAuth();
  const { addToast } = useToast();

  const [caseData,    setCaseData]    = useState(null);
  const [hearings,    setHearings]    = useState([]);
  const [parties,     setParties]     = useState([]);
  const [activeTab,   setActiveTab]   = useState("overview");
  const [loading,     setLoading]     = useState(true);
  const [updating,    setUpdating]    = useState(false);

  useEffect(() => {
    loadCase();
  }, [caseId]);

  const loadCase = async () => {
    setLoading(true);
    try {
      const [caseRes, hearingsRes] = await Promise.all([
        api.get(`/cases/${caseId}`),
        api.get(`/hearings?caseId=${caseId}`),
      ]);
      setCaseData(caseRes.data);
      setParties(caseRes.data.parties || []);
      setHearings(hearingsRes.data.hearings || []);
    } catch (err) {
      addToast("Failed to load case: " + err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    setUpdating(true);
    try {
      await api.patch(`/cases/${caseId}/status`, { status: newStatus });
      addToast(`Status updated to ${newStatus}`, "success");
      loadCase();
    } catch (err) {
      addToast("Update failed: " + err.message, "error");
    } finally {
      setUpdating(false);
    }
  };

  if (loading) return <div className="loading-spinner" />;
  if (!caseData) return <div className="not-found">Case not found.</div>;

  const allowedTransitions = STATUS_TRANSITIONS[caseData.status] || [];
  const canUpdateStatus    = ["judge", "clerk"].includes(user?.role);
  const canAddHearing      = ["judge", "clerk"].includes(user?.role);

  return (
    <div className="case-detail-container">
      {/* Header */}
      <div className="case-header">
        <div className="case-header-left">
          <span className="back-link" onClick={() => navigate(-1)}>← Back</span>
          <div>
            <h1>{caseData.title}</h1>
            <div className="case-meta">
              <span className="case-number">{caseData.caseNumber}</span>
              <span className="case-type">{caseData.caseType}</span>
              <span className={`status-badge status-${caseData.status.toLowerCase()}`}>
                {caseData.status}
              </span>
            </div>
          </div>
        </div>
        <div className="case-header-right">
          {canAddHearing && caseData.status !== "Closed" && (
            <Link to={`/cases/${caseId}/hearing/new`} className="btn-primary">
              + Log Hearing
            </Link>
          )}
          {["judge", "clerk", "auditor"].includes(user?.role) && (
            <Link to={`/cases/${caseId}/audit`} className="btn-secondary">
              View Audit Trail
            </Link>
          )}
        </div>
      </div>

      {/* Status update (judge/clerk) */}
      {canUpdateStatus && allowedTransitions.length > 0 && (
        <div className="status-actions">
          <span>Update status:</span>
          {allowedTransitions.map(s => (
            <button
              key={s}
              className="btn-status"
              onClick={() => handleStatusChange(s)}
              disabled={updating}
            >
              → {s}
            </button>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        {["overview", "hearings", "documents", "parties"].map(tab => (
          <button
            key={tab}
            className={`tab ${activeTab === tab ? "active" : ""}`}
            onClick={() => setActiveTab(tab)}
          >
            {tab.charAt(0).toUpperCase() + tab.slice(1)}
            {tab === "hearings" && <span className="badge">{hearings.length}</span>}
          </button>
        ))}
      </div>

      {/* Tab: Overview */}
      {activeTab === "overview" && (
        <div className="tab-content overview-tab">
          <div className="info-grid">
            <div className="info-card">
              <h3>Case Information</h3>
              <dl>
                <dt>Case Number</dt><dd>{caseData.caseNumber}</dd>
                <dt>Type</dt>       <dd>{caseData.caseType}</dd>
                <dt>Court</dt>      <dd>{caseData.courtId}</dd>
                <dt>Filed By</dt>   <dd><code>{shortAddress(caseData.filedBy)}</code></dd>
                <dt>Filed At</dt>   <dd>{formatDate(caseData.filedAt)}</dd>
                <dt>Last Updated</dt><dd>{formatDate(caseData.lastUpdated)}</dd>
                <dt>Visibility</dt> <dd>{caseData.isPublic ? "Public" : "Private"}</dd>
              </dl>
            </div>

            <div className="info-card blockchain-card">
              <h3>⛓️ Blockchain Details</h3>
              <dl>
                <dt>Chain ID</dt>    <dd>{caseData.chainId}</dd>
                <dt>Block</dt>       <dd>{caseData.blockNumber}</dd>
                <dt>Tx Hash</dt>
                <dd>
                  <a
                    href={`${process.env.REACT_APP_EXPLORER_URL}/tx/${caseData.txHash}`}
                    target="_blank" rel="noreferrer"
                    className="tx-link"
                  >
                    {shortAddress(caseData.txHash)}
                  </a>
                </dd>
                <dt>IPFS CID</dt>
                <dd>
                  <a
                    href={`https://ipfs.io/ipfs/${caseData.ipfsCID}`}
                    target="_blank" rel="noreferrer"
                    className="cid-link"
                  >
                    {caseData.ipfsCID?.slice(0, 24)}...
                  </a>
                </dd>
              </dl>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Hearings */}
      {activeTab === "hearings" && (
        <div className="tab-content hearings-tab">
          {hearings.length === 0 ? (
            <div className="empty-state">No hearings recorded yet.</div>
          ) : (
            <div className="timeline">
              {hearings.map((h, idx) => (
                <div key={h.hearingId} className="timeline-item">
                  <div className="timeline-dot" />
                  <div className="timeline-content">
                    <div className="hearing-header">
                      <span className="hearing-number">Hearing #{idx + 1}</span>
                      <span className={`outcome-badge outcome-${h.outcome?.toLowerCase()}`}>
                        {getOutcomeLabel(h.outcome)}
                      </span>
                      <span className="hearing-date">{formatDate(h.actuallyHeldAt)}</span>
                    </div>
                    <p className="order-summary">{h.orderSummary}</p>
                    <div className="hearing-meta">
                      <span>Judge: <code>{shortAddress(h.presidingJudge)}</code></span>
                      {h.nextHearingDate && (
                        <span>Next date: <strong>{formatDate(h.nextHearingDate)}</strong></span>
                      )}
                      <a
                        href={`https://ipfs.io/ipfs/${h.ipfsCID}`}
                        target="_blank" rel="noreferrer"
                      >
                        View Order
                      </a>
                      <a
                        href={`${process.env.REACT_APP_EXPLORER_URL}/tx/${h.txHash}`}
                        target="_blank" rel="noreferrer"
                      >
                        Tx: {shortAddress(h.txHash)}
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab: Documents */}
      {activeTab === "documents" && (
        <div className="tab-content documents-tab">
          <div className="document-entry">
            <div className="document-icon">📁</div>
            <div>
              <p className="document-label">Current Case Documents</p>
              <code className="cid">{caseData.ipfsCID}</code>
              <div className="document-actions">
                <a
                  href={`https://ipfs.io/ipfs/${caseData.ipfsCID}`}
                  target="_blank" rel="noreferrer"
                  className="btn-sm"
                >
                  Open on IPFS ↗
                </a>
              </div>
            </div>
          </div>
          <div className="integrity-note">
            <span>🔒</span>
            <p>Document hash is permanently recorded on-chain. Any modification will produce a different hash, immediately detectable.</p>
          </div>
        </div>
      )}

      {/* Tab: Parties */}
      {activeTab === "parties" && (
        <div className="tab-content parties-tab">
          <div className="parties-grid">
            {parties.map((p, idx) => (
              <div key={idx} className="party-card">
                <div className="party-avatar">{p.name.charAt(0)}</div>
                <div>
                  <strong>{p.name}</strong>
                  <span className="party-role">{p.role}</span>
                  {p.walletAddress && p.walletAddress !== "0x0000000000000000000000000000000000000000" && (
                    <code className="wallet">{shortAddress(p.walletAddress)}</code>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
