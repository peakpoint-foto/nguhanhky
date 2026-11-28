import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const root = process.cwd();
const fixturesDir = path.join(root, "fixtures");
const matrixPath = path.join(root, "docs/w01/01-rules-module-test-matrix.md");
const approvalsPath = path.join(fixturesDir, "APPROVALS.md");

const errors = [];
const knownRules = new Set(
  [...fs.readFileSync(matrixPath, "utf8").matchAll(/(?<![A-Z-])R-[A-Z]+-\d+/g)].map((m) => m[0]),
);
const approvals = fs.readFileSync(approvalsPath, "utf8");
const files = fs.readdirSync(fixturesDir).filter((f) => f.endsWith(".json")).sort();
const statusCounts = {};
let caseCount = 0;

const readNumber = (buffer, offset, type) => {
  const sizeMap = { u8: 1, i8: 1, u16: 2, i16: 2, u32: 4, i32: 4, f64: 8 };
  const size = sizeMap[type];
  if (!size) throw new Error(`unknown type ${type}`);
  if (type === "f64") return buffer.readDoubleLE(offset);
  if (type === "u8") return buffer.readUInt8(offset);
  if (type === "i8") return buffer.readInt8(offset);
  if (type === "u16") return buffer.readUInt16LE(offset);
  if (type === "i16") return buffer.readInt16LE(offset);
  if (type === "u32") return buffer.readUInt32LE(offset);
  return buffer.readInt32LE(offset);
};

for (const file of files) {
  const fullPath = path.join(fixturesDir, file);
  const buffer = fs.readFileSync(fullPath);
  let fixture;
  try {
    fixture = JSON.parse(buffer.toString("utf8"));
  } catch (error) {
    errors.push(`${file}: JSON parse failed: ${error.message}`);
    continue;
  }

  for (const key of ["fixtureSet", "version", "status", "configVersion", "ruleIds"]) {
    if (!(key in fixture)) errors.push(`${file}: missing ${key}`);
  }
  if (fixture.configVersion !== "content-0.1.0") {
    errors.push(`${file}: unexpected configVersion ${fixture.configVersion}`);
  }

  const hash = crypto.createHash("sha256").update(buffer).digest("hex");
  if (!approvals.includes(hash)) errors.push(`${file}: hash not present in APPROVALS.md`);

  const ids = [];
  const walk = (value) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (value && typeof value === "object") {
      if (typeof value.id === "string") ids.push(value.id);
      if (typeof value.status === "string") {
        statusCounts[value.status] = (statusCounts[value.status] ?? 0) + 1;
      }
      if (Array.isArray(value.ruleIds)) {
        for (const ruleId of value.ruleIds) {
          if (!knownRules.has(ruleId)) errors.push(`${file}: unknown rule ${ruleId}`);
        }
      }
      Object.values(value).forEach(walk);
    }
  };
  walk(fixture);
  caseCount += ids.length;
  const duplicates = [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
  if (duplicates.length) errors.push(`${file}: duplicate ids ${duplicates.join(", ")}`);
}

const wirePath = path.join(fixturesDir, "wire.v0.2.json");
if (fs.existsSync(wirePath)) {
  const wire = JSON.parse(fs.readFileSync(wirePath, "utf8"));
  const byName = Object.fromEntries(wire.packets.map((packet) => [packet.name, packet]));
  const staticPackets = wire.packets.filter((packet) => typeof packet.sizeBytes === "number");

  for (const packet of staticPackets) {
    const sum = packet.fields
      .filter((field) => typeof field.size === "number")
      .reduce((total, field) => total + field.size, 0);
    if (sum !== packet.sizeBytes) {
      errors.push(`${packet.name}: field sum ${sum} != declared ${packet.sizeBytes}`);
    }
  }

  for (const byteFixture of wire.byteFixtures) {
    const packet = byName[byteFixture.packet];
    const bytes = byteFixture.bytes.trim().split(/\s+/).filter(Boolean).map((value) => parseInt(value, 16));
    if (bytes.length !== byteFixture.size) {
      errors.push(`${byteFixture.id}: size ${bytes.length} != ${byteFixture.size}`);
      continue;
    }
    if (bytes[0] !== parseInt(packet.opcode, 16)) {
      errors.push(`${byteFixture.id}: opcode mismatch`);
      continue;
    }
    if (packet.name === "S2C_SNAPSHOT_DELTA") {
      const header = {
        serverTick: readNumber(Buffer.from(bytes), 1, "u32"),
        ackSeq: readNumber(Buffer.from(bytes), 5, "u32"),
        lastResolvedMoveSeq: readNumber(Buffer.from(bytes), 9, "u32"),
        entityCount: readNumber(Buffer.from(bytes), 13, "u16"),
      };
      for (const [key, value] of Object.entries(header)) {
        if (byteFixture.inputs[key] !== value) errors.push(`${byteFixture.id}: header ${key} mismatch`);
      }
      const entity = byteFixture.inputs.entity;
      if (entity) {
        const buffer = Buffer.from(bytes);
        let offset = 15;
        const entityId = readNumber(buffer, offset, "u16");
        offset += 2;
        const mask = readNumber(buffer, offset, "u16");
        offset += 2;
        if (entityId !== entity.entityId || mask !== entity.mask) {
          errors.push(`${byteFixture.id}: entity header mismatch`);
        }
        const bitSizes = new Map(wire.entityRecord.bits.map((bit) => [bit.bit, bit]));
        for (const bit of [...wire.entityRecord.bits].sort((a, b) => a.bit - b.bit)) {
          if ((mask & (1 << bit.bit)) === 0) continue;
          if (bit.field === "position") {
            const x = readNumber(buffer, offset, "u16");
            offset += 2;
            const y = readNumber(buffer, offset, "u16");
            offset += 2;
            if (x !== entity.x || y !== entity.y) errors.push(`${byteFixture.id}: position mismatch`);
          } else if (bit.field === "phaseStartTick") {
            const value = readNumber(buffer, offset, "u32");
            offset += 4;
            if (value !== entity.phaseStartTick) errors.push(`${byteFixture.id}: phaseStartTick mismatch`);
          } else if (bit.field === "phaseDurationTicks") {
            const value = readNumber(buffer, offset, "u16");
            offset += 2;
            if (value !== entity.phaseDurationTicks) errors.push(`${byteFixture.id}: phaseDurationTicks mismatch`);
          } else {
            offset += bit.size;
          }
          if (!bitSizes.has(bit.bit)) errors.push(`${byteFixture.id}: unknown bit ${bit.bit}`);
        }
        if (offset !== bytes.length) errors.push(`${byteFixture.id}: entity payload ends at ${offset}, packet ${bytes.length}`);
      }
      continue;
    }
    for (const field of packet.fields) {
      if (field.name === "opcode" || !(field.name in byteFixture.inputs)) continue;
      const value = readNumber(Buffer.from(bytes), field.offset, field.type);
      if (value !== byteFixture.inputs[field.name]) {
        errors.push(`${byteFixture.id}: field ${field.name} expected ${byteFixture.inputs[field.name]} got ${value}`);
      }
    }
  }
}

console.log(`fixtures: ${files.length}`);
console.log(`ids: ${caseCount}`);
console.log(`rules: ${knownRules.size}`);
console.log(`status: ${JSON.stringify(statusCounts)}`);

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

console.log("fixture verification PASS");
