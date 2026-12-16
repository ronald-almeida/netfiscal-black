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

function isValidBrazilianPhone(rawValue = '') {
  const phone = normalizePhone(rawValue);
  if (phone.length !== 10 && phone.length !== 11) return false;
  if (/^(\d)\1+$/.test(phone)) return false;

  const ddd = Number(phone.slice(0, 2));
  if (!VALID_DDDS.has(ddd)) return false;

  const subscriber = phone.slice(2);
  if (/^(\d)\1+$/.test(subscriber)) return false;

  if (phone.length === 11) {
    // Celular brasileiro deve começar com 9 e o segundo dígito entre 6 e 9
    return subscriber.startsWith('9') && /[6-9]/.test(subscriber[1]);
  }

  // Telefone fixo (10 dígitos) começa com 2, 3, 4 ou 5
  return /[2-5]/.test(subscriber[0]);
}

function isValidCPF(rawCpf = '') {
  const cpf = digits(rawCpf);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i += 1) {
    sum += Number(cpf[i]) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== Number(cpf[9])) return false;

  sum = 0;
  for (let i = 0; i < 10; i += 1) {
    sum += Number(cpf[i]) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  return remainder === Number(cpf[10]);
}

function isValidCNPJ(rawCnpj = '') {
  const cnpj = digits(rawCnpj);
  if (cnpj.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(cnpj)) return false;

  const weights1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const weights2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(cnpj[i]) * weights1[i];
  let rem = sum % 11;
  const digit1 = rem < 2 ? 0 : 11 - rem;
  if (digit1 !== Number(cnpj[12])) return false;

  sum = 0;
  for (let i = 0; i < 13; i += 1) sum += Number(cnpj[i]) * weights2[i];
  rem = sum % 11;
  const digit2 = rem < 2 ? 0 : 11 - rem;
  return digit2 === Number(cnpj[13]);
}

function isValidTaxId(rawValue = '') {
  const clean = digits(rawValue);
  if (clean.length === 11) return isValidCPF(clean);
  if (clean.length === 14) return isValidCNPJ(clean);
  return false;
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

  if (data.name.length < 3 || !data.name.includes(' ')) {
    message = 'Informe o nome completo do aluno (nome e sobrenome).';
  } else if (!validEmail(data.email)) {
    message = 'Informe um e-mail válido.';
  } else if (!isValidBrazilianPhone(data.phone)) {
    message = 'Informe um número de celular ou telefone válido com DDD.';
  } else if (!isValidTaxId(data.taxId)) {
    message = 'CPF ou CNPJ inválido. Verifique os dígitos informados.';
  }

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

function renderQr(pixCode, qrImageUrl = '') {
  modalQr.innerHTML = '';
  if (qrImageUrl && /^https?:\/\//i.test(qrImageUrl)) {
    const img = document.createElement('img');
    img.src = qrImageUrl;
    img.alt = 'QR Code Pix';
    img.width = 230;
    img.height = 230;
    img.style.display = 'block';
    img.onerror = () => {
      modalQr.innerHTML = '';
      if (typeof QRCode === 'function') {
        new QRCode(modalQr, {
          text: pixCode,
          width: 230,
          height: 230,
          correctLevel: QRCode.CorrectLevel.M
        });
      }
    };
    modalQr.appendChild(img);
    return;
  }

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
    // Produto digital: envia somente os dados do aluno (sem endereço)
    const response = await fetch('/api/create-pix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        student: studentData()
      })
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok || !result.success || !result.data) {
      const details = formatGatewayDetails(result.details);
      throw new Error([result.message || 'Não foi possível gerar o Pix.', details].filter(Boolean).join(' — '));
    }

    const txData = result.data;
    currentPixCode = txData?.pix?.qrCode?.emv || '';
    const currentQrImage = txData?.pix?.qrCode?.image || '';
    currentTxId = txData?.id || '';

    if (!currentPixCode) {
      throw new Error('Código Pix EMV não retornado pelo gateway.');
    }

    pixCodeField.value = currentPixCode;
    renderQr(currentPixCode, currentQrImage);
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
