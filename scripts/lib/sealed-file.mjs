/**
 * 加密檔「內容沒變就留舊檔」（2027-01-01）
 *
 * 為什麼：每次加密都用新的亂數（salt／iv），內容一字未改密文也全不同，
 * 於是每輪同步都把全班報告與存摺整批重存，repo 歷史兩週多 570MB。
 * 做法：先用同一把鑰匙解開舊檔，明文逐字相同就沿用舊檔；不同、解不開、格式不對一律重新加密。
 * 加密格式與強度不變；同一組 salt／iv 只會對應同一份明文，沒有重複使用亂數的問題。
 */
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { webcrypto as crypto } from "node:crypto";

const unb64 = s => new Uint8Array(Buffer.from(String(s), "base64"));

/** 解開 encryptReport 的輸出，回傳明文字串；任何失敗都回 null（＝照舊重新加密） */
export async function openSealed(text, code, seat) {
  try {
    const p = JSON.parse(text);
    if (p?.v !== 1) return null;
    const base = await crypto.subtle.importKey(
      "raw", new TextEncoder().encode(`${seat}:${code}`), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: unb64(p.salt), iterations: 150000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(p.iv) }, key, unb64(p.data)));
  } catch { return null; }
}

/** 清空資料夾之前先把舊檔讀進記憶體：{ "3.json": "…" }；資料夾不存在回空物件 */
export async function readOld(dir) {
  const old = {};
  for (const f of await readdir(dir).catch(() => [])) {
    if (/^\d+\.json$/.test(f)) old[f] = await readFile(path.join(dir, f), "utf8").catch(() => "");
  }
  return old;
}

/**
 * 回傳要寫入的檔案內容。encrypt＝呼叫端的 encryptReport。
 * tally：{ kept, sealed, keys } 累計；keys 只記「哪個頂層欄位變了」的次數，不含任何值（Actions 記錄是公開的）。
 */
export async function sealIfChanged(oldText, plainObj, code, seat, encrypt, tally) {
  const before = oldText ? await openSealed(oldText, code, seat) : null;
  if (before !== null && before === JSON.stringify(plainObj)) { tally.kept++; return oldText; }
  tally.sealed++;
  if (before !== null) {
    const was = JSON.parse(before);
    for (const k of new Set([...Object.keys(was), ...Object.keys(plainObj)])) {
      if (JSON.stringify(was[k]) !== JSON.stringify(plainObj[k])) tally.keys[k] = (tally.keys[k] || 0) + 1;
    }
  }
  return JSON.stringify(await encrypt(plainObj, code, seat)) + "\n";
}

export const newTally = () => ({ kept: 0, sealed: 0, keys: {} });
export const tallyText = t => `沿用 ${t.kept}、重寫 ${t.sealed}` +
  (Object.keys(t.keys).length ? `；變動欄位 ${Object.entries(t.keys).map(([k, n]) => `${k}×${n}`).join("、")}` : "");
