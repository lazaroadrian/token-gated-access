# Token-Gated Access Platform

Backend system for NFT-based membership and content access control with wallet-based authentication (Sign-In with Ethereum — EIP-4361).

## Overview

- **Wallet-based auth** — Sign-In with Ethereum (SIWE/EIP-4361) via wagmi/viem signing layer
- **NFT verification** — Middleware that verifies NFT ownership on Ethereum and Polygon before granting access
- **Tiered access** — Basic, Premium, and VIP membership tiers with configurable pricing and duration
- **Transfer webhooks** — Listeners for on-chain Transfer events to auto-revoke/grant memberships in real time
- **Smart contracts** — ERC-721 membership NFT with minting, renewal, and role assignment

## Architecture

```
Client (wagmi/viem)
    │ Sign-In with Ethereum (EIP-4361)
    ▼
NestJS Backend
    ├── Auth Module (SIWE verification → JWT)
    ├── Token Gate Guard (NFT ownership middleware)
    ├── Membership Module (sync, check, manage)
    ├── Content Module (tier-gated access)
    └── Webhook Module (on-chain transfer listener)
    │
    ▼
MembershipNFT.sol (ERC-721)
    ├── Tiered minting (Basic/Premium/VIP)
    ├── Expiration & renewal
    └── Admin controls
    │
    ▼
PostgreSQL (Prisma ORM)
    ├── Users, Sessions
    ├── Memberships, Transfer Events
    └── Protected Content
```

## Tech Stack

- **Smart Contracts**: Solidity 0.8.24, Hardhat, OpenZeppelin (ERC-721, Enumerable)
- **Backend**: NestJS, TypeScript
- **Auth**: SIWE (EIP-4361), JWT, wagmi/viem compatible
- **Blockchain**: Ethers.js v6, Ethereum & Polygon
- **Database**: PostgreSQL + Prisma ORM

## API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/auth/nonce` | Get nonce for wallet (x-wallet-address header) |
| POST | `/api/auth/verify` | Verify SIWE signature, returns JWT |
| GET | `/api/auth/me` | Get current user from JWT |
| POST | `/api/auth/logout` | Invalidate session |

### Membership
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/membership/check/:address` | Check NFT ownership and tier |
| GET | `/api/membership/mine` | My active memberships |
| POST | `/api/membership/sync/:tokenId` | Sync membership from chain |

### Content (Token-Gated)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/content` | List available content (public metadata) |
| GET | `/api/content/:id` | Get content (locked/unlocked by tier) |
| POST | `/api/content` | Create protected content |
| PUT | `/api/content/:id` | Update content |
| DELETE | `/api/content/:id` | Delete content |

## Setup

```bash
npm install
cp .env.example .env
npx prisma generate
npx prisma migrate dev
npx hardhat compile
npx hardhat run scripts/deploy.ts --network localhost
npm run dev
```

## License

MIT
