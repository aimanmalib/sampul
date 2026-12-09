// Gasless relay: checks the user's signature, simulates the call, then sends it from the project relayer with one serial
// nonce queue and the ERC-8021 builder-code suffix. Every event still records the user's own address (KP4).
import {
  BaseError,
  ContractFunctionRevertedError,
  parseEventLogs,
  type Account,
  type Chain,
  type Hex,
  type PublicClient,
  type Transport,
  type WalletClient,
} from "viem";
import { packetAbi } from "./abi.js";
import type { Deployment } from "./deployment.js";
import { createTypes, domain, openTypes } from "./eip712.js";
import { InputError, type ClaimRequest, type CreateRequest } from "./relay-input.js";

export interface RelayResult {
  txHash: Hex;
  packetId: string;
  keepsakeId?: string;
}

/** Contract error name to a stable snake_case code for the web app's language files. */
export function errorCode(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Name of the contract error inside a viem error, or null when the call did not revert. */
export function revertName(e: unknown): string | null {
  if (!(e instanceof BaseError)) return null;
  const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
  return r instanceof ContractFunctionRevertedError ? (r.data?.errorName ?? "reverted") : null;
}

export class Relayer {
  private queue: Promise<unknown> = Promise.resolve();
  private nonce: number | null = null;

  constructor(
    private readonly pub: PublicClient,
    private readonly wallet: WalletClient<Transport, Chain, Account>,
    private readonly deployment: Deployment,
    private readonly dataSuffix: Hex | undefined,
  ) {}

  get address(): Hex {
    return this.wallet.account.address;
  }

  private get domain() {
    return domain(this.wallet.chain.id, this.deployment.packet);
  }

  async create(req: CreateRequest): Promise<RelayResult> {
    const ok = await this.pub.verifyTypedData({
      address: req.terms.creator,
      domain: this.domain,
      types: createTypes,
      primaryType: "Create",
      message: req.terms,
      signature: req.signature,
    });
    if (!ok) throw new InputError("bad_signature", "creator signature does not match the terms");
    const receipt = await this.send("createFor", [req.terms, req.message, req.signature]);
    const [log] = parseEventLogs({ abi: packetAbi, eventName: "PacketCreated", logs: receipt.logs });
    if (!log) throw new Error("PacketCreated missing from receipt");
    return { txHash: receipt.transactionHash, packetId: log.args.packetId.toString() };
  }

  async claim(req: ClaimRequest): Promise<RelayResult> {
    const ok = await this.pub.verifyTypedData({
      address: req.recipient,
      domain: this.domain,
      types: openTypes,
      primaryType: "Open",
      message: { packetId: req.packetId, deadline: req.deadline },
      signature: req.recipientSig,
    });
    if (!ok) throw new InputError("bad_signature", "recipient signature does not match");
    const receipt = await this.send("claimFor", [req.packetId, req.recipient, req.deadline, req.linkSig, req.recipientSig]);
    const [log] = parseEventLogs({ abi: packetAbi, eventName: "PacketOpened", logs: receipt.logs });
    if (!log) throw new Error("PacketOpened missing from receipt");
    return { txHash: receipt.transactionHash, packetId: log.args.packetId.toString(), keepsakeId: log.args.keepsakeId.toString() };
  }

  private send(
    functionName: "createFor" | "claimFor",
    args: readonly unknown[],
  ) {
    const job = this.queue.then(() => this.sendNow(functionName, args));
    this.queue = job.catch(() => undefined);
    return job;
  }

  private async sendNow(functionName: "createFor" | "claimFor", args: readonly unknown[]) {
    const account = this.wallet.account;
    const base = { address: this.deployment.packet, abi: packetAbi, account, dataSuffix: this.dataSuffix } as const;
    try {
      // Simulation turns contract reverts into named errors before any gas is spent.
      const { request } = await this.pub.simulateContract({ ...base, functionName, args } as never);
      this.nonce ??= await this.pub.getTransactionCount({ address: account.address, blockTag: "pending" });
      const hash = await this.wallet.writeContract({ ...(request as object), nonce: this.nonce } as never);
      this.nonce += 1;
      const receipt = await this.pub.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success") throw new Error(`relayed transaction ${hash} reverted`);
      return receipt;
    } catch (e) {
      this.nonce = null; // re-read from the chain after any failure
      const name = revertName(e);
      if (name) throw new InputError(errorCode(name), `contract refused: ${name}`);
      throw e;
    }
  }
}
