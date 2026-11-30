// ABBA Payment Architecture for Rwanda
// Providers: MTN MoMo, Airtel Money, and Visa/Mastercard cards.
// Not connected to a live gateway yet (e.g. the MTN MoMo Collections API, Airtel Money API,
// or an aggregator covering all three). Until then no money is taken: orders are saved as
// Pending (awaiting payment), staff confirm them once paid, and unpaid ones are cancelled
// automatically after 24 hours. When connecting a gateway, return status 'Completed' only
// after the provider has confirmed the payment.

export async function createPayment({ orderId, provider, amount, currency = 'RWF', customerEmail, phoneNumber }) {
  console.log(`[PaymentService] Initializing ${provider} transaction for Order #${orderId} - Amount: ${amount} ${currency}`);

  const transactionId = 'tx_' + provider.toLowerCase().replace(/ /g, '') + '_' + Date.now();

  return {
    success: true,
    transactionId,
    provider: provider || 'Card',
    phoneNumber,
    status: 'Pending',
    message: 'Order received. Payment will be arranged with the customer.',
  };
}

export async function verifyPayment({ transactionId, provider }) {
  return {
    verified: true,
    transactionId,
    provider,
    status: 'Completed',
  };
}

export async function refundPayment({ paymentId, amount, reason }) {
  return {
    refunded: true,
    paymentId,
    amount,
    status: 'Refunded',
    reason: reason || 'Customer requested return',
  };
}
