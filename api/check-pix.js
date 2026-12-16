export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  const { tx_id } = req.query;
  if (!tx_id) {
    return res.status(400).json({ ok: false, error: 'tx_id obrigatório' });
  }

  try {
    const response = await fetch(
      `https://api.anubispay.net/v1/payments/transactions/${encodeURIComponent(tx_id)}`,
      {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'X-API-Key': process.env.ANUBIS_PRIVATE_KEY
        }
      }
    );

    const result = await response.json().catch(() => ({}));
    const tx = result.data || result;
    const status = String(tx.status || '').toUpperCase();
    const paidStatuses = ['PAID', 'APPROVED', 'COMPLETED', 'SUCCESS', 'CONFIRMED', 'SETTLED'];
    const isPaid = paidStatuses.includes(status);

    return res.status(response.status).json({
      ok: result.success ?? response.ok,
      tx_id: tx.id || tx_id,
      status: tx.status,
      paid: isPaid
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Erro ao consultar status do Pix na AnubisPay' });
  }
}
