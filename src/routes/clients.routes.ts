import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

export const clientsRoutes = Router();

const createClientSchema = z.object({
  name: z.string().min(2),
  phone: z.string().optional()
});

clientsRoutes.get('/', async (req: Request, res: Response) => {
  const clients = await prisma.client.findMany();
  res.json(clients);
});

clientsRoutes.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = createClientSchema.parse(req.body);
    const client = await prisma.client.create({ data });
    res.status(201).json(client);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed.', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});
