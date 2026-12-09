// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SampulBase} from "./Base.t.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IERC721Errors} from "@openzeppelin/contracts/interfaces/draft-IERC6093.sol";

contract AdminFuzzTest is SampulBase {
    function test_tokenUriUsesBaseAndOnlyOwnerChangesIt() public {
        uint256 id = _basic();
        assertEq(sp.tokenURI(id), "https://example.test/meta/1");
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        sp.setBaseURI("https://evil.test/");

        vm.expectEmit(false, false, false, true, address(sp));
        emit SampulPacket.BaseURIUpdated("https://sampul.test/meta/");
        vm.prank(owner);
        sp.setBaseURI("https://sampul.test/meta/");
        assertEq(sp.tokenURI(id), "https://sampul.test/meta/1");

        vm.expectRevert(abi.encodeWithSelector(IERC721Errors.ERC721NonexistentToken.selector, 77));
        sp.tokenURI(77);
    }

    function test_onlyOwnerPauses() public {
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        sp.pause();
        vm.prank(alice);
        vm.expectRevert(abi.encodeWithSelector(Ownable.OwnableUnauthorizedAccount.selector, alice));
        sp.unpause();
    }

    /// Every slot pays exactly the same amount and the contract ends empty.
    function testFuzz_equalSharesDrainExactly(uint256 amountPerSlot, uint8 rawSlots) public {
        uint16 slots = uint16(bound(rawSlots, 1, 12));
        amountPerSlot = bound(amountPerSlot, 1, 10_000 * ONE / slots);
        uint256 id = _createFor(_terms(address(tNVDA), amountPerSlot, slots));
        assertEq(tNVDA.balanceOf(address(sp)), amountPerSlot * slots);
        for (uint256 i; i < slots; ++i) {
            uint256 key = 0x1000 + i;
            _claimFor(id, key);
            assertEq(tNVDA.balanceOf(vm.addr(key)), amountPerSlot);
        }
        assertEq(tNVDA.balanceOf(address(sp)), 0);
        assertEq(sp.packet(id).opened, slots);
    }

    /// After expiry the creator gets back exactly the unopened slots.
    function testFuzz_reclaimReturnsUnopenedSlots(uint256 amountPerSlot, uint8 rawSlots, uint8 rawOpened) public {
        uint16 slots = uint16(bound(rawSlots, 1, 10));
        uint256 opened = bound(rawOpened, 0, slots);
        amountPerSlot = bound(amountPerSlot, 1, 10_000 * ONE / slots);
        uint256 id = _createFor(_terms(address(tNVDA), amountPerSlot, slots));
        for (uint256 i; i < opened; ++i) {
            _claimFor(id, 0x2000 + i);
        }
        vm.warp(sp.packet(id).expiresAt);
        sp.reclaim(id);
        assertEq(tNVDA.balanceOf(creator), (slots - opened) * amountPerSlot);
        assertEq(tNVDA.balanceOf(address(sp)), 0);
    }

    /// Any total above the packet limit is refused; anything within it is accepted.
    function testFuzz_packetLimit(uint256 amountPerSlot, uint16 slots) public {
        slots = uint16(bound(slots, 1, 50));
        amountPerSlot = bound(amountPerSlot, 1, 20_000 * ONE);
        SampulPacket.Create memory c = _terms(address(tAAPL), amountPerSlot, slots);
        vm.prank(creator);
        if (amountPerSlot * slots > 10_000 * ONE) {
            vm.expectRevert(SampulPacket.BadAmount.selector);
            sp.create(c, MSG);
        } else {
            sp.create(c, MSG);
            assertEq(tAAPL.balanceOf(address(sp)), amountPerSlot * slots);
        }
    }

    /// Ids are never reused: packets and keepsakes share one increasing counter.
    function testFuzz_idsIncrease(uint8 rawCount) public {
        uint256 count = bound(rawCount, 1, 6);
        uint256 last;
        for (uint256 i; i < count; ++i) {
            SampulPacket.Create memory c = _terms(address(tNVDA), ONE, 1);
            c.nonce = 100 + i;
            uint256 id = _createFor(c);
            assertGt(id, last);
            uint256 keep = _claimFor(id, 0x3000 + i);
            assertEq(keep, id + 1);
            last = keep;
        }
    }
}
