// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {TestShare} from "../src/TestShare.sol";
import {MockShare, FeeShare} from "./mocks/Mocks.sol";

/// Shared fixture: a packet contract with two test shares (mint mode) and two escrow tokens, plus signing helpers.
abstract contract SampulBase is Test {
    uint256 internal constant ONE = 1e18;
    uint64 internal constant DAY = 1 days;

    SampulPacket internal sp;
    TestShare internal tNVDA;
    TestShare internal tAAPL;
    MockShare internal mock;
    FeeShare internal fee;

    address internal owner = makeAddr("owner");
    uint256 internal creatorKey = 0xA11CE;
    address internal creator = vm.addr(creatorKey);
    uint256 internal linkKey = 0x11B;
    address internal linkSigner = vm.addr(linkKey);
    uint256 internal aliceKey = 0xA1;
    address internal alice = vm.addr(aliceKey);
    uint256 internal bobKey = 0xB0B;
    address internal bob = vm.addr(bobKey);
    address internal relayer = makeAddr("relayer");

    string internal constant MSG = "Selamat Hari Raya";

    function setUp() public virtual {
        vm.warp(1_800_000_000);
        mock = new MockShare();
        fee = new FeeShare();
        SampulPacket.TestShareSpec[] memory specs = new SampulPacket.TestShareSpec[](2);
        specs[0] = SampulPacket.TestShareSpec("Test NVDAc (Sampul testnet, no value)", "tNVDAc");
        specs[1] = SampulPacket.TestShareSpec("Test AAPLc (Sampul testnet, no value)", "tAAPLc");
        address[] memory escrow = new address[](2);
        escrow[0] = address(mock);
        escrow[1] = address(fee);
        sp = new SampulPacket(owner, "https://example.test/meta/", _limits(), specs, escrow);
        address[] memory s = sp.shares();
        tNVDA = TestShare(s[0]);
        tAAPL = TestShare(s[1]);
    }

    function _limits() internal pure returns (SampulPacket.Limits memory) {
        return SampulPacket.Limits({
            maxSlots: 50,
            maxPerPacket: 10_000 * ONE,
            maxMessageBytes: 140,
            maxSealSeconds: 60 * DAY,
            minExpirySeconds: 1 * DAY,
            maxExpirySeconds: 90 * DAY
        });
    }

    function _terms(address share, uint256 amountPerSlot, uint16 slots) internal view returns (SampulPacket.Create memory c) {
        c = SampulPacket.Create({
            creator: creator,
            share: share,
            amountPerSlot: amountPerSlot,
            slots: slots,
            design: 0,
            sealedUntil: 0,
            expiresAt: uint64(block.timestamp + 30 * DAY),
            claimSigner: linkSigner,
            messageHash: keccak256(bytes(MSG)),
            nonce: 1,
            deadline: block.timestamp + 20 minutes
        });
    }

    function _sign(uint256 key, bytes32 digest) internal pure returns (bytes memory) {
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        return abi.encodePacked(r, s, v);
    }

    function _createFor(SampulPacket.Create memory c) internal returns (uint256) {
        bytes memory sig = _sign(creatorKey, sp.hashCreate(c));
        vm.prank(relayer);
        return sp.createFor(c, MSG, sig);
    }

    function _basic() internal returns (uint256) {
        return _createFor(_terms(address(tNVDA), 10 * ONE, 3));
    }

    function _linkSig(uint256 id, address recipient) internal view returns (bytes memory) {
        return _sign(linkKey, sp.hashClaim(id, recipient));
    }

    function _claimFor(uint256 id, uint256 key) internal returns (uint256) {
        address who = vm.addr(key);
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory openSig = _sign(key, sp.hashOpen(id, deadline));
        vm.prank(relayer);
        return sp.claimFor(id, who, deadline, _linkSig(id, who), openSig);
    }
}
