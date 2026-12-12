// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {SampulBase} from "./Base.t.sol";
import {SampulPacket} from "../src/SampulPacket.sol";
import {MockSmartWallet} from "./mocks/Mocks.sol";

/// Factory standing in for a smart-wallet factory (Coinbase Smart Wallet style): the wallet address is known before deploy.
contract MockWalletFactory {
    function deploy(address owner, bytes32 salt) external returns (address) {
        return address(new MockSmartWallet{salt: salt}(owner));
    }

    function predict(address owner, bytes32 salt) external view returns (address) {
        bytes32 code = keccak256(abi.encodePacked(type(MockSmartWallet).creationCode, abi.encode(owner)));
        return address(uint160(uint256(keccak256(abi.encodePacked(bytes1(0xff), address(this), salt, code)))));
    }
}

/// Reproduces why a first-time smart wallet cannot open a packet (D29): its signature arrives wrapped per ERC-6492
/// (factory + deploy calldata + inner signature + 32-byte magic suffix) and the wallet has no code yet. OpenZeppelin
/// SignatureChecker.isValidSignatureNow neither unwraps nor deploys, so claimFor refuses with BadSignature.
contract Erc6492Test is SampulBase {
    bytes32 constant MAGIC = 0x6492649264926492649264926492649264926492649264926492649264926492;
    bytes32 constant SALT = bytes32(uint256(7));

    function _wrapped(MockWalletFactory f, bytes memory inner) internal view returns (bytes memory) {
        bytes memory deployCall = abi.encodeCall(MockWalletFactory.deploy, (alice, SALT));
        return abi.encodePacked(abi.encode(address(f), deployCall, inner), MAGIC);
    }

    function test_undeployedSmartWalletWith6492SignatureIsRefused() public {
        uint256 id = _basic();
        MockWalletFactory f = new MockWalletFactory();
        address wallet = f.predict(alice, SALT);
        assertEq(wallet.code.length, 0, "wallet must not be deployed yet");
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory inner = _sign(aliceKey, sp.hashOpen(id, deadline));
        bytes memory sig = _wrapped(f, inner);
        assertEq(bytes32(_tail(sig)), MAGIC);

        bytes memory link = _linkSig(id, wallet);
        vm.prank(relayer);
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.claimFor(id, wallet, deadline, link, sig);

        // Unwrapped inner signature against the still-undeployed address: refused too (no code to ask, not an EOA key).
        vm.prank(relayer);
        vm.expectRevert(SampulPacket.BadSignature.selector);
        sp.claimFor(id, wallet, deadline, link, inner);
    }

    function test_sameWalletOpensOnceDeployed() public {
        // Control: the only missing piece is the deploy. Once the factory ran, the plain ERC-1271 signature works.
        uint256 id = _basic();
        MockWalletFactory f = new MockWalletFactory();
        address wallet = f.deploy(alice, SALT);
        assertEq(wallet, f.predict(alice, SALT));
        uint256 deadline = block.timestamp + 20 minutes;
        bytes memory inner = _sign(aliceKey, sp.hashOpen(id, deadline));
        vm.prank(relayer);
        sp.claimFor(id, wallet, deadline, _linkSig(id, wallet), inner);
        assertEq(tNVDA.balanceOf(wallet), 10 * ONE);
    }

    function _tail(bytes memory b) internal pure returns (bytes32 t) {
        assembly {
            t := mload(add(b, mload(b)))
        }
    }
}
