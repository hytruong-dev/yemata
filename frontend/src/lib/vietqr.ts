export function roundUpToNearestThousand(amountVnd: number) {
  if (amountVnd <= 0) return 0;
  return Math.ceil(amountVnd / 1000) * 1000;
}

export function equalPerPersonVnd(totalAmountVnd: number, participantCount: number) {
  const count = Math.max(1, participantCount);
  return roundUpToNearestThousand(totalAmountVnd / count);
}

export function buildVietQrUrl(params: {
  bankId: string;
  accountNumber: string;
  accountName: string;
  amountVnd: number;
  description?: string;
}) {
  const bank = encodeURIComponent(params.bankId.trim().toUpperCase());
  const acc = encodeURIComponent(params.accountNumber.trim());
  const query = new URLSearchParams({
    amount: String(Math.max(0, Math.round(params.amountVnd))),
    addInfo: (params.description ?? "Chia bill Yemata").slice(0, 50),
    accountName: params.accountName.trim().toUpperCase(),
  });
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?${query.toString()}`;
}
