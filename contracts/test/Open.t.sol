// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SampulBase} from "./Base.t.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {MockSmartWallet} from "./mocks/Mocks.sol";

contract OpenTest is SampulBase {
    function test_claimForGivesShareAndKeepsake() public {
        uint256 id = _basic();
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory openSig = _sign(aliceKey, sp.hashOpen(id, deadline));
        bytes memory link = _linkSig(id, alice);
        vm.expectEmit(true, true, false, true, address(sp));
        emit SampulPacket.PacketOpened(id, alice, 2, 10 * ONE);
        vm.prank(relayer);
        uint256 keep = sp.claimFor(id, alice, deadline, link, openSig);

        assertEq(keep, 2);
        assertEq(sp.ownerOf(keep), alice);
        assertEq(sp.keepsakeOf(keep), id);
        assertEq(tNVDA.balanceOf(alice), 10 * ONE);
        assertEq(tNVDA.balanceOf(address(sp)), 20 * ONE);
        assertTrue(sp.hasOpened(id, alice));
        assertEq(sp.packet(id).opened, 1);
    }

    function test_claimDirectByRecipient() public {
        uint256 id = _basic();
        bytes memory link = _linkSig(id, bob);
        vm.prank(bob);
        uint256 keep = sp.claim(id, link);
        assertEq(sp.ownerOf(keep), bob);
        assertEq(tNVDA.balanceOf(bob), 10 * ONE);
    }

    function test_claimForAcceptsSmartWalletRecipient() public {
        uint256 id = _basic();
        MockSmartWallet wallet = new MockSmartWallet(alice);
        uint256 deadline = block.timestamp + 1 hours;
        bytes memory openSig = _sign(aliceKey, sp.hashOpen(id, deadline));
        sp.claimFor(id, address(wallet), deadline, _linkSig(id, address(wallet)), openSig);
        assertEq(tNVDA.balanceOf(address(wallet)), 10 * ONE);
    }

    function test_claimForRejectsBadRecipientSignatureAndLateDeadline() public {
        uint256 id = _basic();
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory wrong = _sign(bobKey, sp.hashOpen(id, deadline));
        bytes memory link = _linkSig(id, alice);
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.claimFor(id, alice, deadline, link, wrong);

        bytes memory ok = _sign(aliceKey, sp.hashOpen(id, deadline));
        vm.warp(deadline + 1);
        vm.expectRevert(SampulPacket.SignatureExpired.selector);
        sp.claimFor(id, alice, deadline, link, ok);
    }

    function test_linkSignatureIsBoundToRecipient() public {
        uint256 id = _basic();
        bytes memory forAlice = _linkSig(id, alice);
        vm.prank(bob);
        vm.expectRevert(SampulPacket.BadLinkSignature.selector);
        sp.claim(id, forAlice);

        bytes memory notLinkKey = _sign(aliceKey, sp.hashClaim(id, bob));
        vm.prank(bob);
        vm.expectRevert(SampulPacket.BadLinkSignature.selector);
        sp.claim(id, notLinkKey);
    }

    function test_oneOpeningPerWalletAndNotByCreator() public {
        uint256 id = _basic();
        _claimFor(id, aliceKey);
        bytes memory link = _linkSig(id, alice);
        vm.prank(alice);
        vm.expectRevert(SampulPacket.AlreadyOpened.selector);
        sp.claim(id, link);

        link = _linkSig(id, creator);
        vm.prank(creator);
        vm.expectRevert(SampulPacket.CreatorCannotOpen.selector);
        sp.claim(id, link);
    }

    function test_sealedPacketOpensOnlyAtItsMoment() public {
        SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 2);
        c.sealedUntil = uint64(block.timestamp + 3 * DAY);
        c.expiresAt = c.sealedUntil + 7 * DAY;
        uint256 id = _createFor(c);
        bytes memory link = _linkSig(id, alice);

        vm.warp(c.sealedUntil - 1);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.StillSealed.selector, uint256(c.sealedUntil)));
        sp.claim(id, link);

        vm.warp(c.sealedUntil);
        vm.prank(alice);
        sp.claim(id, link);
        assertEq(tNVDA.balanceOf(alice), ONE);
    }

    function test_expiredPacketCannotBeOpened() public {
        uint256 id = _basic();
        vm.warp(sp.packet(id).expiresAt);
        bytes memory link = _linkSig(id, alice);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.PacketExpired.selector, id));
        sp.claim(id, link);
    }

    function test_noSlotsLeftAfterLastOpening() public {
        uint256 id = _createFor(_terms(address(tNVDA), ONE, 1));
        _claimFor(id, aliceKey);
        bytes memory link = _linkSig(id, bob);
        vm.prank(bob);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.NoSlotsLeft.selector, id));
        sp.claim(id, link);
    }

    function test_unknownPacketReverts() public {
        bytes memory link = _linkSig(42, alice);
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.UnknownPacket.selector, 42));
        sp.claim(42, link);
        vm.expectRevert(abi.encodeWithSelector(SampulPacket.UnknownPacket.selector, 42));
        sp.packet(42);
    }

    function test_escrowPacketPaysOutTheSameToken() public {
        mock.mint(creator, 20 * ONE);
        vm.prank(creator);
        mock.approve(address(sp), 20 * ONE);
        uint256 id = _createFor(_terms(address(mock), 10 * ONE, 2));
        _claimFor(id, aliceKey);
        _claimFor(id, bobKey);
        assertEq(mock.balanceOf(alice), 10 * ONE);
        assertEq(mock.balanceOf(bob), 10 * ONE);
        assertEq(mock.balanceOf(address(sp)), 0);
    }
}
