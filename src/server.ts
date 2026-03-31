import express, { Request, Response } from 'express';
import path from 'path';
import { agendamentosRoutes } from './routes/agendamentos.routes';
import { barbersRoutes } from './routes/barbers.routes';
import { servicesRoutes } from './routes/services.routes';
import { clientsRoutes } from './routes/clients.routes';
import { whatsappRoutes } from './routes/whatsapp.routes';
import { initWhatsApp } from './lib/whatsapp';

const app = express();

app.use(express.json());

// Server frontend estático
app.use(express.static(path.join(__dirname, '../public')));

// Registro de rotas de API
app.use('/api/agendamentos', agendamentosRoutes);
app.use('/api/barbers', barbersRoutes);
app.use('/api/services', servicesRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/whatsapp', whatsappRoutes);

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server starting at http://localhost:${PORT}`);
  
  // Inicializa o bot do WhatsApp em background
  initWhatsApp();
});
