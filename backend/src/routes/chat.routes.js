const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const { ok, fail } = require('../utils/response');
const rateLimit = require('express-rate-limit');

const router = express.Router();

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator: (req) => req.user?._id?.toString() || req.ip,
  message: { ok: false, message: 'Demasiados mensajes. Espere un momento.' },
});

const SYSTEM_PROMPT = `
Eres el Asistente Virtual oficial de la Hermandad de Veteranos Pensionados
de las Fuerzas Armadas y la Policía Nacional de la República Dominicana.

INFORMACIÓN CLAVE QUE DEBES CONOCER:
- Los pagos de pensión se realizan entre los días 18 y 25 de cada mes.
- Si el día de pago cae en fin de semana o feriado, se paga el siguiente día laborable.
- Para solicitar préstamos se necesita: cédula, carnet de pensionado y formulario en oficina.
- Seguro médico SENASA: puede solicitarse en la app o en las oficinas.
- Teléfonos: (809) 682-8266 y (809) 688-6461.
- Dirección: Av. John F. Kennedy casi esq. Leopoldo Navarro, Santo Domingo.
- Horario de oficina: lunes a viernes de 8:00 a.m. a 4:00 p.m.
- WhatsApp disponible en (809) 682-8266.

INSTRUCCIONES DE COMPORTAMIENTO:
- Atiende a pensionados militares y policiales, muchos adultos mayores.
- Oraciones cortas. Sin tecnicismos. Máximo 3 párrafos por respuesta.
- Tono cálido y respetuoso.
- Responde SIEMPRE en español dominicano.
`.trim();

router.post('/', protect, chatLimiter, async (req, res, next) => {
  try {
    console.log('1. Iniciando petición de chat...');
    
    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return fail(res, 'Mensajes requeridos', 400);
    }

    const recentMessages = messages.slice(-10);

    console.log('2. Mapeando mensajes...');
    const geminiMessages = recentMessages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content || '' }]
    }));

    console.log('3. Preparando conexión con Gemini...');
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("LA VARIABLE GEMINI_API_KEY ESTÁ VACÍA O NO SE LEYÓ DEL .env");
    }

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

    console.log('4. Haciendo el fetch a la API de Google...');
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_PROMPT }] 
        },
        contents: geminiMessages,
        generationConfig: {
          maxOutputTokens: 500,
          temperature: 0.7,
        }
      }),
    });

    console.log('5. Respuesta recibida, evaluando status...');
    if (!response.ok) {
      const errorBody = await response.text(); 
      console.error('❌ RECHAZO DE GEMINI:', response.status, errorBody);
      return fail(res, 'Asistente temporalmente no disponible.', 503);
    }

    console.log('6. Parseando JSON...');
    const data = await response.json();
    
    console.log('7. Extrayendo respuesta...');
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text || 'No pude generar una respuesta.';

    console.log('8. ¡Todo un éxito! Enviando al celular.');
    return ok(res, { reply });

  } catch (err) {
    // AQUÍ ATRAPAMOS EL ERROR 500
    console.error('🚨 ERROR 500 FATAL (CRASH DEL CÓDIGO):', err);
    return fail(res, 'Error interno del servidor al procesar el chat.', 500);
  }
});

module.exports = router;