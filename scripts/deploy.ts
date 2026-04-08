import { ethers } from 'hardhat';

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log('Deploying with account:', deployer.address);

  const MembershipNFT = await ethers.getContractFactory('MembershipNFT');
  const nft = await MembershipNFT.deploy();
  await nft.waitForDeployment();

  const address = await nft.getAddress();
  console.log('MembershipNFT deployed to:', address);
  console.log('\nUpdate .env:');
  console.log(`MEMBERSHIP_NFT_ADDRESS=${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
