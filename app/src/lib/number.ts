/** A whole number typed into a field: NaN when it is not one, so the rules reject it. */
export const toNumber = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : Number.NaN);
