import { createPublicClient, defineChain, http } from "viem";
import { sepolia } from "viem/chains";

/// Reactive Lasna. Not in viem's chain list, so it is defined here once and
/// shared by the read clients and the wallet prompts.
export const lasna = defineChain({
  id: 5_318_007,
  name: "Reactive Lasna",
  nativeCurrency: { name: "lREACT", symbol: "lREACT", decimals: 18 },
  rpcUrls: { default: { http: ["https://lasna-rpc.rnk.dev/"] } },
  blockExplorers: { default: { name: "Reactscan Lasna", url: "https://lasna.reactscan.net" } },
  testnet: true,
});

export const LASNA_CHAIN_ID = lasna.id;
export const SEPOLIA_CHAIN_ID = sepolia.id;

/// Reactive's callback proxy per destination chain, published at
/// dev.reactive.network/origins-and-destinations. The vault's immutables pin it.
export const CALLBACK_PROXY: Record<number, `0x${string}`> = {
  [SEPOLIA_CHAIN_ID]: "0xAa14d9Cd0f788Ca23d11805986C1d8bd035D23b4",
};

const lasnaRpc = process.env.NEXT_PUBLIC_LASNA_RPC || "https://lasna-rpc.rnk.dev/";
const sepoliaRpc = process.env.NEXT_PUBLIC_SEPOLIA_RPC || "https://ethereum-sepolia-rpc.publicnode.com";

export const reactiveAddress = (process.env.NEXT_PUBLIC_REACTIVE_ADDRESS ?? "") as `0x${string}`;
export const vaultAddress = (process.env.NEXT_PUBLIC_VAULT_ADDRESS ?? "") as `0x${string}`;
export const legsEnv = process.env.NEXT_PUBLIC_LEGS ?? "";

export const isConfigured =
  /^0x[0-9a-fA-F]{40}$/.test(reactiveAddress) && /^0x[0-9a-fA-F]{40}$/.test(vaultAddress);

export const lasnaClient = createPublicClient({ chain: lasna, transport: http(lasnaRpc) });
export const destinationClient = createPublicClient({ chain: sepolia, transport: http(sepoliaRpc) });

export type LegConfig = { symbol: string; feed: `0x${string}` };

/// NEXT_PUBLIC_LEGS = "ETH:0xpair,LINK:0xpair,TAO:0xpair"
export function parseLegs(raw: string = legsEnv): LegConfig[] {
  return raw
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [symbol, feed] = entry.split(":");
      return { symbol: (symbol ?? "").trim().toUpperCase(), feed: (feed ?? "").trim() as `0x${string}` };
    })
    .filter((leg) => leg.symbol.length > 0 && /^0x[0-9a-fA-F]{40}$/.test(leg.feed));
}

export function explorerTx(chainId: number, hash: string): string {
  if (chainId === LASNA_CHAIN_ID) return `https://lasna.reactscan.net/tx/${hash}`;
  return `https://sepolia.etherscan.io/tx/${hash}`;
}

export function explorerAddress(chainId: number, address: string): string {
  if (chainId === LASNA_CHAIN_ID) return `https://lasna.reactscan.net/address/${address}`;
  return `https://sepolia.etherscan.io/address/${address}`;
}
