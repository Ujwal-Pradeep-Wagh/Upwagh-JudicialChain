// backend/src/models/index.js
const { Sequelize, DataTypes } = require("sequelize");

// Use SQLite for local development if PostgreSQL is not available
let sequelize;

if (process.env.NODE_ENV === "development" && !process.env.DATABASE_URL?.includes("postgres")) {
  // SQLite fallback for local development
  const { Sequelize } = require("sequelize");
  sequelize = new Sequelize({
    dialect: "sqlite",
    storage: "./judicial_dev.sqlite",
    logging: console.log,
  });
} else {
  // PostgreSQL configuration
  sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect:  "postgres",
    logging:  process.env.NODE_ENV === "development" ? console.log : false,
    pool:     { max: 10, min: 2, acquire: 30000, idle: 10000 },
    dialectOptions: process.env.NODE_ENV === "production"
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : {},
  });
}

// ── User ──────────────────────────────────────────────────────────────────────
const User = sequelize.define("User", {
  id:            { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name:          { type: DataTypes.STRING(200), allowNull: false },
  email:         { type: DataTypes.STRING(255), allowNull: false, unique: true },
  passwordHash:  { type: DataTypes.STRING,     allowNull: false },
  role:          { type: DataTypes.ENUM("admin","judge","lawyer","clerk","auditor","public"),
                   allowNull: false, defaultValue: "public" },
  walletAddress: { type: DataTypes.STRING(42), unique: true, allowNull: true },
  courtId:       { type: DataTypes.STRING(100), allowNull: true },
  isActive:      { type: DataTypes.BOOLEAN, defaultValue: true },
  lastLogin:     { type: DataTypes.DATE, allowNull: true },
  nonce:         { type: DataTypes.STRING, allowNull: true }, // For wallet-sign auth
}, { tableName: "users", underscored: true });

// ── CaseIndex (off-chain search index, mirrors on-chain state) ─────────────
const CaseIndex = sequelize.define("CaseIndex", {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  caseId:      { type: DataTypes.INTEGER, allowNull: false, unique: true },
  caseNumber:  { type: DataTypes.STRING(100), allowNull: false },
  title:       { type: DataTypes.STRING(500), allowNull: true },
  caseType:    { type: DataTypes.STRING(50),  allowNull: true },
  courtId:     { type: DataTypes.STRING(100), allowNull: true },
  filedBy:     { type: DataTypes.STRING(42),  allowNull: true },  // wallet address
  filedAt:     { type: DataTypes.DATE, allowNull: true },
  status:      { type: DataTypes.STRING(50),  allowNull: true },
  ipfsCID:     { type: DataTypes.STRING(200), allowNull: true },
  txHash:      { type: DataTypes.STRING(66),  allowNull: true },
  blockNumber: { type: DataTypes.INTEGER, allowNull: true },
  isPublic:    { type: DataTypes.BOOLEAN, defaultValue: true },
  lastIndexed: { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: "case_index",
  underscored: true,
  indexes: [
    { fields: ["case_number"] },
    { fields: ["case_type"] },
    { fields: ["status"] },
    { fields: ["court_id"] },
    { fields: ["filed_by"] },
    { fields: ["filed_at"] },
  ],
});

// ── HearingIndex ──────────────────────────────────────────────────────────────
const HearingIndex = sequelize.define("HearingIndex", {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  hearingId:      { type: DataTypes.INTEGER, allowNull: false, unique: true },
  caseId:         { type: DataTypes.INTEGER, allowNull: false },
  presidingJudge: { type: DataTypes.STRING(42), allowNull: true },
  scheduledAt:    { type: DataTypes.DATE, allowNull: true },
  actuallyHeldAt: { type: DataTypes.DATE, allowNull: true },
  nextHearingDate:{ type: DataTypes.DATE, allowNull: true },
  outcome:        { type: DataTypes.STRING(50), allowNull: true },
  orderSummary:   { type: DataTypes.TEXT, allowNull: true },
  ipfsCID:        { type: DataTypes.STRING(200), allowNull: true },
  txHash:         { type: DataTypes.STRING(66), allowNull: true },
  blockNumber:    { type: DataTypes.INTEGER, allowNull: true },
  loggedAt:       { type: DataTypes.DATE, allowNull: true },
  lastIndexed:    { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName: "hearing_index",
  underscored: true,
  indexes: [
    { fields: ["case_id"] },
    { fields: ["presiding_judge"] },
    { fields: ["outcome"] },
    { fields: ["logged_at"] },
  ],
});

// ── AuditLog (immutable append-only log of all blockchain events) ─────────
const AuditLog = sequelize.define("AuditLog", {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  entityType:  { type: DataTypes.STRING(50), allowNull: false },  // "Case" | "Hearing" | "DAO"
  entityId:    { type: DataTypes.INTEGER,    allowNull: false },
  action:      { type: DataTypes.STRING(100),allowNull: false },
  actor:       { type: DataTypes.STRING(42), allowNull: true },   // wallet address
  txHash:      { type: DataTypes.STRING(66), allowNull: true },
  blockNumber: { type: DataTypes.INTEGER, allowNull: true },
  metadata:    { type: DataTypes.JSONB, allowNull: true },
  createdAt:   { type: DataTypes.DATE, defaultValue: DataTypes.NOW },
}, {
  tableName:  "audit_log",
  underscored: true,
  updatedAt:   false,  // Append-only — no updates
  indexes:     [
    { fields: ["entity_type", "entity_id"] },
    { fields: ["actor"] },
    { fields: ["tx_hash"] },
    { fields: ["created_at"] },
  ],
});

// ── DAOProposal ───────────────────────────────────────────────────────────────
const DAOProposal = sequelize.define("DAOProposal", {
  id:             { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  proposalId:     { type: DataTypes.INTEGER, allowNull: false, unique: true },
  description:    { type: DataTypes.TEXT,    allowNull: false },
  proposalType:   { type: DataTypes.STRING(100), allowNull: true },
  proposer:       { type: DataTypes.STRING(42),  allowNull: true },
  status:         { type: DataTypes.STRING(50),  allowNull: true },
  votesFor:       { type: DataTypes.INTEGER, defaultValue: 0 },
  votesAgainst:   { type: DataTypes.INTEGER, defaultValue: 0 },
  deadline:       { type: DataTypes.DATE, allowNull: true },
  txHash:         { type: DataTypes.STRING(66), allowNull: true },
  blockNumber:    { type: DataTypes.INTEGER, allowNull: true },
}, { tableName: "dao_proposals", underscored: true });

// ── Notification ──────────────────────────────────────────────────────────────
const Notification = sequelize.define("Notification", {
  id:          { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId:      { type: DataTypes.UUID, allowNull: false },
  type:        { type: DataTypes.STRING(100), allowNull: false },
  title:       { type: DataTypes.STRING(300), allowNull: false },
  body:        { type: DataTypes.TEXT, allowNull: true },
  isRead:      { type: DataTypes.BOOLEAN, defaultValue: false },
  metadata:    { type: DataTypes.JSONB, allowNull: true },
}, { tableName: "notifications", underscored: true });

// ── Associations ──────────────────────────────────────────────────────────────
CaseIndex.hasMany(HearingIndex, { foreignKey: "caseId", as: "hearings" });
HearingIndex.belongsTo(CaseIndex, { foreignKey: "caseId", as: "case" });

User.hasMany(Notification, { foreignKey: "userId", as: "notifications" });
Notification.belongsTo(User, { foreignKey: "userId", as: "user" });

module.exports = {
  sequelize,
  User,
  CaseIndex,
  HearingIndex,
  AuditLog,
  DAOProposal,
  Notification,
};
