/**
 * A minimal MPEG-TS muxer for H.264 (Annex B) + AAC (ADTS), enough to produce HLS segments
 * like WB's. Frames have no reordering (Baseline profile), so DTS equals PTS.
 */

export type ElementaryFrame = {
  data: Uint8Array;
  /** 90 kHz clock. */
  pts: number;
  key?: boolean;
};

const PACKET_SIZE = 188;
const PAT_PID = 0x0000;
const PMT_PID = 0x1000;
const VIDEO_PID = 0x0100;
const AUDIO_PID = 0x0101;

/** CRC-32/MPEG-2, used by PSI tables. */
function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc = (crc ^ (byte << 24)) >>> 0;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x80000000 ? ((crc << 1) ^ 0x04c11db7) >>> 0 : (crc << 1) >>> 0;
    }
  }
  return crc;
}

const withCrc = (section: number[]) => {
  const crc = crc32(Uint8Array.from(section));
  return Uint8Array.from([
    ...section,
    crc >>> 24,
    (crc >>> 16) & 0xff,
    (crc >>> 8) & 0xff,
    crc & 0xff,
  ]);
};

const PAT = withCrc([
  0x00,
  0xb0,
  0x0d,
  0x00,
  0x01,
  0xc1,
  0x00,
  0x00,
  0x00,
  0x01,
  0xe0 | (PMT_PID >> 8),
  PMT_PID & 0xff,
]);

const PMT = withCrc([
  0x02,
  0xb0,
  0x17,
  0x00,
  0x01,
  0xc1,
  0x00,
  0x00,
  0xe0 | (VIDEO_PID >> 8),
  VIDEO_PID & 0xff,
  0xf0,
  0x00,
  0x1b,
  0xe0 | (VIDEO_PID >> 8),
  VIDEO_PID & 0xff,
  0xf0,
  0x00,
  0x0f,
  0xe0 | (AUDIO_PID >> 8),
  AUDIO_PID & 0xff,
  0xf0,
  0x00,
]);

function writeTimestamp(target: Uint8Array, offset: number, prefix: number, ts: number) {
  const high = Math.floor(ts / 2 ** 30) & 0x07;
  const middle = Math.floor(ts / 2 ** 15) & 0x7fff;
  const low = ts & 0x7fff;
  target[offset] = (prefix << 4) | (high << 1) | 1;
  target[offset + 1] = middle >> 7;
  target[offset + 2] = ((middle & 0x7f) << 1) | 1;
  target[offset + 3] = low >> 7;
  target[offset + 4] = ((low & 0x7f) << 1) | 1;
}

/**
 * H.264 in MPEG-TS needs an access unit delimiter before every frame (H.222.0); demuxers such
 * as mux.js split the stream into frames by it. WebCodecs doesn't emit one.
 */
const ACCESS_UNIT_DELIMITER = Uint8Array.from([0x00, 0x00, 0x00, 0x01, 0x09, 0xf0]);

const firstNalType = (data: Uint8Array) => {
  const start = data[2] === 1 ? 3 : 4;
  return (data[start] ?? 0) & 0x1f;
};

function withAccessUnitDelimiter(data: Uint8Array) {
  if (firstNalType(data) === 9) return data;
  const result = new Uint8Array(ACCESS_UNIT_DELIMITER.length + data.length);
  result.set(ACCESS_UNIT_DELIMITER);
  result.set(data, ACCESS_UNIT_DELIMITER.length);
  return result;
}

function pesPacket(streamId: number, payload: Uint8Array, pts: number, isVideo: boolean) {
  const header = new Uint8Array(14);
  header.set([0x00, 0x00, 0x01, streamId], 0);
  // Video PES may be unbounded (length 0); audio frames are small enough to state it.
  const length = isVideo ? 0 : 8 + payload.length;
  header[4] = (length >> 8) & 0xff;
  header[5] = length & 0xff;
  header[6] = 0x80;
  header[7] = 0x80; // PTS only
  header[8] = 5;
  writeTimestamp(header, 9, 0b0010, pts);

  const pes = new Uint8Array(header.length + payload.length);
  pes.set(header);
  pes.set(payload, header.length);
  return pes;
}

export class TsMuxer {
  private readonly counters = new Map<number, number>();

  private counter(pid: number) {
    const value = this.counters.get(pid) ?? 0;
    this.counters.set(pid, (value + 1) & 0x0f);
    return value;
  }

  private psiPacket(pid: number, section: Uint8Array) {
    const packet = new Uint8Array(PACKET_SIZE).fill(0xff);
    packet.set([0x47, 0x40 | (pid >> 8), pid & 0xff, 0x10 | this.counter(pid), 0x00]);
    packet.set(section, 5);
    return packet;
  }

  private pesPackets(pid: number, pes: Uint8Array, pcr: number | null, randomAccess: boolean) {
    const packets: Uint8Array[] = [];
    let offset = 0;
    for (let first = true; offset < pes.length; first = false) {
      const withPcr = first && pcr !== null;
      const withFlags = first && (withPcr || randomAccess);
      let adaptationSize = withPcr ? 8 : withFlags ? 2 : 0;
      const payloadSize = Math.min(PACKET_SIZE - 4 - adaptationSize, pes.length - offset);
      // The last packet is padded with adaptation-field stuffing.
      adaptationSize = PACKET_SIZE - 4 - payloadSize;

      const packet = new Uint8Array(PACKET_SIZE);
      packet[0] = 0x47;
      packet[1] = (first ? 0x40 : 0) | (pid >> 8);
      packet[2] = pid & 0xff;
      packet[3] = (adaptationSize > 0 ? 0x30 : 0x10) | this.counter(pid);

      if (adaptationSize > 0) {
        packet[4] = adaptationSize - 1;
        if (adaptationSize > 1) {
          packet[5] = (first && randomAccess ? 0x40 : 0) | (withPcr ? 0x10 : 0);
          let cursor = 6;
          if (withPcr) {
            packet[6] = Math.floor(pcr / 2 ** 25) & 0xff;
            packet[7] = Math.floor(pcr / 2 ** 17) & 0xff;
            packet[8] = Math.floor(pcr / 2 ** 9) & 0xff;
            packet[9] = Math.floor(pcr / 2) & 0xff;
            packet[10] = ((pcr & 1) << 7) | 0x7e;
            packet[11] = 0;
            cursor = 12;
          }
          packet.fill(0xff, cursor, 4 + adaptationSize);
        }
      }

      packet.set(pes.subarray(offset, offset + payloadSize), 4 + adaptationSize);
      offset += payloadSize;
      packets.push(packet);
    }
    return packets;
  }

  /** One self-contained segment: PAT, PMT, then video and audio frames in decode order. */
  segment(video: ElementaryFrame[], audio: ElementaryFrame[]) {
    const packets: Uint8Array[] = [this.psiPacket(PAT_PID, PAT), this.psiPacket(PMT_PID, PMT)];
    const frames = [
      ...video.map((frame) => ({ ...frame, isVideo: true })),
      ...audio.map((frame) => ({ ...frame, isVideo: false })),
    ].sort((a, b) => a.pts - b.pts || Number(b.isVideo) - Number(a.isVideo));

    for (const frame of frames) {
      const data = frame.isVideo ? withAccessUnitDelimiter(frame.data) : frame.data;
      const pes = pesPacket(frame.isVideo ? 0xe0 : 0xc0, data, frame.pts, frame.isVideo);
      packets.push(
        ...this.pesPackets(
          frame.isVideo ? VIDEO_PID : AUDIO_PID,
          pes,
          frame.isVideo ? Math.max(0, frame.pts - 9000) : null,
          frame.key === true,
        ),
      );
    }

    const output = new Uint8Array(packets.length * PACKET_SIZE);
    packets.forEach((packet, index) => output.set(packet, index * PACKET_SIZE));
    return output;
  }
}
