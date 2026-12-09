// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SampulBase} from "./Base.t.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {TestShare} from "../src/TestShare.sol";
import {MockSmartWallet} from "./mocks/Mocks.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";

contract CreateTest is SampulBase {
    function test_constructorDeploysTestSharesAndAllowsEscrowShares() public view {
        address[] memory s = sp.shares();
        assertEq(s.length, 4);
        assertEq(tNVDA.symbol(), "tNVDAc");
        assertEq(tNVDA.name(), "Test NVDAc (Sampul testnet, no value)");
        assertEq(tNVDA.minter(), address(sp));
        assertEq(uint8(sp.shareMode(address(tNVDA))), uint8(SampulPacket.ShareMode.Mint));
        assertEq(uint8(sp.shareMode(address(mock))), uint8(SampulPacket.ShareMode.Escrow));
        assertEq(sp.limits().maxSlots, 50);
        assertEq(sp.owner(), owner);
        assertEq(sp.name(), "Sampul");
    }

    function test_constructorRejectsZeroAndDuplicateShares() public {
        SampulPacket.TestShareSpec[] memory none = new SampulPacket.TestShareSpec[](0);
        address[] memory zero = new address[](1);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.InvalidShare.selector, address(0)));
        new SampulPacket(owner, "", _limits(), none, zero);

        address[] memory dup = new address[](2);
        dup[0] = address(mock);
        dup[1] = address(mock);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.InvalidShare.selector, address(mock)));
        new SampulPacket(owner, "", _limits(), none, dup);
    }

    function test_testShareMintIsOnlyForThePacketContract() public {
        vm.expectRevert(TestShare.NotMinter.selector);
        tNVDA.mint(alice, 1);
    }

    function test_createForMintsSharesIntoContractAndPacketToCreator() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), 10 * ONE, 3);
        bytes memory sig = _sign(creatorKey, sp.hashCreate(c));
        vm.expectEmit(true, true, true, true, address(sp));
        emit SampulPacket.PacketCreated(1, creator, address(tNVDA), c, MSG);
        vm.prank(relayer);
        uint256 id = sp.createFor(c, MSG, sig);

        assertEq(id, 1);
        assertEq(sp.nextId(), 2);
        assertEq(sp.ownerOf(id), creator);
        assertEq(sp.keepsakeOf(id), 0);
        assertEq(tNVDA.balanceOf(address(sp)), 30 * ONE);
        assertTrue(sp.nonceUsed(creator, 1));
        SampulPacket.Packet memory p = sp.packet(id);
        assertEq(p.creator, creator);
        assertEq(p.slots, 3);
        assertEq(p.opened, 0);
        assertEq(p.amountPerSlot, 10 * ONE);
        assertEq(p.claimSigner, linkSigner);
        assertEq(p.expiresAt, c.expiresAt);
    }

    function test_createDirectNeedsCallerToBeCreator() public {
        SampulPacket.Create memory c = _terms(address(tAAPL), ONE, 1);
        vm.prank(relayer);
        vm.expectRevert(SampulPacket.NotCreator.selector);
        sp.create(c, MSG);

        vm.prank(creator);
        uint256 id = sp.create(c, MSG);
        assertEq(sp.ownerOf(id), creator);
        assertEq(tAAPL.balanceOf(address(sp)), ONE);
    }

    function test_hashCreateMatchesIndependentEip712Encoding() public view {
        SampulPacket.Create memory c = _terms(address(tNVDA), 10 * ONE, 3);
        bytes32 structHash = vm.eip712HashStruct(
            "Create(address creator,address share,uint256 amountPerSlot,uint16 slots,uint8 design,uint64 sealedUntil,uint64 expiresAt,address claimSigner,bytes32 messageHash,uint256 nonce,uint256 deadline)",
            abi.encode(c)
        );
        bytes32 domain = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("Sampul"),
                keccak256("1"),
                block.chainid,
                address(sp)
            )
        );
        assertEq(sp.hashCreate(c), keccak256(abi.encodePacked("\x19\x01", domain, structHash)));
    }

    function test_createForAcceptsSmartWalletSignature() public {
        MockSmartWallet wallet = new MockSmartWallet(creator);
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 2);
        c.creator = address(wallet);
        bytes memory sig = _sign(creatorKey, sp.hashCreate(c));
        uint256 id = sp.createFor(c, MSG, sig);
        assertEq(sp.ownerOf(id), address(wallet));
    }

    function test_createForRejectsWrongSigner() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 2);
        bytes memory sig = _sign(aliceKey, sp.hashCreate(c));
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.createFor(c, MSG, sig);
    }

    function test_createForRejectsTamperedTerms() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 2);
        bytes memory sig = _sign(creatorKey, sp.hashCreate(c));
        c.slots = 3;
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.createFor(c, MSG, sig);
    }

    function test_createRejectsLateSignatureAndReusedNonce() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 2);
        bytes memory sig = _sign(creatorKey, sp.hashCreate(c));
        sp.createFor(c, MSG, sig);
        vm.expectRevert(SampulPacket.NonceUsed.selector);
        sp.createFor(c, MSG, sig);

        c.nonce = 2;
        c.deadline = block.timestamp - 1;
        sig = _sign(creatorKey, sp.hashCreate(c));
        vm.expectRevert(SampulPacket.SignatureExpired.selector);
        sp.createFor(c, MSG, sig);
    }

    function test_createRejectsShareNotAllowed() public {
        address other = makeAddr("other token");
        SampulPacket.Create memory c = _terms(other, ONE, 1);
        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.ShareNotAllowed.selector, other));
        sp.create(c, MSG);
    }

    function _expectCreateRevert(SampulPacket.Create memory c, string memory message, bytes4 err) internal {
        vm.prank(creator);
        vm.expectRevert(err);
        sp.create(c, message);
    }

    function test_createEnforcesSlotAndAmountLimits() public {
        _expectCreateRevert(_terms(address(tNVDA), ONE, 0), MSG, SampulPacket.BadSlots.selector);
        _expectCreateRevert(_terms(address(tNVDA), ONE, 51), MSG, SampulPacket.BadSlots.selector);
        _expectCreateRevert(_terms(address(tNVDA), 0, 1), MSG, SampulPacket.BadAmount.selector);
        _expectCreateRevert(_terms(address(tNVDA), 10_001 * ONE, 1), MSG, SampulPacket.BadAmount.selector);
        _expectCreateRevert(_terms(address(tNVDA), 201 * ONE, 50), MSG, SampulPacket.BadAmount.selector);
        _expectCreateRevert(_terms(address(tNVDA), type(uint256).max, 2), MSG, SampulPacket.BadAmount.selector);
        vm.prank(creator);
        sp.create(_terms(address(tNVDA), 200 * ONE, 50), MSG);
    }

    function test_createEnforcesClaimSignerAndMessage() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 1);
        c.claimSigner = address(0);
        _expectCreateRevert(c, MSG, SampulPacket.BadClaimSigner.selector);

        c = _terms(address(tNVDA), ONE, 1);
        _expectCreateRevert(c, "a different greeting", SampulPacket.BadMessage.selector);

        bytes memory long = new bytes(141);
        for (uint256 i; i < long.length; ++i) long[i] = "x";
        c.messageHash = keccak256(long);
        _expectCreateRevert(c, string(long), SampulPacket.BadMessage.selector);

        c.messageHash = keccak256("");
        vm.prank(creator);
        sp.create(c, "");
    }

    function test_createEnforcesSealAndExpiryWindow() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 1);
        c.sealedUntil = uint64(block.timestamp + 61 * DAY);
        c.expiresAt = c.sealedUntil + 30 * DAY;
        _expectCreateRevert(c, MSG, SampulPacket.BadSchedule.selector);

        c = _terms(address(tNVDA), ONE, 1);
        c.sealedUntil = uint64(block.timestamp + 10 * DAY);
        c.expiresAt = c.sealedUntil + DAY - 1; // shorter than the minimum open window after the seal
        _expectCreateRevert(c, MSG, SampulPacket.BadSchedule.selector);

        c.expiresAt = c.sealedUntil + 90 * DAY + 1;
        _expectCreateRevert(c, MSG, SampulPacket.BadSchedule.selector);

        c.expiresAt = c.sealedUntil + 90 * DAY;
        vm.prank(creator);
        sp.create(c, MSG);
    }

    function test_escrowSharePullsFromCreator() public {
        mock.mint(creator, 100 * ONE);
        vm.prank(creator);
        mock.approve(address(sp), 30 * ONE);
        uint256 id = _createFor(_terms(address(mock), 10 * ONE, 3));
        assertEq(mock.balanceOf(address(sp)), 30 * ONE);
        assertEq(mock.balanceOf(creator), 70 * ONE);
        assertEq(sp.ownerOf(id), creator);
    }

    function test_escrowRefusesFeeOnTransferUnderFunding() public {
        fee.mint(creator, 100 * ONE);
        vm.startPrank(creator);
        fee.approve(address(sp), 30 * ONE);
        vm.expectRevert(SampulPacket.FundingMismatch.selector);
        sp.create(_terms(address(fee), 10 * ONE, 3), MSG);
        vm.stopPrank();
    }

    function test_pauseStopsCreationOnly() public {
        uint256 id = _basic();
        vm.prank(owner);
        sp.pause();
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 1);
        c.nonce = 9;
        vm.prank(creator);
        vm.expectRevert(Pausable.EnforcedPause.selector);
        sp.create(c, MSG);
        // Opening still works while paused: nobody's gift is frozen by the admin.
        _claimFor(id, aliceKey);
        assertEq(tNVDA.balanceOf(alice), 10 * ONE);
        vm.prank(owner);
        sp.unpause();
        vm.prank(creator);
        sp.create(c, MSG);
    }
}
