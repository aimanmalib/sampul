// ERC-8021 attribution suffix appended to the calldata of every relayed transaction (schema 0): the codes joined by ",",
// one length byte, schema id 0x00, then the 16-byte ERC-8021 marker. Contracts ignore trailing calldata.
import { concat, toHex, type Hex } from "viem";

const MARKER: Hex = "0x80218021802180218021802180218021";

export function builderSuffix(codes: string[]): Hex {
  const body = codes.join(",");
  if (body.length === 0) throw new Error("no builder code");
  if (body.length > 255) throw new Error("builder codes too long");
  return concat([toHex(body), toHex(body.length, { size: 1 }), "0x00", MARKER]);
}

/** Suffix for config/app.json builderCode, or undefined when the code is null (no attribution, nothing appended). */
export function suffixFor(builderCode: string | null): Hex | undefined {
  return builderCode === null ? undefined : builderSuffix([builderCode]);
}
