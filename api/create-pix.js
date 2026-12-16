export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const { name, email, document } = req.body;

    // Sanitização exigida pela Nexum Pay (sem acentos, números ou símbolos no nome)
    const cleanName = String(name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z\s]/g, '')
      .trim();

    // Apenas números no CPF
    const cleanDocument = String(document || '').replace(/\D/g, '');
    const externalReference = `netfiscal-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const response = await fetch('https://api.botnexumpay.com/api/public/pix/create', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Origin': process.env.NEXUM_ORIGIN || 'https://botnexumpay.com',
        'X-API-Chat-Id': process.env.NEXUM_CHAT_ID,
        'X-API-Credential': process.env.NEXUM_API_CREDENTIAL,
        'Idempotency-Key': externalReference,
      },
      body: JSON.stringify({
        amount: 397.00,
        generatedName: cleanName,
        generatedEmail: String(email || '').trim(),
        generatedDocument: cleanDocument,
        externalReference,
      }),
    });

    const data = await response.json();

    if (!response.ok || !data.ok) {
      return res.status(response.status || 400).json({
        ok: false,
        error: data.message || data.error || 'Erro ao gerar cobrança Pix',
        details: data,
      });
    }

    return res.status(200).json({
      ok: true,
      tx_id: data.tx_id,
      amount: data.amount,
      qr_code_text: data.qr_code_text,
      qr_code_base64: data.qr_code_base64,
      expires_in_seconds: data.expires_in_seconds,
      status: data.status,
    });
  } catch (error) {
    return res.status(500).json({ ok: false, error: 'Erro interno ao processar Pix' });
  }
}
