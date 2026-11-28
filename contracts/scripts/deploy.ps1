<#
.SYNOPSIS
  Deploys MandateForge to Reactive Lasna and Ethereum Sepolia, then writes the
  public addresses into ../app/.env.local.

.PREREQUISITES
  - A funded Ethereum Sepolia deployer key, supplied either through
    SEPOLIA_PRIVATE_KEY/DEPLOYER_PRIVATE_KEY or a git-ignored
    contracts/.env.deploy file containing PRIVATE_KEY=0x...
  - Foundry on PATH (this script also checks ~/.foundry/bin).
  - The Lasna faucet on Ethereum Sepolia is called for 0.1 ETH -> 10 lREACT
    unless SKIP_FAUCET=1. See REQUEST_LREACT_ETH to change the amount.

.EXAMPLE
  "DEPLOYER_PRIVATE_KEY=0x..." | Set-Content ..\contracts\.env.deploy
  .\scripts\deploy.ps1
#>

$ErrorActionPreference = "Stop"

$env:PATH = "$env:USERPROFILE\.foundry\bin;$env:PATH"

$ContractsDir = Split-Path -Parent $PSScriptRoot
$AppDir = Join-Path $ContractsDir "..\app"
$AppEnv = Join-Path $AppDir ".env.local"
$DeploymentFile = Join-Path $PSScriptRoot "deployment.json"

$LasnaRpc = if ($env:LASNA_RPC) { $env:LASNA_RPC } else { "https://lasna-rpc.rnk.dev/" }
$SepoliaRpc = if ($env:SEPOLIA_RPC) { $env:SEPOLIA_RPC } else { "https://ethereum-sepolia-rpc.publicnode.com" }
$Key = if ($env:SEPOLIA_PRIVATE_KEY) { $env:SEPOLIA_PRIVATE_KEY } elseif ($env:DEPLOYER_PRIVATE_KEY) { $env:DEPLOYER_PRIVATE_KEY } else { $null }
$KeyFile = Join-Path $ContractsDir ".env.deploy"
if (-not $Key -and (Test-Path $KeyFile)) {
  foreach ($line in (Get-Content $KeyFile)) {
    if ($line -match '^\s*(?:DEPLOYER_|SEPOLIA_)?PRIVATE_KEY\s*=\s*(.+?)\s*$') {
      $Key = $Matches[1].Trim('"', "'")
      break
    }
  }
}

# Callback proxies / system contracts, from Reactive's published addresses.
$CallbackProxy = "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4"
$SystemContract = "0x8888888888888888888888888888888888888888"
# Reactive testnet faucet on Ethereum Sepolia.
$Faucet = "0x9b9BB25f1A81078C544C829c5EB7822d747Cf434"
$LasnaChainId = 5318007
$SepoliaChainId = 11155111

if (-not $Key) {
  throw "Set DEPLOYER_PRIVATE_KEY or write it to $KeyFile before running."
}

Set-Location $ContractsDir

function Assert-Native {
  param([string] $Label)
  if ($LASTEXITCODE -ne 0) {
    throw "$Label failed with exit code $LASTEXITCODE"
  }
}

function Invoke-CastSend {
  param(
    [string] $Label,
    [string[]] $CastArgs
  )
  for ($attempt = 1; $attempt -le 3; $attempt++) {
    $raw = & cast send @CastArgs --timeout 300 --json
    if ($LASTEXITCODE -eq 0) {
      $parsed = $raw | ConvertFrom-Json
      if ($parsed.transactionHash) {
        return $parsed
      }
    }
    if ($attempt -lt 3) {
      Write-Host "$Label did not produce a transaction hash; retrying ($attempt/3)." -ForegroundColor Yellow
      Start-Sleep -Seconds 5
    }
  }
  throw "$Label failed after 3 attempts."
}

function Set-EnvVar {
  param([string] $Path, [string] $Name, [string] $Value)
  if (-not (Test-Path $Path)) {
    New-Item -ItemType File -Path $Path -Force | Out-Null
  }
  $lines = @(Get-Content $Path)
  $pattern = "^{0}=" + [regex]::Escape($Name)
  $found = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match $pattern) {
      $lines[$i] = "$Name=$Value"
      $found = $true
      break
    }
  }
  if (-not $found) { $lines += "$Name=$Value" }
  Set-Content -Path $Path -Value $lines -Encoding UTF8
}

function Deploy-Contract {
  param(
    [string] $Target,
    [string[]] $ConstructorArgs = @()
  )
  $params = @(
    "create", $Target,
    "--rpc-url", $SepoliaRpc,
    "--private-key", $Key,
    "--broadcast",
    "--json"
  )
  if ($ConstructorArgs.Count -gt 0) {
    $params += @("--constructor-args") + $ConstructorArgs
  }
  $raw = & forge @params
  Assert-Native "forge create $Target"
  return ($raw | ConvertFrom-Json)
}

function Deploy-On-Lasna {
  param(
    [string] $Target,
    [string[]] $ConstructorArgs = @()
  )
  $params = @(
    "create", $Target,
    "--rpc-url", $LasnaRpc,
    "--private-key", $Key,
    "--broadcast",
    "--json"
  )
  if ($ConstructorArgs.Count -gt 0) {
    $params += @("--constructor-args") + $ConstructorArgs
  }
  $raw = & forge @params
  Assert-Native "forge create $Target on Lasna"
  return ($raw | ConvertFrom-Json)
}

Write-Host "==> Building contracts" -ForegroundColor Cyan
& forge build
Assert-Native "forge build"

$deployer = (& cast wallet address --private-key $Key).Trim()
Assert-Native "cast wallet address"
Write-Host "Deployer: $deployer" -ForegroundColor Gray

if ($env:SKIP_FAUCET -ne "1") {
  $faucetEth = if ($env:REQUEST_LREACT_ETH) { $env:REQUEST_LREACT_ETH } else { "0.1" }
  Write-Host "==> Requesting lREACT on Lasna (${faucetEth} ETH on Ethereum Sepolia)" -ForegroundColor Cyan
  $faucetRaw = & cast send $Faucet "request(address)" $deployer `
    --value "${faucetEth}ether" --rpc-url $SepoliaRpc --private-key $Key --json
  Assert-Native "lREACT faucet request"
  $faucetTx = ($faucetRaw | ConvertFrom-Json).transactionHash
  Write-Host "Faucet tx: $faucetTx" -ForegroundColor Gray
}

# Distinct starting prices make the drift and drawdown maths legible in the UI.
# Each pair starts at 1e18 reserve0; reserve1 encodes the 1e18-scaled price.
$legs = @(
  @{ Symbol = "ETH";  Reserve0 = "1000000000000000000"; Reserve1 = "2000000000000000000000" },
  @{ Symbol = "LINK"; Reserve0 = "1000000000000000000"; Reserve1 = "20000000000000000000" },
  @{ Symbol = "TAO";  Reserve0 = "1000000000000000000"; Reserve1 = "400000000000000000000" }
)

Write-Host "==> Deploying MockSyncPair feeds on Ethereum Sepolia" -ForegroundColor Cyan
$pairDeployments = @()
foreach ($leg in $legs) {
  $created = Deploy-Contract -Target "src/MockSyncPair.sol:MockSyncPair" -ConstructorArgs @($leg.Reserve0, $leg.Reserve1)
  $leg.Address = $created.deployedTo
  $leg.Tx = $created.transactionHash
  $pairDeployments += [pscustomobject]@{
    symbol = $leg.Symbol
    address = $leg.Address
    tx = $leg.Tx
    reserve0 = $leg.Reserve0
    reserve1 = $leg.Reserve1
  }
  Write-Host "$($leg.Symbol): $($leg.Address)" -ForegroundColor Gray
}

Write-Host "==> Deploying MandateReactive on Lasna" -ForegroundColor Cyan
# The contract RUNS on Lasna but OBSERVES the Sepolia feeds and calls back to
# Sepolia, so both configured chain IDs are Sepolia. Passing Lasna as the
# origin makes SYSTEM.subscribe listen to the wrong chain and no Sync arrives.
$reactive = Deploy-On-Lasna -Target "src/MandateReactive.sol:MandateReactive" -ConstructorArgs @($SepoliaChainId, $SepoliaChainId)
$reactiveAddress = $reactive.deployedTo
Write-Host "Reactive: $reactiveAddress" -ForegroundColor Gray

Write-Host "==> Funding the enforcer for callback gas on Lasna" -ForegroundColor Cyan
# A plain ETH transfer raises the reactive address's balance but does NOT credit
# the system contract's `reserves(address)` ledger, which is what validators
# actually bill. `depositTo(address)` does both.
$fundReactive = Invoke-CastSend -Label "fund reactive" -CastArgs @(
  $SystemContract, "depositTo(address)", $reactiveAddress,
  "--value", "0.02ether", "--rpc-url", $LasnaRpc, "--private-key", $Key
)
$fundReactiveTx = $fundReactive.transactionHash
Write-Host "Reactive funding tx: $fundReactiveTx" -ForegroundColor Gray

Write-Host "==> Deploying MandateVault on Ethereum Sepolia" -ForegroundColor Cyan
$vault = Deploy-Contract -Target "src/MandateVault.sol:MandateVault" -ConstructorArgs @($CallbackProxy, $reactiveAddress)
$vaultAddress = $vault.deployedTo
Write-Host "Vault: $vaultAddress" -ForegroundColor Gray

Write-Host "==> Pointing the enforcer at the vault" -ForegroundColor Cyan
$setDestinationRaw = & cast send $reactiveAddress "setDestination(address,uint256)" $vaultAddress $SepoliaChainId `
  --rpc-url $LasnaRpc --private-key $Key --json
Assert-Native "setDestination"
$setDestinationTx = ($setDestinationRaw | ConvertFrom-Json).transactionHash

Write-Host "==> Funding the vault for callback gas" -ForegroundColor Cyan
# Same rule on the destination chain: the Sepolia callback proxy keeps its own
# reserve ledger. Direct value to the vault leaves `reserves(vault) == 0`, so
# `pause()` arrives OutOfGas. Deposit through the proxy instead. 0.02 ETH covers
# the proxy's extraGas/maxChargeGas overhead with room for several callbacks.
$fundVault = Invoke-CastSend -Label "fund vault" -CastArgs @(
  $CallbackProxy, "depositTo(address)", $vaultAddress,
  "--value", "0.02ether", "--rpc-url", $SepoliaRpc, "--private-key", $Key
)
$fundTx = $fundVault.transactionHash

$legsEnv = ($legs | ForEach-Object { "$($_.Symbol):$($_.Address)" }) -join ","

Set-EnvVar -Path $AppEnv -Name "NEXT_PUBLIC_LASNA_RPC" -Value $LasnaRpc
Set-EnvVar -Path $AppEnv -Name "NEXT_PUBLIC_SEPOLIA_RPC" -Value $SepoliaRpc
Set-EnvVar -Path $AppEnv -Name "NEXT_PUBLIC_REACTIVE_ADDRESS" -Value $reactiveAddress
Set-EnvVar -Path $AppEnv -Name "NEXT_PUBLIC_VAULT_ADDRESS" -Value $vaultAddress
Set-EnvVar -Path $AppEnv -Name "NEXT_PUBLIC_LEGS" -Value $legsEnv

$record = [ordered]@{
  deployer = $deployer
  lasnaChainId = $LasnaChainId
  sepoliaChainId = $SepoliaChainId
  callbackProxy = $CallbackProxy
  reactive = [ordered]@{ address = $reactiveAddress; tx = $reactive.transactionHash; fundTx = $fundReactiveTx }
  vault = [ordered]@{ address = $vaultAddress; tx = $vault.transactionHash }
  feeds = $pairDeployments
  setDestinationTx = $setDestinationTx
  fundVaultTx = $fundTx
  envLocal = $AppEnv
}
$record | ConvertTo-Json -Depth 6 | Set-Content -Path $DeploymentFile -Encoding UTF8

Write-Host ""
Write-Host "Deployment complete." -ForegroundColor Green
Write-Host "Env written to $AppEnv" -ForegroundColor Gray
Write-Host "Receipts written to $DeploymentFile" -ForegroundColor Gray
Write-Host "Next: start the app, forge a proposal, approve it, sleep the agent, then simulate the crash." -ForegroundColor Yellow
