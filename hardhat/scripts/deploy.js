const hre = require("hardhat");

async function main() {
  console.log("Deploying FitPledgeV4 contract to Monad Testnet...");
  console.log("Using network:", hre.network.name);

  const FitPledgeV4 = await hre.ethers.getContractFactory("FitPledgeV4");
  const fitPledge = await FitPledgeV4.deploy();

  await fitPledge.waitForDeployment();

  const address = await fitPledge.getAddress();
  console.log(`\n✅ FitPledgeV4 successfully deployed to: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
