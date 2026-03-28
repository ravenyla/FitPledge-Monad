/**
 * Contract constants for FitPledgeV4
 */

export const FIT_PLEDGE_ADDRESS = "0xB5802F5f93333d24DFb5e4cdd061Ee5480930514" as `0x${string}`;

export const FIT_PLEDGE_ABI = [
  {
    inputs: [],
    stateMutability: "nonpayable",
    type: "constructor",
  },
  // ─── Write Functions ───
  {
    inputs: [
      { internalType: "bytes32", name: "gymId", type: "bytes32" },
      { internalType: "uint8", name: "weeklyGoal", type: "uint8" },
    ],
    name: "register",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "bytes32", name: "gymId", type: "bytes32" }],
    name: "checkIn",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint8", name: "newGoal", type: "uint8" }],
    name: "setWeeklyGoal",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "pauseCycle",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "userAddress", type: "address" }],
    name: "settleCycle",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [{ internalType: "uint256", name: "pointsToRedeem", type: "uint256" }],
    name: "redeemPoints",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "withdrawTreasury",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  {
    inputs: [],
    name: "emergencyWithdrawLeftoverPool",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // ─── Read Functions ───
  {
    inputs: [{ internalType: "address", name: "user", type: "address" }],
    name: "getUserProfile",
    outputs: [
      { internalType: "bytes32", name: "gymId", type: "bytes32" },
      { internalType: "uint256", name: "stakedAmount", type: "uint256" },
      { internalType: "uint8", name: "weeklyGoal", type: "uint8" },
      { internalType: "bool", name: "isRegistered", type: "bool" },
      { internalType: "uint256", name: "registeredAt", type: "uint256" },
      { internalType: "uint256", name: "cycleStart", type: "uint256" },
      { internalType: "uint256", name: "successPoints", type: "uint256" },
      { internalType: "uint16", name: "currentStreak", type: "uint16" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [
      { internalType: "address", name: "user", type: "address" },
      { internalType: "uint256", name: "cycleNumber", type: "uint256" },
    ],
    name: "getWeeklyRecord",
    outputs: [
      { internalType: "uint8", name: "checkInCount", type: "uint8" },
      { internalType: "bool", name: "settled", type: "bool" },
    ],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "user", type: "address" }],
    name: "getCurrentCycle",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "user", type: "address" }],
    name: "hasCheckedInToday",
    outputs: [{ internalType: "bool", name: "", type: "bool" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [{ internalType: "address", name: "user", type: "address" }],
    name: "getDaysRemainingInCycle",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalRewardPool",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "totalUnredeemedPoints",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "treasuryBalance",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
  {
    inputs: [],
    name: "owner",
    outputs: [{ internalType: "address", name: "", type: "address" }],
    stateMutability: "view",
    type: "function",
  },
  // ─── Events ───
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "bytes32", name: "gymId", type: "bytes32" },
      { indexed: false, internalType: "uint8", name: "weeklyGoal", type: "uint8" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "UserRegistered",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "cycleNumber", type: "uint256" },
      { indexed: false, internalType: "uint8", name: "newCount", type: "uint8" },
    ],
    name: "CheckedIn",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "cycleNumber", type: "uint256" },
      { indexed: false, internalType: "bool", name: "success", type: "bool" },
      { indexed: false, internalType: "uint256", name: "penalty", type: "uint256" },
    ],
    name: "CycleSettled",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "points", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "rewardAmount", type: "uint256" },
    ],
    name: "PointsRedeemed",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "amount", type: "uint256" },
    ],
    name: "UserWithdrawn",
    type: "event",
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: "address", name: "user", type: "address" },
      { indexed: false, internalType: "uint256", name: "cycleNumber", type: "uint256" },
      { indexed: false, internalType: "uint256", name: "feePaid", type: "uint256" },
    ],
    name: "CyclePaused",
    type: "event",
  },
] as const;

/** Generate gymId from gym data (matches what QR code contains) */
export function generateGymId(gymName: string, lat: number, lng: number): `0x${string}` {
  const encoder = new TextEncoder();
  const data = encoder.encode(`${gymName}:${lat}:${lng}`);
  let hash = 0n;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5n) - hash + BigInt(data[i])) & ((1n << 256n) - 1n);
  }
  return `0x${hash.toString(16).padStart(64, "0")}` as `0x${string}`;
}
