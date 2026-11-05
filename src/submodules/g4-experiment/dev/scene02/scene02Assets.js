// DEMO 展示素材统一引用 assets-web 的 WebP 压缩副本（scripts/g4-scene02-demo/optimize-assets.mjs 生成）；
// 源 PNG 保持在各场景 assets/ 下作为审计基线，不参与打包。
import campusGate from '../assets-web/backgrounds/campus-gate.webp';
import captainAvatar from '../assets-web/avatars/captain-avatar.webp';
import xiaomingAvatar from '../assets-web/avatars/xiaoming-avatar.webp';
import xiaoliAvatar from '../assets-web/avatars/xiaoli-avatar.webp';
import captainNeutral from '../assets-web/characters/captain-neutral.webp';
import captainResponding from '../assets-web/characters/captain-responding.webp';
import xiaomingNeutral from '../assets-web/characters/xiaoming-neutral.webp';
import xiaomingSpeaking from '../assets-web/characters/xiaoming-speaking.webp';
import xiaoliNeutral from '../assets-web/characters/xiaoli-neutral.webp';
import xiaoliSpeaking from '../assets-web/characters/xiaoli-speaking.webp';
import xiaomingCover from '../assets-web/cover/xiaoming-cover.webp';
import captainCover from '../assets-web/cover/captain-cover.webp';
import xiaoliCover from '../assets-web/cover/xiaoli-cover.webp';

export const BACKGROUND = campusGate;
export const AVATARS = {
  captain: captainAvatar,
  xiaoming: xiaomingAvatar,
  xiaoli: xiaoliAvatar,
};
export const CHARACTER_POSES = {
  captain: { neutral: captainNeutral, active: captainResponding },
  xiaoming: { neutral: xiaomingNeutral, active: xiaomingSpeaking },
  xiaoli: { neutral: xiaoliNeutral, active: xiaoliSpeaking },
};
// 封面动作为独立素材，等比缩放使用，不与场景2姿势混用。
export const COVER_CHARACTERS = {
  xiaoming: xiaomingCover,
  captain: captainCover,
  xiaoli: xiaoliCover,
};
