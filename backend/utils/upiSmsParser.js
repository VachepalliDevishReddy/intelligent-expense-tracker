const rejectedMessageReason = (message, sender) => {
  if (/-P$/i.test(sender)) return "Promotional sender ID is not accepted";
  if (/\botp\b|one[\s-]+time[\s-]+password|do not share/i.test(message)) {
    return "OTP or credential message is not a transaction";
  }
  if (/\bfailed\b|\bdeclined\b|\bunsuccessful\b|\binsufficient\b/i.test(message)) {
    return "Payment was not settled";
  }
  if (/collect request|has requested/i.test(message)) {
    return "UPI collect requests are not settled transactions";
  }
  if (/pre[\s-]?approved|\bloan\b|\boffer\b|due date/i.test(message)) {
    return "Promotional or loan message is not a transaction";
  }
  return "";
};

const extractMerchant = (message, type) => {
  const vpa = message.match(/\b([a-z0-9][a-z0-9._-]*@[a-z0-9][a-z0-9.-]*)\b/i);
  if (vpa) return { merchant: vpa[1], identified: true };

  const direction = type === "income" ? "from" : "(?:to|at|towards)";
  const candidate = message.match(
    new RegExp(
      `\\b${direction}\\s+([^,;\\n.]+?)(?=\\s+(?:via|using|on|ref(?:erence)?|utr|rrn|txn|transaction|dated|a/c|account)\\b|[,;.]|$)`,
      "i"
    )
  );
  const merchant = candidate?.[1]?.trim();
  if (merchant && !/^(?:your|my|the)?\s*(?:account|a\/c|bank account)$/i.test(merchant)) {
    return { merchant, identified: true };
  }
  return { merchant: "UPI transaction", identified: false };
};

const parseUpiSms = (message, sender = "") => {
  if (typeof message !== "string" || !message.trim()) {
    return { valid: false, reason: "Message body is required" };
  }

  const rawMessage = message.trim();
  const normalizedSender = typeof sender === "string" ? sender.trim() : "";
  const rejectionReason = rejectedMessageReason(rawMessage, normalizedSender);
  if (rejectionReason) return { valid: false, reason: rejectionReason };

  const amountMatch = rawMessage.match(/(?:₹|\bINR\b|\bRs\.?)\s*([0-9][0-9,]*(?:\.\d{1,2})?)(?![\d.])/i);
  const amountText = amountMatch?.[1] || "";
  const wholeAmount = amountText.split(".")[0];
  const validGrouping = !wholeAmount.includes(",")
    || /^\d{1,3}(?:,\d{2})*,\d{3}$/.test(wholeAmount)
    || /^\d{1,3}(?:,\d{3})+$/.test(wholeAmount);
  const amount = amountMatch ? Number(amountText.replace(/,/g, "")) : NaN;
  if (!validGrouping || !Number.isFinite(amount) || amount <= 0) {
    return { valid: false, reason: "A positive INR transaction amount was not found" };
  }

  const isIncome = /\b(?:credited|credit|received|deposited|refund(?:ed)?)\b/i.test(rawMessage);
  const isExpense = /\b(?:debited|debit|paid|sent|purchase|withdrawn|transferred|spent)\b/i.test(rawMessage);
  if (isIncome === isExpense) {
    return { valid: false, reason: "Could not determine a settled debit or credit" };
  }
  const type = isIncome ? "income" : "expense";

  const utrMatch = rawMessage.match(
    /\b(?:UTR|RRN|UPI\s*(?:ref(?:erence)?|txn(?:\s*(?:id|no))?))\s*(?:(?:no|number)\.?\s*)?[:#-]?\s*(\d{12})\b/i
  );
  if (!utrMatch) {
    return { valid: false, reason: "A 12-digit UTR or UPI reference was not found" };
  }

  const { merchant, identified } = extractMerchant(rawMessage, type);
  return {
    valid: true,
    amount,
    type,
    merchant,
    utr: utrMatch[1],
    needsReview: !identified,
  };
};

module.exports = parseUpiSms;
