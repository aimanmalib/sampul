// In-memory index of SampulPacket events, filled from chain logs since the deploy block in chunks of at most
// config chain.getLogsChunkBlocks blocks (public RPC limit). The chain is the only source of truth (KP3: no database).
import { parseEventLogs, type Address, type Hex, type PublicClient } from "viem";
import { packetAbi } from "./abi.js";
import type { Deployment } from "./deployment.js";

export interface CreatedEvent {
  packetId: bigint;
  creator: Address;
  share: Address;
  slots: number;
  amountPerSlot: bigint;
  design: number;
  sealedUntil: bigint;
  message: string;
  block: bigint;
  tx: Hex;
}

export interface OpenedEvent {
  packetId: bigint;
  recipient: Address;
  keepsakeId: bigint;
  amount: bigint;
  block: bigint;
  tx: Hex;
}

export interface ReclaimedEvent {
  packetId: bigint;
  creator: Address;
  amount: bigint;
  tx: Hex;
}

export interface IndexData {
  created: CreatedEvent[];
  opened: OpenedEvent[];
  reclaimed: ReclaimedEvent[];
}

export class ChainIndex implements IndexData {
  readonly created: CreatedEvent[] = [];
  readonly opened: OpenedEvent[] = [];
  readonly reclaimed: ReclaimedEvent[] = [];
  private nextBlock: bigint;
  private lastSync = 0;
  private running: Promise<void> | null = null;

  constructor(
    private readonly pub: PublicClient,
    private readonly deployment: Deployment,
    private readonly chunk: number,
    private readonly now: () => number = Date.now,
  ) {
    this.nextBlock = deployment.deployBlock;
  }

  /** Last block included in the index (deployBlock - 1 before the first sync). */
  get syncedTo(): bigint {
    return this.nextBlock - 1n;
  }

  /** Brings the index up to the latest block, at most once per `maxAgeSeconds`; concurrent callers share one run. */
  sync(maxAgeSeconds: number): Promise<void> {
    if (this.running) return this.running;
    if (this.lastSync && this.now() - this.lastSync < maxAgeSeconds * 1000) return Promise.resolve();
    this.running = this.pull().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  private async pull(): Promise<void> {
    // viem caches the block number for a few seconds by default; the index must see the newest block.
    const latest = await this.pub.getBlockNumber({ cacheTime: 0 });
    while (this.nextBlock <= latest) {
      const to = this.nextBlock + BigInt(this.chunk) - 1n > latest ? latest : this.nextBlock + BigInt(this.chunk) - 1n;
      const logs = await this.pub.getLogs({ address: this.deployment.packet, fromBlock: this.nextBlock, toBlock: to });
      this.add(logs);
      this.nextBlock = to + 1n;
    }
    this.lastSync = this.now();
  }

  private add(raw: Parameters<typeof parseEventLogs>[0]["logs"]): void {
    for (const log of parseEventLogs({ abi: packetAbi, logs: raw })) {
      const block = log.blockNumber ?? 0n;
      const tx = log.transactionHash ?? "0x";
      if (log.eventName === "PacketCreated") {
        const t = log.args.terms;
        this.created.push({
          packetId: log.args.packetId,
          creator: log.args.creator,
          share: log.args.share,
          slots: t.slots,
          amountPerSlot: t.amountPerSlot,
          design: t.design,
          sealedUntil: t.sealedUntil,
          message: log.args.message,
          block,
          tx,
        });
      } else if (log.eventName === "PacketOpened") {
        const a = log.args;
        this.opened.push({ packetId: a.packetId, recipient: a.recipient, keepsakeId: a.keepsakeId, amount: a.amount, block, tx });
      } else if (log.eventName === "PacketReclaimed") {
        const a = log.args;
        this.reclaimed.push({ packetId: a.packetId, creator: a.creator, amount: a.amount, tx });
      }
    }
  }
}
