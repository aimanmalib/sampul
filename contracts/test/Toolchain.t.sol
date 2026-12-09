// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Test} from "forge-std/Test.sol";
import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract ToolchainToken is ERC20 {
    constructor() ERC20("Toolchain", "TOOL") {
        _mint(msg.sender, 1e18);
    }
}

/// Proves the npm remappings resolve (OpenZeppelin 5 + forge-std) before the real contracts land.
contract ToolchainTest is Test {
    function test_openZeppelinAndForgeStdResolve() public {
        ToolchainToken t = new ToolchainToken();
        assertEq(t.balanceOf(address(this)), 1e18);
        assertEq(t.decimals(), 18);
    }
}
