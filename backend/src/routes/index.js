import { Router } from 'express';
import { optionalAdmin, rateLimit, requireAdmin } from '../middlewares/authMiddleware.js';
import { login, me } from '../controllers/authController.js';
import { createItem, deleteItem, listItems, updateItem } from '../controllers/itemsController.js';
import { createRental, listRentals, updateRentalStatus } from '../controllers/rentalsController.js';
import { getMessages, listConversations, postMessage } from '../controllers/chatController.js';

const router = Router();

const skipAdmin = (req) => Boolean(req.admin);

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Demasiados intentos de acceso. Espera unos minutos e inténtalo de nuevo.'
});
const createRentalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Enviaste muchas solicitudes de alquiler seguidas. Espera unos minutos e inténtalo de nuevo.'
});
const lookupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  skip: skipAdmin,
  message: 'Hiciste muchas consultas seguidas. Espera unos minutos e inténtalo de nuevo.'
});
const chatWriteLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  skip: skipAdmin,
  message: 'Estás enviando mensajes muy rápido. Espera un momento e inténtalo de nuevo.'
});

router.post('/auth/login', loginLimiter, login);
router.get('/auth/me', requireAdmin, me);

router.get('/items', optionalAdmin, listItems);
router.post('/items', requireAdmin, createItem);
router.put('/items/:id', requireAdmin, updateItem);
router.delete('/items/:id', requireAdmin, deleteItem);

router.post('/rentals', createRentalLimiter, createRental);
router.get('/rentals', optionalAdmin, lookupLimiter, listRentals);
router.patch('/rentals/:id', requireAdmin, updateRentalStatus);

router.get('/chat/conversations', requireAdmin, listConversations);
router.get('/chat', optionalAdmin, getMessages);
router.post('/chat', optionalAdmin, chatWriteLimiter, postMessage);

export default router;
