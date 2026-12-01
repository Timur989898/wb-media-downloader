// Minimal typings for the part of mux.js the app uses; the package ships none.
declare module 'mux.js/es/mp4/transmuxer.js' {
  export type TransmuxedSegment = {
    /** ftyp + moov, the same for the whole stream. */
    initSegment: Uint8Array<ArrayBuffer>;
    /** moof + mdat fragments. */
    data: Uint8Array<ArrayBuffer>;
  };

  export class Transmuxer {
    constructor(options?: { remux?: boolean; keepOriginalTimestamps?: boolean });
    on(event: 'data', listener: (segment: TransmuxedSegment) => void): void;
    push(bytes: Uint8Array): void;
    flush(): void;
  }
}
