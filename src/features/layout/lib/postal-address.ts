/**
 * The shop's address is one free-text line in the admin (e.g.
 * "〒559-0017 大阪府大阪市住之江区中加賀屋１丁目2-3 ツインビル1F"), but search engines want it
 * split into schema.org `PostalAddress` fields. This splits a Japanese address into postal
 * code, prefecture, municipality and the rest.
 *
 * It is a best-effort reading, not a full address parser: when a part cannot be recognised it
 * is left out and the remaining text stays in `streetAddress`, so nothing the shop wrote is
 * ever dropped or invented. The country is fixed: the shop only operates in Japan.
 */
const POSTAL_CODE = /〒?\s*(\d{3})[-‐－ー]?(\d{4})/;
const PREFECTURE = /^(北海道|東京都|(?:京都|大阪)府|.{2,3}県)/;
/** County (郡) if any, then the city / ward / town / village, then a ward (区) of a designated city. */
// The ward part is capped at four characters (the longest ward names, e.g. 保土ケ谷区) and may
// not contain digits, so it cannot run on into the street part and stop at a later "区".
const MUNICIPALITY = /^((?:.+?郡)?.+?[市区町村](?:[^\d０-９\s]{1,4}区)?)/;

export function japanesePostalAddress(raw: string) {
  let rest = raw.trim();

  const postal = rest.match(POSTAL_CODE);
  if (postal) rest = rest.replace(postal[0], "").trim();

  const region = rest.match(PREFECTURE)?.[1];
  if (region) rest = rest.slice(region.length).trim();

  // Without a prefecture the start of the string is unknown text, so do not guess a city from it.
  const locality = region ? rest.match(MUNICIPALITY)?.[1] : undefined;
  if (locality) rest = rest.slice(locality.length).trim();

  return {
    "@type": "PostalAddress",
    ...(postal ? { postalCode: `${postal[1]}-${postal[2]}` } : {}),
    addressCountry: "JP",
    ...(region ? { addressRegion: region } : {}),
    ...(locality ? { addressLocality: locality } : {}),
    ...(rest ? { streetAddress: rest } : {}),
  };
}
