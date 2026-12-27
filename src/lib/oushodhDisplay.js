export function formatOushodhMedicine(med) {
  if (!med || typeof med !== 'object') {
    return null;
  }

  const unitAmount = med.prices?.unit?.amount;
  const stripAmount = med.prices?.strip?.amount;
  const firstPack = Array.isArray(med.prices?.packs) ? med.prices.packs[0] : null;
  const firstSize = Array.isArray(med.prices?.sizes) ? med.prices.sizes[0] : null;

  let displayPriceLabel = 'Not available';
  if (unitAmount !== null && unitAmount !== undefined) {
    displayPriceLabel = `৳${unitAmount}`;
  } else if (firstPack?.amount !== null && firstPack?.amount !== undefined) {
    displayPriceLabel = `৳${firstPack.amount}${firstPack.label ? ` (${firstPack.label})` : ''}`;
  } else if (firstSize?.amount !== null && firstSize?.amount !== undefined) {
    displayPriceLabel = `৳${firstSize.amount}${firstSize.size ? ` (${firstSize.size})` : ''}`;
  } else if (stripAmount !== null && stripAmount !== undefined) {
    displayPriceLabel = `৳${stripAmount} (Strip)`;
  }

  return {
    uuid: med.uuid || null,
    product_name: med.product_name ?? 'Not available',
    generic_name: med.generic_name ?? 'Not available',
    manufacturer_id: med.manufacturer?.id ?? null,
    manufacturer_name: med.manufacturer?.name ?? 'Not available',
    product_image: med.product_image || null,
    unit_price_label: displayPriceLabel,
    strip_price_label:
      stripAmount !== null && stripAmount !== undefined ? `৳${stripAmount}` : 'Not available',
  };
}
