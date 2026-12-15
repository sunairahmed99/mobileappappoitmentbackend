import express from 'express';
import { toggleFavorite, getMyFavorites, checkFavorite } from '../Controllers/favoriteController.js';
import { protect } from '../Utils/authMiddleware.js';

const router = express.Router();

// All routes require login (patient must be authenticated)
router.use(protect);

// GET  /api/favorites          → get all favorited doctors
// POST /api/favorites/toggle/:doctorId  → add or remove
// GET  /api/favorites/check/:doctorId   → check if favorited
router.get('/', getMyFavorites);
router.post('/toggle/:doctorId', toggleFavorite);
router.get('/check/:doctorId', checkFavorite);

export default router;
