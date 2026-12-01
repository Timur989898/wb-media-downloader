import type { PhotoSize, VideoQuality } from './config';

export type HostRange = {
  from: number;
  to: number;
  host: string;
};

// Products are sharded into "volumes" and "parts" by their article (nm). Photos and videos use
// different sharding, hence the different formulas (from WB's own media helpers).
const photoVolume = (nm: number) => Math.floor(nm / 1e5);
const photoPart = (nm: number) => Math.floor(nm / 1e3);
const videoVolume = (nm: number) => nm % 144;
const videoPart = (nm: number) => Math.floor(nm / 1e4);

const findHost = (ranges: readonly HostRange[], volume: number) =>
  ranges.find(({ from, to }) => volume >= from && volume <= to)?.host ?? null;

/** Storage host for a product's photos and card info, or null if the route map doesn't cover it. */
export const findPhotoHost = (ranges: readonly HostRange[], nm: number) =>
  findHost(ranges, photoVolume(nm));

/** Storage host for a product's video, or null if the route map doesn't cover it. */
export const findVideoHost = (ranges: readonly HostRange[], nm: number) =>
  findHost(ranges, videoVolume(nm));

const photoBase = (host: string, nm: number) =>
  `https://${host}/vol${photoVolume(nm)}/part${photoPart(nm)}/${nm}`;

export const cardInfoUrl = (host: string, nm: number) => `${photoBase(host, nm)}/info/ru/card.json`;

type PhotoUrlParams = {
  host: string;
  nm: number;
  size: PhotoSize;
  /** 1-based, as on WB. */
  index: number;
  /**
   * Cache-buster: WB keeps the URL when a seller replaces a photo, so without it browsers and
   * caches would keep showing the old one for up to a day (CDN max-age).
   */
  version: string;
};

export const photoUrl = ({ host, nm, size, index, version }: PhotoUrlParams) =>
  `${photoBase(host, nm)}/images/${size}/${index}.webp?v=${encodeURIComponent(version)}`;

export const videoPlaylistUrl = (host: string, nm: number, quality: VideoQuality) =>
  `https://${host}/vol${videoVolume(nm)}/part${videoPart(nm)}/${nm}/hls/${quality}/index.m3u8`;
