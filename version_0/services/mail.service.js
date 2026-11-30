const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

const TITULOS_PROPOSITO = {
  LOGIN_OTP: {
    subject: 'Tu código de verificación - ConstruGuía',
    heading: 'Verificación en 2 pasos',
    intro: 'Usa el siguiente código de 6 dígitos para completar tu inicio de sesión:',
  },
  RECUPERACION_PASSWORD: {
    subject: 'Recuperación de contraseña - ConstruGuía',
    heading: 'Restablecer acceso',
    intro: 'Recibimos una solicitud para cambiar tu contraseña. Usa este código de verificación:',
  },
};

function construirHtmlOtp({ toName, codigo, heading, intro }) {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #EAEEF2; border-radius: 10px; overflow: hidden;">
      <div style="background: #070B57; padding: 20px; text-align: center;">
        <h1 style="margin: 0; font-size: 22px; color: #FFFFFF; letter-spacing: 0.5px;">
          constru<span style="color: #E61919;">guía</span>
        </h1>
      </div>
      <div style="padding: 28px 24px; color: #1E242B; text-align: center;">
        <h2 style="margin: 0 0 10px; color: #070B57; font-size: 19px;">${heading}</h2>
        <p style="margin: 0 0 18px; font-size: 14px; color: #5C6672;">
          Hola <strong>${toName || 'usuario'}</strong>, ${intro}
        </p>
        <div style="display: inline-block; padding: 14px 28px; background: #F7F8FA; border: 2px dashed #1A4F8B; border-radius: 8px; font-size: 30px; font-weight: 800; letter-spacing: 8px; color: #070B57;">
          ${codigo}
        </div>
        <p style="margin: 20px 0 0; font-size: 12.5px; color: #5C6672;">
          Este código vence en <strong>10 minutos</strong>. Si no solicitaste este acceso, ignora este mensaje.
        </p>
      </div>
      <div style="background: #F7F8FA; padding: 12px; text-align: center; font-size: 11.5px; color: #8E99A8;">
        ConstruGuía • La Guía de la Construcción en Venezuela
      </div>
    </div>
  `;
}

/**
 * Envía un código OTP por correo usando la API REST de Brevo.
 */
async function enviarCodigoOtp({ toEmail, toName, codigo, proposito = 'LOGIN_OTP' }) {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'ConstruGuía';

  if (!apiKey || !senderEmail) {
    console.warn('⚠️ Brevo no configurado en .env; el OTP solo se mostrará en consola.');
    return { enviado: false, modo: 'dev-consola' };
  }

  const plantilla = TITULOS_PROPOSITO[proposito] || TITULOS_PROPOSITO.LOGIN_OTP;

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'api-key': apiKey,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email: toEmail, name: toName || toEmail }],
      subject: plantilla.subject,
      htmlContent: construirHtmlOtp({
        toName,
        codigo,
        heading: plantilla.heading,
        intro: plantilla.intro,
      }),
    }),
  });

  if (!response.ok) {
    const detalle = await response.text();
    throw new Error(`Brevo API (${response.status}): ${detalle}`);
  }

  const data = await response.json();
  return { enviado: true, messageId: data.messageId };
}

module.exports = { enviarCodigoOtp };