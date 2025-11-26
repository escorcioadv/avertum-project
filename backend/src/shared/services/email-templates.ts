export const emailTemplates = {
  passwordResetOTP: {
    subject: 'Código de Recuperação de Senha - Avertum',
    html: (data: { userName: string; code: string; expiryMinutes: number }) => `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #3b82f6 0%, #1e40af 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; }
            .content { background: white; padding: 30px; border: 1px solid #e5e7eb; border-radius: 0 0 10px 10px; }
            .code-box { background: #f3f4f6; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0; }
            .code { font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1e40af; }
            .warning { background: #fef2f2; color: #991b1b; padding: 15px; border-radius: 6px; margin-top: 20px; }
            .footer { text-align: center; color: #6b7280; font-size: 12px; margin-top: 30px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0; font-size: 24px;">Recuperação de Senha</h1>
              <p style="margin: 10px 0 0 0; opacity: 0.9;">Sistema Jurídico Avertum</p>
            </div>
            <div class="content">
              <p>Olá <strong>${data.userName}</strong>,</p>
              <p>Recebemos uma solicitação para redefinir sua senha. Use o código abaixo:</p>

              <div class="code-box">
                <div class="code">${data.code}</div>
                <p style="margin: 10px 0 0 0; color: #6b7280;">Válido por ${data.expiryMinutes} minutos</p>
              </div>

              <div class="warning">
                <strong>⚠️ Importante:</strong>
                <ul style="margin: 5px 0;">
                  <li>Não compartilhe este código com ninguém</li>
                  <li>Nossa equipe nunca solicitará este código</li>
                  <li>Se você não solicitou esta alteração, ignore este email</li>
                </ul>
              </div>

              <div class="footer">
                <p>Este é um email automático, não responda.</p>
                <p>© ${new Date().getFullYear()} Avertum - Todos os direitos reservados</p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `,
    text: (data: { userName: string; code: string; expiryMinutes: number }) => `
      Recuperação de Senha - Avertum

      Olá ${data.userName},

      Seu código de recuperação é: ${data.code}

      Este código é válido por ${data.expiryMinutes} minutos.

      Se você não solicitou esta alteração, ignore este email.

      Atenciosamente,
      Equipe Avertum
    `
  }
}