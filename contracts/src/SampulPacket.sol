// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {Strings} from "@openzeppelin/contracts/utils/Strings.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {TestShare} from "./TestShare.sol";

/// @title SampulPacket
/// @notice Shareable gift packets of stock tokens. A packet holds `slots` equal shares, can be sealed until a moment, and each
/// recipient who opens it receives one share plus a keepsake NFT. Packets and keepsakes are both tokens of this ERC-721.
/// @dev Gasless use: a relayer may submit `createFor`, `claimFor` and `reclaimFor`, but every action carries the user's own
/// EIP-712 signature (EOA or ERC-1271 wallet), so events always record the user's address. The admin can only change the
/// metadata base URI and pause packet creation; it can never move tokens held for packets.
contract SampulPacket is ERC721, EIP712, Ownable, Pausable {
    using SafeERC20 for IERC20;

    /// @notice How a share token fills a packet. Mint: a TestShare this contract deployed (test net). Escrow: an existing ERC-20
    /// pulled from the creator with `transferFrom` (the mainnet design; on test net only TestShares are allowed).
    enum ShareMode {
        None,
        Mint,
        Escrow
    }

    struct Limits {
        uint16 maxSlots;
        uint256 maxPerPacket;
        uint16 maxMessageBytes;
        uint64 maxSealSeconds;
        uint64 minExpirySeconds;
        uint64 maxExpirySeconds;
    }

    struct TestShareSpec {
        string name;
        string symbol;
    }

    /// @notice Terms of a new packet, signed by the creator (EIP-712 type `Create`). The greeting travels in calldata and in the
    /// `PacketCreated` event; only its hash is signed and checked.
    struct Create {
        address creator;
        address share;
        uint256 amountPerSlot;
        uint16 slots;
        uint8 design;
        uint64 sealedUntil;
        uint64 expiresAt;
        address claimSigner;
        bytes32 messageHash;
        uint256 nonce;
        uint256 deadline;
    }

    struct Packet {
        address creator;
        uint16 slots;
        uint16 opened;
        uint8 design;
        bool reclaimed;
        address share;
        uint64 sealedUntil;
        uint64 expiresAt;
        address claimSigner;
        uint256 amountPerSlot;
    }

    bytes32 public constant CREATE_TYPEHASH = keccak256(
        "Create(address creator,address share,uint256 amountPerSlot,uint16 slots,uint8 design,uint64 sealedUntil,uint64 expiresAt,address claimSigner,bytes32 messageHash,uint256 nonce,uint256 deadline)"
    );
    /// @notice Signed by the packet's link key (the secret in the share link): "this recipient may open this packet".
    bytes32 public constant CLAIM_TYPEHASH = keccak256("Claim(uint256 packetId,address recipient)");
    /// @notice Signed by the recipient's wallet: proof a real wallet asked to open the packet.
    bytes32 public constant OPEN_TYPEHASH = keccak256("Open(uint256 packetId,uint256 deadline)");
    /// @notice Signed by the creator to take back what is left in a packet.
    bytes32 public constant RECLAIM_TYPEHASH = keccak256("Reclaim(uint256 packetId,uint256 deadline)");

    /// @notice Next token id; packets and keepsakes share one counter.
    uint256 public nextId = 1;
    /// @notice Keepsake token id => packet id it came from (0 for packet tokens).
    mapping(uint256 => uint256) public keepsakeOf;
    mapping(uint256 => mapping(address => bool)) public hasOpened;
    mapping(address => mapping(uint256 => bool)) public nonceUsed;
    mapping(address => ShareMode) public shareMode;

    mapping(uint256 => Packet) private _packets;
    address[] private _shares;
    Limits private _limits;
    string private _base;

    event ShareAllowed(address indexed share, ShareMode mode);
    event PacketCreated(
        uint256 indexed packetId, address indexed creator, address indexed share, Create terms, string message
    );
    event PacketOpened(uint256 indexed packetId, address indexed recipient, uint256 keepsakeId, uint256 amount);
    event PacketReclaimed(uint256 indexed packetId, address indexed creator, uint256 amount);
    event BaseURIUpdated(string baseURI);

    error InvalidShare(address share);
    error ShareNotAllowed(address share);
    error NotCreator();
    error BadSignature();
    error SignatureExpired();
    error NonceUsed();
    error BadSlots();
    error BadAmount();
    error BadClaimSigner();
    error BadMessage();
    error BadSchedule();
    error FundingMismatch();
    error UnknownPacket(uint256 packetId);
    error PacketClosed(uint256 packetId);
    error StillSealed(uint256 sealedUntil);
    error PacketExpired(uint256 packetId);
    error NoSlotsLeft(uint256 packetId);
    error CreatorCannotOpen();
    error AlreadyOpened();
    error BadLinkSignature();
    error NotReclaimable(uint256 packetId);

    constructor(
        address owner_,
        string memory baseURI_,
        Limits memory limits_,
        TestShareSpec[] memory testShares,
        address[] memory escrowShares
    ) ERC721("Sampul", "SAMPUL") EIP712("Sampul", "1") Ownable(owner_) {
        _limits = limits_;
        _base = baseURI_;
        for (uint256 i; i < testShares.length; ++i) {
            _allow(address(new TestShare(testShares[i].name, testShares[i].symbol)), ShareMode.Mint);
        }
        for (uint256 i; i < escrowShares.length; ++i) {
            _allow(escrowShares[i], ShareMode.Escrow);
        }
    }

    // ---------------------------------------------------------------- create

    /// @notice Create a packet as the creator (the caller pays gas).
    function create(Create calldata c, string calldata message) external whenNotPaused returns (uint256) {
        if (msg.sender != c.creator) revert NotCreator();
        return _create(c, message);
    }

    /// @notice Create a packet on the creator's behalf with their EIP-712 signature (gasless relay).
    function createFor(Create calldata c, string calldata message, bytes calldata creatorSig)
        external
        whenNotPaused
        returns (uint256)
    {
        if (!SignatureChecker.isValidSignatureNow(c.creator, hashCreate(c), creatorSig)) revert BadSignature();
        return _create(c, message);
    }

    function _create(Create calldata c, string calldata message) private returns (uint256 id) {
        if (block.timestamp > c.deadline) revert SignatureExpired();
        if (nonceUsed[c.creator][c.nonce]) revert NonceUsed();
        ShareMode mode = shareMode[c.share];
        if (mode == ShareMode.None) revert ShareNotAllowed(c.share);
        _checkTerms(c, message);

        nonceUsed[c.creator][c.nonce] = true;
        id = nextId++;
        _packets[id] = Packet({
            creator: c.creator,
            slots: c.slots,
            opened: 0,
            design: c.design,
            reclaimed: false,
            share: c.share,
            sealedUntil: c.sealedUntil,
            expiresAt: c.expiresAt,
            claimSigner: c.claimSigner,
            amountPerSlot: c.amountPerSlot
        });
        _mint(c.creator, id);
        emit PacketCreated(id, c.creator, c.share, c, message);

        // Funding is the last step (checks, effects, then the token call).
        uint256 total = c.amountPerSlot * c.slots;
        if (mode == ShareMode.Mint) {
            TestShare(c.share).mint(address(this), total);
        } else {
            uint256 before = IERC20(c.share).balanceOf(address(this));
            IERC20(c.share).safeTransferFrom(c.creator, address(this), total);
            if (IERC20(c.share).balanceOf(address(this)) - before != total) revert FundingMismatch();
        }
    }

    function _checkTerms(Create calldata c, string calldata message) private view {
        Limits memory l = _limits;
        if (c.slots == 0 || c.slots > l.maxSlots) revert BadSlots();
        if (c.amountPerSlot == 0 || c.amountPerSlot > l.maxPerPacket || c.amountPerSlot * c.slots > l.maxPerPacket) {
            revert BadAmount();
        }
        if (c.claimSigner == address(0)) revert BadClaimSigner();
        if (bytes(message).length > l.maxMessageBytes || keccak256(bytes(message)) != c.messageHash) revert BadMessage();
        if (c.sealedUntil > block.timestamp + l.maxSealSeconds) revert BadSchedule();
        uint256 start = c.sealedUntil > block.timestamp ? c.sealedUntil : block.timestamp;
        if (c.expiresAt < start + l.minExpirySeconds || c.expiresAt > start + l.maxExpirySeconds) revert BadSchedule();
    }

    // ---------------------------------------------------------------- open

    /// @notice Open a packet as the recipient (the caller pays gas).
    function claim(uint256 packetId, bytes calldata linkSig) external returns (uint256) {
        return _open(packetId, msg.sender, linkSig);
    }

    /// @notice Open a packet for `recipient` with their signature (gasless relay).
    function claimFor(
        uint256 packetId,
        address recipient,
        uint256 deadline,
        bytes calldata linkSig,
        bytes calldata recipientSig
    ) external returns (uint256) {
        if (block.timestamp > deadline) revert SignatureExpired();
        if (!SignatureChecker.isValidSignatureNow(recipient, hashOpen(packetId, deadline), recipientSig)) {
            revert BadSignature();
        }
        return _open(packetId, recipient, linkSig);
    }

    function _open(uint256 id, address recipient, bytes calldata linkSig) private returns (uint256 keepsakeId) {
        Packet storage p = _packets[id];
        if (p.creator == address(0)) revert UnknownPacket(id);
        if (p.reclaimed) revert PacketClosed(id);
        if (block.timestamp < p.sealedUntil) revert StillSealed(p.sealedUntil);
        if (block.timestamp >= p.expiresAt) revert PacketExpired(id);
        if (p.opened >= p.slots) revert NoSlotsLeft(id);
        if (recipient == p.creator) revert CreatorCannotOpen();
        if (hasOpened[id][recipient]) revert AlreadyOpened();
        if (!SignatureChecker.isValidSignatureNow(p.claimSigner, hashClaim(id, recipient), linkSig)) {
            revert BadLinkSignature();
        }

        hasOpened[id][recipient] = true;
        p.opened += 1;
        keepsakeId = nextId++;
        keepsakeOf[keepsakeId] = id;
        _mint(recipient, keepsakeId);
        emit PacketOpened(id, recipient, keepsakeId, p.amountPerSlot);
        IERC20(p.share).safeTransfer(recipient, p.amountPerSlot);
    }

    // ---------------------------------------------------------------- reclaim

    /// @notice Return what is left to the creator. Anyone may call after expiry (payment always goes to the creator); before
    /// expiry only the creator, and only while nobody has opened the packet.
    function reclaim(uint256 packetId) external {
        Packet storage p = _existing(packetId);
        if (block.timestamp < p.expiresAt && (msg.sender != p.creator || p.opened != 0)) revert NotReclaimable(packetId);
        _reclaim(packetId, p);
    }

    /// @notice Early reclaim on the creator's behalf with their signature (gasless relay).
    function reclaimFor(uint256 packetId, uint256 deadline, bytes calldata creatorSig) external {
        if (block.timestamp > deadline) revert SignatureExpired();
        Packet storage p = _existing(packetId);
        if (!SignatureChecker.isValidSignatureNow(p.creator, hashReclaim(packetId, deadline), creatorSig)) {
            revert BadSignature();
        }
        if (block.timestamp < p.expiresAt && p.opened != 0) revert NotReclaimable(packetId);
        _reclaim(packetId, p);
    }

    function _reclaim(uint256 id, Packet storage p) private {
        if (p.reclaimed) revert PacketClosed(id);
        p.reclaimed = true;
        uint256 amount = uint256(p.slots - p.opened) * p.amountPerSlot;
        emit PacketReclaimed(id, p.creator, amount);
        if (amount != 0) IERC20(p.share).safeTransfer(p.creator, amount);
    }

    function _existing(uint256 id) private view returns (Packet storage p) {
        p = _packets[id];
        if (p.creator == address(0)) revert UnknownPacket(id);
    }

    // ---------------------------------------------------------------- admin (metadata + pause only)

    function setBaseURI(string calldata baseURI_) external onlyOwner {
        _base = baseURI_;
        emit BaseURIUpdated(baseURI_);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    // ---------------------------------------------------------------- views

    function hashCreate(Create calldata c) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(CREATE_TYPEHASH, c)));
    }

    function hashClaim(uint256 packetId, address recipient) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(CLAIM_TYPEHASH, packetId, recipient)));
    }

    function hashOpen(uint256 packetId, uint256 deadline) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(OPEN_TYPEHASH, packetId, deadline)));
    }

    function hashReclaim(uint256 packetId, uint256 deadline) public view returns (bytes32) {
        return _hashTypedDataV4(keccak256(abi.encode(RECLAIM_TYPEHASH, packetId, deadline)));
    }

    function packet(uint256 packetId) external view returns (Packet memory) {
        return _existing(packetId);
    }

    function shares() external view returns (address[] memory) {
        return _shares;
    }

    function limits() external view returns (Limits memory) {
        return _limits;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return string.concat(_base, Strings.toString(tokenId));
    }

    function _allow(address share, ShareMode mode) private {
        if (share == address(0) || shareMode[share] != ShareMode.None) revert InvalidShare(share);
        shareMode[share] = mode;
        _shares.push(share);
        emit ShareAllowed(share, mode);
    }
}
