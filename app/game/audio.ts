"use client";

type SoundEffect =
  | "battleStart"
  | "cancel"
  | "cancelAlt"
  | "card"
  | "cursor"
  | "cursorAlt"
  | "decision"
  | "confirm"
  | "hit"
  | "recovery"
  | "select"
  | "signature"
  | "conjure"
  | "spell"
  | "orb"
  | "shield"
  | "draw"
  | "boost";

const soundSources: Record<SoundEffect, string> = {
  battleStart: "/audio/BattleStart1.ogg",
  cancel: "/audio/Cancel1.ogg",
  cancelAlt: "/audio/Cancel2.ogg",
  card: "/audio/Item1.ogg",
  cursor: "/audio/Cursor1.ogg",
  cursorAlt: "/audio/Cursor2.ogg",
  decision: "/audio/Decision1.ogg",
  confirm: "/audio/Decision2.ogg",
  hit: "/audio/Damage3.ogg",
  recovery: "/audio/Recovery.ogg",
  select: "/audio/Select1.ogg",
  signature: "/audio/Skill1.ogg",
  conjure: "/audio/Skill2.ogg",
  spell: "/audio/Skill3.ogg",
  orb: "/audio/Up1.ogg",
  shield: "/audio/Up2.ogg",
  draw: "/audio/Up3.ogg",
  boost: "/audio/Up4.ogg",
};

const soundPools: Record<SoundEffect, HTMLAudioElement[]> = {
  battleStart: [],
  cancel: [],
  cancelAlt: [],
  card: [],
  cursor: [],
  cursorAlt: [],
  decision: [],
  confirm: [],
  hit: [],
  recovery: [],
  select: [],
  signature: [],
  conjure: [],
  spell: [],
  orb: [],
  shield: [],
  draw: [],
  boost: [],
};

type OggMetadata = {
  sampleRate?: number;
  loopStartSample?: number;
  sampleCount?: number;
};

type BattleTrack = {
  buffer: AudioBuffer;
  loopStart: number;
  loopEnd: number;
};

let musicContext: AudioContext | undefined;
let musicSource: AudioBufferSourceNode | undefined;
let musicGain: GainNode | undefined;
let musicStartPromise: Promise<void> | undefined;
let battleTrack: BattleTrack | undefined;
let battleMusicRequested = false;

function reportPlaybackError(source: string, error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError") {
    console.warn(`Audio playback was blocked for ${source}.`);
    return;
  }
  console.error(`Unable to play audio ${source}.`, error);
}

function readUint32(data: DataView, offset: number): number | undefined {
  if (offset < 0 || offset + 4 > data.byteLength) return undefined;
  return data.getUint32(offset, true);
}

function isVorbisPacket(packet: Uint8Array, packetType: number): boolean {
  return (
    packet.length >= 7 &&
    packet[0] === packetType &&
    packet[1] === 0x76 &&
    packet[2] === 0x6f &&
    packet[3] === 0x72 &&
    packet[4] === 0x62 &&
    packet[5] === 0x69 &&
    packet[6] === 0x73
  );
}

function parseVorbisComments(packet: Uint8Array, metadata: OggMetadata) {
  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
  const vendorLength = readUint32(view, 7);
  if (vendorLength === undefined) return;

  let offset = 11 + vendorLength;
  const commentCount = readUint32(view, offset);
  if (commentCount === undefined) return;
  offset += 4;

  for (let index = 0; index < commentCount; index += 1) {
    const commentLength = readUint32(view, offset);
    if (commentLength === undefined) return;
    offset += 4;
    if (offset + commentLength > packet.length) return;

    const comment = new TextDecoder().decode(
      packet.subarray(offset, offset + commentLength),
    );
    offset += commentLength;
    const separator = comment.indexOf("=");
    if (separator < 0) continue;

    const key = comment.slice(0, separator).toUpperCase();
    const value = Number(comment.slice(separator + 1));
    if (!Number.isSafeInteger(value) || value < 0) continue;
    if (key === "LOOPSTART") metadata.loopStartSample = value;
    if (key === "SAMPLES" || key === "LOOPLENGTH")
      metadata.sampleCount = value;
  }
}

function readOggMetadata(data: ArrayBuffer): OggMetadata {
  const bytes = new Uint8Array(data);
  const metadata: OggMetadata = {};
  let pageOffset = 0;
  let packetParts: Uint8Array[] = [];
  let packetLength = 0;

  while (pageOffset + 27 <= bytes.length) {
    if (
      bytes[pageOffset] !== 0x4f ||
      bytes[pageOffset + 1] !== 0x67 ||
      bytes[pageOffset + 2] !== 0x67 ||
      bytes[pageOffset + 3] !== 0x53
    )
      break;

    const segmentCount = bytes[pageOffset + 26];
    if (segmentCount === undefined || pageOffset + 27 + segmentCount > bytes.length)
      break;
    const segmentTableOffset = pageOffset + 27;
    let payloadOffset = segmentTableOffset + segmentCount;

    for (let segment = 0; segment < segmentCount; segment += 1) {
      const segmentLength = bytes[segmentTableOffset + segment];
      if (segmentLength === undefined || payloadOffset + segmentLength > bytes.length)
        return metadata;
      packetParts.push(bytes.subarray(payloadOffset, payloadOffset + segmentLength));
      packetLength += segmentLength;
      payloadOffset += segmentLength;

      if (segmentLength < 255) {
        const packet = new Uint8Array(packetLength);
        let packetOffset = 0;
        for (const part of packetParts) {
          packet.set(part, packetOffset);
          packetOffset += part.length;
        }
        packetParts = [];
        packetLength = 0;

        if (isVorbisPacket(packet, 1)) {
          const view = new DataView(
            packet.buffer,
            packet.byteOffset,
            packet.byteLength,
          );
          metadata.sampleRate = readUint32(view, 12);
        } else if (isVorbisPacket(packet, 3)) {
          parseVorbisComments(packet, metadata);
          return metadata;
        }
      }
    }

    pageOffset = payloadOffset;
  }

  return metadata;
}

async function loadBattleTrack(context: AudioContext): Promise<BattleTrack> {
  const response = await fetch("/audio/PBM_Battle.ogg");
  if (!response.ok)
    throw new Error(`Battle music request failed with status ${response.status}.`);

  const data = await response.arrayBuffer();
  const metadata = readOggMetadata(data);
  const buffer = await context.decodeAudioData(data.slice(0));
  const sampleRate = metadata.sampleRate ?? buffer.sampleRate;
  const loopStart =
    metadata.loopStartSample === undefined
      ? 0
      : metadata.loopStartSample / sampleRate;
  // The Ogg loop tags are sample offsets; Web Audio expects seconds.
  const metadataLoopEnd =
    metadata.sampleCount === undefined
      ? buffer.duration
      : metadata.sampleCount / sampleRate;
  const loopEnd =
    metadataLoopEnd > loopStart && metadataLoopEnd <= buffer.duration
      ? metadataLoopEnd
      : buffer.duration;

  return {
    buffer,
    loopStart: loopStart < loopEnd ? loopStart : 0,
    loopEnd,
  };
}

async function startLoadedBattleMusic() {
  const context = musicContext;
  if (!context) return;

  await context.resume();
  battleTrack ??= await loadBattleTrack(context);
  if (!battleMusicRequested || musicSource) return;
  await context.resume();

  const source = context.createBufferSource();
  source.buffer = battleTrack.buffer;
  source.loop = true;
  source.loopStart = battleTrack.loopStart;
  source.loopEnd = battleTrack.loopEnd;

  const gain = context.createGain();
  gain.gain.value = 0.22;
  source.connect(gain);
  gain.connect(context.destination);
  source.onended = () => {
    if (musicSource !== source) return;
    musicSource = undefined;
    musicGain = undefined;
    gain.disconnect();
  };
  musicSource = source;
  musicGain = gain;
  source.start();
}

export function playSound(effect: SoundEffect) {
  if (typeof window === "undefined") return;

  const pool = soundPools[effect];
  const audio =
    pool.find((item) => item.paused || item.ended) ??
    new Audio(soundSources[effect]);
  if (!pool.includes(audio)) pool.push(audio);

  audio.volume = 0.55;
  audio.currentTime = 0;
  void audio.play().catch((error: unknown) =>
    reportPlaybackError(soundSources[effect], error),
  );
}

export function startBattleMusic() {
  if (typeof window === "undefined") return;
  battleMusicRequested = true;

  try {
    musicContext ??= new AudioContext();
  } catch (error) {
    reportPlaybackError("/audio/PBM_Battle.ogg", error);
    return;
  }
  if (musicSource || musicStartPromise) return;

  musicStartPromise = startLoadedBattleMusic()
    .catch((error: unknown) =>
      reportPlaybackError("/audio/PBM_Battle.ogg", error),
    )
    .finally(() => {
      musicStartPromise = undefined;
    });
}

export function stopBattleMusic() {
  battleMusicRequested = false;
  if (musicSource) {
    musicSource.onended = null;
    musicSource.stop();
    musicSource.disconnect();
    musicSource = undefined;
    musicGain?.disconnect();
    musicGain = undefined;
  }
  if (musicContext?.state === "running")
    void musicContext
      .suspend()
      .catch((error: unknown) =>
        reportPlaybackError("/audio/PBM_Battle.ogg", error),
      );
}
