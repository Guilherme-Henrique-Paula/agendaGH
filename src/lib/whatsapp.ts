import { Client, LocalAuth } from 'whatsapp-web.js';
import qrcodeTerminal from 'qrcode-terminal';
import qrcode from 'qrcode';

// Inicialização com LocalAuth para evitar scan toda vez que o servidor cai
const whatsappClient = new Client({
  authStrategy: new LocalAuth(),
  puppeteer: {
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

export let connectionStatus: 'DISCONNECTED' | 'WAITING_QR' | 'CONNECTED' = 'DISCONNECTED';
export let qrCodeDataUrl: string | null = null;
let isReady = false;

// Gera o QR Code no terminal e guarda em Base64
whatsappClient.on('qr', async (qr) => {
  connectionStatus = 'WAITING_QR';
  console.log('🤖 Escaneie o QR Code abaixo com seu WhatsApp ou pela nova aba no Admin:');
  qrcodeTerminal.generate(qr, { small: true });
  
  try {
    qrCodeDataUrl = await qrcode.toDataURL(qr);
  } catch (err) {
    console.error('Erro ao gerar QR Code imagem:', err);
  }
});

// Acessou com sucesso
whatsappClient.on('ready', () => {
  console.log('✅ WhatsApp Conectado e Pronto para Disparar!');
  connectionStatus = 'CONNECTED';
  qrCodeDataUrl = null;
  isReady = true;
});

// Acompanhar desconexão
whatsappClient.on('disconnected', (reason) => {
  console.log('❌ WhatsApp Desconectado:', reason);
  connectionStatus = 'DISCONNECTED';
  qrCodeDataUrl = null;
  isReady = false;
});

// Inicializador
export const initWhatsApp = () => {
  console.log('Iniciando Cliente WhatsApp...');
  whatsappClient.initialize().catch(err => {
    console.error('Erro ao inicializar WhatsApp:', err);
  });
};

// Disparador genérico
export const sendWhatsAppMessage = async (phone: string, message: string) => {
  if (!isReady) {
    console.error('⚠️ Tentativa de envio falhou. WhatsApp bot não está logado.');
    return;
  }
  
  try {
    // Formata o número (ex: remove hifens, parênteses e espaços)
    const cleanPhone = phone.replace(/\D/g, '');
    
    // Adiciona o DDI Brasil (55) se não tiver
    const fullPhone = cleanPhone.startsWith('55') ? cleanPhone : `55${cleanPhone}`;
    
    const whatsappId = `${fullPhone}@c.us`;
    
    await whatsappClient.sendMessage(whatsappId, message);
    console.log(`📩 Mensagem enviada para ${fullPhone}`);
  } catch (err) {
    console.error('❌ Falha ao enviar a mensagem do WhatsApp:', err);
  }
};
