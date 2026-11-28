// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { Test } from "forge-std/Test.sol";

import { MandateReactive } from "../src/MandateReactive.sol";
import { MandateVault } from "../src/MandateVault.sol";
import { MockSyncPair } from "../src/MockSyncPair.sol";
import { MockSystem } from "./MockSystem.sol";

import { IPayable } from "@reactive/src/interfaces/IPayable.sol";
import { IReactive } from "@reactive/src/interfaces/IReactive.sol";

/// @notice Proves the enforcement loop end to end without any network:
///         origin event -> onlySystem react() -> mandate evaluation ->
///         callback request -> destination pause.
contract MandateTest is Test {
    address constant SYSTEM = 0x8888888888888888888888888888888888888888;
    uint256 constant BASE_SEPOLIA = 84532;

    MockSystem system;
    MandateReactive reactive;
    MandateVault vault;

    function setUp() public {
        MockSystem impl = new MockSystem();
        vm.etch(SYSTEM, address(impl).code);
        system = MockSystem(SYSTEM);

        reactive = new MandateReactive(BASE_SEPOLIA, BASE_SEPOLIA);
        vault = new MandateVault(IPayable(payable(address(this))), address(reactive));
        reactive.setDestination(address(vault), BASE_SEPOLIA);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    function _sync(address pair, uint112 reserve0, uint112 reserve1) internal {
        IReactive.LogRecord memory log_ = IReactive.LogRecord({
            chainId: BASE_SEPOLIA,
            contractAddress: pair,
            topic0: reactive.SYNC_TOPIC(),
            topic1: 0,
            topic2: 0,
            topic3: 0,
            data: abi.encode(reserve0, reserve1),
            blockNumber: block.number,
            opCode: 0,
            blockHash: uint256(blockhash(block.number - 1)),
            txHash: uint256(keccak256("tx")),
            logIndex: 0
        });

        vm.prank(SYSTEM);
        reactive.react(log_);
    }

    function _paused() internal view returns (bool paused_) {
        paused_ = reactive.isPaused();
    }

    function _health()
        internal
        view
        returns (uint256 nav_, uint256 drawdownBps_, uint256 driftBps_, uint256 positionBps_)
    {
        (nav_, drawdownBps_, driftBps_, positionBps_) = reactive.health();
    }

    // ------------------------------------------------------------------
    // Tests
    // ------------------------------------------------------------------

    function testDrawdownPausesVault() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        assertEq(system.subscriptionCount(), 1, "should subscribe to the feed");
        assertFalse(_paused());

        // -20% price: below the 15% drawdown limit.
        _sync(address(pair), 1000e18, 800e18);

        assertTrue(_paused(), "mandate should be paused");
        uint256 navAfter;
        uint256 drawdownBps;
        uint256 positionBps;
        (, drawdownBps, , positionBps) = _health();
        navAfter = reactive.nav();
        assertEq(navAfter, 0.8e18);
        navAfter;
        assertEq(drawdownBps, 2000, "drawdown should be 2000 bps");
        assertEq(system.requestCount(), 1, "exactly one callback");

        // The callback payload targets the vault with pause(address,uint256,uint256,uint256).
        (uint256 chainId, address recipient, uint64 gasLimit, bytes memory payload) = system.requests(0);
        assertEq(chainId, BASE_SEPOLIA);
        assertEq(recipient, address(vault));
        assertEq(gasLimit, 400_000);
        assertEq(bytes4(payload), bytes4(keccak256("pause(address,uint256,uint256,uint256)")));
        (address injected, uint256 navBps, uint256 dd, uint256 drift) =
            abi.decode(_slice(payload), (address, uint256, uint256, uint256));
        assertEq(injected, address(0), "placeholder address is injected by the proxy");
        assertEq(navBps, 8000);
        assertEq(dd, 2000);
        assertEq(drift, 0);

        // The proxy delivers the callback, injecting the reactive address.
        // A payload that still carries the zero placeholder must be rejected.
        vm.expectRevert(
            abi.encodeWithSelector(
                bytes4(keccak256("CallbackNotAuthorized(address,address)")), address(0), address(reactive)
            )
        );
        vault.pause(injected, navBps, dd, drift);

        vm.prank(address(this));
        vault.pause(address(reactive), navBps, dd, drift);

        assertTrue(vault.paused(), "vault allocations must be locked");
        assertEq(vault.pauseCount(), 1);
        assertEq(vault.lastDrawdownBps(), 2000);

        vm.expectRevert(MandateVault.VaultPaused.selector);
        vault.deposit();
    }

    function testNoPauseInsideLimits() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        _sync(address(pair), 1000e18, 880e18); // -12%

        assertFalse(_paused());
        assertEq(system.requestCount(), 0);
    }

    function testDriftPausesBeforeDrawdown() public {
        MockSyncPair legA = new MockSyncPair(1000e18, 600e18); // price 0.6
        MockSyncPair legB = new MockSyncPair(1000e18, 400e18); // price 0.4

        reactive.addFeed(address(legA), 6_000, legA.price());
        reactive.addFeed(address(legB), 4_000, legB.price());
        reactive.approveMandate(bytes32(uint256(2)), _two(6_000, 4_000), 800, 5000, 9000, keccak256("evidence"));

        // A rallies 60%: the basket is up, but now badly off target.
        _sync(address(legA), 1000e18, 960e18);

        uint256 navH;
        uint256 ddH;
        uint256 driftBps;
        uint256 positionH;
        (navH, ddH, driftBps, positionH) = _health();
        navH;
        ddH;
        positionH;
        assertEq(driftBps, 1058, "drift should exceed 800 bps");
        assertTrue(_paused(), "drift limit should pause the mandate");
        assertEq(system.requestCount(), 1);
    }

    function testReactOnlyFromSystem() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        IReactive.LogRecord memory log_;
        log_.chainId = BASE_SEPOLIA;
        log_.contractAddress = address(pair);
        log_.topic0 = reactive.SYNC_TOPIC();
        log_.data = abi.encode(uint112(1000e18), uint112(100e18));

        vm.expectRevert();
        reactive.react(log_);
    }

    function testPausedMandateStopsFurtherCallbacks() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        _sync(address(pair), 1000e18, 800e18);
        _sync(address(pair), 1000e18, 500e18);

        assertEq(system.requestCount(), 1, "a paused mandate is not billed again");
    }

    function testResumeRebaselines() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        _sync(address(pair), 1000e18, 800e18);
        assertTrue(_paused());

        reactive.resumeMandate();
        assertFalse(_paused());
        assertEq(reactive.nav(), 0.8e18);

        // -10% from the new baseline: inside the limit again.
        _sync(address(pair), 1000e18, 720e18);
        assertFalse(_paused());
        assertEq(system.requestCount(), 1);
    }

    function testUnknownFeedIsIgnored() public {
        MockSyncPair pair = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(pair), 10_000, pair.price());
        reactive.approveMandate(bytes32(uint256(1)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));

        MockSyncPair stranger = new MockSyncPair(1000e18, 100e18);
        _sync(address(stranger), 1000e18, 100e18);

        assertFalse(_paused());
        assertEq(system.requestCount(), 0);
    }

    function testWeightsMustSumTo100Percent() public {
        MockSyncPair a = new MockSyncPair(1000e18, 1000e18);
        MockSyncPair b = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(a), 6_000, a.price());
        reactive.addFeed(address(b), 3_000, b.price());

        vm.expectRevert(MandateReactive.BadWeight.selector);
        reactive.approveMandate(bytes32(uint256(3)), _two(6_000, 3_000), 800, 1500, 10000, keccak256("evidence"));
    }

    function testOnlyOwnerApproves() public {
        MockSyncPair a = new MockSyncPair(1000e18, 1000e18);
        reactive.addFeed(address(a), 10_000, a.price());

        vm.prank(address(0xBEEF));
        vm.expectRevert(MandateReactive.NotOwner.selector);
        reactive.approveMandate(bytes32(uint256(4)), _one(10_000), 800, 1500, 10000, keccak256("evidence"));
    }

    /// @dev Array helpers for `approveMandate`.
    function _one(uint16 a) internal pure returns (uint16[] memory out) {
        out = new uint16[](1);
        out[0] = a;
    }

    function _two(uint16 a, uint16 b) internal pure returns (uint16[] memory out) {
        out = new uint16[](2);
        out[0] = a;
        out[1] = b;
    }

    /// @dev Strips the 4-byte selector so the arguments can be decoded.
    function _slice(bytes memory payload) private pure returns (bytes memory out) {
        out = new bytes(payload.length - 4);
        for (uint256 i = 0; i < out.length; i++) {
            out[i] = payload[i + 4];
        }
    }
}
