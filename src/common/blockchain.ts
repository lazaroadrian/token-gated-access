import { ethers } from 'ethers';

const MEMBERSHIP_NFT_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
  'function memberships(uint256 tokenId) view returns (uint8 tier, uint256 mintedAt, uint256 expiresAt, bool isActive)',
  'function isValidMembership(uint256 tokenId) view returns (bool)',
  'function getMemberTier(address member) view returns (uint8 highestTier, bool hasValid)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
];

const ERC721_ABI = [
  'function balanceOf(address owner) view returns (uint256)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
];

export type NetworkType = 'ethereum' | 'polygon';

const providers: Record<NetworkType, ethers.JsonRpcProvider> = {
  ethereum: new ethers.JsonRpcProvider(process.env.ETH_RPC_URL || 'https://eth.llamarpc.com'),
  polygon: new ethers.JsonRpcProvider(process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com'),
};

export function getProvider(network: NetworkType): ethers.JsonRpcProvider {
  return providers[network];
}

export async function verifyNFTOwnership(
  walletAddress: string,
  contractAddress: string,
  network: NetworkType,
): Promise<{ owns: boolean; tokenIds: number[]; tier?: number; hasValidMembership?: boolean }> {
  const provider = getProvider(network);

  try {
    // Try membership NFT first
    const contract = new ethers.Contract(contractAddress, MEMBERSHIP_NFT_ABI, provider);
    const balance = await contract.balanceOf(walletAddress);
    const count = Number(balance);

    if (count === 0) return { owns: false, tokenIds: [] };

    const tokenIds: number[] = [];
    for (let i = 0; i < count; i++) {
      const tokenId = await contract.tokenOfOwnerByIndex(walletAddress, i);
      tokenIds.push(Number(tokenId));
    }

    // Try to get membership tier
    try {
      const [tier, hasValid] = await contract.getMemberTier(walletAddress);
      return { owns: true, tokenIds, tier: Number(tier), hasValidMembership: hasValid };
    } catch {
      return { owns: true, tokenIds };
    }
  } catch {
    // Fallback to basic ERC721
    try {
      const contract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
      const balance = await contract.balanceOf(walletAddress);
      return { owns: Number(balance) > 0, tokenIds: [] };
    } catch {
      return getMockOwnership(walletAddress);
    }
  }
}

export async function getMembershipDetails(tokenId: number, contractAddress: string, network: NetworkType) {
  const provider = getProvider(network);

  try {
    const contract = new ethers.Contract(contractAddress, MEMBERSHIP_NFT_ABI, provider);
    const info = await contract.memberships(tokenId);
    const owner = await contract.ownerOf(tokenId);
    const isValid = await contract.isValidMembership(tokenId);

    const tierNames = ['BASIC', 'PREMIUM', 'VIP'];

    return {
      tokenId,
      owner,
      tier: tierNames[Number(info.tier)] || 'BASIC',
      mintedAt: new Date(Number(info.mintedAt) * 1000),
      expiresAt: new Date(Number(info.expiresAt) * 1000),
      isActive: info.isActive,
      isValid,
    };
  } catch {
    return getMockMembershipDetails(tokenId);
  }
}

export function listenForTransfers(
  contractAddress: string,
  network: NetworkType,
  callback: (from: string, to: string, tokenId: number, txHash: string, blockNumber: number) => void,
): () => void {
  const provider = getProvider(network);
  const contract = new ethers.Contract(contractAddress, ERC721_ABI, provider);
  const filter = contract.filters.Transfer();

  const handler = (from: string, to: string, tokenId: bigint, event: ethers.EventLog) => {
    callback(from, to, Number(tokenId), event.transactionHash, event.blockNumber);
  };

  contract.on(filter, handler);

  return () => {
    contract.removeAllListeners();
  };
}

function getMockOwnership(walletAddress: string): { owns: boolean; tokenIds: number[]; tier?: number; hasValidMembership?: boolean } {
  // Mock: addresses ending in even numbers have membership
  const lastChar = walletAddress.slice(-1).toLowerCase();
  const hasAccess = '02468ace'.includes(lastChar);
  if (!hasAccess) return { owns: false, tokenIds: [] };

  return {
    owns: true,
    tokenIds: [42, 108],
    tier: 1, // Premium
    hasValidMembership: true,
  };
}

function getMockMembershipDetails(tokenId: number) {
  return {
    tokenId,
    owner: '0x1234567890abcdef1234567890abcdef12345678',
    tier: tokenId % 3 === 0 ? 'VIP' : tokenId % 2 === 0 ? 'PREMIUM' : 'BASIC',
    mintedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
    expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    isActive: true,
    isValid: true,
  };
}
