const FOLD: Record<string, string> = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g' };

/** «Ürək» və «urek» eyni sözdür. */
export const fold = (s: string) => s.trim().toLocaleLowerCase('az').replace(/[əıöüşçğ]/g, (c) => FOLD[c]);
