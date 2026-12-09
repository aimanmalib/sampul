// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {IERC1271} from "@openzeppelin/contracts/interfaces/IERC1271.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";

/// Plain ERC-20 used to test the escrow (mainnet) path.
contract MockShare is ERC20 {
    constructor() ERC20("Mock share", "MOCK") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

/// ERC-20 that burns 1 % on transfer: the packet must refuse to be under-funded by it.
contract FeeShare is ERC20 {
    constructor() ERC20("Fee share", "FEE") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }

    function _update(address from, address to, uint256 value) internal override {
        if (from != address(0) && to != address(0)) {
            uint256 fee = value / 100;
            super._update(from, address(0), fee);
            value -= fee;
        }
        super._update(from, to, value);
    }
}

/// Minimal smart wallet (ERC-1271) owned by one key, standing in for a smart-contract wallet user.
contract MockSmartWallet is IERC1271 {
    address public immutable signer;

    constructor(address signer_) {
        signer = signer_;
    }

    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4) {
        (address got,,) = ECDSA.tryRecover(hash, signature);
        return got == signer ? IERC1271.isValidSignature.selector : bytes4(0xffffffff);
    }
}
