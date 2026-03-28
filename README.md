# 🏋️ FitPledge

![Monad](https://img.shields.io/badge/Network-Monad_Testnet-836EF9?style=for-the-badge&logo=ethereum) 
![Next JS](https://img.shields.io/badge/Next-white?style=for-the-badge&logo=next.js&logoColor=black)
![Solidity](https://img.shields.io/badge/Solidity-e6e6e6?style=for-the-badge&logo=solidity&logoColor=black)

> **Initial Hackathon Build:** Gamified fitness accountability dApp built natively on Monad.

FitPledge is a "Sweat-to-Earn", high-stakes fitness accountability protocol. It leverages the speed and low fees of the Monad Ecosystem to force users to stick to their workout routines using decentralized financial incentives. 

Either you hit the gym, or the users who *did* hit the gym take your crypto.

## 🎯 How It Works

1. **Pledge & Stake:** Users connect their wallets, set a weekly gym goal (3-6 days), and lock a minimum of **30 MON**.
2. **Proof-of-Workout:** When arriving at their registered gym, users scan an on-site QR Code. For the next 45 minutes, a Service Worker continuously verifies their physical presence inside a 300m radius using the device's GPS.
3. **Punishment:** If a user misses their weekly goal, their staked MON is heavily slashed. 5% is allocated to the Protocol Treasury, and **95% is thrown into a Global Reward Pool.**
4. **Reward (Staking Shares):** Users who successfully complete their week aren't just refunded. They earn **"Success Points" (Shares)** and consecutive streak multipliers (Iron Chad status). They can burn these shares at any time to claim an equal cut of the Global Reward Pool gathered from lazy users!

## 🛠️ Tech Stack

- **Smart Contracts:** Solidity, Hardhat
- **Network:** Monad Testnet (`Chain ID: 10143`)
- **Frontend:** Next.js 16 (App Router), TypeScript, TailwindCSS
- **Web3 Integration:** Wagmi v2, Viem
- **Hardware APIs:** Geolocation API, Wake Lock API, `html5-qrcode`

## 🧠 Smart Contract Architecture (V4)
The entire tokenomic system runs entirely on-chain without the need for periodic chron-jobs:
- **Continuous Reward Pool:** Individual cycles are tracked async. Penalities drop directly into a global TVL. 
- **Share Model:** You earn points (100 base) for a successful week. Those points dictate your piece of the pie when claiming rewards.
- **Modifiers:** `+5%` and `+10%` bonus shares embedded natively into the contract for users with 4+ and 8+ week tracking streaks.
- **Deployed Address:** `0xB5802F5f93333d24DFb5e4cdd061Ee5480930514`

## 💻 Running Locally

### Prerequisites
- Node.js (v18+)
- MetaMask (configured with Monad Testnet RPC)

### Setup Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` to interact with the dApp.

### Smart Contracts (Hardhat)
```bash
cd hardhat
npm install
npx hardhat compile
```
To deploy your own version: Duplicate `.env.example` to `.env` and insert your private key.
```bash
npx hardhat run scripts/deploy.js --network monadTestnet
```

---
*Built with ❤️ during the Monad Hackathon.*
