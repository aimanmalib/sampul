// Operator CLI for the Base Sepolia deployment (S2). Never prints the key.
//   node apps/api/dist/sepolia-cli.js status          relayer balances on L1 Sepolia and Base Sepolia
//   node apps/api/dist/sepolia-cli.js bridge <eth>    deposit test ETH from L1 Sepolia to the relayer on Base Sepolia
//   node apps/api/dist/sepolia-cli.js deploy          deploy SampulPacket (builder-code suffix on the creation data) and
//                                                     write config/sepolia.json
//   node apps/api/dist/sepolia-cli.js demo <api-base>  relay one labelled demo packet from the relayer (a project wallet)
//                                                     through the running API; the link key goes to ~/.local/share/sampul
// Key: SAMPUL_RELAYER_KEY_FILE (default ~/.config/sampul/keys/sepolia-relayer.json).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  concat,
  createPublicClient,
  createWalletClient,
  defineChain,
  encodeDeployData,
  fallback,
  formatEther,
  http,
  keccak256,
  parseAbi,
  parseEther,
  toBytes,
  type Abi,
  type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { packetAbi } from "./abi.js";
import { suffixFor } from "./builder.js";
import { constructorArgs, deploymentRecord, parseFunding } from "./chain-deploy.js";
import { configDir, loadConfig } from "./config.js";
import { loadDeployment } from "./deployment.js";
import { createTypes, domain } from "./eip712.js";
import { readRelayerKey } from "./main.js";

const bridgeAbi = parseAbi(["function depositETHTo(address _to, uint32 _minGasLimit, bytes _extraData) payable"]);

async function run(cmd: string | undefined, arg: string | undefined): Promise<void> {
  const dir = configDir();
  const config = loadConfig(dir);
  const funding = parseFunding(JSON.parse(readFileSync(join(dir, "funding.json"), "utf8")));
  const keyFile = process.env.SAMPUL_RELAYER_KEY_FILE ?? join(homedir(), ".config/sampul/keys/sepolia-relayer.json");
  const account = privateKeyToAccount(readRelayerKey(keyFile, config.app.relayer));
  const l2 = defineChain({
    id: config.app.chainId,
    name: config.app.chainName,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: config.app.rpc } },
  });
  const l1 = defineChain({
    id: funding.l1ChainId,
    name: "Sepolia",
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: funding.l1Rpc } },
  });
  const l2t = fallback(config.app.rpc.map((u) => http(u, { timeout: 20_000 })));
  const l1t = fallback(funding.l1Rpc.map((u) => http(u, { timeout: 20_000 })));
  const pub2 = createPublicClient({ chain: l2, transport: l2t });
  const pub1 = createPublicClient({ chain: l1, transport: l1t });

  if (cmd === "status") {
    const [b1, b2] = await Promise.all([pub1.getBalance(account), pub2.getBalance(account)]);
    console.log(JSON.stringify({ relayer: account.address, l1Sepolia: formatEther(b1), baseSepolia: formatEther(b2) }));
    return;
  }
  if (cmd === "bridge") {
    if (!arg || !/^\d+(\.\d+)?$/.test(arg)) throw new Error("bridge needs an ETH amount, e.g. 0.03");
    const wallet = createWalletClient({ chain: l1, transport: l1t, account });
    const hash = await wallet.writeContract({
      address: funding.l1StandardBridge,
      abi: bridgeAbi,
      functionName: "depositETHTo",
      args: [account.address, funding.l2GasLimit, "0x"],
      value: parseEther(arg),
    });
    const r = await pub1.waitForTransactionReceipt({ hash });
    console.log(JSON.stringify({ l1Tx: hash, status: r.status, block: Number(r.blockNumber) }));
    return;
  }
  if (cmd === "deploy") {
    const out = join(dir, "sepolia.json");
    if (existsSync(out)) throw new Error(`${out} already exists; refusing to deploy twice`);
    const balance = await pub2.getBalance(account);
    if (balance < parseEther(funding.minDeployBalanceEth))
      throw new Error(`relayer has ${formatEther(balance)} ETH on ${l2.name}; need ${funding.minDeployBalanceEth}`);
    const art = JSON.parse(readFileSync(join(dir, "../contracts/out/SampulPacket.sol/SampulPacket.json"), "utf8")) as {
      abi: Abi;
      bytecode: { object: Hex };
    };
    const data = encodeDeployData({ abi: art.abi, bytecode: art.bytecode.object, args: constructorArgs(config, account.address) });
    const suffix = suffixFor(config.app.builderCode);
    const wallet = createWalletClient({ chain: l2, transport: l2t, account });
    const hash = await wallet.sendTransaction({ data: suffix ? concat([data, suffix]) : data });
    const r = await pub2.waitForTransactionReceipt({ hash });
    if (r.status !== "success" || !r.contractAddress) throw new Error(`deploy tx ${hash} failed`);
    const shares = await pub2.readContract({ address: r.contractAddress, abi: packetAbi, functionName: "shares" });
    const rec = deploymentRecord(config, r.contractAddress, shares, r.blockNumber, hash);
    writeFileSync(`${out}.tmp`, `${JSON.stringify(rec, null, 2)}\n`);
    renameSync(`${out}.tmp`, out);
    console.log(JSON.stringify({ packet: rec.packet, deployTx: hash, deployBlock: rec.deployBlock, builderSuffix: Boolean(suffix) }));
    return;
  }
  if (cmd === "demo") {
    if (!arg || !/^https?:\/\//.test(arg)) throw new Error("demo needs the API base URL, e.g. http://127.0.0.1:18431");
    const deployment = loadDeployment(dir);
    if (!deployment) throw new Error("config/sepolia.json is missing; deploy first");
    const demo = funding.demo;
    const link = privateKeyToAccount(generatePrivateKey());
    const now = BigInt(Math.floor(Date.now() / 1000));
    const ticker = config.stocks.stocks[0]!.ticker;
    const terms = {
      creator: account.address,
      share: deployment.shares[ticker]!,
      amountPerSlot: BigInt(demo.amountPerSlot) * 10n ** BigInt(config.stocks.decimals),
      slots: demo.slots,
      design: config.designs[0]!.index,
      sealedUntil: 0n,
      expiresAt: now + BigInt(demo.expiryDays) * 86_400n,
      claimSigner: link.address,
      messageHash: keccak256(toBytes(demo.message)),
      nonce: now,
      deadline: now + BigInt(config.app.limits.signatureDeadlineMinutes) * 60n,
    };
    const signature = await account.signTypedData({
      domain: domain(config.app.chainId, deployment.packet),
      types: createTypes,
      primaryType: "Create",
      message: terms,
    });
    const wire = Object.fromEntries(Object.entries(terms).map(([k, v]) => [k, typeof v === "bigint" ? v.toString() : v]));
    const res = await fetch(`${arg}/api/relay/create`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ terms: wire, message: demo.message, signature }),
    });
    const body = (await res.json()) as { packetId?: string; txHash?: string; error?: string };
    if (res.status !== 200 || !body.packetId) throw new Error(`relay refused: ${res.status} ${body.error ?? ""}`);
    const store = join(homedir(), ".local/share/sampul");
    mkdirSync(store, { recursive: true, mode: 0o700 });
    const file = join(store, "demo-links.json");
    const links = existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as unknown[]) : [];
    links.push({ packetId: body.packetId, txHash: body.txHash, linkKey: link.address, at: new Date().toISOString() });
    // Only the link address is kept here; the link private key is discarded, so the demo packet can never be opened by us.
    writeFileSync(`${file}.tmp`, `${JSON.stringify(links, null, 2)}\n`, { mode: 0o600 });
    renameSync(`${file}.tmp`, file);
    console.log(JSON.stringify({ packetId: body.packetId, txHash: body.txHash }));
    return;
  }
  throw new Error("usage: sepolia-cli.js status | bridge <eth> | deploy | demo <api-base>");
}

run(process.argv[2], process.argv[3]).catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : String(e));
  process.exit(1);
});
