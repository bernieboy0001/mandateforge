// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

/// @title MockSyncPair
/// @notice Emits a Uniswap-V2-style `Sync(uint112,uint112)` event so a price
///         move can be triggered deterministically on a testnet that has no
///         canonical pair. The event shape, topic hash and payload encoding are
///         byte-identical to a real pair, so the Reactive subscription is not
///         special-cased for the demo.
contract MockSyncPair {
    event Sync(uint112 reserve0, uint112 reserve1);

    uint112 public reserve0;
    uint112 public reserve1;

    constructor(uint112 reserve0_, uint112 reserve1_) {
        reserve0 = reserve0_;
        reserve1 = reserve1_;
        emit Sync(reserve0_, reserve1_);
    }

    /// @notice Simulates a swap that moves the price.
    /// @dev Anyone may call this: it is a testnet fixture, not a market.
    function setReserves(uint112 reserve0_, uint112 reserve1_) external {
        reserve0 = reserve0_;
        reserve1 = reserve1_;
        emit Sync(reserve0_, reserve1_);
    }

    /// @notice Spot price of reserve0 in reserve1, scaled to 1e18.
    function price() external view returns (uint256) {
        if (reserve0 == 0) return 0;
        return (uint256(reserve1) * 1e18) / uint256(reserve0);
    }
}
