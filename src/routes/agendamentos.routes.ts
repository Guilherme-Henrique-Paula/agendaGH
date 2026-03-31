import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { sendWhatsAppMessage } from '../lib/whatsapp';

const updateStatusSchema = z.object({
  status: z.enum(['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'])
});

export const agendamentosRoutes = Router();

// GET: Lista todos os agendamentos (Para o painel do barbeiro ver a lista)
agendamentosRoutes.get('/', async (req: Request, res: Response) => {
  const agendamentos = await prisma.appointment.findMany({
    include: { client: true, barber: true, service: true },
    orderBy: { startTime: 'asc' }
  });
  res.json(agendamentos);
});

// PATCH: Atualiza o status de um agendamento
agendamentosRoutes.patch('/:id/status', async (req: Request, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const data = updateStatusSchema.parse(req.body);

    const appointment = await prisma.appointment.update({
      where: { id: parseInt(id as string) },
      data: { status: data.status as any },
      include: { client: true, service: true, barber: true }
    });

    // Dispara WhatsApp automático se o novo status for CONFIRMED
    if (appointment.status === 'CONFIRMED' && appointment.client?.phone) {
      const d = appointment.startTime;
      const dataStr = d.toLocaleDateString('pt-BR');
      const horaStr = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      const msg = `Olá, *${appointment.client.name.split(' ')[0]}*! ✂️\n\nSeu agendamento para *${appointment.service.name}* com o barbeiro *${appointment.barber.name}* foi *CONFIRMADO*!\n\n📅 Quando: *${dataStr}* às *${horaStr}*\n\nTe esperamos lá!`;
      
      // Envio assíncrono para não travar a resposta da requisição HTTP
      sendWhatsAppMessage(appointment.client.phone, msg);
    }

    res.json(appointment);
  } catch (err: any) {
     if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed.', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});

// Schema de validação Zod para os dados de entrada
const createAgendamentoSchema = z.object({
  clientId: z.number().int().positive(),
  barberId: z.number().int().positive(),
  serviceId: z.number().int().positive(),
  startTime: z.string().datetime(), // Espera um formato ISO 8601 (ex: "2024-03-31T14:00:00Z")
});

agendamentosRoutes.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    // 1. Validação de formato da entrada
    const data = createAgendamentoSchema.parse(req.body);
    const startDateTime = new Date(data.startTime);

    // 2. Buscar o Serviço para saber a duração e o Barbeiro
    const [service, barber] = await Promise.all([
      prisma.service.findUnique({ where: { id: data.serviceId } }),
      prisma.barber.findUnique({ where: { id: data.barberId } })
    ]);

    if (!service) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    if (!barber) {
      res.status(404).json({ error: 'Barber not found.' });
      return;
    }

    // 3. Calcular endTime baseado nos minutos do serviço
    const endDateTime = new Date(startDateTime.getTime() + service.durationMinutes * 60000);

    // (Opcional) Regra de Horário Comercial do Barbeiro
    // Caso workStartTime e workEndTime estejam no formato "HH:mm"
    if (barber.workStartTime && barber.workEndTime) {
      const execStartHour = startDateTime.getUTCHours();
      const execStartMinute = startDateTime.getUTCMinutes();
      const execEndHour = endDateTime.getUTCHours();
      const execEndMinute = endDateTime.getUTCMinutes();
      
      const [wsH, wsM] = barber.workStartTime.split(':').map(Number);
      const [weH, weM] = barber.workEndTime.split(':').map(Number);

      const startInMinutes = execStartHour * 60 + execStartMinute;
      const endInMinutes = execEndHour * 60 + execEndMinute;
      const workStartInMinutes = wsH * 60 + wsM;
      const workEndInMinutes = weH * 60 + weM;

      if (startInMinutes < workStartInMinutes || endInMinutes > workEndInMinutes) {
        res.status(400).json({ error: 'Requested time is outside barber working hours.' });
        return;
      }
    }

    // 4. Conflito de Agendamentos:
    // Uma sobreposição ocorre se: (Novo Início < Existente Fim) E (Novo Fim > Existente Início)
    const conflictingAppointment = await prisma.appointment.findFirst({
      where: {
        barberId: data.barberId,
        status: { not: 'CANCELLED' }, // Ignoramos os cancelados
        AND: [
          { startTime: { lt: endDateTime } },
          { endTime: { gt: startDateTime } }
        ]
      }
    });

    if (conflictingAppointment) {
      res.status(409).json({ 
        error: 'Time conflict. The barber is not available at this time slot.',
        conflictingAppointmentId: conflictingAppointment.id 
      });
      return;
    }

    // 5. Deu tudo certo, salva no banco
    const appointment = await prisma.appointment.create({
      data: {
        clientId: data.clientId,
        barberId: data.barberId,
        serviceId: data.serviceId,
        startTime: startDateTime,
        endTime: endDateTime,
        status: 'PENDING'
      }
    });

    res.status(201).json(appointment);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed.', details: err.errors });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});
