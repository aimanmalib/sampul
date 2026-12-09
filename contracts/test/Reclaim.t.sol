// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SampulBase} from "./Base.t.sol";
import {SampulPacket} from "../src/SampulPacket.sol";

contract ReclaimTest is SampulBase {
    function test_creatorTakesBackUnopenedPacketEarly() public {
        uint256 id = _basic();
        vm.expectEmit(true, true, false, true, address(sp));
        emit SampulPacket.PacketReclaimed(id, creator, 30 * ONE);
        vm.prank(creator);
        sp.reclaim(id);
        assertEq(tNVDA.balanceOf(creator), 30 * ONE);
        assertTrue(sp.packet(id).reclaimed);

        bytes memory link = _linkSig(id, alice);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.PacketClosed.selector, id));
        sp.claim(id, link);
    }

    function test_othersCannotReclaimBeforeExpiry() public {
        uint256 id = _basic();
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.NotReclaimable.selector, id));
        sp.reclaim(id);
    }

    function test_creatorCannotReclaimEarlyOnceOpened() public {
        uint256 id = _basic();
        _claimFor(id, aliceKey);
        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.NotReclaimable.selector, id));
        sp.reclaim(id);
    }

    function test_anyoneTriggersReturnAfterExpiryAndCreatorIsPaid() public {
        uint256 id = _basic();
        _claimFor(id, aliceKey);
        vm.warp(sp.packet(id).expiresAt);
        vm.prank(relayer);
        sp.reclaim(id);
        assertEq(tNVDA.balanceOf(creator), 20 * ONE);
        assertEq(tNVDA.balanceOf(relayer), 0);
        assertEq(tNVDA.balanceOf(address(sp)), 0);

        vm.expectRevert(abi.encodeWithSelector(SampulPacket.PacketClosed.selector, id));
        sp.reclaim(id);
    }

    function test_fullyOpenedPacketClosesWithNothingToReturn() public {
        uint256 id = _createFor(_terms(address(tNVDA), ONE, 1));
        _claimFor(id, aliceKey);
        vm.warp(sp.packet(id).expiresAt);
        vm.expectEmit(true, true, false, true, address(sp));
        emit SampulPacket.PacketReclaimed(id, creator, 0);
        sp.reclaim(id);
        assertEq(tNVDA.balanceOf(creator), 0);
    }

    function test_reclaimForWithCreatorSignature() public {
        uint256 id = _basic();
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory wrong = _sign(aliceKey, sp.hashReclaim(id, deadline));
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.reclaimFor(id, deadline, wrong);

        bytes memory sig = _sign(creatorKey, sp.hashReclaim(id, deadline));
        vm.prank(relayer);
        sp.reclaimFor(id, deadline, sig);
        assertEq(tNVDA.balanceOf(creator), 30 * ONE);
    }

    function test_reclaimForRulesMatchReclaim() public {
        uint256 id = _basic();
        _claimFor(id, aliceKey);
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory sig = _sign(creatorKey, sp.hashReclaim(id, deadline));
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.NotReclaimable.selector, id));
        sp.reclaimFor(id, deadline, sig);

        vm.warp(deadline + 1);
        vm.expectRevert(SampulPacket.SignatureExpired.selector);
        sp.reclaimFor(id, deadline, sig);

        vm.expectRevert(abi.encodeWithSelector(SampulPacket.UnknownPacket.selector, 99));
        sp.reclaim(99);
    }
}
