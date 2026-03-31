import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';

export const barbersRoutes = Router();

const createBarberSchema = z.object({
  name: z.string().min(2),
  workStartTime: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM format").optional(),
  workEndTime: z.string().regex(/^\d{2}:\d{2}$/, "Must be HH:MM format").optional(),
});

barbersRoutes.get('/', async (req: Request, res: Response) => {
  const barbers = await prisma.barber.findMany();
  res.json(barbers);
});

barbersRoutes.post('/', async (req: Request, res: Response): Promise<void> => {
  try {
    const data = createBarberSchema.parse(req.body);
    const barber = await prisma.barber.create({ data });
    res.status(201).json(barber);
  } catch (err: any) {
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: 'Validation failed.', details: err.errors });
    } else {
      res.status(500).json({ error: 'Internal server error.' });
    }
  }
});
