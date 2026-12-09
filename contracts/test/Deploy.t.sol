// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {Deploy} from "../script/Deploy.s.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {TestShare} from "../src/TestShare.sol";

/// The deploy script turns config/ into constructor arguments. Checks the shape, not the owner's chosen values.
contract DeployTest is Test {
    function test_scriptDeploysOneTestSharePerConfiguredStock() public {
        Deploy d = new Deploy();
        (address owner,, SampulPacket.Limits memory limits, SampulPacket.TestShareSpec[] memory specs) = d.params();
        string memory app = vm.readFile(string.concat(vm.projectRoot(), "/../config/app.json"));
        assertEq(owner, vm.parseJsonAddress(app, ".relayer"));
        assertGt(specs.length, 0);
        assertGt(limits.maxSlots, 0);
        assertGt(limits.maxExpirySeconds, limits.minExpirySeconds);

        SampulPacket packet = d.run();
        assertEq(packet.owner(), owner);
        address[] memory s = packet.shares();
        assertEq(s.length, specs.length);
        for (uint256 i; i < s.length; ++i) {
            TestShare t = TestShare(s[i]);
            assertEq(t.symbol(), specs[i].symbol);
            assertEq(t.minter(), address(packet));
            assertEq(t.decimals(), 18);
        }
        assertEq(packet.limits().maxPerPacket, limits.maxPerPacket);
    }
}
