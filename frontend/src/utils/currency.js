const currency = new Intl.NumberFormat("en-PK", {
  style: "currency",
  currency: "PKR",
  currencyDisplay: "code",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export const formatPKR = (amount) => currency.format(Number(amount) || 0);
export const formatPrice = (amount, listingType) =>
  formatPKR(amount) + (listingType === "Rent" ? " / mo" : "");
