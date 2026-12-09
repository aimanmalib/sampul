// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title TestShare
/// @notice Test-net stand-in for a tokenized stock. It has no value and gives no rights in any company.
/// @dev Deployed by SampulPacket, which is the only address allowed to mint (when a packet is filled).
contract TestShare is ERC20 {
    /// @notice The only address that may mint: the SampulPacket that deployed this token.
    address public immutable minter;

    error NotMinter();

    constructor(string memory name_, string memory symbol_) ERC20(name_, symbol_) {
        minter = msg.sender;
    }

    function mint(address to, uint256 amount) external {
        if (msg.sender != minter) revert NotMinter();
        _mint(to, amount);
    }
}
