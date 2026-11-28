// SPDX-License-Identifier: MIT
pragma solidity ^0.8.29;

import { AbstractReactive } from "@reactive/src/base/AbstractReactive.sol";
import { ISystemContract } from "@reactive/src/interfaces/ISystemContract.sol";

/// @title MandateReactive
/// @notice The persistent enforcer. It holds the human-approved mandate, listens
///         to price events on the origin chain, evaluates drift / drawdown /
///         position limits on every update, and requests a callback the moment a
///         limit is breached. No off-chain process participates in enforcement:
///         once `approveMandate` is mined, this contract is the whole system.
contract MandateReactive is AbstractReactive {
    struct Mandate {
        bytes32 thesisId;
        address owner;
        uint16 maxDriftBps;
        uint16 maxDrawdownBps;
        uint16 maxPositionBps;
        bool paused;
        uint64 version;
        bytes32 evidenceHash;
        uint256 highWaterMark;
    }

    enum BreachKind {
        Drift,
        Drawdown,
        Position
    }

    uint256 public constant BPS = 10_000;
    uint256 public constant WAD = 1e18;
    uint256 public constant MAX_FEEDS = 8;

    /// @dev keccak256("Sync(uint112,uint112)")
    uint256 public constant SYNC_TOPIC =
        0x1c411e9a96e071241c2f21f7726b17ae89e3cab4c78be50e062b03a9fffbbad1;

    uint64 public constant CALLBACK_GAS = 400_000;

    Mandate public mandate;

    address public owner;
    address public destination;
    uint256 public destinationChainId;
    uint256 public originChainId;

    /// @notice Monitored venue per leg (Uniswap-V2-shaped pair).
    address[] public feeds;
    /// @dev 1-based index so 0 means "not monitored".
    mapping(address feed => uint256) public feedId;
    /// @notice Approved target weight per leg, 1e18 = 100%.
    uint256[] public weights;
    /// @notice Price when the human approved the mandate, 1e18 scaled.
    uint256[] public entryPrices;
    /// @notice Last price seen from a Sync event, 1e18 scaled.
    uint256[] public lastPrices;
    uint256 public weightSumBps;

    /// @notice Index level, 1e18 = par at approval.
    uint256 public nav;

    event FeedAdded(address indexed feed, uint16 weightBps, uint256 startPrice);
    event MandateApproved(
        bytes32 indexed thesisId,
        uint64 version,
        uint16 maxDriftBps,
        uint16 maxDrawdownBps,
        uint16 maxPositionBps,
        bytes32 evidenceHash
    );
    event NavUpdated(uint256 nav, uint256 drawdownBps, uint256 driftBps, uint256 maxPositionBps);
    event BreachDetected(BreachKind kind, uint256 valueBps, uint256 limitBps, uint256 navBps);
    event CallbackRequested(address indexed recipient, uint256 chainId, uint256 navBps);
    event CallbackSkippedNoDestination(uint256 navBps);
    event DestinationSet(address indexed destination, uint256 chainId);
    event MandateResumed(address indexed by, uint256 navBps);

    error NotOwner();
    error AlreadyApproved();
    error NotApproved();
    error TooManyFeeds();
    error BadWeight();
    error FeedExists();

    constructor(uint256 originChainId_, uint256 destinationChainId_) payable {
        owner = msg.sender;
        originChainId = originChainId_;
        destinationChainId = destinationChainId_;
    }

    // ---------------------------------------------------------------------
    // Human approval
    // ---------------------------------------------------------------------

    /// @notice Registers one leg of the basket and subscribes to its price feed.
    /// @dev Called by the human before approval; the weights must sum to 100%.
    function addFeed(address feed_, uint16 weightBps_, uint256 startPrice_) external {
        if (msg.sender != owner) revert NotOwner();
        if (mandate.owner != address(0)) revert AlreadyApproved();
        if (feeds.length >= MAX_FEEDS) revert TooManyFeeds();
        if (weightBps_ == 0 || weightBps_ > BPS) revert BadWeight();
        if (startPrice_ == 0) revert BadWeight();
        if (feedId[feed_] != 0 || feed_ == address(0)) revert FeedExists();

        feeds.push(feed_);
        feedId[feed_] = feeds.length;
        weights.push(uint256(weightBps_) * (WAD / BPS));
        entryPrices.push(startPrice_);
        lastPrices.push(startPrice_);
        weightSumBps += weightBps_;

        SYSTEM.subscribe(originChainId, feed_, SYNC_TOPIC, REACTIVE_IGNORE, REACTIVE_IGNORE, REACTIVE_IGNORE);

        emit FeedAdded(feed_, weightBps_, startPrice_);
    }

    /// @notice Locks the mandate on-chain. This is the only moment the basket and
    ///         the rules are written; afterwards they can only be changed by the
    ///         owner, and any change bumps `version` and re-baselines the
    ///         high-water mark. The human reaffirms both halves together so the
    ///         stored basket can never drift away from the approved one.
    function approveMandate(
        bytes32 thesisId_,
        uint16[] calldata weightsBps_,
        uint16 maxDriftBps_,
        uint16 maxDrawdownBps_,
        uint16 maxPositionBps_,
        bytes32 evidenceHash_
    ) external {
        if (msg.sender != owner) revert NotOwner();
        if (weightsBps_.length != feeds.length) revert BadWeight();

        uint256 sum = 0;
        for (uint256 i = 0; i < weightsBps_.length; i++) {
            if (weightsBps_[i] == 0) revert BadWeight();
            sum += weightsBps_[i];
        }
        if (sum != BPS) revert BadWeight();

        for (uint256 i = 0; i < weightsBps_.length; i++) {
            weights[i] = uint256(weightsBps_[i]) * (WAD / BPS);
        }

        mandate = Mandate({
            thesisId: thesisId_,
            owner: owner,
            maxDriftBps: maxDriftBps_,
            maxDrawdownBps: maxDrawdownBps_,
            maxPositionBps: maxPositionBps_,
            paused: false,
            version: mandate.version + 1,
            evidenceHash: evidenceHash_,
            highWaterMark: WAD
        });

        // The approved prices become the baseline: par is defined at approval,
        // not at deployment.
        for (uint256 i = 0; i < feeds.length; i++) {
            entryPrices[i] = lastPrices[i];
        }
        nav = WAD;

        emit MandateApproved(
            thesisId_,
            mandate.version,
            maxDriftBps_,
            maxDrawdownBps_,
            maxPositionBps_,
            evidenceHash_
        );
    }

    function setDestination(address destination_, uint256 chainId_) external {
        if (msg.sender != owner) revert NotOwner();
        destination = destination_;
        destinationChainId = chainId_;
        emit DestinationSet(destination_, chainId_);
    }

    /// @notice Re-arms the mandate after a pause, re-baselining the index so the
    ///         next breach is measured from the human's new reference point.
    function resumeMandate() external {
        if (msg.sender != owner) revert NotOwner();
        mandate.paused = false;
        mandate.highWaterMark = nav == 0 ? WAD : nav;
        emit MandateResumed(msg.sender, nav);
    }

    // ---------------------------------------------------------------------
    // Enforcement
    // ---------------------------------------------------------------------

    /// @notice Called by the Reactive Network system contract for every
    ///         subscribed log. Never reverts as a filter: anything it cannot
    ///         evaluate is an early return, because a revert is still billed.
    function react(LogRecord calldata log_) external onlySystem {
        Mandate storage m = mandate;
        if (m.owner == address(0) || m.paused) return;

        uint256 id = feedId[log_.contractAddress];
        if (id == 0) return;
        if (log_.data.length < 64) return;

        (uint112 reserve0, uint112 reserve1) = abi.decode(log_.data, (uint112, uint112));
        if (reserve0 == 0 || reserve1 == 0) return;

        uint256 i = id - 1;
        lastPrices[i] = (uint256(reserve1) * WAD) / uint256(reserve0);

        uint256 newNav = _computeNav();
        nav = newNav;

        if (newNav > m.highWaterMark) {
            m.highWaterMark = newNav;
        }

        uint256 drawdownBps = ((m.highWaterMark - newNav) * BPS) / m.highWaterMark;
        uint256 driftBps = _driftBps(newNav);
        uint256 positionBps = _maxPositionBps(newNav);

        emit NavUpdated(newNav, drawdownBps, driftBps, positionBps);

        if (drawdownBps > m.maxDrawdownBps) {
            _breach(m, BreachKind.Drawdown, drawdownBps, m.maxDrawdownBps, newNav, drawdownBps, driftBps);
        } else if (driftBps > m.maxDriftBps) {
            _breach(m, BreachKind.Drift, driftBps, m.maxDriftBps, newNav, drawdownBps, driftBps);
        } else if (positionBps > m.maxPositionBps) {
            _breach(m, BreachKind.Position, positionBps, m.maxPositionBps, newNav, drawdownBps, driftBps);
        }
    }

    /// @notice The pause decision itself: local state first, callback second.
    ///         If the callback cannot be requested the mandate is still paused,
    ///         so the enforced state never depends on a successful cross-chain
    ///         message.
    function _breach(
        Mandate storage m,
        BreachKind kind,
        uint256 valueBps,
        uint256 limitBps,
        uint256 nav_,
        uint256 drawdownBps,
        uint256 driftBps
    ) private {
        m.paused = true;
        emit BreachDetected(kind, valueBps, limitBps, nav_);

        address destination_ = destination;
        if (destination_ == address(0)) {
            emit CallbackSkippedNoDestination(nav_);
            return;
        }

        bytes memory payload = abi.encodeWithSignature(
            "pause(address,uint256,uint256,uint256)",
            address(0), // the proxy injects this contract's address here
            _bps(nav_),
            drawdownBps,
            driftBps
        );

        SYSTEM.requestCallbackV_1_0(
            ISystemContract.CallbackConfiguration_V_1_0({
                chainId: destinationChainId,
                recipient: destination_,
                gasLimit: CALLBACK_GAS,
                payload: payload
            })
        );

        emit CallbackRequested(destination_, destinationChainId, nav_);
    }

    // ---------------------------------------------------------------------
    // Views used by the app
    // ---------------------------------------------------------------------

    function feedCount() external view returns (uint256) {
        return feeds.length;
    }

    function isPaused() external view returns (bool) {
        return mandate.paused;
    }

    /// @notice Current weights implied by price action alone, 1e18 = 100%.
    function currentWeights() external view returns (uint256[] memory out) {
        uint256 n = feeds.length;
        out = new uint256[](n);
        uint256 nav_ = nav == 0 ? WAD : nav;
        for (uint256 i = 0; i < n; i++) {
            out[i] = (_legValue(i) * WAD) / nav_;
        }
    }

    function health()
        external
        view
        returns (uint256 nav_, uint256 drawdownBps, uint256 driftBps, uint256 positionBps)
    {
        nav_ = nav;
        if (mandate.owner == address(0) || nav_ == 0) return (nav_, 0, 0, 0);
        drawdownBps = mandate.highWaterMark > nav_
            ? ((mandate.highWaterMark - nav_) * BPS) / mandate.highWaterMark
            : 0;
        driftBps = _driftBps(nav_);
        positionBps = _maxPositionBps(nav_);
    }

    // ---------------------------------------------------------------------
    // Internals
    // ---------------------------------------------------------------------

    function _legValue(uint256 i) private view returns (uint256) {
        return (weights[i] * lastPrices[i]) / entryPrices[i];
    }

    function _computeNav() private view returns (uint256 sum) {
        for (uint256 i = 0; i < feeds.length; i++) {
            sum += _legValue(i);
        }
    }

    function _driftBps(uint256 nav_) private view returns (uint256) {
        uint256 deviation = 0;
        for (uint256 i = 0; i < feeds.length; i++) {
            uint256 current = (_legValue(i) * WAD) / nav_;
            uint256 target = weights[i];
            deviation += current > target ? current - target : target - current;
        }
        // Half of the L1 turnover is the share of the basket that is off-target.
        return ((deviation / 2) * BPS) / WAD;
    }

    function _maxPositionBps(uint256 nav_) private view returns (uint256 maxBps) {
        for (uint256 i = 0; i < feeds.length; i++) {
            uint256 current = ((_legValue(i) * WAD) / nav_);
            if (current > maxBps) maxBps = current;
        }
        return (maxBps * BPS) / WAD;
    }

    function _bps(uint256 wad) private pure returns (uint256) {
        return (wad * BPS) / WAD;
    }
}
