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
      `https://api.botnexumpay.com/api/public/pix/status/${encodeURIComponent(tx_id)}`,
      {
        method: 'GET',
        headers: {
          'Origin': process.env.NEXUM_ORIGIN || 'https://botnexumpay.com',
          'X-API-Chat-Id': process.env.NEXUM_CHAT_ID,
          'X-API-Credential': process.env.NEXUM_API_CREDENTIAL,
        },
      }
    );

    const data = await response.json().catch(() => ({}));
    const paidStatuses = ['PAID', 'APPROVED', 'COMPLETED', 'SUCCESS', 'CONFIRMED', 'COMPLETO'];
    const isPaid = paidStatuses.includes(String(data.status || '').toUpperCase());

    return res.status(response.status).json({
      ok: data.ok ?? response.ok,
      tx_id: data.tx_id || tx_id,
      status: data.status,
      paid: isPaid,
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Erro ao consultar status do Pix' });
  }
}
