/// Minimal ABIs — only what the app reads and writes. Kept hand-written so the
/// client bundle carries no contract artifacts.

export const mandateReactiveAbi = [
  {
    type: "event",
    name: "BreachDetected",
    inputs: [
      { name: "kind", type: "uint8", indexed: false },
      { name: "valueBps", type: "uint256", indexed: false },
      { name: "limitBps", type: "uint256", indexed: false },
      { name: "navBps", type: "uint256", indexed: false },
    ],
  },
  {
    type: "event",
    name: "NavUpdated",
    inputs: [
      { name: "nav", type: "uint256", indexed: false },
      { name: "drawdownBps", type: "uint256", indexed: false },
      { name: "driftBps", type: "uint256", indexed: false },
      { name: "maxPositionBps", type: "uint256", indexed: false },
    ],
  },
  {
    type: "function",
    name: "mandate",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "thesisId", type: "bytes32" },
      { name: "owner", type: "address" },
      { name: "maxDriftBps", type: "uint16" },
      { name: "maxDrawdownBps", type: "uint16" },
      { name: "maxPositionBps", type: "uint16" },
      { name: "paused", type: "bool" },
      { name: "version", type: "uint64" },
      { name: "evidenceHash", type: "bytes32" },
      { name: "highWaterMark", type: "uint256" },
    ],
  },
  {
    type: "function",
    name: "health",
    stateMutability: "view",
    inputs: [],
    outputs: [
      { name: "nav_", type: "uint256" },
      { name: "drawdownBps", type: "uint256" },
      { name: "driftBps", type: "uint256" },
      { name: "positionBps", type: "uint256" },
    ],
  },
  { type: "function", name: "nav", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "isPaused", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "feedCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function",
    name: "feeds",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ type: "address" }],
  },
  {
    type: "function",
    name: "lastPrices",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "entryPrices",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  {
    type: "function",
    name: "weights",
    stateMutability: "view",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "owner", stateMutability: "view", inputs: [], outputs: [{ type: "address" }] },
  {
    type: "function",
    name: "addFeed",
    stateMutability: "nonpayable",
    inputs: [
      { name: "feed_", type: "address" },
      { name: "weightBps_", type: "uint16" },
      { name: "startPrice_", type: "uint256" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "approveMandate",
    stateMutability: "nonpayable",
    inputs: [
      { name: "thesisId_", type: "bytes32" },
      { name: "weightsBps_", type: "uint16[]" },
      { name: "maxDriftBps_", type: "uint16" },
      { name: "maxDrawdownBps_", type: "uint16" },
      { name: "maxPositionBps_", type: "uint16" },
      { name: "evidenceHash_", type: "bytes32" },
    ],
    outputs: [],
  },
  { type: "function", name: "resumeMandate", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

export const mandateVaultAbi = [
  {
    type: "event",
    name: "AllocationsPaused",
    inputs: [
      { name: "timestamp", type: "uint256", indexed: false },
      { name: "reactive", type: "address", indexed: false },
      { name: "navBps", type: "uint256", indexed: false },
      { name: "drawdownBps", type: "uint256", indexed: false },
      { name: "driftBps", type: "uint256", indexed: false },
    ],
  },
  { type: "function", name: "paused", stateMutability: "view", inputs: [], outputs: [{ type: "bool" }] },
  { type: "function", name: "pauseCount", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function",
    name: "lastPauseTimestamp",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "lastNavBps", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  {
    type: "function",
    name: "lastDrawdownBps",
    stateMutability: "view",
    inputs: [],
    outputs: [{ type: "uint256" }],
  },
  { type: "function", name: "lastDriftBps", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
  { type: "function", name: "resume", stateMutability: "nonpayable", inputs: [], outputs: [] },
] as const;

export const mockSyncPairAbi = [
  {
    type: "function",
    name: "setReserves",
    stateMutability: "nonpayable",
    inputs: [
      { name: "reserve0_", type: "uint112" },
      { name: "reserve1_", type: "uint112" },
    ],
    outputs: [],
  },
  { type: "function", name: "reserve0", stateMutability: "view", inputs: [], outputs: [{ type: "uint112" }] },
  { type: "function", name: "reserve1", stateMutability: "view", inputs: [], outputs: [{ type: "uint112" }] },
  { type: "function", name: "price", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
