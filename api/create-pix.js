const DEFAULT_MERCHANT_CNPJ = '61547640000100';

const VALID_DDDS = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19,
  21, 22, 24, 27, 28,
  31, 32, 33, 34, 35, 37, 38,
  41, 42, 43, 44, 45, 46, 47, 48, 49,
  51, 53, 54, 55,
  61, 62, 63, 64, 65, 66, 67, 68, 69,
  71, 73, 74, 75, 77, 79,
  81, 82, 83, 84, 85, 86, 87, 88, 89,
  91, 92, 93, 94, 95, 96, 97, 98, 99
]);

function isValidCPF(cpf) {
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i += 1) sum += Number(cpf[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  if (rem !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) sum += Number(cpf[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  return rem === Number(cpf[10]);
}

function isValidCNPJ(cnpj) {
  if (cnpj.length !== 14 || /^(\d)\1{13}$/.test(cnpj)) return false;
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(cnpj[i]) * w1[i];
  let rem = sum % 11;
  if ((rem < 2 ? 0 : 11 - rem) !== Number(cnpj[12])) return false;

  sum = 0;
  for (let i = 0; i < 13; i += 1) sum += Number(cnpj[i]) * w2[i];
  rem = sum % 11;
  return (rem < 2 ? 0 : 11 - rem) === Number(cnpj[13]);
}

function isValidBrazilianPhone(phone) {
  if (phone.length !== 10 && phone.length !== 11) return false;
  if (/^(\d)\1+$/.test(phone)) return false;
  const ddd = Number(phone.slice(0, 2));
  if (!VALID_DDDS.has(ddd)) return false;
  const sub = phone.slice(2);
  if (/^(\d)\1+$/.test(sub)) return false;
  return phone.length === 11
    ? sub.startsWith('9') && /[6-9]/.test(sub[1])
    : /[2-5]/.test(sub[0]);
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: true, message: 'Method not allowed' });
  }

  try {
    const body = req.body || {};
    const student = body.student || body;

    const cleanName = String(student.name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const cleanEmail = String(student.email || '').trim().toLowerCase();
    let cleanPhone = String(student.phone || '').replace(/\D/g, '');
    if ((cleanPhone.length === 12 || cleanPhone.length === 13) && cleanPhone.startsWith('55')) {
      cleanPhone = cleanPhone.slice(2);
    }
    const clientTaxId = String(student.taxId || student.document || '').replace(/\D/g, '');

    if (cleanName.length < 3 || !cleanName.includes(' ')) {
      return res.status(400).json({ success: false, error: true, message: 'Nome completo inválido.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, error: true, message: 'E-mail inválido.' });
    }
    if (!isValidBrazilianPhone(cleanPhone)) {
      return res.status(400).json({ success: false, error: true, message: 'Telefone inválido. Informe DDD + número válido.' });
    }
    if (clientTaxId && !(clientTaxId.length === 11 ? isValidCPF(clientTaxId) : isValidCNPJ(clientTaxId))) {
      return res.status(400).json({ success: false, error: true, message: 'CPF/CNPJ inválido.' });
    }

    const orderId = `ORD-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const payload = {
      amount: 397.00,
      customerName: cleanName,
      customerEmail: cleanEmail,
      customerPhone: `55${cleanPhone}`,
      customerDocument: DEFAULT_MERCHANT_CNPJ,
      customerDocumentType: 'cnpj',
      description: 'BLACK NETFISCAL',
      metadata: {
        order_id: orderId,
        student_document: clientTaxId || DEFAULT_MERCHANT_CNPJ
      }
    };

    const response = await fetch('https://api.anubispay.net/v1/payments/transactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-API-Key': process.env.ANUBIS_PRIVATE_KEY,
        'Idempotency-Key': orderId
      },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));
    const tx = result.data || {};
    const emv = tx?.pix?.qrCode?.emv || '';

    if (!response.ok || result.error || !result.success || !emv) {
      return res.status(response.status || 400).json({
        success: false,
        error: true,
        message: result.message || 'Erro ao gerar cobrança Pix na AnubisPay',
        details: result
      });
    }

    return res.status(200).json({
      success: true,
      data: tx
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error: true,
      message: 'Erro interno ao processar Pix na AnubisPay'
    });
  }
}
