// The parts of the SampulPacket interface the server uses (kept in step with contracts/src/SampulPacket.sol; the anvil test
// deploys the compiled contract and calls every item below, so a mismatch fails the gate).
import { parseAbi } from "viem";

const CREATE_TUPLE =
  "(address creator,address share,uint256 amountPerSlot,uint16 slots,uint8 design,uint64 sealedUntil,uint64 expiresAt,address claimSigner,bytes32 messageHash,uint256 nonce,uint256 deadline)";

export const packetAbi = parseAbi([
  `function createFor(${CREATE_TUPLE} c, string message, bytes creatorSig) returns (uint256)`,
  "function claimFor(uint256 packetId, address recipient, uint256 deadline, bytes linkSig, bytes recipientSig) returns (uint256)",
  "function packet(uint256 packetId) view returns ((address creator,uint16 slots,uint16 opened,uint8 design,bool reclaimed,address share,uint64 sealedUntil,uint64 expiresAt,address claimSigner,uint256 amountPerSlot))",
  "function nonceUsed(address creator, uint256 nonce) view returns (bool)",
  "function hasOpened(uint256 packetId, address recipient) view returns (bool)",
  "function keepsakeOf(uint256 tokenId) view returns (uint256)",
  "function nextId() view returns (uint256)",
  "function shares() view returns (address[])",
  `event PacketCreated(uint256 indexed packetId, address indexed creator, address indexed share, ${CREATE_TUPLE} terms, string message)`,
  "event PacketOpened(uint256 indexed packetId, address indexed recipient, uint256 keepsakeId, uint256 amount)",
  "event PacketReclaimed(uint256 indexed packetId, address indexed creator, uint256 amount)",
  "error InvalidShare(address share)",
  "error ShareNotAllowed(address share)",
  "error NotCreator()",
  "error BadSignature()",
  "error SignatureExpired()",
  "error NonceUsed()",
  "error BadSlots()",
  "error BadAmount()",
  "error BadClaimSigner()",
  "error BadMessage()",
  "error BadSchedule()",
  "error FundingMismatch()",
  "error UnknownPacket(uint256 packetId)",
  "error PacketClosed(uint256 packetId)",
  "error StillSealed(uint256 sealedUntil)",
  "error PacketExpired(uint256 packetId)",
  "error NoSlotsLeft(uint256 packetId)",
  "error CreatorCannotOpen()",
  "error AlreadyOpened()",
  "error BadLinkSignature()",
  "error NotReclaimable(uint256 packetId)",
  "error EnforcedPause()",
]);
