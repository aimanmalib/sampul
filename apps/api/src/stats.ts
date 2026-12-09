// Honest usage numbers (Rules §13): distinct wallets that sent or opened packets, packets and openings, all counted from
// chain events with every wallet in config/project-wallets.json left out. The excluded wallets are listed in the answer.
import type { ProjectWallet } from "./config.js";
import type { IndexData } from "./chain-index.js";

export interface Stats {
  senders: number;
  recipients: number;
  wallets: number;
  packets: number;
  openings: number;
  demo: { packets: number; openings: number };
  excludedWallets: { address: string; role: string; label: string }[];
}

export function computeStats(index: IndexData, projectWallets: ProjectWallet[]): Stats {
  const project = new Set(projectWallets.map((w) => w.address.toLowerCase()));
  const demoPackets = new Set<bigint>();
  const senders = new Set<string>();
  const recipients = new Set<string>();
  let packets = 0;
  for (const c of index.created) {
    const who = c.creator.toLowerCase();
    if (project.has(who)) {
      demoPackets.add(c.packetId);
      continue;
    }
    senders.add(who);
    packets += 1;
  }
  let openings = 0;
  let demoOpenings = 0;
  for (const o of index.opened) {
    const who = o.recipient.toLowerCase();
    // An opening counts only when both ends are real users: a demo packet or a project wallet opening is left out.
    if (demoPackets.has(o.packetId) || project.has(who)) {
      demoOpenings += 1;
      continue;
    }
    recipients.add(who);
    openings += 1;
  }
  return {
    senders: senders.size,
    recipients: recipients.size,
    wallets: new Set([...senders, ...recipients]).size,
    packets,
    openings,
    demo: { packets: demoPackets.size, openings: demoOpenings },
    excludedWallets: projectWallets.map((w) => ({ address: w.address, role: w.role, label: w.label })),
  };
}
