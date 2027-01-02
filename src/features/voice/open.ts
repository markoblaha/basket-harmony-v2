/**
 * Otvorí hlasový režim z ľubovoľného miesta (tlačidlo Pridať, mikrofón v poli zoznamu). Vykreslí ho VoiceHost.
 * listId = zoznam, do ktorého položky pôjdu (bez neho nový zoznam); resume = pokračovať v rozdiktovanom, mikrofón ticho;
 * from = miesto na obrazovke, z ktorého režim vyrastie.
 */
export const VOICE_EVENT = "bh:voice";
export type VoiceOpen = { listId?: string; resume?: boolean; from?: { x: number; y: number } };
export function openVoice(o: VoiceOpen = {}) {
  window.dispatchEvent(new CustomEvent(VOICE_EVENT, { detail: o }));
}
