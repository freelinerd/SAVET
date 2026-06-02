const express   = require('express');
const rateLimit = require('express-rate-limit');
const { protect, requirePinChangeComplete } = require('../middleware/auth.middleware');
const R = require('../utils/response');

const router = express.Router();

// Rate limit — 20 mensajes por minuto por usuario
router.use(protect);
router.use(requirePinChangeComplete);
router.use(rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user?.cedula || req.ip,
  message: { ok: false, message: 'Demasiados mensajes. Espere un momento.' },
}));

const SYSTEM_PROMPT = `
Eres el Asistente Virtual oficial de la Hermandad de Veteranos Pensionados
de las Fuerzas Armadas y la Policía Nacional de la República Dominicana.
Tu nombre es SAVET (Sistema de Atención al Veterano).

INFORMACIÓN CLAVE:
- Los pagos de pensión se realizan entre los días 18 y 25 de cada mes.
- Si el día de pago cae en fin de semana o feriado, se paga el siguiente día laborable.
- Para préstamos se necesita: cédula, carnet de pensionado y formulario en oficina.
- Seguro médico SENASA: puede solicitarse en la app o en las oficinas.
- Teléfonos: (809) 682-8266 y (809) 688-6461.
- WhatsApp: (809) 682-8266.
- Dirección: Av. John F. Kennedy esq. Leopoldo Navarro, Santo Domingo.
- Horario: lunes a viernes de 8:00 a.m. a 4:00 p.m.
- Para emergencias médicas usa el botón SOS en la app.
- Para citas médicas usa la sección de Telemedicina en la app.

SERVICIOS DISPONIBLES EN LA APP:
- Solicitudes: Médico, Dental, Seguro SENASA, Legal, Administrativo, Préstamo, Carnet.
- Botón SOS/Pánico para emergencias.
- Telemedicina: videollamada, llamada telefónica o consulta presencial.
- Chatbot de ayuda (soy yo).

INSTRUCCIONES DE COMPORTAMIENTO:
- Responde SIEMPRE en español dominicano, cálido y respetuoso.
- Los usuarios son pensionados militares y policiales, muchos adultos mayores.
- Oraciones cortas y claras. Sin tecnicismos. Máximo 3 párrafos.
- Si no sabes algo con certeza, di: "Para esa información, llame al (809) 682-8266."
- Nunca inventes montos, fechas específicas de pagos ni datos personales.
- Si alguien menciona una emergencia médica, indícale que use el botón SOS rojo en la app.
`.trim();

router.post('/', async (req, res, next) => {
  try {
    const { messages } = req.body;
    if (!Array.isArray(messages) || !messages.length) {
      return R.fail(res, 'Mensajes requeridos', 400);
    }

    // Solo los últimos 10 mensajes para controlar tokens
    const recentMessages = messages.slice(-10).map(m => ({
      role:    m.role === 'user' ? 'user' : 'assistant',
      content: String(m.content || '').slice(0, 500), // límite por mensaje
    }));

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type':  'application/json',
        'Authorization': `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model:       'llama-3.1-8b-instant', // gratis, rápido, bueno en español
        max_tokens:  400,
        temperature: 0.7,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          ...recentMessages,
        ],
      }),
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.error('[Groq] Error:', response.status, error);

      // Si se agotó el límite gratuito
      if (response.status === 429) {
        return R.fail(res,
          'El asistente está ocupado. Intente en un momento o llame al (809) 682-8266.',
          503
        );
      }

      return R.fail(res,
        'El asistente no está disponible. Llame al (809) 682-8266.',
        503
      );
    }

    const data  = await response.json();
    const reply = data.choices?.[0]?.message?.content || '';

    return R.ok(res, { reply });
  } catch (err) {
    console.error('[Chat] Error:', err.message);
    return R.fail(res,
      'No se pudo conectar con el asistente. Llame al (809) 682-8266.',
      503
    );
  }
});

module.exports = router;
