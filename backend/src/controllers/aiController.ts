import { Request, Response } from 'express';
import { processAgenticQuery } from '../services/agenticAI';

export async function askAssistant(req: Request, res: Response) {
  try {
    const { prompt } = req.body;
    if (!prompt) return res.status(400).json({ error: 'Prompt is required' });

    const result = await processAgenticQuery(prompt);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}
