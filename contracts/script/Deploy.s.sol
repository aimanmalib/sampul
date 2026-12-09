// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console2} from "forge-std/Script.sol";
import {SampulPacket} from "../src/SampulPacket.sol";

/// @notice Deploys SampulPacket with one TestShare per entry in config/stocks.json, limits from config/app.json and the
/// relayer from config/app.json as owner. The key is passed at run time (`--private-key` / keystore); nothing is read from
/// the repository except config. Escrow shares stay empty on test net (only TestShares can fill a packet).
contract Deploy is Script {
    /// Fields in alphabetical order, as vm.parseJson decodes objects.
    struct Stock {
        string company;
        string name;
        string symbol;
        string ticker;
    }

    error DecimalsMismatch(uint256 configured);

    function params()
        public
        view
        returns (
            address owner,
            string memory baseURI,
            SampulPacket.Limits memory limits,
            SampulPacket.TestShareSpec[] memory specs
        )
    {
        string memory app = vm.readFile(string.concat(vm.projectRoot(), "/../config/app.json"));
        string memory stocksJson = vm.readFile(string.concat(vm.projectRoot(), "/../config/stocks.json"));

        uint256 decimals = vm.parseJsonUint(stocksJson, ".decimals");
        if (decimals != 18) revert DecimalsMismatch(decimals); // TestShare uses the ERC-20 default of 18

        owner = vm.parseJsonAddress(app, ".relayer");
        baseURI = string.concat(vm.parseJsonString(app, ".url"), "/meta/");
        limits = SampulPacket.Limits({
            maxSlots: uint16(vm.parseJsonUint(app, ".limits.maxSlots")),
            maxPerPacket: vm.parseUint(vm.parseJsonString(app, ".limits.maxPerPacket")) * 10 ** decimals,
            maxMessageBytes: uint16(vm.parseJsonUint(app, ".limits.messageMaxBytes")),
            maxSealSeconds: uint64(vm.parseJsonUint(app, ".limits.sealMaxDays") * 1 days),
            minExpirySeconds: uint64(vm.parseJsonUint(app, ".limits.expiryMinDays") * 1 days),
            maxExpirySeconds: uint64(vm.parseJsonUint(app, ".limits.expiryMaxDays") * 1 days)
        });

        Stock[] memory stocks = abi.decode(vm.parseJson(stocksJson, ".stocks"), (Stock[]));
        specs = new SampulPacket.TestShareSpec[](stocks.length);
        for (uint256 i; i < stocks.length; ++i) {
            specs[i] = SampulPacket.TestShareSpec(stocks[i].name, stocks[i].symbol);
        }
    }

    function run() external returns (SampulPacket packet) {
        (
            address owner,
            string memory baseURI,
            SampulPacket.Limits memory limits,
            SampulPacket.TestShareSpec[] memory specs
        ) = params();
        vm.startBroadcast(owner);
        packet = new SampulPacket(owner, baseURI, limits, specs, new address[](0));
        vm.stopBroadcast();
        console2.log("SampulPacket", address(packet));
        console2.log("deployBlock", block.number);
        address[] memory s = packet.shares();
        for (uint256 i; i < s.length; ++i) {
            console2.log(specs[i].symbol, s[i]);
        }
    }
}
