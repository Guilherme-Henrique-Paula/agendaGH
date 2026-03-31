import { Router, Request, Response } from 'express';
import { connectionStatus, qrCodeDataUrl } from '../lib/whatsapp';

export const whatsappRoutes = Router();

whatsappRoutes.get('/status', (req: Request, res: Response) => {
  res.json({
    status: connectionStatus,
    qrDataUrl: qrCodeDataUrl
  });
});
