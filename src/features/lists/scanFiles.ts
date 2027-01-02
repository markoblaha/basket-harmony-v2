/** Fotky bločku vybraté v ponuke Pridať (Nahrať bloček) → obrazovka Bloček ich hneď ukáže na kontrolu. */
let picked: File[] = [];
export const giveScanFiles = (files: File[]) => void (picked = files);
export const scanFiles = () => picked;
export const clearScanFiles = () => void (picked = []);
