// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";

/// @title MockSystem
/// @notice Minimal stand-in for the Reactive Network system contract, used only
///         in tests. It is `vm.etch`ed onto 0x8888... so `AbstractReactive`'s
///         hard-coded SYSTEM address resolves to it, and every subscription and
///         callback request can be asserted.
contract MockSystem {
    struct CallbackRequest {
        uint256 chainId;
        address recipient;
        uint64 gasLimit;
        bytes payload;
    }

    CallbackRequest[] public requests;
    uint256 public subscriptionCount;

    mapping(bytes32 => bool) public subscription;

    event Subscribed(uint256 chainId, address contract_, uint256 topic0);

    function subscribe(
        uint256 chainId_,
        address contract_,
        uint256 topic0_,
        uint256 topic1_,
        uint256 topic2_,
        uint256 topic3_
    ) external {
        subscription[_key(chainId_, contract_, topic0_, topic1_, topic2_, topic3_)] = true;
        subscriptionCount += 1;
        emit Subscribed(chainId_, contract_, topic0_);
    }

    function unsubscribe(
        uint256 chainId_,
        address contract_,
        uint256 topic0_,
        uint256 topic1_,
        uint256 topic2_,
        uint256 topic3_
    ) external {
        subscription[_key(chainId_, contract_, topic0_, topic1_, topic2_, topic3_)] = false;
    }

    function requestCallbackV_1_0(ISystemContract.CallbackConfiguration_V_1_0 memory config_) external {
        requests.push(
            CallbackRequest({
                chainId: config_.chainId,
                recipient: config_.recipient,
                gasLimit: config_.gasLimit,
                payload: config_.payload
            })
        );
    }

    function requestCallback(ISystemContract.CallbackVersion, bytes memory) external {}

    function debt(address) external pure returns (uint256) {
        return 0;
    }

    function requestCount() external view returns (uint256) {
        return requests.length;
    }

    function _key(
        uint256 chainId_,
        address contract_,
        uint256 topic0_,
        uint256 topic1_,
        uint256 topic2_,
        uint256 topic3_
    ) private pure returns (bytes32) {
        return keccak256(abi.encode(chainId_, contract_, topic0_, topic1_, topic2_, topic3_));
    }
}
