// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/**
 * @title MembershipNFT
 * @notice NFT contract for tiered membership access control
 *         Supports configurable tiers with different access levels
 */
contract MembershipNFT is ERC721, ERC721Enumerable, Ownable {
    using Strings for uint256;

    enum Tier { Basic, Premium, VIP }

    struct MembershipInfo {
        Tier tier;
        uint256 mintedAt;
        uint256 expiresAt;
        bool isActive;
    }

    uint256 private _nextTokenId;
    string private _baseTokenURI;

    mapping(uint256 => MembershipInfo) public memberships;
    mapping(Tier => uint256) public tierPrices;
    mapping(Tier => uint256) public tierDurations;
    mapping(address => bool) public minters;

    event MembershipMinted(address indexed to, uint256 indexed tokenId, Tier tier, uint256 expiresAt);
    event MembershipRevoked(uint256 indexed tokenId);
    event MembershipRenewed(uint256 indexed tokenId, uint256 newExpiry);
    event TierPriceUpdated(Tier tier, uint256 price);
    event MinterUpdated(address indexed minter, bool allowed);

    constructor() ERC721("Membership Access", "MEMBER") Ownable(msg.sender) {
        tierPrices[Tier.Basic] = 0.01 ether;
        tierPrices[Tier.Premium] = 0.05 ether;
        tierPrices[Tier.VIP] = 0.1 ether;

        tierDurations[Tier.Basic] = 30 days;
        tierDurations[Tier.Premium] = 90 days;
        tierDurations[Tier.VIP] = 365 days;
    }

    modifier onlyMinter() {
        require(minters[msg.sender] || owner() == msg.sender, "Not authorized to mint");
        _;
    }

    function mint(address to, Tier tier) external payable returns (uint256) {
        require(msg.value >= tierPrices[tier], "Insufficient payment");

        uint256 tokenId = _nextTokenId++;
        uint256 expiresAt = block.timestamp + tierDurations[tier];

        _safeMint(to, tokenId);

        memberships[tokenId] = MembershipInfo({
            tier: tier,
            mintedAt: block.timestamp,
            expiresAt: expiresAt,
            isActive: true
        });

        emit MembershipMinted(to, tokenId, tier, expiresAt);

        // Refund excess
        if (msg.value > tierPrices[tier]) {
            payable(msg.sender).transfer(msg.value - tierPrices[tier]);
        }

        return tokenId;
    }

    function adminMint(address to, Tier tier, uint256 duration) external onlyMinter returns (uint256) {
        uint256 tokenId = _nextTokenId++;
        uint256 expiresAt = block.timestamp + duration;

        _safeMint(to, tokenId);

        memberships[tokenId] = MembershipInfo({
            tier: tier,
            mintedAt: block.timestamp,
            expiresAt: expiresAt,
            isActive: true
        });

        emit MembershipMinted(to, tokenId, tier, expiresAt);
        return tokenId;
    }

    function renew(uint256 tokenId) external payable {
        require(ownerOf(tokenId) == msg.sender, "Not token owner");
        MembershipInfo storage info = memberships[tokenId];
        require(info.isActive, "Membership revoked");
        require(msg.value >= tierPrices[info.tier], "Insufficient payment");

        uint256 baseTime = info.expiresAt > block.timestamp ? info.expiresAt : block.timestamp;
        info.expiresAt = baseTime + tierDurations[info.tier];

        emit MembershipRenewed(tokenId, info.expiresAt);

        if (msg.value > tierPrices[info.tier]) {
            payable(msg.sender).transfer(msg.value - tierPrices[info.tier]);
        }
    }

    function revoke(uint256 tokenId) external onlyOwner {
        memberships[tokenId].isActive = false;
        emit MembershipRevoked(tokenId);
    }

    function isValidMembership(uint256 tokenId) public view returns (bool) {
        MembershipInfo memory info = memberships[tokenId];
        return info.isActive && info.expiresAt > block.timestamp;
    }

    function getMemberTier(address member) external view returns (Tier highestTier, bool hasValid) {
        uint256 balance = balanceOf(member);
        if (balance == 0) return (Tier.Basic, false);

        highestTier = Tier.Basic;
        hasValid = false;

        for (uint256 i = 0; i < balance; i++) {
            uint256 tokenId = tokenOfOwnerByIndex(member, i);
            if (isValidMembership(tokenId)) {
                hasValid = true;
                if (memberships[tokenId].tier > highestTier) {
                    highestTier = memberships[tokenId].tier;
                }
            }
        }
    }

    function setTierPrice(Tier tier, uint256 price) external onlyOwner {
        tierPrices[tier] = price;
        emit TierPriceUpdated(tier, price);
    }

    function setTierDuration(Tier tier, uint256 duration) external onlyOwner {
        tierDurations[tier] = duration;
    }

    function setMinter(address minter, bool allowed) external onlyOwner {
        minters[minter] = allowed;
        emit MinterUpdated(minter, allowed);
    }

    function setBaseURI(string calldata baseURI) external onlyOwner {
        _baseTokenURI = baseURI;
    }

    function withdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    function _update(address to, uint256 tokenId, address auth)
        internal override(ERC721, ERC721Enumerable) returns (address)
    {
        return super._update(to, tokenId, auth);
    }

    function _increaseBalance(address account, uint128 value)
        internal override(ERC721, ERC721Enumerable)
    {
        super._increaseBalance(account, value);
    }

    function supportsInterface(bytes4 interfaceId)
        public view override(ERC721, ERC721Enumerable) returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }
}
