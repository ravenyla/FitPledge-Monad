// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract FitPledgeV4 {

    // ─── Data Structures ───

    struct UserProfile {
        bytes32 gymId;
        uint256 stakedAmount;
        uint8 weeklyGoal;
        bool isRegistered;
        uint256 registeredAt;
        uint256 cycleStart;
        uint256 successPoints; // Points (Shares) earned by completing goals. Normal = 100 per week.
        uint16 currentStreak;  // How many consecutive successful weeks
    }

    struct WeeklyRecord {
        uint8 checkInCount;
        bool settled;
    }

    // ─── State Variables ───

    mapping(address => UserProfile) public users;
    mapping(address => mapping(uint256 => WeeklyRecord)) public weeklyRecords;
    mapping(address => mapping(uint256 => bool)) public dailyCheckIns;

    uint256 public totalRewardPool;       // The communal pot of forfeited MON (for users)
    uint256 public totalUnredeemedPoints; // Total points circulating in the system
    uint256 public treasuryBalance;       // Protocol revenue (Fees & Vacation Mode)

    address public owner;

    // ─── Events ───

    event UserRegistered(address indexed user, bytes32 gymId, uint8 weeklyGoal, uint256 amount);
    event CheckedIn(address indexed user, uint256 cycleNumber, uint8 newCount);
    event WeeklyGoalUpdated(address indexed user, uint8 newGoal);
    event CycleSettled(address indexed user, uint256 cycleNumber, bool success, uint256 penalty);
    event PointsRedeemed(address indexed user, uint256 points, uint256 rewardAmount);
    event UserWithdrawn(address indexed user, uint256 amount);
    event CyclePaused(address indexed user, uint256 cycleNumber, uint256 feePaid);

    // ─── Modifiers ───

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyRegistered() {
        require(users[msg.sender].isRegistered, "Not registered");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    // ─── Registration ───

    function register(bytes32 gymId, uint8 weeklyGoal) external payable {
        require(!users[msg.sender].isRegistered, "Already registered");
        require(msg.value >= 30 ether, "Must stake at least 30 MON");
        require(weeklyGoal >= 3 && weeklyGoal <= 6, "Goal must be 3-6");
        require(gymId != bytes32(0), "Invalid gym ID");

        users[msg.sender] = UserProfile({
            gymId: gymId,
            stakedAmount: msg.value,
            weeklyGoal: weeklyGoal,
            isRegistered: true,
            registeredAt: block.timestamp,
            cycleStart: block.timestamp,
            successPoints: 0,
            currentStreak: 0
        });

        emit UserRegistered(msg.sender, gymId, weeklyGoal, msg.value);
    }

    // ─── Check-In ───

    function checkIn(bytes32 gymId) external onlyRegistered {
        UserProfile storage user = users[msg.sender];
        require(gymId == user.gymId, "Gym ID mismatch");

        uint256 today = block.timestamp / 1 days;
        require(!dailyCheckIns[msg.sender][today], "Already checked in today");
        dailyCheckIns[msg.sender][today] = true;

        uint256 cycleNum = getCurrentCycle(msg.sender);
        WeeklyRecord storage record = weeklyRecords[msg.sender][cycleNum];
        require(!record.settled, "Cycle already settled");

        record.checkInCount += 1;

        emit CheckedIn(msg.sender, cycleNum, record.checkInCount);
    }

    // ─── Settings / Pause ───

    function setWeeklyGoal(uint8 newGoal) external onlyRegistered {
        require(newGoal >= 3 && newGoal <= 6, "Goal must be 3-6");
        users[msg.sender].weeklyGoal = newGoal;
        emit WeeklyGoalUpdated(msg.sender, newGoal);
    }

    /**
     * Pay 10 MON to push your cycle deadline by 7 days. Saves streak & principal.
     */
    function pauseCycle() external payable onlyRegistered {
        require(msg.value == 10 ether, "Pause fee is 10 MON");
        
        uint256 currentCycleId = getCurrentCycle(msg.sender);
        users[msg.sender].cycleStart += 7 days;
        treasuryBalance += msg.value; // Goes straight to Protocol Treasury

        emit CyclePaused(msg.sender, currentCycleId, msg.value);
    }

    // ─── Cycle Settlement ───

    function settleCycle(address userAddress) external {
        UserProfile storage profile = users[userAddress];
        require(profile.isRegistered, "User not registered");

        uint256 currentCycle = getCurrentCycle(userAddress);
        require(currentCycle > 0, "No completed cycle yet");

        uint256 prevCycle = currentCycle - 1;
        WeeklyRecord storage record = weeklyRecords[userAddress][prevCycle];
        require(!record.settled, "Cycle already settled");

        record.settled = true;

        bool success = record.checkInCount >= profile.weeklyGoal;

        if (success) {
            profile.currentStreak += 1;
            
            // Calculate base points (1 Share = 100 points)
            uint256 pointsEarned = 100;
            
            // Apply Streak Bonus Multipliers
            if (profile.currentStreak >= 8) {
                pointsEarned = 110; // +10% Shares
            } else if (profile.currentStreak >= 4) {
                pointsEarned = 105; // +5% Shares
            }

            profile.successPoints += pointsEarned;
            totalUnredeemedPoints += pointsEarned;
            
            emit CycleSettled(userAddress, prevCycle, true, 0);
        } else {
            // FAILED!
            profile.currentStreak = 0; // Reset streak

            uint256 missedDays = profile.weeklyGoal - record.checkInCount;
            uint256 penaltyPerDay = profile.stakedAmount / profile.weeklyGoal;
            uint256 penalty = penaltyPerDay * missedDays;

            if (penalty > profile.stakedAmount) {
                penalty = profile.stakedAmount;
            }

            profile.stakedAmount -= penalty;
            
            // Calculate 5% Protocol Fee
            uint256 protocolFee = (penalty * 5) / 100;
            uint256 communalPoolReward = penalty - protocolFee;

            treasuryBalance += protocolFee;          // 5% to House
            totalRewardPool += communalPoolReward;   // 95% to Stakers (Communal Pot)

            emit CycleSettled(userAddress, prevCycle, false, penalty);
        }

        // Align the cycle start safely based on block timestamp so they have exactly 7 days next
        profile.cycleStart = block.timestamp;
    }

    // ─── Redeem Rewards ───

    function redeemPoints(uint256 pointsToRedeem) external onlyRegistered {
        UserProfile storage profile = users[msg.sender];
        require(pointsToRedeem > 0, "Cannot redeem 0");
        require(profile.successPoints >= pointsToRedeem, "Not enough points");
        require(totalUnredeemedPoints > 0, "No unredeemed points in system");

        // Calculate slice of the communal pot (Value = Points * (Pool / TotalPoints))
        uint256 rewardAmount = (pointsToRedeem * totalRewardPool) / totalUnredeemedPoints;

        profile.successPoints -= pointsToRedeem;
        totalUnredeemedPoints -= pointsToRedeem;
        totalRewardPool -= rewardAmount;

        (bool success, ) = payable(msg.sender).call{value: rewardAmount}("");
        require(success, "Transfer failed");

        emit PointsRedeemed(msg.sender, pointsToRedeem, rewardAmount);
    }

    // ─── Withdraw Stake ───

    function withdraw() external onlyRegistered {
        UserProfile storage user = users[msg.sender];
        uint256 amount = user.stakedAmount;
        require(amount > 0, "No stake to withdraw");

        uint256 currentCycleId = getCurrentCycle(msg.sender);
        if (currentCycleId > 0) {
            WeeklyRecord storage lastRecord = weeklyRecords[msg.sender][currentCycleId - 1];
            require(lastRecord.settled, "Settle your last cycle first");
        }

        require(user.successPoints == 0, "Redeem your points first");

        user.isRegistered = false;
        user.stakedAmount = 0;

        (bool success, ) = payable(msg.sender).call{value: amount}("");
        require(success, "Withdraw transfer failed");

        emit UserWithdrawn(msg.sender, amount);
    }

    // ─── Admin (Treasury) ───

    function withdrawTreasury() external onlyOwner {
        uint256 amount = treasuryBalance;
        require(amount > 0, "Treasury empty");
        treasuryBalance = 0;
        
        (bool success, ) = payable(owner).call{value: amount}("");
        require(success, "Treasury transfer failed");
    }

    // Backup
    function emergencyWithdrawLeftoverPool() external onlyOwner {
        require(totalUnredeemedPoints == 0, "Points still circulating");
        uint256 amount = totalRewardPool;
        totalRewardPool = 0;
        
        (bool success, ) = payable(owner).call{value: amount}("");
        require(success, "Transfer failed");
    }

    // ─── View Functions ───

    function getCurrentCycle(address user) public view returns (uint256) {
        UserProfile storage profile = users[user];
        if (!profile.isRegistered) return 0;
        return (block.timestamp - profile.cycleStart) / 7 days;
    }

    function getUserProfile(address user) external view returns (
        bytes32 gymId,
        uint256 stakedAmount,
        uint8 weeklyGoal,
        bool isRegistered,
        uint256 registeredAt,
        uint256 cycleStart,
        uint256 successPoints,
        uint16 currentStreak
    ) {
        UserProfile storage p = users[user];
        return (
            p.gymId, 
            p.stakedAmount, 
            p.weeklyGoal, 
            p.isRegistered, 
            p.registeredAt, 
            p.cycleStart, 
            p.successPoints, 
            p.currentStreak
        );
    }

    function getWeeklyRecord(address user, uint256 cycleNumber) external view returns (
        uint8 checkInCount,
        bool settled
    ) {
        WeeklyRecord storage r = weeklyRecords[user][cycleNumber];
        return (r.checkInCount, r.settled);
    }

    function hasCheckedInToday(address user) external view returns (bool) {
        uint256 today = block.timestamp / 1 days;
        return dailyCheckIns[user][today];
    }

    function getDaysRemainingInCycle(address user) external view returns (uint256) {
        UserProfile storage profile = users[user];
        if (!profile.isRegistered) return 0;

        uint256 currentCycleStart = profile.cycleStart + (getCurrentCycle(user) * 7 days);
        uint256 cycleElapsed = block.timestamp - currentCycleStart;

        if (cycleElapsed >= 7 days) return 0;
        return (7 days - cycleElapsed) / 1 days;
    }
}
