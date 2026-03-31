import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

export const servicesRoutes = Router();

const createServiceSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  price: z.number().nonnegative(),
  durationMinutes: z.number().int().positive()
});

servicesRoutes.get('/', async (req: Request, res: Response) => {
  const services = await prisma.service.findMany();
  res.json(services);
});

servicesRoutes.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = createServiceSchema.parse(req.body);
    const service = await prisma.service.create({ data });
    res.status(201).json(service);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed.', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});
