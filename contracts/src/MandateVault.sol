// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { AbstractCallback } from "@reactive/src/base/AbstractCallback.sol";
import { IPayable } from "@reactive/src/interfaces/IPayable.sol";

/// @title MandateVault
/// @notice The destination contract. It cannot decide anything about the
///         mandate: it only accepts an authenticated callback and closes the
///         allocation gate. Its `_CALLBACK_SENDER` is immutable, so the only
///         contract that can flip `paused` is the MandateReactive instance
///         fixed at deployment.
///
/// @dev All gate state is packed into a single storage slot. The callback
///      proxy withholds its own accounting gas before forwarding the call, so
///      keeping `pause()` to one SSTORE fits inside the reactive contract's
///      callback gas budget while preserving every public view.
contract MandateVault is AbstractCallback {
    // bit 0       -> paused
    // bits 1..64  -> pauseCount (uint64)
    // bits 65..128 -> lastPauseTimestamp (uint64)
    // bits 129..144 -> lastNavBps (uint16)
    // bits 145..160 -> lastDrawdownBps (uint16)
    // bits 161..176 -> lastDriftBps (uint16)
    uint256 private packedState;

    address public immutable OWNER;

    event AllocationsPaused(
        uint256 timestamp,
        address reactive,
        uint256 navBps,
        uint256 drawdownBps,
        uint256 driftBps
    );
    event AllocationsResumed(address by, uint256 timestamp);
    event DepositAccepted(address from, uint256 amount);

    error NotOwner();
    error VaultPaused();

    constructor(IPayable callbackProxy_, address callbackSender_)
        payable
        AbstractCallback(callbackProxy_, callbackSender_)
    {
        OWNER = msg.sender;
    }

    /// @notice Called by the Reactive Network callback proxy.
    /// @dev The first payload argument is the reactive address injected by the
    ///      proxy; `onlyCallbackSender` asserts it equals the mandated sender.
    function pause(
        address reactive_,
        uint256 navBps_,
        uint256 drawdownBps_,
        uint256 driftBps_
    ) external onlyServiceProvider onlyCallbackSender(reactive_) {
        uint64 count = uint64(packedState >> 1) + 1;
        uint64 timestamp = uint64(block.timestamp);

        packedState = 1
            | (uint256(count) << 1)
            | (uint256(timestamp) << 65)
            | ((navBps_ & 0xffff) << 129)
            | ((drawdownBps_ & 0xffff) << 145)
            | ((driftBps_ & 0xffff) << 161);

        emit AllocationsPaused(block.timestamp, reactive_, navBps_, drawdownBps_, driftBps_);
    }

    /// @notice The human gets the last word: resuming is owner-only and always
    ///         requires a fresh approval of the on-chain mandate.
    function resume() external {
        if (msg.sender != OWNER) revert NotOwner();
        packedState &= ~uint256(1);
        emit AllocationsResumed(msg.sender, block.timestamp);
    }

    /// @notice Stand-in for any operation the mandate protects.
    function deposit() external payable {
        if (_paused()) revert VaultPaused();
        emit DepositAccepted(msg.sender, msg.value);
    }

    // ---------------------------------------------------------------------
    // Views preserved from the original layout
    // ---------------------------------------------------------------------

    function paused() external view returns (bool) {
        return _paused();
    }

    function _paused() private view returns (bool) {
        return packedState & 1 == 1;
    }

    function pauseCount() external view returns (uint256) {
        return uint64(packedState >> 1);
    }

    function lastPauseTimestamp() external view returns (uint256) {
        return uint64(packedState >> 65);
    }

    function lastNavBps() external view returns (uint256) {
        return uint16(packedState >> 129);
    }

    function lastDrawdownBps() external view returns (uint256) {
        return uint16(packedState >> 145);
    }

    function lastDriftBps() external view returns (uint256) {
        return uint16(packedState >> 161);
    }
}
