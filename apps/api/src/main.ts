// Server entry point. Environment: PORT (default 8080), SAMPUL_CONFIG_DIR, SAMPUL_WEB_DIST, SAMPUL_I18N_DIR, SAMPUL_TRUST_PROXY=1
// behind the host proxy, SAMPUL_RPC_URL (overrides config rpc[0], used for local anvil), and SAMPUL_RELAYER_KEY_FILE: path to the
// relayer key JSON outside the repository and image ({"address","private_key"}). The key is read here only and never logged.
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPublicClient, createWalletClient, defineChain, fallback, http, type Hex, type PublicClient } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { suffixFor } from "./builder.js";
import { ChainIndex } from "./chain-index.js";
import { configDir, loadConfig, type Config, type Localised } from "./config.js";
import { loadDeployment, type Deployment } from "./deployment.js";
import { Packets } from "./packets.js";
import { Relayer } from "./relay.js";
import { createApp, type Chain } from "./server.js";

const here = dirname(fileURLToPath(import.meta.url));

export function readRelayerKey(file: string, expected: string | null): Hex {
  const raw = JSON.parse(readFileSync(file, "utf8")) as { private_key?: unknown };
  const key = typeof raw.private_key === "string" ? raw.private_key : "";
  if (!/^0x[0-9a-fA-F]{64}$/.test(key)) throw new Error("relayer key file has no valid private_key");
  const account = privateKeyToAccount(key as Hex);
  if (expected && account.address.toLowerCase() !== expected.toLowerCase())
    throw new Error(`relayer key is for ${account.address}, config/app.json relayer is ${expected}`);
  return key as Hex;
}

function testnetNote(dir: string): Localised {
  const read = (lang: string) =>
    (JSON.parse(readFileSync(join(dir, `${lang}.json`), "utf8")) as { disclaimer: { short: string } }).disclaimer.short;
  return { ms: read("ms"), en: read("en") };
}

export function buildChain(config: Config, deployment: Deployment, env: NodeJS.ProcessEnv): Chain {
  const chain = defineChain({
    id: config.app.chainId,
    name: config.app.chainName,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: config.app.rpc } },
  });
  const urls = env.SAMPUL_RPC_URL ? [env.SAMPUL_RPC_URL] : config.app.rpc;
  const transport = fallback(urls.map((u) => http(u, { timeout: 15_000, retryCount: 2 })));
  const pub = createPublicClient({ chain, transport }) as PublicClient;
  const index = new ChainIndex(pub, deployment, config.app.chain.getLogsChunkBlocks);
  const packets = new Packets(pub, config, deployment, index);
  let relayer: Relayer | null = null;
  if (env.SAMPUL_RELAYER_KEY_FILE) {
    const account = privateKeyToAccount(readRelayerKey(env.SAMPUL_RELAYER_KEY_FILE, config.app.relayer));
    const wallet = createWalletClient({ chain, transport, account });
    relayer = new Relayer(pub, wallet, deployment, suffixFor(config.app.builderCode));
  }
  return { pub, deployment, index, packets, relayer };
}

export function start(env: NodeJS.ProcessEnv = process.env) {
  const dir = configDir(env);
  const config = loadConfig(dir);
  const deployment = loadDeployment(dir);
  const chain = deployment ? buildChain(config, deployment, env) : null;
  const server = createApp({
    config,
    chain,
    webDist: resolve(env.SAMPUL_WEB_DIST ?? join(here, "../../web/dist")),
    trustProxy: env.SAMPUL_TRUST_PROXY === "1",
    testnetNote: testnetNote(resolve(env.SAMPUL_I18N_DIR ?? join(here, "../../web/src/i18n"))),
  });
  const port = Number(env.PORT ?? 8080);
  server.listen(port, () => {
    console.log(`[sampul] listening on ${port}; chain ${deployment ? deployment.packet : "not deployed"}; relay ${chain?.relayer ? "on" : "off"}`);
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) start();
