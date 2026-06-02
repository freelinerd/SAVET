const normalizePhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith('1')) return `+${digits}`;
  if (raw.startsWith('+')) return `+${digits}`;
  return digits.length >= 10 ? `+${digits}` : null;
};

const REGISTRATION_ASSISTANCE_MESSAGE =
  'Para crear su acceso, llame al (809) 682-8266 o visite la Hermandad. Un representante validara sus datos y le entregara un PIN temporal.';

const smsProvider = () =>
  String(process.env.SMS_PROVIDER || 'disabled').trim().toLowerCase();

const isSmsVerificationEnabled = () =>
  !['', 'disabled', 'off', 'none'].includes(smsProvider());

const maskPhone = (raw) => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length < 4) return 'telefono registrado';
  return `***-***-${digits.slice(-4)}`;
};

const sendTwilioSms = async ({ to, body }) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const from = process.env.TWILIO_FROM;

  if (!sid || !token || !from) {
    throw new Error('Twilio no esta configurado');
  }

  if (typeof fetch !== 'function') {
    throw new Error('Esta version de Node no incluye fetch para enviar SMS');
  }

  const payload = new URLSearchParams({ To: to, From: from, Body: body });
  const auth = Buffer.from(`${sid}:${token}`).toString('base64');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: payload,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Twilio rechazo el SMS: ${text}`);
  }

  return { provider: 'twilio', sent: true };
};

const sendVerificationSms = async ({ to, code, nombre }) => {
  const provider = smsProvider();
  if (!isSmsVerificationEnabled()) {
    throw new Error(REGISTRATION_ASSISTANCE_MESSAGE);
  }

  const phone = normalizePhone(to);
  if (!phone) {
    throw new Error('El miembro no tiene un telefono valido registrado');
  }

  const body = `Hermandad SAVET: su codigo de verificacion es ${code}. Expira en 10 minutos.`;
  if (provider === 'twilio') {
    return sendTwilioSms({ to: phone, body });
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('SMS_PROVIDER debe configurarse con un proveedor real en produccion');
  }

  console.log(`[sms:${provider}] Codigo SAVET para ${nombre || phone} (${maskPhone(phone)}): ${code}`);
  return { provider, sent: false };
};

module.exports = {
  REGISTRATION_ASSISTANCE_MESSAGE,
  isSmsVerificationEnabled,
  normalizePhone,
  maskPhone,
  sendVerificationSms,
};
