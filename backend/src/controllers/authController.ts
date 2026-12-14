import { Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import prisma from '../db/client';
import { ENV } from '../config/env';

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true }
    });

    if (!user || user.password !== password) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email, role: user.role.name },
      ENV.JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role.name,
        avatar: user.avatar,
      }
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
}

export async function logout(req: Request, res: Response) {
  res.json({ message: 'Logged out successfully' });
}
