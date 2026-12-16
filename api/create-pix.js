export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, success: false, message: 'Method not allowed' });
  }

  try {
    const body = req.body || {};
    const student = body.student || body;

    const cleanName = String(student.name || '').trim();
    const cleanEmail = String(student.email || '').trim().toLowerCase();
    const cleanPhone = String(student.phone || '').replace(/\D/g, '');
    const cleanDocument = String(student.taxId || student.document || '').replace(/\D/g, '');
    const documentType = cleanDocument.length === 14 ? 'cnpj' : 'cpf';
    const externalReference = `netfiscal-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    const response = await fetch('https://api.anubispay.net/v1/payments/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-API-Key': process.env.ANUBIS_PRIVATE_KEY,
        'Idempotency-Key': externalReference
      },
      body: JSON.stringify({
        amount: 397.00,
        customerName: cleanName,
        customerEmail: cleanEmail,
        customerPhone: cleanPhone,
        customerDocument: cleanDocument,
        customerDocumentType: documentType,
        description: 'BLACK NETFISCAL - MBA Reforma Tributaria e Gestao Tributaria',
        metadata: {
          order_id: externalReference,
          product: 'BLACK NETFISCAL'
        }
      })
    });

    const result = await response.json().catch(() => ({}));
    const tx = result.data || result;
    const emv = tx?.pix?.qrCode?.emv || tx?.emv || '';

    if (!response.ok || result.error || !result.success || !emv) {
      return res.status(response.status || 400).json({
        ok: false,
        success: false,
        message: result.message || 'Erro ao gerar cobrança Pix na AnubisPay',
        details: result
      });
    }

    return res.status(200).json({
      ok: true,
      success: true,
      tx_id: tx.id,
      referenceCode: tx.referenceCode,
      amount: tx.amount,
      pixCode: emv,
      qr_code_text: emv,
      qr_code_image: tx?.pix?.qrCode?.image || null,
      status: tx.status
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      success: false,
      message: 'Erro interno ao processar Pix na AnubisPay'
    });
  }
}
