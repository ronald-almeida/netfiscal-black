const form = document.getElementById('checkoutForm');
const steps = [...document.querySelectorAll('.step')];
const dots = [...document.querySelectorAll('.progress-dot')];

const goAddressBtn = document.getElementById('goAddressBtn');
const goPaymentBtn = document.getElementById('goPaymentBtn');
const generatePixBtn = document.getElementById('generatePixBtn');

const step1Message = document.getElementById('step1Message');
const step2Message = document.getElementById('step2Message');
const formMessage = document.getElementById('formMessage');

const modal = document.getElementById('pixModal');
const modalQr = document.getElementById('modalQr');
const pixCodeField = document.getElementById('pixCode');
const copyPixBtn = document.getElementById('copyPixBtn');

const pixTimerBox = document.getElementById('pixTimerBox');
const pixCountdown = document.getElementById('pixCountdown');
const pixActiveArea = document.getElementById('pixActiveArea');
const pixExpiredArea = document.getElementById('pixExpiredArea');
const regeneratePixBtn = document.getElementById('regeneratePixBtn');
const confirmPaymentBtn = document.getElementById('confirmPaymentBtn');
const confirmStatusMsg = document.getElementById('confirmStatusMsg');

const PIX_EXPIRE_SECONDS = 300; // 5 minutos
let currentStep = 1;
let currentPixCode = '';
let currentTxId = '';
let countdownTimer = null;
let pixExpired = false;
let registrationInvalidated = false;

function digits(value = '') {
  return String(value).replace(/\D/g, '');
}

function validEmail(value = '') {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value).trim());
}

function normalizePhone(value = '') {
  let phone = digits(value);
  if ((phone.length === 12 || phone.length === 13) && phone.startsWith('55')) {
    phone = phone.slice(2);
  }
  return phone;
}

function setStep(step) {
  currentStep = step;
  steps.forEach((el) => el.classList.toggle('active', Number(el.dataset.step) === step));
  dots.forEach((dot, index) => dot.classList.toggle('active', index < step));
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function studentData() {
  return {
    name: document.getElementById('name').value.trim(),
    email: document.getElementById('email').value.trim().toLowerCase(),
    phone: normalizePhone(document.getElementById('phone').value),
    taxId: digits(document.getElementById('taxId').value)
  };
}

function addressData() {
  return {
    zipCode: digits(document.getElementById('zipCode').value),
    street: document.getElementById('street').value.trim(),
    number: document.getElementById('number').value.trim(),
    city: document.getElementById('city').value.trim(),
    district: document.getElementById('district').value.trim(),
    complement: document.getElementById('complement').value.trim(),
    state: document.getElementById('state').value
  };
}

function validateStudent(showMessage = true) {
  const data = studentData();
  let message = '';

  if (data.name.length < 3 || !data.name.includes(' ')) message = 'Informe o nome completo do aluno.';
  else if (!validEmail(data.email)) message = 'Informe um e-mail válido.';
  else if (data.phone.length !== 10 && data.phone.length !== 11) message = 'Informe um telefone válido com DDD.';
  else if (data.taxId.length !== 11 && data.taxId.length !== 14) message = 'Informe um CPF/CNPJ válido.';

  if (showMessage) step1Message.textContent = message;
  goAddressBtn.classList.toggle('ready', !message);
  return !message;
}

function validateAddress(showMessage = true) {
  const data = addressData();
  let message = '';

  if (data.zipCode.length !== 8) message = 'Informe um CEP válido.';
  else if (!data.street) message = 'Informe o endereço.';
  else if (!data.number) message = 'Informe o número.';
  else if (!data.city) message = 'Informe a cidade.';
  else if (!data.district) message = 'Informe o bairro.';
  else if (!data.state) message = 'Selecione o estado.';

  if (showMessage) step2Message.textContent = message;
  goPaymentBtn.classList.toggle('ready', !message);
  return !message;
}

function formatGatewayDetails(details) {
  if (!details) return '';
  if (Array.isArray(details)) {
    return details.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') return item.message || item.field || JSON.stringify(item);
      return String(item);
    }).filter(Boolean).join(' | ');
  }
  if (typeof details === 'object') {
    return Object.entries(details)
      .map(([key, value]) => `${key}: ${typeof value === 'string' ? value : JSON.stringify(value)}`)
      .join(' | ');
  }
  return String(details);
}

function renderQr(pixCode) {
  modalQr.innerHTML = '';
  if (typeof QRCode !== 'function') {
    throw new Error('Não foi possível carregar o gerador de QR Code.');
  }

  new QRCode(modalQr, {
    text: pixCode,
    width: 230,
    height: 230,
    correctLevel: QRCode.CorrectLevel.M
  });
}

function stopCountdown() {
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

function formatTime(totalSeconds) {
  const mins = String(Math.floor(totalSeconds / 60)).padStart(2, '0');
  const secs = String(totalSeconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function expirePixModal() {
  stopCountdown();
  pixExpired = true;
  currentPixCode = '';
  currentTxId = '';
  modalQr.innerHTML = '';
  pixCodeField.value = '';
  pixTimerBox.classList.add('hidden');
  pixActiveArea.classList.add('hidden');
  pixExpiredArea.classList.remove('hidden');
}

function startCountdown(seconds = PIX_EXPIRE_SECONDS) {
  stopCountdown();
  pixExpired = false;
  let remaining = seconds;

  pixTimerBox.classList.remove('hidden', 'urgent');
  pixActiveArea.classList.remove('hidden');
  pixExpiredArea.classList.add('hidden');
  confirmStatusMsg.textContent = '';
  pixCountdown.textContent = formatTime(remaining);

  countdownTimer = setInterval(() => {
    remaining -= 1;
    if (remaining <= 60) {
      pixTimerBox.classList.add('urgent');
    }
    if (remaining <= 0) {
      expirePixModal();
      return;
    }
    pixCountdown.textContent = formatTime(remaining);
  }, 1000);
}

function openModal() {
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

async function copyText(text, button) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const helper = document.createElement('textarea');
    helper.value = text;
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    document.execCommand('copy');
    helper.remove();
  }

  const old = button.textContent;
  button.textContent = 'Código Pix copiado!';
  setTimeout(() => { button.textContent = old; }, 1800);
}

async function requestNewPix(triggerButton, loadingLabel = 'Gerando Pix...') {
  if (registrationInvalidated) {
    throw new Error('Sua inscrição foi invalidada por tentativa de confirmação sem pagamento.');
  }

  const oldText = triggerButton.textContent;
  triggerButton.disabled = true;
  triggerButton.textContent = loadingLabel;

  try {
    const response = await fetch('/api/create-pix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student: studentData(),
        address: addressData()
      })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || (!result.ok && !result.success)) {
      const details = formatGatewayDetails(result.details);
      throw new Error([result.error || result.message || 'Não foi possível gerar o Pix.', details].filter(Boolean).join(' — '));
    }

    currentPixCode = result.qr_code_text || result.pixCode;
    currentTxId = result.tx_id || '';
    pixCodeField.value = currentPixCode;
    renderQr(currentPixCode);
    startCountdown(PIX_EXPIRE_SECONDS);
    openModal();
  } finally {
    triggerButton.disabled = false;
    triggerButton.textContent = oldText;
  }
}

goAddressBtn.addEventListener('click', () => {
  if (validateStudent(true)) setStep(2);
});

goPaymentBtn.addEventListener('click', () => {
  if (validateAddress(true)) setStep(3);
});

document.querySelectorAll('[data-back]').forEach((button) => {
  button.addEventListener('click', () => setStep(Number(button.dataset.back)));
});

['name', 'email', 'phone', 'taxId'].forEach((id) => {
  document.getElementById(id).addEventListener('input', () => validateStudent(false));
});

['zipCode', 'street', 'number', 'city', 'district', 'complement'].forEach((id) => {
  document.getElementById(id).addEventListener('input', () => validateAddress(false));
});
document.getElementById('state').addEventListener('change', () => validateAddress(false));

document.getElementById('phone').addEventListener('input', (event) => {
  event.target.value = digits(event.target.value).slice(0, 11);
});

document.getElementById('taxId').addEventListener('input', (event) => {
  event.target.value = digits(event.target.value).slice(0, 14);
});

document.getElementById('zipCode').addEventListener('input', (event) => {
  const value = digits(event.target.value).slice(0, 8);
  event.target.value = value.length > 5 ? `${value.slice(0, 5)}-${value.slice(5)}` : value;
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (generatePixBtn.disabled) return;

  if (registrationInvalidated) {
    formMessage.textContent = 'Sua inscrição foi invalidada por confirmar sem realizar o pagamento.';
    return;
  }

  if (currentPixCode && !pixExpired) {
    openModal();
    return;
  }

  formMessage.textContent = '';

  if (!validateStudent(false)) {
    setStep(1);
    validateStudent(true);
    return;
  }
  if (!validateAddress(false)) {
    setStep(2);
    validateAddress(true);
    return;
  }

  try {
    await requestNewPix(generatePixBtn, 'Gerando Pix...');
  } catch (error) {
    console.error(error);
    formMessage.textContent = error.message || 'Erro ao gerar o Pix. Tente novamente.';
  }
});

regeneratePixBtn.addEventListener('click', async () => {
  if (regeneratePixBtn.disabled) return;
  try {
    await requestNewPix(regeneratePixBtn, 'Gerando novo QR Code...');
  } catch (error) {
    console.error(error);
    alert(error.message || 'Erro ao gerar novo QR Code Pix.');
  }
});

confirmPaymentBtn.addEventListener('click', async () => {
  if (confirmPaymentBtn.disabled || registrationInvalidated) return;

  const oldText = confirmPaymentBtn.textContent;
  confirmPaymentBtn.disabled = true;
  confirmPaymentBtn.textContent = 'Verificando pagamento...';
  confirmStatusMsg.textContent = '';

  try {
    if (!currentTxId) {
      throw new Error('Transação não identificada.');
    }

    const res = await fetch(`/api/check-pix?tx_id=${encodeURIComponent(currentTxId)}`);
    const data = await res.json().catch(() => ({}));

    if (data.paid) {
      stopCountdown();
      confirmStatusMsg.style.color = '#15803d';
      confirmStatusMsg.textContent = 'Pagamento confirmado com sucesso! Sua inscrição foi validada.';
      confirmPaymentBtn.textContent = 'Pagamento confirmado ✓';
      return;
    }

    // Não foi pago: invalida a inscrição imediatamente conforme o aviso
    stopCountdown();
    registrationInvalidated = true;
    currentPixCode = '';
    currentTxId = '';
    modalQr.innerHTML = '';
    pixCodeField.value = '';
    pixTimerBox.classList.add('hidden');
    pixActiveArea.classList.add('hidden');
    pixExpiredArea.classList.remove('hidden');
    pixExpiredArea.innerHTML = `
      <p class="expired-title">Inscrição invalidada!</p>
      <p class="expired-text">Você clicou em confirmar pagamento sem que o Pix tivesse sido pago. Conforme avisado, sua inscrição foi invalidada imediatamente.</p>
    `;
    generatePixBtn.disabled = true;
    generatePixBtn.textContent = 'Inscrição invalidada';
    formMessage.textContent = 'Sua inscrição foi invalidada por confirmar pagamento sem concluir o Pix.';
  } catch (err) {
    confirmStatusMsg.textContent = 'Não foi possível verificar agora. Aguarde alguns segundos e tente novamente.';
    confirmPaymentBtn.disabled = false;
    confirmPaymentBtn.textContent = oldText;
  }
});

copyPixBtn.addEventListener('click', () => copyText(currentPixCode, copyPixBtn));
document.querySelectorAll('[data-close-modal]').forEach((el) => el.addEventListener('click', closeModal));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
});

validateStudent(false);
validateAddress(false);
api/check-pix.js: 


api/check-pix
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
